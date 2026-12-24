import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,stepAdventure,tick,replay,mask} from '../app/forest-adventure/adventureEngine.mjs';
import {open,close,compete} from '../app/lib/newYear.mjs';

test('time gates close exactly at the published cutoff',async()=>{
 for(const stamp of [Date.parse(open)-1,Date.parse(close),Date.parse(close)+1]){
  assert.equal((await compete(null,{},stamp)).error,'Competition closed');
 }
 assert.equal((await compete(null,{},Date.parse(open))).error,'Connect your wallet');
});
test('rejects invalid and truncated input histories',()=>{
 for(const bad of ['','0000','x','0'.repeat(18001),null])assert.throws(()=>replay(1,bad));
 assert.throws(()=>replay(6,'0'));
});
for(let i=1;i<=5;i++)test('fixed steps replay chapter '+i,()=>{
 const g=createGame(i);
 let history='';
 for(let n=0;!g.ended&&n<18000;n++){
  g.keys.right=true;g.keys.jump=n%81<16;g.keys.shoot=n%19===0;
  history+=mask(g.keys).toString(16);
  stepAdventure(g,tick,630,{},()=>{});
 }
 assert.ok(g.ended);
 assert.deepEqual(replay(i,history),{score:g.score,won:g.won,ms:Math.round(g.elapsed*1000)});
 assert.throws(()=>replay(i,history+'0'));
});
