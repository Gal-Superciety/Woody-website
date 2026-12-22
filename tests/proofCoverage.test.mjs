import test from 'node:test';
import assert from 'node:assert/strict';
import {scanDexCatalogs,ONEDEX_PAIRS,XEX_PAIRS,XEX_COUNT,ASH_PAIRS} from '../app/lib/proofCoverage.mjs';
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

test('archived JEX identifies all three WOODY pools with no live request, reserves or USD',async()=>{
 const requested=[];
 const r=await scanDexCatalogs(a, async(url)=>{requested.push(url);return Response.json(null)});
 const j=r.find(v=>v.venue==='JEXchange');
 assert.equal(j.status,'historical');
 assert.equal(j.archivedAt,'2026-12-22');
 assert.equal(j.catalogCount,420);
 assert.equal(j.matchCount,3);
 assert.deepEqual(j.rows.map(r=>r.lp).sort(),['LPOLVWOOD-29ac00','LPWOODBOBE-08e5f1','LPWOODJEX-1ea32b']);
 assert.ok(j.rows.every(r=>r.usd===null&&r.firstReserve===null&&r.secondReserve===null&&r.state==='historical'));
 assert.ok(!requested.some(url=>url.includes('jexchange.io')));
 assert.equal(r[0].status,'unavailable');
 assert.equal(r.at(-1).status,'router');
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
