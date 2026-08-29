import assert from 'node:assert/strict';
import test from 'node:test';

import {
  dayAfterLocalDateKey,
  evaluateReopen,
  formatLocalDate,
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
    /实质性变化/,
  );
  assert.match(
    validateReopenAnswers({ ...lowRiskAnswers, newDecision: '\n' }) ?? '',
    /具体决定/,
  );
  assert.equal(validateReopenAnswers(lowRiskAnswers), null);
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
  assert.match(formatLocalDate('2027-01-01'), /2027/);
  assert.equal(dayAfterLocalDateKey('2026-12-31'), '2027-01-01');
});

void test('date keys reject impossible calendar dates', () => {
  assert.equal(isValidLocalDateKey('2026-02-29'), false);
  assert.equal(isValidLocalDateKey('2028-02-29'), true);
  assert.equal(isReviewDue('2026-99-99', '2027-01-01'), false);
  assert.equal(dayAfterLocalDateKey('2026-13-01'), null);
});
