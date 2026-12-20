import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPAIGN, FOREST_FLOOR, NEW_MAPS, bonusMedal, coinRushConfig, stepCoinRush } from '../app/forest-adventure/campaign.mjs';
import { FOREST_CHAPTER_COUNT } from '../app/lib/forestCampaignLimits.mjs';

const STEP=1/60;
function bonus(chapter){
 const data=coinRushConfig(chapter);
 return {...data,player:{x:48,y:FOREST_FLOOR-58,w:43,h:58,vx:0,vy:0,ground:true},keys:{right:false,left:false,jump:false},elapsed:0,remaining:data.seconds,score:0,particles:[],paused:false,ended:false};
}
test('five ordered chapters have distinct visual identities and stricter bonus timers',()=>{
 assert.equal(CAMPAIGN.length,FOREST_CHAPTER_COUNT);
 assert.equal(new Set(CAMPAIGN.map(level=>level.art)).size,5);
 assert.deepEqual(CAMPAIGN.map(level=>level.difficulty),['Easy','Medium','Hard','Expert','Master']);
 const bonuses=CAMPAIGN.map((_,i)=>coinRushConfig(i+1));
 assert.deepEqual(bonuses.map(r=>r.seconds),[16,15,14,13,12]);
 assert.ok(bonuses.every((r,i)=>i===0||r.coins.length>bonuses[i-1].coins.length));
});
test('both new levels have grounded checkpoints and gaps narrower than a held running jump',()=>{
 for(const level of [4,5]){
  const map=NEW_MAPS[level],chapter=CAMPAIGN[level-1];
  assert.ok(chapter.end<map.world);
  assert.ok(chapter.checkpoints.every(x=>map.solids.some(p=>p.y===FOREST_FLOOR&&x>=p.x+12&&x+55<=p.x+p.w)));
  assert.ok(map.waterGaps.every(([a,b])=>b>a&&b-a<150));
  assert.ok(map.coins.every(([x,y])=>x>chapter.start&&x<chapter.end&&y<FOREST_FLOOR));
 }
 assert.ok(NEW_MAPS[5].waterGaps.length>NEW_MAPS[4].waterGaps.length);
 assert.ok(NEW_MAPS[5].dragons.length>NEW_MAPS[4].dragons.length);
 assert.ok(NEW_MAPS[5].boss.hp>10);
});
test('coin rush collects coins, ignores time while paused, and ends without removing a life',()=>{
 const game=bonus(1);game.keys.right=true;game.lives=3;
 let sounds=0;
 for(let i=0;i<42;i++)stepCoinRush(game,STEP,()=>sounds++);
 assert.ok(game.score>0);assert.equal(sounds,game.score);
 const time=game.remaining,position=game.player.x;
 game.paused=true;stepCoinRush(game,1);
 assert.equal(game.remaining,time);assert.equal(game.player.x,position);
 game.paused=false;
 for(let i=0;i<1000&&!game.ended;i++)stepCoinRush(game,STEP);
 assert.equal(game.ended,true);assert.equal(game.remaining,0);assert.equal(game.lives,3);
 const finalScore=game.score;
 stepCoinRush(game,1);
 assert.equal(game.score,finalScore);
});
test('collecting the final coin finishes the rush without waiting for the timer',()=>{
 const game=bonus(5);game.coins=[{x:game.player.x+8,y:game.player.y+18,taken:false}];
 stepCoinRush(game,STEP);
 assert.equal(game.score,1);assert.equal(game.ended,true);assert.ok(game.remaining>11);
 assert.equal(bonusMedal(game.score,game.coins.length),'Gold');
 assert.equal(bonusMedal(7,10),'Silver');
 assert.equal(bonusMedal(4,10),'Bronze');
});

test('Coin Rush does not award a coin reached after the timer expires mid-frame',()=>{
 const game=bonus(1);
 game.remaining=.001;game.elapsed=15.999;game.keys.right=true;
 // First contact needs >3 px of movement: 1 ms is insufficient, 35 ms is enough.
 game.coins=[{x:game.player.x+game.player.w+19,y:game.player.y+18,taken:false}];
 let sounds=0;
 stepCoinRush(game,.035,()=>sounds++);
 assert.equal(game.ended,true);
 assert.equal(game.remaining,0);
 assert.equal(game.elapsed,16);
 assert.equal(game.score,0);
 assert.equal(sounds,0);
 assert.equal(game.coins[0].taken,false);
});

test('an expired or zero-length bonus frame cannot award points',()=>{
 const game=bonus(1);
 game.coins=[{x:game.player.x+8,y:game.player.y+18,taken:false}];
 stepCoinRush(game,0);
 assert.equal(game.score,0);
 game.remaining=0;
 stepCoinRush(game,.016);
 assert.equal(game.ended,true);
 assert.equal(game.score,0);
});
