import { tokenId } from './woodyProof.mjs';
import { poolTokenEvidence } from './proofTokenKind.mjs';

export const SCAN_LIMIT = 12;
const CANDIDATE_LIMIT = 40;
const clean = value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export function proofSearchTerm(value) {
  if (typeof value !== 'string' || value.length > 56) return null;
  const term = clean(value);
  return term.length >= 2 && term.length <= 48 && /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .'’_-]*$/u.test(term) ? term : null;
}
function rankedTokenMatches(payload, term) {
  if (!Array.isArray(payload) || !proofSearchTerm(term)) return null;
  const normalized = clean(term), dedup = new Map();
  for (const row of payload.slice(0, 3 * CANDIDATE_LIMIT)) {
    const id = tokenId(row?.identifier);
    if (!id || row.type !== 'FungibleESDT' || dedup.has(id) || poolTokenEvidence(row)) continue;
    const name = typeof row.name === 'string' && row.name.trim() ? row.name.trim().slice(0,100) : id;
    const ticker = id.split('-')[0];
    const fields = [clean(id), clean(ticker), clean(name)];
    const rank = fields.includes(normalized) ? 0 : fields.some(s=>s.startsWith(normalized)) ? 1 :
      fields.some(s=>s.includes(normalized)) ? 2 : 3;
    if (rank < 3) dedup.set(id,{ id,name,ticker,rank });
  }
  const ranked = [...dedup.values()].sort((a,b)=>a.rank-b.rank || a.id.localeCompare(b.id));
  // When the user enters an exact ticker or name, never mix in fuzzy hits.
  // Retain every distinct exact candidate, not an asserted 'official' token.
  return ranked[0]?.rank === 0 ? ranked.filter(row=>row.rank===0) : ranked;
}
export function rankTokenMatches(payload, term) {
  return rankedTokenMatches(payload,term)?.slice(0,SCAN_LIMIT).map(({id,name,ticker})=>({id,name,ticker})) ?? null;
}
export async function searchTokenDirectory(term, fetcher = fetch) {
  const cleaned = proofSearchTerm(term);
  if (!cleaned) return {status:400};
  const lookup = async (filters) => {
    const url = new URL('https://api.multiversx.com/tokens');
    url.search = new URLSearchParams({...filters,size:String(CANDIDATE_LIMIT),fields:'identifier,name,type,owner'}).toString();
    try {
      const r = await fetcher(url.toString(), {signal:AbortSignal.timeout(6000),cache:'no-store'});
      const rows = r.ok ? await r.json() : null;
      return Array.isArray(rows) ? rows.slice(0,CANDIDATE_LIMIT) : null;
    } catch { return null; }
  };
  const ops = [lookup({name:cleaned}),lookup({search:cleaned})];
  const ticker = /^[a-z0-9]{3,20}$/.test(cleaned) ? cleaned.toUpperCase() : null;
  if (ticker) ops.push(lookup({search:ticker.toLowerCase()+'-'}));
  const results = await Promise.all(ops);
  const [names,broad,tickers] = results;
  const rows = [
    ...(names??[]).filter(row=>clean(row?.name)===cleaned),
    ...(tickers??[]).filter(row=>tokenId(row?.identifier)?.split('-')[0]===ticker),
    ...(broad??[]),
  ];
  const ranked = rankedTokenMatches(rows,cleaned);
  const matches = ranked.slice(0,SCAN_LIMIT).map(({id,name,ticker})=>({id,name,ticker}));
  if (!matches.length && results.some(result=>result===null)) return {status:503};
  const partial = results.some(result=>result===null || result.length===CANDIDATE_LIMIT);
  return {status:200,matches,partial,truncated:ranked.length>SCAN_LIMIT};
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
export const isHistoricalJex = dex => ['jex','jexchange','jex-change'].includes(dex?.toLowerCase());
const validUsd = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
export function summarizeProof(report) {
  const flags=report.flags ?? {};
  const signals=CONTROL.filter(([key])=>flags[key]===true).map(([,label])=>label);
  const mintChecked=Array.isArray(report.localMint);
  if (mintChecked && report.localMint.length > 0) signals.unshift('At least one address can currently mint more tokens.');
  const controlsIncomplete=!mintChecked || CONTROL.some(([key])=>typeof flags[key]!=='boolean');
  const label=signals.length ? 'Controls to review' : controlsIncomplete ? 'Checks incomplete' : 'No controls flagged in these checks';
  const pairs=Array.isArray(report.market) ? report.market : null;
  const priced=pairs?.filter(p=>!isHistoricalJex(p.dex)&&validUsd(p.usd)).sort((a,b)=>b.usd-a.usd) ?? [];
  const top=priced[0] ?? null;
  return {signals,controlsIncomplete,label,top,pairsCount:pairs?.length ?? null,pricedCount:priced.length};
}
