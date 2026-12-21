import { tokenId } from './woodyProof.mjs';

export const SCAN_LIMIT = 12;
const clean = value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export function proofSearchTerm(value) {
  if (typeof value !== 'string' || value.length > 56) return null;
  const term = clean(value);
  return term.length >= 2 && term.length <= 48 && /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .'’_-]*$/u.test(term) ? term : null;
}
export function rankTokenMatches(payload, term) {
  if (!Array.isArray(payload) || !proofSearchTerm(term)) return null;
  const normalized = clean(term), dedup = new Map();
  for (const row of payload.slice(0, 40)) {
    const id = tokenId(row?.identifier);
    if (!id || row.type !== 'FungibleESDT' || dedup.has(id)) continue;
    const name = typeof row.name === 'string' && row.name.trim() ? row.name.trim().slice(0,100) : id;
    const ticker = id.split('-')[0];
    const fields = [clean(id), clean(ticker), clean(name)];
    const rank = fields.includes(normalized) ? 0 : fields.some(s=>s.startsWith(normalized)) ? 1 :
      fields.some(s=>s.includes(normalized)) ? 2 : 3;
    dedup.set(id,{ id,name,ticker,rank });
  }
  return [...dedup.values()].sort((a,b)=>a.rank-b.rank || a.id.localeCompare(b.id))
    .slice(0, SCAN_LIMIT).map(({id,name,ticker})=>({id,name,ticker}));
}
export async function searchTokenDirectory(term, fetcher = fetch) {
  const cleaned = proofSearchTerm(term);
  if (!cleaned) return {status:400};
  const url = new URL('https://api.multiversx.com/tokens');
  url.search = new URLSearchParams({search:cleaned, size:String(SCAN_LIMIT)}).toString();
  try {
    const r = await fetcher(url.toString(), {signal:AbortSignal.timeout(6000),cache:'no-store'});
    if (!r.ok) return {status:503};
    const matches = rankTokenMatches(await r.json(),cleaned);
    return matches ? {status:200,matches} : {status:503};
  } catch { return {status:503}; }
}
const CONTROL = [
  ['isPaused','Token transfers are paused.'],
  ['canFreeze','The manager may freeze individual token balances.'],
  ['canWipe','Frozen balances can be wiped.'],
  ['canPause','The manager may pause transfers.'],
  ['canUpgrade','Token permissions can be changed.'],
  ['canAddSpecialRoles','New special roles can be assigned.'],
  ['canChangeOwner','Token management can be transferred.'],
];
const validUsd = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
export function summarizeProof(report) {
  const flags=report.flags ?? {};
  const signals=CONTROL.filter(([key])=>flags[key]===true).map(([,label])=>label);
  const mintChecked=Array.isArray(report.localMint);
  if (mintChecked && report.localMint.length > 0) signals.unshift('At least one address can currently mint more tokens.');
  const controlsIncomplete=!mintChecked || CONTROL.some(([key])=>typeof flags[key]!=='boolean');
  const label=signals.length ? 'Controls to review' : controlsIncomplete ? 'Checks incomplete' : 'No controls flagged in these checks';
  const pairs=Array.isArray(report.market) ? report.market : null;
  const priced=pairs?.filter(p=>validUsd(p.usd)).sort((a,b)=>b.usd-a.usd) ?? [];
  const top=priced.find(p=>!['jex','jexchange','jex-change'].includes(p.dex?.toLowerCase())) ?? null;
  return {signals,controlsIncomplete,label,top,pairsCount:pairs?.length ?? null,pricedCount:priced.length};
}
