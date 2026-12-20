import test from 'node:test';
import assert from 'node:assert/strict';
import { formatElapsedTime, runDurationMs } from '../app/forest-adventure/runTime.mjs';

test('run recap preserves millisecond resolution instead of rounding up to the next second', () => {
  assert.equal(formatElapsedTime(58.2534), '0:58.253');
  assert.equal(runDurationMs(58.2534), 58_253);
  assert.equal(formatElapsedTime(59.9998), '1:00.000');
  assert.equal(formatElapsedTime(60.004), '1:00.004');
});

test('run submission keeps existing storage bounds', () => {
  assert.equal(runDurationMs(.12), 1_000);
  assert.equal(runDurationMs(7200.020), 7_200_000);
});
