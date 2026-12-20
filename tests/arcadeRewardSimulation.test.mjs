import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateRankedRewards, createClaimRehearsal } from '../scripts/arcade/reward-simulation.mjs';

const options = { roundId: 'practice', startsAt: 100, endsAt: 200, budget: '101', awards: [5000, 3000, 2000] };
const run = (id, playerId, fields = {}) => ({
  id, playerId, roundId: 'practice', review: 'accepted', mode: 'ranked-finished', score: 100,
  durationMs: 2000, finishedAt: 120, ...fields,
});

test('accepts only reviewed finished runs in-window, rejects duplicate IDs and keeps the best run per player', () => {
  const data = simulateRankedRewards({ ...options, runs: [
    run('b', 'beta', { score: 99 }),
    run('outside', 'outside', { finishedAt: 200, score: 500 }),
    run('unreviewed', 'unreviewed', { review: 'pending', score: 500 }),
    run('demo', 'demo', { mode: 'demo', score: 500 }),
    run('duplicate', 'dup1', { score: 500 }),
    run('duplicate', 'dup2', { score: 499 }),
    run('slow', 'alpha', { durationMs: 3000 }),
    run('a', 'alpha', { durationMs: 2000 }),
    run('o', 'outsider', { roundId: 'wrong', score: 500 }),
  ]});
  assert.deepEqual(data.allocations.map(({ playerId, runId, units }) => [playerId, runId, units]),
    [['alpha', 'a', '50'], ['beta', 'b', '30']]);
  assert.equal(data.unallocatedUnits, '21');
});

test('ties are deterministic and the simulation cannot exceed the fixed budget', () => {
  const a = run('a', 'one');
  const b = run('b', 'two');
  assert.deepEqual(simulateRankedRewards({ ...options, runs: [a, b] }),
    simulateRankedRewards({ ...options, runs: [b, a] }));
  assert.throws(() => simulateRankedRewards({ ...options, awards: [9999, 2], runs: [] }), /budget/);
  const large = simulateRankedRewards({ ...options, budget: '900719925474099300001', awards: [10_000], runs: [a] });
  assert.equal(large.allocations[0].units, '900719925474099300001');
  assert.equal(large.unallocatedUnits, '0');
});

test('a prize rehearsal issues one receipt, a repeated claim sees the same receipt', () => {
  const claim = createClaimRehearsal(simulateRankedRewards({ ...options, runs: [run('a', 'one')] }));
  const first = claim('one');
  const repeated = claim('one');
  assert.equal(first.status, 'simulated');
  assert.equal(first.receipt.units, '50');
  assert.equal(first.receipt.simulated, true);
  assert.equal(repeated.status, 'already-simulated');
  assert.equal(repeated.receipt, first.receipt);
  assert.equal(claim('outsider').status, 'not-eligible');
});
