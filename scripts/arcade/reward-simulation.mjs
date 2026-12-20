/**
 * Offline rehearsal only. No imports from the game client, no API or database,
 * no wallet, no token transfers. The supplied review flags are test fixtures,
 * not evidence of real score verification.
 */
const isInt = value => Number.isSafeInteger(value);
const label = value => typeof value === 'string' && /^[A-Za-z0-9:_-]{1,128}$/.test(value);
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const order = (a, b) => cmp(b.score, a.score) || cmp(a.durationMs, b.durationMs)
  || cmp(a.finishedAt, b.finishedAt) || cmp(a.id, b.id);

export function simulateRankedRewards({ roundId, startsAt, endsAt, budget, awards, runs }) {
  if (!label(roundId) || !isInt(startsAt) || !isInt(endsAt) || startsAt >= endsAt
      || typeof budget !== 'string' || !/^\d{1,40}$/.test(budget) || !Array.isArray(awards)
      || !awards.length || awards.length > 10 || !Array.isArray(runs)) {
    throw new Error('Invalid simulation configuration');
  }
  if (awards.some(p => !isInt(p) || p <= 0 || p > 10_000)
      || awards.reduce((total, p) => total + p, 0) > 10_000) {
    throw new Error('Prize shares exceed the simulation budget');
  }

  // Reject duplicates instead of allowing an arbitrary modified run to win.
  const counts = new Map();
  for (const run of runs) {
    if (label(run?.id)) counts.set(run.id, (counts.get(run.id) || 0) + 1);
  }
  const eligible = runs.filter(r => label(r?.id) && counts.get(r.id) === 1
    && label(r.playerId) && r.roundId === roundId && r.review === 'accepted'
    && r.mode === 'ranked-finished' && isInt(r.score) && r.score >= 0
    && isInt(r.durationMs) && r.durationMs > 0
    && isInt(r.finishedAt) && r.finishedAt >= startsAt && r.finishedAt < endsAt)
    .sort(order);
  const seen = new Set();
  const winners = eligible.filter(r => {
    if (seen.has(r.playerId)) return false;
    seen.add(r.playerId);
    return true;
  }).slice(0, awards.length);
  const total = BigInt(budget);
  const allocations = winners.map((run, i) => ({
    rank: i + 1,
    playerId: run.playerId,
    runId: run.id,
    units: (total * BigInt(awards[i]) / 10_000n).toString(),
  }));
  const issued = allocations.reduce((sum, a) => sum + BigInt(a.units), 0n);
  return { roundId, allocations, unallocatedUnits: (total - issued).toString() };
}

export function createClaimRehearsal(simulation) {
  const allocations = new Map(simulation.allocations.map(a => [a.playerId, a.units]));
  const log = new Map();
  return playerId => {
    const units = allocations.get(playerId);
    if (!units || units === '0') return { status: 'not-eligible' };
    if (log.has(playerId)) return { status: 'already-simulated', receipt: log.get(playerId) };
    const receipt = Object.freeze({ roundId: simulation.roundId, playerId, units, simulated: true });
    log.set(playerId, receipt);
    return { status: 'simulated', receipt };
  };
}
