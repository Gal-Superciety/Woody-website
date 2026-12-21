import test from 'node:test';
import assert from 'node:assert/strict';
import { proofSearchTerm, rankTokenMatches, searchTokenDirectory, summarizeProof } from '../app/lib/proofDiscovery.mjs';
function token(identifier,name,type='FungibleESDT') {return {identifier,name,type};}
const flags=Object.fromEntries(['isPaused','canFreeze','canWipe','canPause','canUpgrade','canAddSpecialRoles','canChangeOwner'].map(k=>[k,false]));
test('accepts names and tickers but rejects URLs, wildcard and unbounded search',()=>{
  assert.equal(proofSearchTerm('  WOOdy    Token  '),'woody token');
  assert.equal(proofSearchTerm('MEX'),'mex');
  for(const s of ['a','*','../admin','https://foo','a'.repeat(60),null])assert.equal(proofSearchTerm(s),null);
});
test('search prioritizes exact names and keeps distinct same-ticker IDs; excludes collections',()=>{
  const results=rankTokenMatches([
    token('WOODYONE-826f23','Woody One LP'),token('WOODY-5f9d9c','WoodyToken'),token('WOODY-123abc','Woody Token'),
    token('WOODY-000000','WOODY NFT','NonFungibleESDT'),token('WOODY-5f9d9c','Duplicate')
  ],'woody');
  assert.deepEqual(results.map(x=>x.id),['WOODY-123abc','WOODY-5f9d9c','WOODYONE-826f23']);
});
test('search sends a bounded lookup to official API and distinguishes unavailable and no matches',async()=>{
  const okay=await searchTokenDirectory('WoodyToken',async url=>{
    assert.equal(url,'https://api.multiversx.com/tokens?search=woodytoken&size=12');
    return Response.json([token('WOODY-5f9d9c','WoodyToken')]);
  });
  assert.equal(okay.matches[0].id,'WOODY-5f9d9c');
  assert.deepEqual(await searchTokenDirectory('zzzz',async()=>Response.json([])),{status:200,matches:[]});
  assert.deepEqual(await searchTokenDirectory('zzzz',async()=>Response.json({error:'upstream'})),{status:503});
  assert.deepEqual(await searchTokenDirectory('zzzz',async()=>{throw new Error('timeout');}),{status:503});
});
test('quick read distinguishes active roles, incomplete sources and missing or zero market estimates',()=>{
  let overview=summarizeProof({flags:{...flags,canFreeze:true},localMint:['observed'],market:[{usd:1},{usd:120},{usd:0},{usd:null}]});
  assert.equal(overview.label,'Controls to review');
  assert.equal(overview.signals.length,2);
  assert.equal(overview.top.usd,120);
  assert.equal(overview.pricedCount,3);
  overview=summarizeProof({flags:{...flags,canPause:null},localMint:null,market:null});
  assert.equal(overview.label,'Checks incomplete');
  assert.equal(overview.top,null);
  assert.equal(overview.pairsCount,null);
  assert.equal(summarizeProof({flags,localMint:[],market:[]}).label,'No controls flagged in these checks');
});
