import { poolTokenEvidence } from './proofTokenKind.mjs';
export const WOODY = 'WOODY-5f9d9c';
export const DEAD = 'erd1' + 'dead'.repeat(12) + 'deaqtv0gag';
const ROUTER = 'erd1qqqqqqqqqqqqqpgqqz6vp9y50ep867vnr296mqf3dduh6guvmvlsu3sujc';
export const POOLS = [
  ['OneDex', 'WEGLD-bd4d79', 'WOODYWEGLD-9832b2', ROUTER, 559],
  ['OneDex', 'BOBER-9eb764', 'WOODYBOBER-1a1703', ROUTER, 952],
  ['OneDex', 'ONE-f9954f', 'WOODYONE-826f23', ROUTER, 1019],
  ['xExchange', 'USDC-c76f1f', 'WOODYUSDC-56b519', 'erd1qqqqqqqqqqqqqpgqjhy8hut0d9rzwqlz37e5nsmlj2rch6vd2jpss7a69j'],
  ['xExchange', 'WEGLD-bd4d79', 'WOODYWEGLD-5c3558', 'erd1qqqqqqqqqqqqqpgqvmgnk26tfvz6sj5yasw7p6yfvqpv628d2jpsnvmeaz'],
  ['xExchange', 'MEX-455c57', 'WOODYMEX-12e1aa', 'erd1qqqqqqqqqqqqqpgqzqtfej5s9hp7cg0ardy6mt3fvz4jrdsa2jpsdg959f'],
].map(([dex, quote, lp, address, pairId]) => ({ dex, quote, lp, address, pairId: pairId ?? null }));
const API = 'https://api.multiversx.com';
const GATEWAY = 'https://gateway.multiversx.com';
const DEX = 'https://api.dexscreener.com';
const ADDRESS = /^erd1[0-9a-z]{58}$/;
const HASH = /^[a-f0-9]{64}$/;
export function tokenId(value) {
  const match = typeof value === 'string' && value.trim().match(/^([a-z0-9]{3,20})-([a-f0-9]{6})$/i);
  return match ? match[1].toUpperCase() + '-' + match[2].toLowerCase() : null;
}
function raw(value) { return typeof value === 'string' && /^\d{1,100}$/.test(value) ? value : null; }
function decimals(value) { return Number.isInteger(value) && value >= 0 && value <= 30 ? value : null; }
function bool(value) { return typeof value === 'boolean' ? value : null; }
export function quantity(value, precision) {
  if (raw(value) == null || decimals(precision) == null) return null;
  const normalized = value.replace(/^0+(?=\d)/, '');
  if (!precision) return normalized;
  const padded = normalized.padStart(precision + 1, '0');
  return padded.slice(0, -precision) + ('.' + padded.slice(-precision)).replace(/0+$/, '').replace(/\.$/, '');
}
const displaySupply = value => typeof value === 'string' && /^\d{1,100}(\.\d{1,30})?$/.test(value) ? value : null;
export function largestIndexedBalances(rows, precision) {
  if (!Array.isArray(rows) || rows.length > 10 || decimals(precision) == null) return null;
  const seen = new Set();
  let prev = null;
  const balances = [];
  for (const row of rows) {
    if (!ADDRESS.test(row?.address ?? '') || seen.has(row.address) || raw(row.balance) == null) return null;
    const value = BigInt(row.balance);
    if (prev !== null && prev < value) return null;
    prev = value;
    seen.add(row.address);
    balances.push({address:row.address,balance:quantity(row.balance,precision),
      kind:row.address===DEAD?'dead address':row.address.startsWith('erd1qqqqqqqqqqqqq')?'contract address':'address'});
  }
  return balances;
}
function apiBalance(value, id) {
  const t = value?.data?.tokenData;
  return value?.code === 'successful' && t?.tokenIdentifier === id ? raw(t.balance) : null;
}
export function localMintAddresses(roles) {
  if (!Array.isArray(roles)) return null;
  const result = [];
  for (const role of roles) {
    if (!role || !Array.isArray(role.roles) || role.roles.some(r => typeof r !== 'string')) return null;
    const named = role.roles.includes('ESDTRoleLocalMint');
    if (typeof role.canLocalMint === 'boolean' && role.canLocalMint !== named) return null;
    if (named) {
      if (!ADDRESS.test(role.address ?? '')) return null;
      result.push(role.address);
    }
  }
  return [...new Set(result)];
}
export function liquidityEvents(list, pool) {
  if (!Array.isArray(list)) return null;
  return list.flatMap(tx => {
    const action = tx?.action;
    const kind = tx?.function;
    const args = action?.arguments;
    if (!['addLiquidity', 'removeLiquidity'].includes(kind) || tx?.status !== 'success' ||
      !HASH.test(tx?.txHash ?? '') || action?.name !== kind || args?.receiver !== pool.address ||
      !Number.isInteger(tx?.timestamp) || tx.timestamp <= 0 || !Array.isArray(args?.transfers)) return [];
    const ids = args.transfers.map(transfer => transfer?.token);
    if (kind === 'addLiquidity' ? !(ids.includes(WOODY) && ids.includes(pool.quote)) : !ids.includes(pool.lp)) return [];
    return [{ hash: tx.txHash, kind, timestamp: tx.timestamp, lp: pool.lp, quote: pool.quote }];
  });
}
function marketRows(list, id) {
  if (!Array.isArray(list)) return null;
  const map = new Map();
  for (const p of list.slice(0, 100)) {
    if (p?.chainId !== 'multiversx' || ![p.baseToken?.address, p.quoteToken?.address].includes(id)) continue;
    const pair = /^[a-z0-9-]{10,150}$/i.test(p.pairAddress ?? '') ? p.pairAddress : null;
    const dex = /^[a-z0-9-]{1,30}$/i.test(p.dexId ?? '') ? p.dexId : null;
    const base = tokenId(p.baseToken?.address), quote = tokenId(p.quoteToken?.address);
    if (!pair || !dex || !base || !quote) continue;
    const usd = typeof p.liquidity?.usd === 'number' && Number.isFinite(p.liquidity.usd) && p.liquidity.usd >= 0 ? p.liquidity.usd : null;
    map.set(dex + ':' + pair, { pair, dex, base, quote, usd });
  }
  return [...map.values()].sort((a,b) => (b.usd ?? -1) - (a.usd ?? -1)).slice(0, 20);
}
async function request(fetcher, url, init) {
  try {
    const response = await fetcher(url, { signal: AbortSignal.timeout(8500), cache: 'no-store', ...init });
    if (response.status === 404) return { notFound: true, data: null };
    if (!response.ok) return { data: null };
    return { data: await response.json() };
  } catch { return { data: null }; }
}
export async function buildProof(id, fetcher = fetch) {
  if (tokenId(id) !== id || !id) return { status: 400 };
  const lookup = (path) => request(fetcher, API + path);
  const balance = (asset) => request(fetcher, GATEWAY + '/address/' + DEAD + '/esdt/' + asset);
  const identity = await lookup('/tokens/' + id);
  if (identity.notFound) return { status: 404 };
  const t = identity.data;
  if (t?.identifier !== id) return { status: 503 };
  if (t.type !== 'FungibleESDT') return { status: 422 };

  const readPool = async (pool) => {
    const [meta, holding] = await Promise.all([lookup('/tokens/' + pool.lp), balance(pool.lp)]);
    const lp = meta.data;
    const matchesIssuer = pool.dex === 'OneDex' ? lp?.owner === pool.address :
      (localMintAddresses(lp?.roles) ?? []).includes(pool.address);
    const matched = lp?.identifier === pool.lp && matchesIssuer && lp.type === 'FungibleESDT';
    return { ...pool, matched, dead: matched ? quantity(apiBalance(holding.data, pool.lp), lp.decimals) : null,
      burned: matched ? quantity(lp.burnt, lp.decimals) : null };
  };
  const readEvents = async (pool) => {
    const batches = await Promise.all(['addLiquidity', 'removeLiquidity'].map(kind =>
      lookup('/accounts/' + pool.address + '/transactions?function=' + kind + '&size=5&status=success')));
    return { results: batches.flatMap(batch => liquidityEvents(batch.data, pool) ?? []),
      coverage: batches.filter(batch => Array.isArray(batch.data)).length };
  };
  const [roles, holding, market, pools, history, accounts] = await Promise.all([
    lookup('/tokens/' + id + '/roles'), balance(id), request(fetcher, DEX + '/token-pairs/v1/multiversx/' + id),
    id === WOODY ? Promise.all(POOLS.map(readPool)) : null,
    id === WOODY ? Promise.all(POOLS.filter(pool => pool.dex === 'xExchange').map(readEvents)) : null,
    lookup('/tokens/' + id + '/accounts?size=10'),
  ]);
  const events = history ? [...new Map(history.flatMap(group => group.results).map(event => [event.hash, event])).values()]
    .sort((a,b) => b.timestamp - a.timestamp).slice(0,10) : null;
  return { status: 200, report: {
    id, name: typeof t.name === 'string' ? t.name.slice(0,100) : id,
    owner: ADDRESS.test(t.owner ?? '') ? t.owner : null,
    poolTokenEvidence: poolTokenEvidence(t),
    priceUsd: typeof t.price === 'number' && Number.isFinite(t.price) && t.price > 0 ? t.price : null,
    holderCount: Number.isSafeInteger(t.accounts) && t.accounts >= 0 ? t.accounts : null,
    flags: Object.fromEntries(['canFreeze','canWipe','canPause','isPaused','canUpgrade','canAddSpecialRoles','canChangeOwner','canMint'].map(key => [key, bool(t[key])])),
    localMint: localMintAddresses(roles.data),
    supply: displaySupply(t.supply),
    largestBalances: largestIndexedBalances(accounts.data, t.decimals),
    burned: quantity(t.burnt, t.decimals),
    dead: quantity(apiBalance(holding.data, id), t.decimals),
    market: marketRows(market.data, id), pools, events,
    historyCoverage: history ? history.reduce((sum, group) => sum + group.coverage, 0) : null,
    checkedAt: new Date().toISOString(),
  }};
}
