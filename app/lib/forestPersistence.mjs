import { FOREST_CHAPTERS, forestUnlockedChapter } from './forestCampaignLimits.mjs';

export const FOREST_PENDING_RUNS_KEY = 'woody-forest-pending-runs-v1';

export function readPendingRuns(storage) {
  try {
    const rows = JSON.parse(storage.getItem(FOREST_PENDING_RUNS_KEY) || '[]');
    return Array.isArray(rows) ? rows.filter(row => row && typeof row.id === 'string').slice(-30) : [];
  } catch {
    return [];
  }
}

export function enqueueForestRun(storage, run) {
  const pending = readPendingRuns(storage);
  if (!pending.some(item => item.id === run.id)) pending.push(run);
  storage.setItem(FOREST_PENDING_RUNS_KEY, JSON.stringify(pending.slice(-30)));
}

// Keep unsent games on this device until the server acknowledges their UUID.
// Same UUID is idempotent server-side, so network retries never award duplicates.
export async function flushForestRuns(storage, wallet, fetcher = fetch) {
  let latestProgress = null;
  for (const run of readPendingRuns(storage).filter(row => row.wallet === wallet)) {
    const response = await fetcher('/api/forest/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ ...run, action: 'run' }),
    });
    if (!response.ok) throw new Error('save_failed_' + response.status);
    const body = await response.json();
    if (!body.ok) throw new Error('save_unconfirmed');
    const remaining = readPendingRuns(storage).filter(row => row.id !== run.id);
    storage.setItem(FOREST_PENDING_RUNS_KEY, JSON.stringify(remaining));
    if (body.progress) latestProgress = body.progress;
  }
  return latestProgress;
}

export const EMPTY_FOREST_PROGRESS = Object.freeze({
  best_score: 0, unlocked_level: 1, best_times: Object.freeze({}), boss_wins: 0,
});
const LEGACY_OWNER_KEY = 'woody-forest-legacy-owner-v1';

function boundedInteger(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, Math.round(Number(value) || 0)));
}

export function mergeForestRecords(previous = EMPTY_FOREST_PROGRESS, incoming = EMPTY_FOREST_PROGRESS) {
  const best_times = {};
  for (const level of FOREST_CHAPTERS) {
    const times = [previous.best_times?.[level], incoming.best_times?.[level]].map(Number)
      .filter(time => Number.isInteger(time) && time >= 1 && time <= 7200);
    if (times.length) best_times[level] = Math.min(...times);
  }
  return {
    best_score: boundedInteger(Math.max(Number(previous.best_score) || 0, Number(incoming.best_score) || 0), 0, 100000),
    unlocked_level: forestUnlockedChapter(Math.max(forestUnlockedChapter(previous.unlocked_level, previous.best_times), forestUnlockedChapter(incoming.unlocked_level, incoming.best_times)), best_times),
    best_times,
    boss_wins: boundedInteger(Math.max(Number(previous.boss_wins) || 0, Number(incoming.boss_wins) || 0), 0, 100000),
  };
}

function progressStorageKey(wallet) {
  return 'woody-forest-progress-v2:' + wallet;
}

export function readForestDeviceProgress(storage, wallet) {
  if (!wallet) return EMPTY_FOREST_PROGRESS;
  try {
    return mergeForestRecords(EMPTY_FOREST_PROGRESS, JSON.parse(storage.getItem(progressStorageKey(wallet)) || '{}') || {});
  } catch {
    return EMPTY_FOREST_PROGRESS;
  }
}

export function cacheForestDeviceProgress(storage, wallet, incoming) {
  const merged = mergeForestRecords(readForestDeviceProgress(storage, wallet), incoming);
  if (wallet) {
    try { storage.setItem(progressStorageKey(wallet), JSON.stringify(merged)); } catch {}
  }
  return merged;
}

// Old keys have no wallet ownership information. Never import automatically,
// and never allow the same browser copy to migrate to a second wallet.
export function readUnclaimedForestLegacy(storage, wallet) {
  if (!wallet) return null;
  try {
    const existing = storage.getItem(LEGACY_OWNER_KEY);
    if (existing && existing !== 'pending:' + wallet) return null;
    const records = JSON.parse(storage.getItem('woody-adventure-records-v1') || '{}') || {};
    const progress = mergeForestRecords(EMPTY_FOREST_PROGRESS, {
      best_score: storage.getItem('woody-adventure-best-v1'),
      unlocked_level: storage.getItem('woody-adventure-unlocked-v1'),
      boss_wins: records.bossWins,
      best_times: records.times,
    });
    return progress.best_score > 0 || progress.unlocked_level > 1 || progress.boss_wins > 0 ||
      Object.keys(progress.best_times).length ? progress : null;
  } catch {
    return null;
  }
}

export async function importUnclaimedForestLegacy(storage, wallet, fetcher = fetch) {
  const legacy = readUnclaimedForestLegacy(storage, wallet);
  if (!legacy) return null;
  // Reserve for this wallet before sending. If the network drops after the
  // server accepted the request, retry only for the same wallet (idempotent).
  storage.setItem(LEGACY_OWNER_KEY, 'pending:' + wallet);
  const response = await fetcher('/api/forest/progress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      action: 'import', wallet, bestScore: legacy.best_score,
      unlockedLevel: legacy.unlocked_level, bestTimes: legacy.best_times, bossWins: legacy.boss_wins,
    }),
  });
  const result = await response.json();
  if (!response.ok || !result.ok || !result.progress) throw new Error('legacy_import_failed');
  storage.setItem(LEGACY_OWNER_KEY, 'imported:' + wallet);
  return cacheForestDeviceProgress(storage, wallet, result.progress);
}

export async function restoreForestDeviceProgress(storage, wallet, fetcher = fetch) {
  const response = await fetcher('/api/forest/progress?wallet=' + encodeURIComponent(wallet), { cache: 'no-store' });
  if (!response.ok) throw new Error('progress_unavailable');
  const data = await response.json();
  const cloudProgress = cacheForestDeviceProgress(storage, wallet, data.progress);
  // A queued retry can fail after a successful read. Keep cloud progress
  // available on this device independently of the queue outcome.
  try {
    const acknowledged = await flushForestRuns(storage, wallet, fetcher);
    return { progress: cacheForestDeviceProgress(storage, wallet, acknowledged || cloudProgress), pending: false };
  } catch {
    return { progress: cloudProgress, pending: true };
  }
}
