import {
  closeLoop,
  createLoop,
  deleteLoop,
  listLoops,
  LoopDataError,
  reopenLoop,
  updateLoop,
  type LoopUpdate,
} from '../../../db/loops';
import type {
  Impact,
  LoopStatus,
  ReopenAction,
  ReopenAnswers,
} from '../../../lib/domain';

const OPEN_STATUSES = new Set<LoopStatus>(['inbox', 'now', 'later', 'waiting']);
const IMPACTS = new Set<Impact>(['high', 'medium', 'low']);
const NEW_INFORMATION = new Set(['yes', 'no', 'unsure']);
const LOSSES = new Set(['significant', 'limited', 'none']);
const REVERSIBILITY = new Set(['easy', 'costly', 'hard']);
const PRIVATE_HEADERS = { 'cache-control': 'private, no-store' };

function json(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('cache-control', PRIVATE_HEADERS['cache-control']);
  return Response.json(data, {
    ...init,
    headers,
  });
}

function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new LoopDataError('INVALID_BODY');
  return value as Record<string, unknown>;
}

async function readBody(request: Request) {
  try {
    return objectBody(await request.json());
  } catch (error) {
    if (error instanceof LoopDataError) throw error;
    throw new LoopDataError('INVALID_JSON');
  }
}

function optionalText(body: Record<string, unknown>, key: string) {
  const value = body[key];
  if (value === undefined || value === null || typeof value === 'string')
    return value as string | null | undefined;
  throw new LoopDataError('INVALID_TEXT');
}

function updatePatch(body: Record<string, unknown>): LoopUpdate {
  const allowed = new Set([
    'id',
    'action',
    'title',
    'status',
    'impact',
    'note',
    'waitingFor',
    'decision',
    'nextReviewDate',
  ]);
  if (Object.keys(body).some((key) => !allowed.has(key)))
    throw new LoopDataError('UNKNOWN_FIELD');

  const patch: LoopUpdate = {};
  if (body.title !== undefined) {
    if (typeof body.title !== 'string')
      throw new LoopDataError('INVALID_TITLE');
    patch.title = body.title;
  }
  if (body.status !== undefined) {
    if (
      typeof body.status !== 'string' ||
      !OPEN_STATUSES.has(body.status as LoopStatus)
    )
      throw new LoopDataError('INVALID_STATUS');
    patch.status = body.status as LoopUpdate['status'];
  }
  if (body.impact !== undefined) {
    if (
      body.impact !== null &&
      (typeof body.impact !== 'string' || !IMPACTS.has(body.impact as Impact))
    )
      throw new LoopDataError('INVALID_IMPACT');
    patch.impact = body.impact as Impact | null;
  }
  for (const key of [
    'note',
    'waitingFor',
    'decision',
    'nextReviewDate',
  ] as const) {
    const value = optionalText(body, key);
    if (value !== undefined) patch[key] = value;
  }
  return patch;
}

function reopenAnswers(value: unknown): ReopenAnswers {
  const answers = objectBody(value);
  if (
    typeof answers.newInformation !== 'string' ||
    typeof answers.newDecision !== 'string' ||
    typeof answers.isNewInformation !== 'string' ||
    !NEW_INFORMATION.has(answers.isNewInformation) ||
    typeof answers.lossIfClosed !== 'string' ||
    !LOSSES.has(answers.lossIfClosed) ||
    typeof answers.reversibility !== 'string' ||
    !REVERSIBILITY.has(answers.reversibility)
  )
    throw new LoopDataError('INVALID_REOPEN_ANSWERS');
  return answers as unknown as ReopenAnswers;
}

function failure(error: unknown) {
  const expected = error instanceof LoopDataError;
  if (!expected) console.error(error);
  return json(
    { error: { code: expected ? error.code : 'INTERNAL_ERROR' } },
    { status: expected ? 400 : 500 },
  );
}

export async function GET() {
  try {
    return json({ loops: await listLoops() });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readBody(request);
    if (typeof body.title !== 'string')
      throw new LoopDataError('TITLE_REQUIRED');
    return json({ loop: await createLoop(body.title) }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readBody(request);
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) throw new LoopDataError('MISSING_ID');

    if (body.action === 'close') {
      const decision = typeof body.decision === 'string' ? body.decision : null;
      return json({ loop: await closeLoop(id, decision) });
    }
    if (body.action === 'reopen') {
      const action = body.reopenAction;
      if (action !== 'reopenNow' && action !== 'tomorrow')
        throw new LoopDataError('INVALID_REOPEN_ACTION');
      if (
        body.localTomorrow !== undefined &&
        typeof body.localTomorrow !== 'string'
      )
        throw new LoopDataError('INVALID_REVIEW_DATE');
      if (body.localToday !== undefined && typeof body.localToday !== 'string')
        throw new LoopDataError('INVALID_LOCAL_DATE');
      return json({
        loop: await reopenLoop(
          id,
          reopenAnswers(body.answers),
          action as ReopenAction,
          body.localTomorrow,
          body.localToday,
        ),
      });
    }
    if (body.action === 'update') {
      return json({ loop: await updateLoop(id, updatePatch(body)) });
    }
    throw new LoopDataError('UNKNOWN_ACTION');
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await readBody(request);
    if (typeof body.id !== 'string' || !body.id)
      throw new LoopDataError('MISSING_ID');
    await deleteLoop(body.id);
    return json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
