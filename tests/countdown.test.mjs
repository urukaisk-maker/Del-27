import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getCountdownParts } from '../js/utils.js';

const TARGET = Date.UTC(2027, 0, 1, 0, 0, 0);

test('cuenta atrás a un año exacto', () => {
  const now = Date.UTC(2026, 0, 1, 0, 0, 0);
  const result = getCountdownParts(TARGET, now);
  assert.equal(result.days, 365);
  assert.equal(result.hours, 0);
  assert.equal(result.minutes, 0);
  assert.equal(result.seconds, 0);
  assert.equal(result.finished, false);
});

test('calcula un futuro lejano en días, horas, minutos y segundos', () => {
  const offset = ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000;
  assert.deepEqual(
    { ...getCountdownParts(TARGET, TARGET - offset), remainingMs: undefined },
    {
      finished: false,
      remainingMs: undefined,
      totalSeconds: offset / 1000,
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5
    }
  );
});

test('cuenta atrás en el último minuto', () => {
  const now = Date.UTC(2026, 11, 31, 23, 59, 30);
  const result = getCountdownParts(TARGET, now);
  assert.equal(result.days, 0);
  assert.equal(result.hours, 0);
  assert.equal(result.minutes, 0);
  assert.equal(result.seconds, 30);
});

test('mantiene los ceros en un futuro muy cercano sin marcarlo como acabado', () => {
  const result = getCountdownParts(TARGET, TARGET - 999);
  assert.equal(result.finished, false);
  assert.equal(result.remainingMs, 999);
  assert.equal(result.totalSeconds, 0);
  assert.equal(result.days, 0);
});

test('cuenta atrás en el pasado devuelve ceros y finished=true', () => {
  for (const now of [TARGET, TARGET + 1, TARGET + 86_400_000]) {
    const result = getCountdownParts(TARGET, now);
    assert.equal(result.finished, true);
    assert.equal(result.totalSeconds, 0);
    assert.equal(result.days, 0);
    assert.equal(result.hours, 0);
    assert.equal(result.minutes, 0);
    assert.equal(result.seconds, 0);
  }
});

test('cruza el cambio de año segundo a segundo', () => {
  const beforeMidnight = Date.UTC(2026, 11, 31, 23, 59, 59);
  assert.equal(getCountdownParts(TARGET, beforeMidnight).seconds, 1);
  assert.equal(getCountdownParts(TARGET, beforeMidnight + 1000).finished, true);
});

test('ignora fechas no finitas sin romper la cuenta', () => {
  const result = getCountdownParts(Number.NaN, TARGET);
  assert.equal(result.finished, false);
  assert.equal(result.totalSeconds, 0);
  assert.equal(result.days, 0);
});
