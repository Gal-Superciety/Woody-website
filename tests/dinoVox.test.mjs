import test from 'node:test';
import assert from 'node:assert/strict';
import {DINO,scanDino} from '../app/lib/dinoVox.mjs';
import {scanDexCatalogs} from '../app/lib/proofCoverage.mjs';
const id='BST-461f33';
const p={dexType:'DinoVox',address:'erd1'+'a'.repeat(58),tokenA:'OLV-aa679c',tokenB:id,
 lpToken:'OLVBST-bb96f8',isActive:true,tvlUsd:'81.78',book:{tvlUsd:'90'}};
const page=(rows,total=rows.length,offset=0)=>({pagination:{total,offset},pools:rows});
test('direct venue and AMM only',async()=>{
 const v=(await scanDexCatalogs(id,async url=>Response.json(url===DINO?page([p]):null))).find(v=>v.venue==='DinoVox');
 assert.equal(v.rows[0].usd,81.78);assert.equal(v.rows[0].lp,p.lpToken);
 assert.equal(v.status,'checked');
});
test('offset and exact token',async()=>{
 const other={...p,tokenB:'BST-abcdef',address:'erd1'+'b'.repeat(58)};
 const r=await scanDino(id,url=>url.endsWith('offset=1')?page([p],2,1):page([other],2));
 assert.equal(r.catalogCount,2);assert.equal(r.matchCount,1);
});
test('failure, duplicate and foreign pools',async()=>{
 for(const data of [null,page([{...p,dexType:'XExchange'}]),page([p,p]),page([p],2)]){
  assert.notEqual((await scanDino(id,()=>data)).status,'checked');
 }
});
