import {quantity,tokenId} from './woodyProof.mjs';
export const ONEDEX_PAIRS='https://api.onedex.app/pairs';
export const XEX_PAIRS='https://api.multiversx.com/mex/pairs?from=0&size=1000';
export const XEX_COUNT='https://api.multiversx.com/mex/pairs/count';
export const JEX_PAIRS='https://api.jexchange.io/pools/v3';
export const ASH_PAIRS='https://api-v2.ashswap.io/graphql?'+new URLSearchParams({
  query:'{pools {address state tokens{id}} poolsV2 {address state tokens{id}}}',
});
const ADDRESS=/^erd1[0-9a-z]{58}$/;
const RAW=/^\d{1,40}(\.\d{1,30})?$/;
const byToken=(raw,id,venue)=>{
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 5000) return null;
  const matches=new Map();
  for (const row of raw) {
    const first=tokenId(venue==='OneDex'?row?.base:row?.baseId);
    const second=tokenId(venue==='OneDex'?row?.target:row?.quoteId);
    if(!first || !second) continue;
    if (first!==id && second!==id) continue;
    const one=venue==='OneDex';
    const pool=one?(Number.isSafeInteger(row.pool_id)&&row.pool_id>0?'#'+row.pool_id:null)
      : ADDRESS.test(row.address??'')?row.address:null;
    if (!pool || matches.has(pool)) return null;
    const state=one?({Active:'active',Inactive:'inactive',ActiveButNoSwap:'no swaps'}[row.state]??'unknown')
      : (['active','inactive','paused'].includes(row.state)?row.state:'unknown');
    const firstReserve=one&&typeof row.base_token_reserve==='string'&&RAW.test(row.base_token_reserve)?row.base_token_reserve:null;
    const secondReserve=one&&typeof row.target_token_reserve==='string'&&RAW.test(row.target_token_reserve)?row.target_token_reserve:null;
    const usd=!one&&typeof row.totalValue==='number'&&Number.isFinite(row.totalValue)&&row.totalValue>=0?row.totalValue:null;
    matches.set(pool,{pool,first,second,state,firstReserve,secondReserve,usd});
  }
  const priority={'active':0,'no swaps':1,'inactive':2,'paused':3,'unknown':4};
  return {rows:[...matches.values()].sort((a,b)=>priority[a.state]-priority[b.state] || (b.usd??-1)-(a.usd??-1)).slice(0,30),matchCount:matches.size};
};
function withdrawOnlyJex(raw,id) {
  if (!Array.isArray(raw) || !raw.length || raw.length>5000) return null;
  const matches = new Map();
  for (const row of raw) {
    if (row?.is_opendex!==false ||
        !Array.isArray(row.tokens) || !row.tokens.some(t=>tokenId(t?.identifier)===id)) continue;
    const tokens=row.tokens.map(t=>tokenId(t?.identifier));
    const pool=row.sc_address;
    if (!ADDRESS.test(pool??'') || matches.has(pool) || tokens.length<2 ||
        tokens.length>8 || tokens.some(t=>!t) || new Set(tokens).size!==tokens.length) return null;
    // The catalog may lag withdrawals. Do not equate reported reserves with live liquidity.
    const catalogReserves=Array.isArray(row.reserves)&&row.reserves.length===tokens.length ?
      row.reserves.map((value,i)=>quantity(value,row.tokens[i].decimals)) : null;
    matches.set(pool,{pool,tokens,first:tokens[0],second:tokens[1],state:'withdraw-only',
      firstReserve:null,secondReserve:null,usd:null,catalogReserves});
  }
  return {rows:[...matches.values()].slice(0,30),matchCount:matches.size};
}
function ashMatches(payload,id) {
  const versions=[payload?.data?.pools,payload?.data?.poolsV2];
  const loaded=versions.filter(v=>Array.isArray(v)&&v.length>0&&v.length<=2000);
  if (!loaded.length) return null;
  const matches=new Map();
  let partial=loaded.length!==versions.length || !!payload.errors?.length;
  for (const list of loaded) {
    for (const row of list) {
      if (!Array.isArray(row?.tokens)) { partial=true; continue; }
      const tokens=row.tokens.map(t=>tokenId(t?.id));
      if (!tokens.includes(id)) continue;
      const pool=row.address;
      if (!ADDRESS.test(pool??'') || matches.has(pool) || tokens.length<2 ||
          tokens.length>8 || tokens.some(t=>!t) || new Set(tokens).size!==tokens.length) { partial=true; continue; }
      const state=({Active:'active',ActiveNoSwaps:'no swaps',Inactive:'inactive',Paused:'paused'})[row.state]??'unknown';
      matches.set(pool,{pool,tokens,first:tokens[0],second:tokens[1],state,firstReserve:null,secondReserve:null,usd:null});
    }
  }
  return {rows:[...matches.values()].slice(0,30),matchCount:matches.size,
    catalogCount:loaded.reduce((sum,v)=>sum+v.length,0),status:partial?'partial':'checked'};
}
const register=[
  ['OneDex',ONEDEX_PAIRS,'catalog'],
  ['xExchange',XEX_PAIRS,'catalog'],
  ['JEXchange',JEX_PAIRS,'withdraw-only'],
  ['AshSwap V1/V2',ASH_PAIRS,'ash'],
  ['Other DEXs',null,'not integrated'],
  ['XOXNO routing','https://explorer.multiversx.com/transactions/bf5be198b7674e211a782331c8fa6b18840e3b0f4c1de37d4c606b45c1f788f4','router'],
];
export async function scanDexCatalogs(id,fetcher=fetch){
  if(!id||tokenId(id)!==id)return null;
  async function get(url){
    try{
      const response=await fetcher(url,{signal:AbortSignal.timeout(7000),next:{revalidate:60},...(url===ASH_PAIRS?{headers:{'content-type':'application/json'}}:{})});
      if(!response.ok)return null;
      const parsed=await response.json();
      return parsed;
    }catch{return null;}
  }
  const [one,x,n,jex,ash]=await Promise.all([get(ONEDEX_PAIRS),get(XEX_PAIRS),get(XEX_COUNT),get(JEX_PAIRS),get(ASH_PAIRS)]);
  return register.map(([venue,source,kind])=>{
    if(kind==='ash'){
      const found=ashMatches(ash,id);
      return {venue,source,status:found?.status??'unavailable',rows:found?.rows??[],
        matchCount:found?.matchCount??null,catalogCount:found?.catalogCount??null};
    }
    if(kind==='withdraw-only'){
      const found=withdrawOnlyJex(jex,id);
      return {venue,source,status:found===null?'withdraw-only unavailable':'withdraw-only',rows:found?.rows??[],
        matchCount:found?.matchCount??null,catalogCount:Array.isArray(jex)?jex.length:null};
    }
    if(kind!=='catalog') return {venue,source,status:kind,rows:[]};
    const raw=venue==='OneDex'?one:x;
    const found=byToken(raw,id,venue);
    const status=found===null?'unavailable':
      venue==='xExchange'&&!(Number.isSafeInteger(n)&&n===x.length&&n<=1000)?'partial':'checked';
    return {venue,source,status,rows:found?.rows??[],matchCount:found?.matchCount??null,catalogCount:Array.isArray(raw)?raw.length:null};
  });
}
