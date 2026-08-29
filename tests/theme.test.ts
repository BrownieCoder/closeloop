import assert from 'node:assert/strict';
import test from 'node:test';

import { isThemeMode, nextThemeMode, resolveThemeMode } from '../lib/theme.ts';

void test('system mode resolves to the current operating-system appearance', () => {
  assert.equal(resolveThemeMode('system', true), 'dark');
  assert.equal(resolveThemeMode('system', false), 'light');
  assert.equal(resolveThemeMode('light', true), 'light');
  assert.equal(resolveThemeMode('dark', false), 'dark');
});

void test('appearance choices validate and cycle predictably', () => {
  assert.equal(isThemeMode('system'), true);
  assert.equal(isThemeMode('sepia'), false);
  assert.equal(nextThemeMode('system'), 'light');
  assert.equal(nextThemeMode('light'), 'dark');
  assert.equal(nextThemeMode('dark'), 'system');
});
