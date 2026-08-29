import { env } from 'cloudflare:workers';

import {
  dayAfterLocalDateKey,
  evaluateReopen,
  getReopenValidationErrorCode,
  isValidLocalDateKey,
  tomorrowDateKey,
  type ClosureHistoryEntry,
  type Impact,
  type LoopItem,
  type LoopStatus,
  type ReopenAction,
  type ReopenAnswers,
  type ReopenHistoryEntry,
} from '../lib/domain';

interface LoopRow {
  id: string;
  title: string;
  status: LoopStatus;
  impact: Impact | null;
  note: string | null;
  waiting_for: string | null;
  decision: string | null;
  next_review_date: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  reopen_count: number;
  revision: number;
  reopen_history: string;
  closure_history: string;
}

export class LoopDataError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'LoopDataError';
  }
}

let databaseReady: Promise<void> | null = null;

function database(): D1Database {
  if (!env.DB) throw new Error('D1 数据库尚未连接。');
  return env.DB;
}

function parseHistory<T>(value: string, field: string): T[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) throw new Error('not an array');
    return parsed as T[];
  } catch {
    throw new Error(`存储字段 ${field} 的格式异常，未对原数据进行覆盖。`);
  }
}

function rowToLoop(row: LoopRow): LoopItem {
  const reopenHistory = parseHistory<ReopenHistoryEntry>(
    row.reopen_history,
    'reopen_history',
  );
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    impact: row.impact,
    note: row.note,
    waitingFor: row.waiting_for,
    decision: row.decision,
    nextReviewDate: row.next_review_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    closedAt: row.closed_at,
    reopenCount: reopenHistory.length,
    reopenHistory,
    closureHistory: parseHistory<ClosureHistoryEntry>(
      row.closure_history,
      'closure_history',
    ),
  };
}

async function prepareDatabase() {
  const db = database();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS loops (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('inbox','now','later','waiting','closed')),
      impact TEXT CHECK (impact IS NULL OR impact IN ('high','medium','low')),
      note TEXT,
      waiting_for TEXT,
      decision TEXT,
      next_review_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      closed_at TEXT,
      reopen_count INTEGER NOT NULL DEFAULT 0,
      revision INTEGER NOT NULL DEFAULT 0,
      reopen_history TEXT NOT NULL DEFAULT '[]',
      closure_history TEXT NOT NULL DEFAULT '[]'
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    )`),
    db.prepare(
      'CREATE INDEX IF NOT EXISTS idx_loops_updated_at ON loops(updated_at DESC)',
    ),
    db.prepare('PRAGMA optimize'),
  ]);

  const columns = await db
    .prepare('PRAGMA table_info(loops)')
    .all<{ name: string }>();
  if (!columns.results.some((column) => column.name === 'revision')) {
    await db
      .prepare(
        'ALTER TABLE loops ADD COLUMN revision INTEGER NOT NULL DEFAULT 0',
      )
      .run();
  }

  if (process.env.NODE_ENV !== 'production') await seedDevelopmentData(db);
}

async function ensureDatabase() {
  if (!databaseReady) {
    databaseReady = prepareDatabase().catch((error) => {
      databaseReady = null;
      throw error;
    });
  }
  await databaseReady;
}

async function seedDevelopmentData(db: D1Database) {
  const seeded = await db
    .prepare("SELECT value FROM app_meta WHERE key = 'demo_seeded_v1'")
    .first<{ value: string }>();
  if (seeded) return;

  const timestamp = new Date().toISOString();
  const closedAt = timestamp;
  const demo: Array<{
    title: string;
    status: LoopStatus;
    impact: Impact;
    decision: string;
    nextReviewDate: string | null;
  }> = [
    {
      title: 'Renew a tool I rarely use?',
      status: 'closed',
      impact: 'low',
      decision: 'Cancel it for now and subscribe again if I need it.',
      nextReviewDate: null,
    },
    {
      title: 'Replace the desk lamp now?',
      status: 'closed',
      impact: 'low',
      decision: 'The current lighting is good enough, so wait before buying.',
      nextReviewDate: null,
    },
    {
      title: 'Plan the next short trip',
      status: 'later',
      impact: 'medium',
      decision: 'Compare routes and lodging after the dates are confirmed.',
      nextReviewDate: null,
    },
    {
      title: 'Choose next quarter’s learning topic',
      status: 'later',
      impact: 'medium',
      decision: 'Finish the current course before choosing the next one.',
      nextReviewDate: null,
    },
  ];

  const statements = demo.map((item) => {
    const itemClosedAt = item.status === 'closed' ? closedAt : null;
    const closureHistory: ClosureHistoryEntry[] = itemClosedAt
      ? [
          {
            id: crypto.randomUUID(),
            closedAt: itemClosedAt,
            decision: item.decision,
          },
        ]
      : [];
    return db
      .prepare(`INSERT INTO loops (
        id, title, status, impact, note, waiting_for, decision,
        next_review_date, created_at, updated_at, closed_at,
        reopen_count, reopen_history, closure_history
      ) VALUES (?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, 0, '[]', ?)`)
      .bind(
        crypto.randomUUID(),
        item.title,
        item.status,
        item.impact,
        item.decision,
        item.nextReviewDate,
        timestamp,
        timestamp,
        itemClosedAt,
        JSON.stringify(closureHistory),
      );
  });

  statements.push(
    db.prepare(
      "INSERT INTO app_meta (key, value) VALUES ('demo_seeded_v1', '1')",
    ),
  );
  await db.batch(statements);
}

async function findRow(id: string): Promise<LoopRow> {
  await ensureDatabase();
  const row = await database()
    .prepare('SELECT * FROM loops WHERE id = ?')
    .bind(id)
    .first<LoopRow>();
  if (!row) throw new LoopDataError('LOOP_NOT_FOUND');
  return row;
}

export async function listLoops(): Promise<LoopItem[]> {
  await ensureDatabase();
  const result = await database()
    .prepare('SELECT * FROM loops ORDER BY updated_at DESC')
    .all<LoopRow>();
  return result.results.map(rowToLoop);
}

export async function createLoop(title: string): Promise<LoopItem> {
  await ensureDatabase();
  const normalizedTitle = title.trim();
  if (!normalizedTitle) throw new LoopDataError('TITLE_REQUIRED');
  if (normalizedTitle.length > 500) throw new LoopDataError('TITLE_TOO_LONG');

  const id = crypto.randomUUID();
  const timestamp = new Date().toISOString();
  await database()
    .prepare(`INSERT INTO loops (
      id, title, status, impact, note, waiting_for, decision,
      next_review_date, created_at, updated_at, closed_at,
      reopen_count, reopen_history, closure_history
    ) VALUES (?, ?, 'inbox', NULL, NULL, NULL, NULL, NULL, ?, ?, NULL, 0, '[]', '[]')`)
    .bind(id, normalizedTitle, timestamp, timestamp)
    .run();
  return rowToLoop(await findRow(id));
}

export interface LoopUpdate {
  title?: string;
  status?: Exclude<LoopStatus, 'closed'>;
  impact?: Impact | null;
  note?: string | null;
  waitingFor?: string | null;
  decision?: string | null;
  nextReviewDate?: string | null;
}

function optionalText(value: string | null | undefined): string | null {
  if (value == null) return null;
  const normalized = value.trim();
  return normalized || null;
}

export async function updateLoop(
  id: string,
  patch: LoopUpdate,
): Promise<LoopItem> {
  const currentRow = await findRow(id);
  const current = rowToLoop(currentRow);
  const title = patch.title === undefined ? current.title : patch.title.trim();
  if (!title) throw new LoopDataError('TITLE_REQUIRED');
  if (title.length > 500) throw new LoopDataError('TITLE_TOO_LONG');

  if (current.status === 'closed') {
    const disallowed = Object.keys(patch).some(
      (key) => !['title', 'note'].includes(key),
    );
    if (disallowed) throw new LoopDataError('REOPEN_GUARD_REQUIRED');
  }

  const status = patch.status ?? current.status;
  if (status === 'closed') throw new LoopDataError('USE_CLOSE_FLOW');
  const impact = patch.impact === undefined ? current.impact : patch.impact;
  const note =
    patch.note === undefined ? current.note : optionalText(patch.note);
  const decision =
    patch.decision === undefined
      ? current.decision
      : optionalText(patch.decision);
  const waitingFor =
    status === 'waiting'
      ? patch.waitingFor === undefined
        ? current.waitingFor
        : optionalText(patch.waitingFor)
      : null;
  const nextReviewDate =
    status === 'later' || status === 'waiting'
      ? patch.nextReviewDate === undefined
        ? current.nextReviewDate
        : optionalText(patch.nextReviewDate)
      : null;
  if (nextReviewDate && !isValidLocalDateKey(nextReviewDate))
    throw new LoopDataError('INVALID_REVIEW_DATE');
  const updatedAt = new Date().toISOString();

  const result = await database()
    .prepare(`UPDATE loops SET
      title = ?, status = ?, impact = ?, note = ?, waiting_for = ?,
      decision = ?, next_review_date = ?, updated_at = ?, revision = revision + 1
      WHERE id = ? AND status = ? AND revision = ?`)
    .bind(
      title,
      status,
      impact,
      note,
      waitingFor,
      decision,
      nextReviewDate,
      updatedAt,
      id,
      current.status,
      currentRow.revision,
    )
    .run();
  if (!result.meta.changes) throw new LoopDataError('CONFLICT');
  return rowToLoop(await findRow(id));
}

export async function closeLoop(
  id: string,
  finalDecision: string | null,
): Promise<LoopItem> {
  const currentRow = await findRow(id);
  const current = rowToLoop(currentRow);
  if (current.status === 'closed') throw new LoopDataError('ALREADY_CLOSED');

  const closedAt = new Date().toISOString();
  const decision = optionalText(finalDecision) ?? current.decision;
  const closureHistory: ClosureHistoryEntry[] = [
    ...current.closureHistory,
    { id: crypto.randomUUID(), closedAt, decision },
  ];

  const result = await database()
    .prepare(`UPDATE loops SET
      status = 'closed', decision = ?, next_review_date = NULL,
      waiting_for = NULL, closed_at = ?, updated_at = ?, closure_history = ?,
      revision = revision + 1
      WHERE id = ? AND status != 'closed' AND revision = ?`)
    .bind(
      decision,
      closedAt,
      closedAt,
      JSON.stringify(closureHistory),
      id,
      currentRow.revision,
    )
    .run();
  if (!result.meta.changes) throw new LoopDataError('CONFLICT');
  return rowToLoop(await findRow(id));
}

export async function reopenLoop(
  id: string,
  answers: ReopenAnswers,
  action: ReopenAction,
  localTomorrow?: string,
  localToday?: string,
): Promise<LoopItem> {
  if (getReopenValidationErrorCode(answers))
    throw new LoopDataError('INVALID_REOPEN_ANSWERS');
  if (action !== 'reopenNow' && action !== 'tomorrow')
    throw new LoopDataError('INVALID_REOPEN_ACTION');

  const currentRow = await findRow(id);
  const current = rowToLoop(currentRow);
  if (current.status !== 'closed' || !current.closedAt)
    throw new LoopDataError('NOT_CLOSED');

  const reopenDate = new Date().toISOString();
  const recommendation = evaluateReopen(current.impact, answers);
  if (
    action === 'tomorrow' &&
    (current.impact !== 'low' || recommendation !== 'keepClosed')
  )
    throw new LoopDataError('COOLDOWN_NOT_ALLOWED');
  const targetStatus = action === 'tomorrow' ? 'later' : 'now';
  const validClientTomorrow =
    action === 'tomorrow' &&
    typeof localToday === 'string' &&
    typeof localTomorrow === 'string' &&
    dayAfterLocalDateKey(localToday) === localTomorrow;
  const reviewDate =
    action === 'tomorrow'
      ? validClientTomorrow
        ? localTomorrow!
        : tomorrowDateKey()
      : null;
  const entry: ReopenHistoryEntry = {
    id: crypto.randomUUID(),
    reopenDate,
    previousClosedDate: current.closedAt,
    previousDecision: current.decision,
    newInformation: answers.newInformation.trim(),
    reason: answers.newDecision.trim(),
    answers: {
      isNewInformation: answers.isNewInformation,
      lossIfClosed: answers.lossIfClosed,
      reversibility: answers.reversibility,
    },
    impactAtReopen: current.impact,
    recommendation,
    chosenAction: action,
    targetStatus,
  };
  const history = [...current.reopenHistory, entry];

  const result = await database()
    .prepare(`UPDATE loops SET
      status = ?, next_review_date = ?, closed_at = NULL,
      waiting_for = NULL, reopen_count = ?, reopen_history = ?, updated_at = ?,
      revision = revision + 1
      WHERE id = ? AND status = 'closed' AND revision = ?`)
    .bind(
      targetStatus,
      reviewDate,
      history.length,
      JSON.stringify(history),
      reopenDate,
      id,
      currentRow.revision,
    )
    .run();
  if (!result.meta.changes) throw new LoopDataError('CONFLICT');
  return rowToLoop(await findRow(id));
}

export async function deleteLoop(id: string): Promise<void> {
  await ensureDatabase();
  const result = await database()
    .prepare('DELETE FROM loops WHERE id = ?')
    .bind(id)
    .run();
  if (!result.meta.changes) throw new LoopDataError('LOOP_NOT_FOUND');
}
