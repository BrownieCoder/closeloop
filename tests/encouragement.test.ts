import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DAILY_ENCOURAGEMENTS,
  encouragementForDate,
} from '../lib/encouragement.ts';

void test('encouragement library contains 100 distinct, concise messages', () => {
  assert.equal(DAILY_ENCOURAGEMENTS.length, 100);
  assert.equal(new Set(DAILY_ENCOURAGEMENTS).size, 100);

  for (const message of DAILY_ENCOURAGEMENTS) {
    assert.equal(message, message.trim());
    assert.ok(Array.from(message).length >= 8);
    assert.ok(Array.from(message).length <= 30);
  }
});

void test('encouragements avoid diagnostic, coercive, and guaranteed language', () => {
  const forbidden =
    /抑郁|焦虑症|不正常|治愈|康复|振作|必须|应该|别矫情|别想太多|一切都会好|一定会好|只要相信|为了家人|只有我懂你|永远陪着你/;

  for (const message of DAILY_ENCOURAGEMENTS) {
    assert.doesNotMatch(message, forbidden);
  }
});

void test('daily rotation is stable and visits every message before repeating', () => {
  const start = new Date(2026, 0, 1, 12);
  const messages = Array.from({ length: 100 }, (_, offset) => {
    const date = new Date(start);
    date.setDate(start.getDate() + offset);
    return encouragementForDate(date);
  });
  const repeatedDate = new Date(start);
  repeatedDate.setDate(start.getDate() + 100);

  assert.equal(new Set(messages).size, 100);
  assert.equal(encouragementForDate(start), encouragementForDate(start));
  assert.equal(encouragementForDate(repeatedDate), messages[0]);
});

void test('a message stays fixed throughout the same local calendar day', () => {
  const morning = new Date(2026, 7, 29, 0, 1);
  const evening = new Date(2026, 7, 29, 23, 59);

  assert.equal(encouragementForDate(morning), encouragementForDate(evening));
});
