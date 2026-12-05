import test from 'node:test';
import assert from 'node:assert/strict';
import { getForestWeek } from '../app/lib/forestWeekly.mjs';

test('challenge stays fixed for the full UTC week then rotates at Monday 00:00 UTC', () => {
  const before = getForestWeek(new Date('2026-12-13T23:59:59.999Z'));
  const after = getForestWeek(new Date('2026-12-14T00:00:00.000Z'));
  assert.equal(before.start, '2026-12-07T00:00:00.000Z');
  assert.equal(before.end, after.start);
  assert.equal(after.end, '2026-12-21T00:00:00.000Z');
  assert.notEqual(before.challenge.title, after.challenge.title);
  assert.deepEqual(getForestWeek(new Date('2026-12-09T12:00:00.000Z')), before);
});

test('weeks before the rotation epoch still have a challenge', () => {
  const week = getForestWeek(new Date('2026-12-03T19:00:00Z'));
  assert.equal(week.start, '2026-11-30T00:00:00.000Z');
  assert.ok(week.challenge.title);
});
