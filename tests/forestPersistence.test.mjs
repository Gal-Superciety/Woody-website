import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cacheForestDeviceProgress, EMPTY_FOREST_PROGRESS, enqueueForestRun, flushForestRuns, importUnclaimedForestLegacy,
  readForestDeviceProgress, readPendingRuns, readUnclaimedForestLegacy, restoreForestDeviceProgress, FOREST_PENDING_RUNS_KEY,
} from '../app/lib/forestPersistence.mjs';

function storage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('finished game remains queued when network is unavailable', async () => {
  const saved = storage();
  const run = { id: 'one', wallet: 'wallet1', level: 1 };
  enqueueForestRun(saved, run);
  enqueueForestRun(saved, run);
  assert.equal(readPendingRuns(saved).length, 1);
  await assert.rejects(flushForestRuns(saved, 'wallet1', async () => { throw new Error('offline'); }));
  assert.equal(readPendingRuns(saved).length, 1);
});

test('acknowledged game is removed after successful backend response', async () => {
  const saved = storage();
  enqueueForestRun(saved, { id: 'one', wallet: 'wallet1' });
  enqueueForestRun(saved, { id: 'two', wallet: 'wallet2' });
  const progress = await flushForestRuns(saved, 'wallet1', async (url, request) => {
    assert.equal(url, '/api/forest/progress');
    assert.equal(JSON.parse(request.body).action, 'run');
    return { ok: true, json: async () => ({ ok: true, progress: { best_score: 120 } }) };
  });
  assert.equal(progress.best_score, 120);
  assert.deepEqual(readPendingRuns(saved).map(row => row.id), ['two']);
  assert.equal(typeof saved.getItem(FOREST_PENDING_RUNS_KEY), 'string');
});

test('wallet switch never copies one profile cache into a second profile or legacy storage', () => {
  const device = storage();
  cacheForestDeviceProgress(device, 'wallet-a', { best_score: 140, unlocked_level: 2, best_times: {1: 50}, boss_wins: 0 });
  assert.equal(readForestDeviceProgress(device, 'wallet-a').best_score, 140);
  assert.deepEqual(readForestDeviceProgress(device, 'wallet-b'), EMPTY_FOREST_PROGRESS);
  assert.equal(readUnclaimedForestLegacy(device, 'wallet-b'), null);
  assert.equal(device.getItem('woody-adventure-best-v1'), null);
});

test('same wallet restores finished game from server on a fresh device without importing local records', async () => {
  const firstDevice = storage();
  const secondDevice = storage();
  const database = new Map();
  enqueueForestRun(firstDevice, { id: 'one', wallet: 'wallet-a', level: 1, score: 270, completed: true });
  const fetcher = async (url, request) => {
    if (request.method === 'POST') {
      const run = JSON.parse(request.body);
      assert.equal(run.action, 'run');
      database.set(run.wallet, { best_score: run.score, unlocked_level: 2, best_times: {1: 35}, boss_wins: 0 });
      return { ok: true, json: async () => ({ ok: true, progress: database.get(run.wallet) }) };
    }
    const wallet = new URL(url, 'https://local.test').searchParams.get('wallet');
    return { ok: true, json: async () => ({ progress: database.get(wallet) || EMPTY_FOREST_PROGRESS }) };
  };
  await flushForestRuns(firstDevice, 'wallet-a', fetcher);
  assert.deepEqual(await restoreForestDeviceProgress(secondDevice, 'wallet-a', fetcher), {
    progress: { best_score: 270, unlocked_level: 2, best_times: {1: 35}, boss_wins: 0 },
    pending: false,
  });
  assert.deepEqual(await restoreForestDeviceProgress(secondDevice, 'wallet-b', fetcher), {
    progress: EMPTY_FOREST_PROGRESS, pending: false,
  });
  assert.equal(database.size, 1);
});

test('legacy migration is explicit, reserved across ambiguous failures, and retryable only by the same wallet', async () => {
  const device = storage();
  device.setItem('woody-adventure-best-v1', '120');
  device.setItem('woody-adventure-records-v1', '{"times":{"1":42,"x":10},"bossWins":1}');
  assert.equal(readUnclaimedForestLegacy(device, 'wallet-a').best_score, 120);
  assert.equal(readUnclaimedForestLegacy(device, 'wallet-b').best_score, 120);
  await assert.rejects(importUnclaimedForestLegacy(device, 'wallet-a', async () => { throw Error('reconnect'); }));
  assert.equal(readUnclaimedForestLegacy(device, 'wallet-b'), null);
  const imported = await importUnclaimedForestLegacy(device, 'wallet-a', async (_url, req) => {
    assert.deepEqual(JSON.parse(req.body), {
      action: 'import', wallet: 'wallet-a', bestScore: 120, unlockedLevel: 1, bestTimes: {'1': 42}, bossWins: 1,
    });
    return { ok: true, json: async () => ({ ok: true, progress: { best_score: 120, unlocked_level: 1, best_times: {'1': 42}, boss_wins: 1 } }) };
  });
  assert.equal(imported.best_score, 120);
  assert.equal(readUnclaimedForestLegacy(device, 'wallet-a'), null);
  assert.equal(readUnclaimedForestLegacy(device, 'wallet-b'), null);
  assert.equal(device.getItem('woody-adventure-best-v1'), '120');
});

test('successful cloud read is cached even when sending an offline run fails', async () => {
  const device = storage();
  enqueueForestRun(device, { id: 'one', wallet: 'wallet-a' });
  const result = await restoreForestDeviceProgress(device, 'wallet-a', async (_url, request) => {
    if (request.method === 'POST') return { ok:false, status: 503 };
    return { ok:true, json:async () => ({ progress: { best_score: 250 } }) };
  });
  assert.equal(result.pending, true);
  assert.equal(result.progress.best_score, 250);
  assert.equal(readForestDeviceProgress(device, 'wallet-a').best_score, 250);
  assert.equal(readPendingRuns(device).length, 1);
});

test('wallet cache preserves all five chapter records and safely upgrades an older chapter-3 clear', () => {
  const device = storage();
  cacheForestDeviceProgress(device, 'wallet-a', {
    best_score: 140, unlocked_level: 3, best_times: { 3: 80 }, boss_wins: 2,
  });
  assert.equal(readForestDeviceProgress(device, 'wallet-a').unlocked_level, 4);
  cacheForestDeviceProgress(device, 'wallet-a', {
    best_score: 250, unlocked_level: 5, best_times: { 3: 90, 4: 120, 5: 160, 6: 5 }, boss_wins: 2,
  });
  assert.deepEqual(readForestDeviceProgress(device, 'wallet-a'), {
    best_score: 250, unlocked_level: 5, best_times: { 3: 80, 4: 120, 5: 160 }, boss_wins: 2,
  });
  assert.deepEqual(readForestDeviceProgress(device, 'wallet-b'), EMPTY_FOREST_PROGRESS);
});
