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
    throw new LoopDataError('请求内容格式不正确。');
  return value as Record<string, unknown>;
}

async function readBody(request: Request) {
  try {
    return objectBody(await request.json());
  } catch (error) {
    if (error instanceof LoopDataError) throw error;
    throw new LoopDataError('请求内容不是有效的 JSON。');
  }
}

function optionalText(body: Record<string, unknown>, key: string) {
  const value = body[key];
  if (value === undefined || value === null || typeof value === 'string')
    return value as string | null | undefined;
  throw new LoopDataError(`${key} 必须是文字或空值。`);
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
    throw new LoopDataError('更新内容包含无法识别的字段。');

  const patch: LoopUpdate = {};
  if (body.title !== undefined) {
    if (typeof body.title !== 'string')
      throw new LoopDataError('title 必须是文字。');
    patch.title = body.title;
  }
  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !OPEN_STATUSES.has(body.status as LoopStatus))
      throw new LoopDataError('状态值无效。');
    patch.status = body.status as LoopUpdate['status'];
  }
  if (body.impact !== undefined) {
    if (body.impact !== null &&
      (typeof body.impact !== 'string' || !IMPACTS.has(body.impact as Impact)))
      throw new LoopDataError('影响程度无效。');
    patch.impact = body.impact as Impact | null;
  }
  for (const key of ['note', 'waitingFor', 'decision', 'nextReviewDate'] as const) {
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
    throw new LoopDataError('重新打开的反思答案不完整。');
  return answers as unknown as ReopenAnswers;
}

function failure(error: unknown) {
  const expected = error instanceof LoopDataError;
  const message =
    error instanceof Error ? error.message : '数据操作没有完成，请稍后重试。';
  if (!expected) console.error(error);
  return json(
    { error: expected ? message : '数据操作没有完成，请稍后重试。' },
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
      throw new LoopDataError('请输入要记录的事情。');
    return json({ loop: await createLoop(body.title) }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readBody(request);
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) throw new LoopDataError('缺少问题编号。');

    if (body.action === 'close') {
      const decision = typeof body.decision === 'string' ? body.decision : null;
      return json({ loop: await closeLoop(id, decision) });
    }
    if (body.action === 'reopen') {
      const action = body.reopenAction;
      if (action !== 'reopenNow' && action !== 'tomorrow')
        throw new LoopDataError('请选择如何重新查看这个问题。');
      if (body.localTomorrow !== undefined && typeof body.localTomorrow !== 'string')
        throw new LoopDataError('复查日期格式不正确。');
      if (body.localToday !== undefined && typeof body.localToday !== 'string')
        throw new LoopDataError('本地日期格式不正确。');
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
    throw new LoopDataError('无法识别这次操作。');
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await readBody(request);
    if (typeof body.id !== 'string' || !body.id)
      throw new LoopDataError('缺少问题编号。');
    await deleteLoop(body.id);
    return json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
