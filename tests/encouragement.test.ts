import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DAILY_ENCOURAGEMENT_RECORDS,
  DAILY_ENCOURAGEMENTS,
  encouragementForDate,
} from '../lib/encouragement.ts';

void test('encouragement library contains 100 distinct, concise messages', () => {
  assert.equal(DAILY_ENCOURAGEMENT_RECORDS.length, 100);
  assert.equal(DAILY_ENCOURAGEMENTS.length, 100);
  assert.equal(
    new Set(DAILY_ENCOURAGEMENT_RECORDS.map((message) => message.zh)).size,
    100,
  );
  assert.equal(
    new Set(DAILY_ENCOURAGEMENT_RECORDS.map((message) => message.en)).size,
    100,
  );
  assert.deepEqual(
    DAILY_ENCOURAGEMENTS,
    DAILY_ENCOURAGEMENT_RECORDS.map((message) => message.en),
  );

  for (const message of DAILY_ENCOURAGEMENT_RECORDS) {
    assert.equal(message.zh, message.zh.trim());
    assert.ok(Array.from(message.zh).length >= 8);
    assert.ok(Array.from(message.zh).length <= 30);

    assert.equal(message.en, message.en.trim());
    const englishWords = message.en.match(/[A-Za-z]+(?:[’'-][A-Za-z]+)*/g);
    assert.ok(englishWords);
    assert.ok(englishWords.length >= 6);
    assert.ok(englishWords.length <= 16);
  }
});

void test('encouragements avoid diagnostic, coercive, and guaranteed language', () => {
  const forbidden =
    /抑郁|焦虑症|不正常|治愈|康复|振作|必须|应该|别矫情|别想太多|一切都会好|一定会好|只要相信|为了家人|只有我懂你|永远陪着你/;

  const forbiddenEnglish =
    /depress(?:ed|ion)?|anxiety disorder|abnormal|cure|healing|must|should|everything will be fine|guaranteed to get better|just believe/i;

  for (const message of DAILY_ENCOURAGEMENT_RECORDS) {
    assert.doesNotMatch(message.zh, forbidden);
    assert.doesNotMatch(message.en, forbiddenEnglish);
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

void test('English is the default locale', () => {
  const date = new Date(2026, 3, 12, 12);

  assert.equal(encouragementForDate(date), encouragementForDate(date, 'en'));
});

void test('the same day selects one bilingual record before choosing a locale', () => {
  const start = new Date(2026, 0, 1, 12);

  for (let offset = 0; offset < 100; offset += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + offset);
    const english = encouragementForDate(date, 'en');
    const chinese = encouragementForDate(date, 'zh-CN');
    const selected = DAILY_ENCOURAGEMENT_RECORDS.find(
      (message) => message.en === english,
    );

    assert.ok(selected);
    assert.equal(selected.zh, chinese);
  }
});

void test('a message stays fixed throughout the same local calendar day', () => {
  const morning = new Date(2026, 7, 29, 0, 1);
  const evening = new Date(2026, 7, 29, 23, 59);

  assert.equal(encouragementForDate(morning), encouragementForDate(evening));
  assert.equal(
    encouragementForDate(morning, 'zh-CN'),
    encouragementForDate(evening, 'zh-CN'),
  );
});
