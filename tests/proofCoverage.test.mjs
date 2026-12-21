import test from 'node:test';
import assert from 'node:assert/strict';
import {scanDexCatalogs,ONEDEX_PAIRS,XEX_PAIRS,XEX_COUNT,JEX_PAIRS,ASH_PAIRS} from '../app/lib/proofCoverage.mjs';
const a='WOODY-5f9d9c',b='WEGLD-bd4d79',erd='erd1'+'x'.repeat(58);
const call=(one,x,count)=>scanDexCatalogs(a,async(url)=>Response.json(url===ONEDEX_PAIRS?one:url===XEX_PAIRS?x:count));
test('checks separate catalogs, preserves reverse-order matches and exact reserves, does not count a router as a pool',async()=>{
 const result=await call([{base:b,target:a,pool_id:559,state:'ActiveButNoSwap',base_token_reserve:'1.007',target_token_reserve:'0'}],
   [{baseId:b,quoteId:a,address:erd,state:'active',totalValue:48}],1);
 assert.equal(result[0].status,'checked');
 assert.equal(result[0].rows[0].state,'no swaps');
 assert.equal(result[0].rows[0].secondReserve,'0');
 assert.equal(result[1].status,'checked');
 assert.equal(result[1].rows[0].usd,48);
 assert.equal(result.at(-1).status,'router');
 assert.deepEqual(result.at(-1).rows,[]);
});
test('source outages and pagination discrepancies do not become zero liquidity',async()=>{
 const r=await call(null,[{baseId:b,quoteId:a,address:erd,state:'active'}],3);
 assert.equal(r[0].status,'unavailable');
 assert.equal(r[1].status,'partial');
 assert.equal(r[1].rows.length,1);
});
test('same token names are not equivalent, and duplicate identity fails validation',async()=>{
 const different={base:'WOODY-123abc',target:b,pool_id:559,state:'Active'};
 const d={base:a,target:b,pool_id:559,state:'Active'};
 const clean=await call([different],[{baseId:b,quoteId:'WOODY-123abc',address:erd}],1);
 assert.equal(clean[0].matchCount,0);
 assert.equal(clean[1].matchCount,0);
 assert.equal((await call([d,d],[],0))[0].status,'unavailable');
});

test('native JEX multi-token pools are withdrawal-only and never carry active USD liquidity',async()=>{
 const row={sc_address:erd,lp_token:{is_jex_lp_token:true},is_opendex:false,paused:false,
   tokens:[{identifier:b,decimals:18},{identifier:'MEX-455c57',decimals:18},{identifier:a,decimals:18}],
   reserves:['1000000000000000000','9','3']};
 const r=await scanDexCatalogs(a,async(url)=>Response.json(url===JEX_PAIRS?[row,{...row,is_opendex:true}]:null));
 const j=r.find(v=>v.venue==='JEXchange');
 assert.equal(j.status,'withdraw-only');
 assert.equal(j.matchCount,1);
 assert.equal(j.rows[0].usd,null);
 assert.deepEqual(j.rows[0].tokens,[b,'MEX-455c57',a]);
 assert.deepEqual(j.rows[0].catalogReserves,['1','0.000000000000000009','0.000000000000000003']);
});

test('AshSwap independently reports multi-token pools and partial coverage when one catalog is missing',async()=>{
 const row={address:erd,state:'ActiveNoSwaps',tokens:[{id:b},{id:'MEX-455c57'},{id:a}]};
 const run=(data)=>scanDexCatalogs(a,async(url)=>Response.json(url===ASH_PAIRS?{data}:null));
 const partial=(await run({pools:[row]})).find(v=>v.venue.startsWith('AshSwap'));
 assert.equal(partial.status,'partial');
 assert.equal(partial.rows[0].state,'no swaps');
 assert.equal(partial.rows[0].usd,null);
 assert.equal(partial.rows[0].tokens.length,3);
 const full=(await run({pools:[row],poolsV2:[{...row,tokens:[{id:b},{id:'MEX-455c57'}]}]})).find(v=>v.venue.startsWith('AshSwap'));
 assert.equal(full.status,'checked');
 assert.equal(full.catalogCount,2);
 assert.equal(full.matchCount,1);
});

test('all matching pool IDs survive the former 30-row limit',async()=>{
 const rows=Array.from({length:41},(_,i)=>({base:a,target:b,pool_id:i+1,state:'Active'}));
 const result=await call(rows,[],0);
 assert.equal(result[0].matchCount,41);
 assert.equal(result[0].rows.length,41);
 assert.equal(result[0].rows.at(-1).pool,'#41');
});
