import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProof, largestIndexedBalances, DEAD, liquidityEvents, localMintAddresses, POOLS, quantity, tokenId, WOODY } from '../app/lib/woodyProof.mjs';

test('normalizes full ESDT IDs and rejects URLs, tickers and arrays', () => {
  assert.equal(tokenId(' woody-5F9D9C '), WOODY);
  for (const value of ['WOODY', 'WOODY-5f9d9c/roles', 'https://other.invalid/', [WOODY], '', 'WOODY-5f9d9c-01']) assert.equal(tokenId(value), null);
  assert.equal(DEAD.length, 62);
});

test('formats exact chain amounts without float rounding or missing-data zeroes', () => {
  assert.equal(quantity('63008357841407407680465114',18),'63008357.841407407680465114');
  assert.equal(quantity('00000',18),'0');
  assert.equal(quantity('1',18),'0.000000000000000001');
  assert.equal(quantity('1',0),'1');
  assert.equal(quantity(undefined,18),null);
  assert.equal(quantity('1',null),null);
});

test('role decoder distinguishes unknown, none, and an active local mint address', () => {
  const { address } = POOLS[3];
  assert.deepEqual(localMintAddresses([]),[]);
  assert.deepEqual(localMintAddresses([{roles:['ESDTRoleBurnForAll']}]),[]);
  assert.deepEqual(localMintAddresses([{address, canLocalMint:true, roles:['ESDTRoleLocalMint']}]),[address]);
  assert.equal(localMintAddresses(null),null);
  assert.equal(localMintAddresses([{canLocalMint:true,roles:[]}]),null);
  assert.equal(localMintAddresses([{address:'https://outside.invalid',roles:['ESDTRoleLocalMint']}]),null);
});

test('only accepts decoded successful LP actions for the intended pool and LP token', () => {
  const p = POOLS[3], tx = {status:'success',timestamp:1796619000,txHash:'1'.repeat(64),function:'removeLiquidity',
    action:{name:'removeLiquidity',arguments:{receiver:p.address,transfers:[{token:p.lp}]}}};
  assert.equal(liquidityEvents([tx],p).length,1);
  assert.deepEqual(liquidityEvents([{...tx,status:'pending'},{...tx,function:'transfer'}, {...tx,txHash:'<bad>'}],p),[]);
  assert.deepEqual(liquidityEvents([tx],POOLS[4]),[]);
  assert.deepEqual(liquidityEvents([{...tx,action:{...tx.action,arguments:{receiver:p.address,transfers:[{token:WOODY}]}}}],p),[]);
});

test('end-to-end fixture separates identity, unverified states and market provenance', async () => {
  const id = 'MEX-455c57', calls = [];
  const result = await buildProof(id, async value => {
    const url = new URL(value); calls.push(url.hostname);
    if (url.pathname === '/tokens/' + id) return Response.json({identifier:id,type:'FungibleESDT',name:'MEX',supply:'1234.125',canFreeze:false,burnt:'0',decimals:18});
    if (url.pathname.endsWith('/accounts')) return Response.json([{address:DEAD,balance:'1000000000000000000'}]);
    if (url.pathname.endsWith('/roles')) return new Response(null,{status:503});
    if (url.hostname === 'gateway.multiversx.com') return Response.json({code:'successful',data:{tokenData:{tokenIdentifier:id,balance:'0'}}});
    if (url.hostname === 'api.dexscreener.com') return Response.json([
      {chainId:'multiversx',dexId:'onedex',pairAddress:'abc-def-1234',baseToken:{address:id},quoteToken:{address:WOODY},liquidity:{usd:50}},
      {chainId:'solana',dexId:'invalid',pairAddress:'abc-def-1235',baseToken:{address:id},quoteToken:{address:WOODY}},
    ]);
    throw new Error('unexpected source');
  });
  assert.equal(result.status,200);
  assert.equal(result.report.localMint,null);
  assert.equal(result.report.flags.canFreeze,false);
  assert.equal(result.report.flags.canPause,null);
  assert.equal(result.report.dead,'0');
  assert.equal(result.report.market.length,1);
  assert.equal(result.report.pools,null);
  assert.equal(result.report.supply,'1234.125');
  assert.deepEqual(result.report.largestBalances,[{address:DEAD,balance:'1',kind:'dead address'}]);
  assert.equal(calls.length,5);
});

test('identity mismatch, upstream failure and not found are not valid reports', async () => {
  assert.deepEqual(await buildProof('WOODY'),{status:400});
  assert.deepEqual(await buildProof(WOODY,async()=>new Response(null,{status:404})),{status:404});
  assert.deepEqual(await buildProof(WOODY,async()=>Response.json({identifier:'MEX-455c57'})),{status:503});
  assert.deepEqual(await buildProof(WOODY,async()=>Response.json({identifier:WOODY,type:'NonFungibleESDT'})),{status:422});
});

test('holder balances keep exact precision, distinguish contracts, and reject partial malformed lists', () => {
  const valid = [{address:DEAD,balance:'63008357841407407680465114'}, {address:POOLS[0].address,balance:'1'}];
  const result = largestIndexedBalances(valid,18);
  assert.equal(result[0].balance,'63008357.841407407680465114');
  assert.equal(result[1].kind,'contract address');
  assert.equal(largestIndexedBalances([...valid].reverse(),18),null);
  assert.equal(largestIndexedBalances([valid[0],valid[0]],18),null);
  assert.equal(largestIndexedBalances([{...valid[0],balance:123}],18),null);
  assert.equal(largestIndexedBalances(null,18),null);
  assert.deepEqual(largestIndexedBalances([],18),[]);
});
