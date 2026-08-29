import assert from 'node:assert/strict';
import test from 'node:test';

import {
  apiErrorCodes,
  apiErrorMessage,
  apiErrorMessageKey,
  createTranslator,
  defaultLocale,
  enMessages,
  formatLoopCount,
  formatReopenCount,
  formatStepCount,
  isApiErrorCode,
  messageCatalogs,
  normalizeLocale,
} from '../lib/i18n/index.ts';

void test('English is the default and locale normalization is deterministic', () => {
  assert.equal(defaultLocale, 'en');
  assert.equal(normalizeLocale(undefined), 'en');
  assert.equal(normalizeLocale('en-US'), 'en');
  assert.equal(normalizeLocale('zh_Hans'), 'zh-CN');
  assert.equal(normalizeLocale('fr-FR'), 'en');
});

void test('all locale catalogs contain exactly the English key set', () => {
  const expected = Object.keys(enMessages).sort();
  for (const catalog of Object.values(messageCatalogs)) {
    assert.deepEqual(Object.keys(catalog).sort(), expected);
  }
});

void test('translator interpolates parameters and preserves missing parameters', () => {
  const en = createTranslator('en');
  const zh = createTranslator('zh-CN');
  assert.equal(
    en('loop.closedAt', { date: 'Aug 29, 2026' }),
    'Closed Aug 29, 2026',
  );
  assert.equal(
    zh('loop.closedAt', { date: '2026年8月29日' }),
    '关闭于 2026年8月29日',
  );
  assert.equal(en('loop.closedAt'), 'Closed {date}');
});

void test('counts use locale-aware numbers and English plurals', () => {
  assert.equal(formatLoopCount(0), '0 loops');
  assert.equal(formatLoopCount(1), '1 loop');
  assert.equal(formatLoopCount(2), '2 loops');
  assert.equal(formatLoopCount(2, 'zh-CN'), '2 个问题');
  assert.equal(formatReopenCount(1), 'This loop has been reopened once.');
  assert.equal(formatReopenCount(2), 'This loop has been reopened 2 times.');
  assert.equal(formatReopenCount(2, 'zh-CN'), '这个问题已经重新打开 2 次。');
  assert.equal(formatStepCount(2, 5), 'Step 2 of 5');
  assert.equal(formatStepCount(2, 5, 'zh-CN'), '第 2 步，共 5 步');
});

void test('every API error code has localized copy and unknown codes are safe', () => {
  for (const code of apiErrorCodes) {
    assert.equal(isApiErrorCode(code), true);
    assert.doesNotMatch(apiErrorMessage('en', code), /[\u3400-\u9fff]/u);
    assert.notEqual(apiErrorMessage('zh-CN', code), '');
  }
  assert.equal(isApiErrorCode('NOT_A_REAL_CODE'), false);
  assert.equal(
    apiErrorMessageKey('NOT_A_REAL_CODE'),
    'error.api.INTERNAL_ERROR',
  );
  assert.equal(
    apiErrorMessage('en', 'NOT_A_REAL_CODE'),
    'Something went wrong. Please try again.',
  );
});
