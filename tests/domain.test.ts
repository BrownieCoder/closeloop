import assert from 'node:assert/strict';
import test from 'node:test';

import {
  dayAfterLocalDateKey,
  evaluateReopen,
  formatDateTime,
  formatLocalDate,
  getImpactHints,
  getImpactLabels,
  getReopenValidationErrorCode,
  getStatusLabels,
  isReviewDue,
  isValidLocalDateKey,
  localDateKey,
  tomorrowDateKey,
  validateReopenAnswers,
  type ReopenAnswers,
} from '../lib/domain.ts';

const lowRiskAnswers: ReopenAnswers = {
  newInformation: '只是重新想起了这件事',
  isNewInformation: 'no',
  lossIfClosed: 'none',
  reversibility: 'easy',
  newDecision: '决定是否继续使用现有方案',
};

void test('low-impact reversible questions stay closed', () => {
  assert.equal(evaluateReopen('low', lowRiskAnswers), 'keepClosed');
});

void test('hard reopen signals always win', () => {
  assert.equal(evaluateReopen('high', lowRiskAnswers), 'reopen');
  assert.equal(
    evaluateReopen('low', { ...lowRiskAnswers, isNewInformation: 'yes' }),
    'reopen',
  );
  assert.equal(
    evaluateReopen('low', { ...lowRiskAnswers, lossIfClosed: 'significant' }),
    'reopen',
  );
  assert.equal(
    evaluateReopen('low', { ...lowRiskAnswers, reversibility: 'hard' }),
    'reopen',
  );
});

void test('ambiguous medium-impact cases reopen without pretending to understand text', () => {
  assert.equal(
    evaluateReopen('medium', {
      ...lowRiskAnswers,
      isNewInformation: 'unsure',
      lossIfClosed: 'limited',
      reversibility: 'costly',
    }),
    'reopen',
  );
});

void test('reopen reflection rejects blank required answers', () => {
  assert.match(
    validateReopenAnswers({ ...lowRiskAnswers, newInformation: '   ' }) ?? '',
    /materially changed/,
  );
  assert.match(
    validateReopenAnswers({ ...lowRiskAnswers, newDecision: '\n' }) ?? '',
    /specific decision/,
  );
  assert.match(
    validateReopenAnswers(
      { ...lowRiskAnswers, newInformation: '   ' },
      'zh-CN',
    ) ?? '',
    /实质性变化/,
  );
  assert.equal(
    getReopenValidationErrorCode({
      ...lowRiskAnswers,
      newDecision: '',
    }),
    'REOPEN_NEW_DECISION_REQUIRED',
  );
  assert.equal(validateReopenAnswers(lowRiskAnswers), null);
});

void test('domain labels default to English and support Simplified Chinese', () => {
  assert.equal(getStatusLabels().inbox, 'Inbox');
  assert.equal(getStatusLabels('zh-CN').closed, '已关闭');
  assert.equal(getImpactLabels().high, 'High impact');
  assert.equal(getImpactLabels('zh-CN').low, '低影响');
  assert.match(getImpactHints().medium, /30 minutes/);
  assert.match(getImpactHints('zh-CN').medium, /30分钟/);
});

void test('local date comparison handles past, present and future without UTC parsing', () => {
  assert.equal(isReviewDue('2026-08-27', '2026-08-28'), true);
  assert.equal(isReviewDue('2026-08-28', '2026-08-28'), true);
  assert.equal(isReviewDue('2026-08-29', '2026-08-28'), false);
  assert.equal(isReviewDue(null, '2026-08-28'), false);
});

void test('local tomorrow crosses month and year boundaries', () => {
  const date = new Date(2026, 11, 31, 12, 0, 0);
  assert.equal(localDateKey(date), '2026-12-31');
  assert.equal(tomorrowDateKey(date), '2027-01-01');
  assert.equal(formatLocalDate('2027-01-01'), 'January 1, 2027');
  assert.equal(formatLocalDate('2027-01-01', 'zh-CN'), '2027年1月1日');
  assert.equal(formatLocalDate(null), 'Not set');
  assert.equal(formatLocalDate(null, 'zh-CN'), '未设置');
  assert.equal(formatDateTime(null), 'Not recorded');
  assert.equal(formatDateTime(null, 'zh-CN'), '未记录');
  assert.equal(dayAfterLocalDateKey('2026-12-31'), '2027-01-01');
});

void test('date keys reject impossible calendar dates', () => {
  assert.equal(isValidLocalDateKey('2026-02-29'), false);
  assert.equal(isValidLocalDateKey('2028-02-29'), true);
  assert.equal(isReviewDue('2026-99-99', '2027-01-01'), false);
  assert.equal(dayAfterLocalDateKey('2026-13-01'), null);
});
