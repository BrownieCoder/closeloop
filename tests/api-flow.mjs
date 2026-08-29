import assert from 'node:assert/strict';

const baseUrl = process.env.CLOSELOOP_BASE_URL ?? 'http://localhost:3000';
let createdId = null;

async function api(method, body) {
  const response = await fetch(`${baseUrl}/api/loops`, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  return { response, data };
}

try {
  const created = await api('POST', {
    title: `自动化验证 ${Date.now()} · 超长内容与 emoji 🧠`,
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.response.headers.get('cache-control'), 'private, no-store');
  assert.equal(created.data.loop.status, 'inbox');
  createdId = created.data.loop.id;

  const invalidDate = await api('PATCH', {
    id: createdId,
    action: 'update',
    status: 'later',
    nextReviewDate: '2026-99-99',
  });
  assert.equal(invalidDate.response.status, 400);

  const classified = await api('PATCH', {
    id: createdId,
    action: 'update',
    status: 'waiting',
    impact: 'low',
    waitingFor: '等待外部回复',
    nextReviewDate: '2026-01-01',
    note: '可选字段与过去日期都应当被可靠保存。',
  });
  assert.equal(classified.response.status, 200);
  assert.equal(classified.data.loop.status, 'waiting');
  assert.equal(classified.data.loop.waitingFor, '等待外部回复');

  const closed = await api('PATCH', {
    id: createdId,
    action: 'close',
    decision: '现有答案已经足够。',
  });
  assert.equal(closed.response.status, 200);
  assert.equal(closed.data.loop.status, 'closed');
  assert.equal(closed.data.loop.closureHistory.length, 1);

  const bypass = await api('PATCH', {
    id: createdId,
    action: 'update',
    status: 'now',
  });
  assert.equal(bypass.response.status, 400);

  const tomorrow = '2026-08-29';
  const invalidCooldown = await api('PATCH', {
    id: createdId,
    action: 'reopen',
    reopenAction: 'tomorrow',
    localToday: '2026-08-28',
    localTomorrow: tomorrow,
    answers: {
      newInformation: '出现了关闭之后才知道的重要限制',
      isNewInformation: 'yes',
      lossIfClosed: 'limited',
      reversibility: 'costly',
      newDecision: '决定是否根据新限制调整方案',
    },
  });
  assert.equal(invalidCooldown.response.status, 400);

  const cooledDown = await api('PATCH', {
    id: createdId,
    action: 'reopen',
    reopenAction: 'tomorrow',
    localToday: '2026-08-28',
    localTomorrow: tomorrow,
    answers: {
      newInformation: '只是重新想起了这件事',
      isNewInformation: 'no',
      lossIfClosed: 'none',
      reversibility: 'easy',
      newDecision: '决定是否仍然沿用现有答案',
    },
  });
  assert.equal(cooledDown.response.status, 200);
  assert.equal(cooledDown.data.loop.status, 'later');
  assert.equal(cooledDown.data.loop.nextReviewDate, tomorrow);
  assert.equal(cooledDown.data.loop.reopenCount, 1);
  assert.equal(cooledDown.data.loop.reopenHistory[0].previousDecision, '现有答案已经足够。');

  const closedAgain = await api('PATCH', {
    id: createdId,
    action: 'close',
    decision: '第二次关闭时的新结论。',
  });
  assert.equal(closedAgain.data.loop.closureHistory.length, 2);

  const reopened = await api('PATCH', {
    id: createdId,
    action: 'reopen',
    reopenAction: 'reopenNow',
    answers: {
      newInformation: '出现了关闭之后才知道的重要限制',
      isNewInformation: 'yes',
      lossIfClosed: 'limited',
      reversibility: 'costly',
      newDecision: '决定是否根据新限制调整方案',
    },
  });
  assert.equal(reopened.response.status, 200);
  assert.equal(reopened.data.loop.status, 'now');
  assert.equal(reopened.data.loop.reopenCount, 2);
  assert.equal(reopened.data.loop.reopenHistory.length, 2);
  assert.equal(reopened.data.loop.closureHistory.length, 2);

  const deleted = await api('DELETE', { id: createdId });
  assert.equal(deleted.response.status, 200);
  createdId = null;

  const finalList = await api('GET');
  assert.equal(finalList.data.loops.some((item) => item.id === reopened.data.loop.id), false);
  console.log('API flow passed: create → classify → close → guard → cooldown → reopen → history → delete');
} finally {
  if (createdId) await api('DELETE', { id: createdId });
}
