export const numberValue = (value) => value === null || value === undefined || value === '' || typeof value === 'boolean' ? null : Number.isFinite(Number(value)) ? Number(value) : null;
export function usd(value) {
  const n = numberValue(value);
  if (n === null) return '—';
  if (n > 0 && n < 0.00000001) return `$${n.toExponential(2)}`;
  if (n > 0 && n < 0.01) return `$${n.toFixed(8).replace(/0+$/, '').replace(/\.$/, '')}`;
  return `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}
export const plain = (value) => numberValue(value) === null ? '—' : Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const MAX_SNAPSHOT_AGE_SECONDS = 120;

export function snapshotTimestamp(value, now = Date.now()) {
  const timestamp = numberValue(value);
  return timestamp > 0 && timestamp * 1000 <= now + 60_000 ? timestamp : null;
}

export function isFresh(data, now = Date.now()) {
  const timestamp = snapshotTimestamp(data?.updatedAt, now);
  if (!timestamp || data?.available === false || data?.freshness?.stale === true) return false;
  const age = now / 1000 - timestamp;
  return age <= MAX_SNAPSHOT_AGE_SECONDS;
}
export function poolKey(pool) {
  const dex = pool?.dex?.trim().toLowerCase();
  const pair = pool?.pair?.trim().toUpperCase();
  return dex && pair ? `${dex}:${pair}` : pool?.address;
}

export function feedView(lastSnapshot, outcome, lastReportedAt, now = Date.now()) {
  const updatedAt = snapshotTimestamp(lastSnapshot?.updatedAt, now) ?? snapshotTimestamp(lastReportedAt, now);
  if (outcome === 'live' && isFresh(lastSnapshot, now)) {
    return { data: lastSnapshot, lastSnapshot: null, status: 'live', live: true, updatedAt };
  }
  const status = outcome === 'live' ? 'stale' : outcome;
  return { data: null, lastSnapshot, status, live: false, updatedAt };
}

export function readablePools(data) {
  const seen = new Set();
  return (Array.isArray(data?.liquidity?.pools) ? data.liquidity.pools : []).filter(pool => {
    if (pool?.status === 'unavailable' || !(numberValue(pool?.woodyReserve) > 0) || !(numberValue(pool?.quoteReserve) > 0)) return false;
    const key = poolKey(pool);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
