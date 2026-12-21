import test from 'node:test';
import assert from 'node:assert/strict';
import {scanDexCatalogs,ONEDEX_PAIRS,XEX_PAIRS,XEX_COUNT} from '../app/lib/proofCoverage.mjs';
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
