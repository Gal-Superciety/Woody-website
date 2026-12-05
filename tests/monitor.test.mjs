import test from 'node:test';
import assert from 'node:assert/strict';
import { feedView, isFresh, readablePools, snapshotTimestamp } from '../app/lib/monitor.js';

const now = 1_800_000_000_000;
const t = now / 1000;
const payload = { updatedAt: t - 30, price: { usd: 0.00005 } };

test('feed freshness rejects stale, missing, unavailable and future timestamps', () => {
  assert.equal(isFresh(payload, now), true);
  assert.equal(isFresh({ updatedAt: t - 120 }, now), true);
  assert.equal(isFresh({ updatedAt: t - 120.01 }, now), false);
  assert.equal(isFresh({ updatedAt: t + 60 }, now), true);
  assert.equal(isFresh({ updatedAt: t + 60.01 }, now), false);
  assert.equal(isFresh({ ...payload, freshness: { stale: true } }, now), false);
  assert.equal(isFresh({ ...payload, available: false }, now), false);
  assert.equal(snapshotTimestamp('', now), null);
  assert.equal(snapshotTimestamp(-1, now), null);
});

test('feed retains last good values with their own time but never exposes them as live', () => {
  assert.deepEqual(feedView(payload, 'live', payload.updatedAt, now), {
    data: payload, lastSnapshot: null, status: 'live', live: true, updatedAt: payload.updatedAt,
  });
  for (const status of ['stale', 'unavailable']) {
    assert.deepEqual(feedView(payload, status, t, now), {
      data: null, lastSnapshot: payload, status, live: false, updatedAt: payload.updatedAt,
    });
  }
  assert.equal(feedView(payload, 'live', payload.updatedAt, now + 91_000).status, 'stale');
  assert.deepEqual(feedView(null, 'stale', payload.updatedAt, now), {
    data: null, lastSnapshot: null, status: 'stale', live: false, updatedAt: payload.updatedAt,
  });
  assert.equal(feedView(payload, 'live', payload.updatedAt, now + 91_000).data, null);
  assert.equal(feedView(payload, 'live', payload.updatedAt, now + 91_000).live, false);
});

test('shared OneDex router does not hide distinct WOODY pool rows', () => {
  const base = { dex: 'OneDex', address: 'erd1router', woodyReserve: 123, quoteReserve: 456 };
  const bober = { ...base, pair: 'WOODY/BOBER' };
  const one = { ...base, pair: 'WOODY/ONE' };
  const egld = { ...base, pair: 'WOODY/WEGLD' };
  const x = { ...egld, dex: 'xExchange', address: 'erd1pool' };
  const duplicate = { ...bober, dex: 'onedex', pair: 'woody/bober' };
  const inaccessible = { ...base, pair: 'WOODY/OTHER', status: 'unavailable' };
  assert.deepEqual(readablePools({ liquidity: { pools: [bober, one, egld, x, duplicate, inaccessible] } }), [bober, one, egld, x]);
});
