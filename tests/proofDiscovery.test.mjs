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
test('exact lookup finds names and tickers even if pushed out of the broad page',async()=>{
  const noisy=Array.from({length:40},(_,i)=>token('NOISE-'+i.toString(16).padStart(6,'0'),'Maximum '+i));
  const sample=await searchTokenDirectory('MAX',async raw=>{
    const url=new URL(raw);
    assert.equal(url.origin,'https://api.multiversx.com');
    assert.equal(url.searchParams.get('size'),'40');
    if(url.searchParams.has('name'))return Response.json([token('TEST-111aaa','Max')]);
    if(url.searchParams.get('search')==='max-')return Response.json([token('MAX-222bbb','Maximum'),token('SUPERMAX-333ccc','Extraneous')]);
    return Response.json(noisy);
  });
  assert.deepEqual(sample.matches.slice(0,2).map(m=>m.id),['MAX-222bbb','TEST-111aaa']);
  assert.equal(sample.matches.some(m=>m.id==='SUPERMAX-333ccc'),false);
  assert.equal(sample.partial,true);
  assert.equal(sample.truncated,true);
});
test('directory outage is not zero matches; useful partial results are preserved',async()=>{
  assert.deepEqual(await searchTokenDirectory('zzzz',async()=>Response.json([])),{status:200,matches:[],partial:false,truncated:false});
  assert.deepEqual(await searchTokenDirectory('zzzz',async()=>Response.json({error:'upstream'})),{status:503});
  assert.deepEqual(await searchTokenDirectory('zzzz',async()=>{throw new Error('timeout');}),{status:503});
  const sample=await searchTokenDirectory('WOODY',async raw=>new URL(raw).searchParams.get('search')==='woody-'?
    Response.json([token('WOODY-5f9d9c','WoodyToken')]):new Response(null,{status:503}));
  assert.equal(sample.matches[0].id,'WOODY-5f9d9c');
  assert.equal(sample.partial,true);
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

test('JEX indexed estimates do not count as priced pools or largest liquidity',()=>{
 const result=summarizeProof({flags,localMint:[],market:[{dex:'jexchange',usd:999},{dex:'onedex',usd:12}]});
 assert.equal(result.pricedCount,1);
 assert.equal(result.top.usd,12);
 assert.equal(result.pairsCount,2);
});
