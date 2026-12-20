import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beats, COURSE, countGems, GEMS, JUMP, MAX_TICKS, medal, newPractice, newRun, packTrace, PENALTY,
  replay, RIGHT, routeProgress, shouldRefreshHud, step, stepPractice, timeText, totalTicks,
} from '../app/forest-adventure/skybridge/trial.mjs';

function completeRoute(practiceStage = null) {
  const s=practiceStage===null?newRun():newPractice(practiceStage), trace=[];
  let index=0;
  while(s.status==='running'){
    if(s.ground){
      index=COURSE.findIndex(([x,w,y])=>s.x/100+17>x+3&&s.x/100<x+w-3&&s.y/100+24===y);
      assert.notEqual(index,-1);
    }
    const current=COURSE[index], next=COURSE[index+1];
    let mask=RIGHT;
    if(s.ground&&next&&s.x/100>current[0]+current[1]-14) mask|=JUMP;
    if(!s.ground&&next&&s.x/100>next[0]+next[1]*.70) mask=0;
    trace.push(mask);(practiceStage===null?step:stepPractice)(s,mask);
  }
  return {s,trace:packTrace(trace)};
}

test('entire 12-island course is beatable with a deterministic 60 Hz replay',()=>{
  const {s,trace}=completeRoute();
  assert.equal(s.status,'finished');
  assert.equal(s.gate,3);
  assert.equal(s.falls,0);
  assert.equal(timeText(s.ticks),'0:09.433');
  assert.equal(medal(s),'Gold');
  const reconstructed=replay(trace,true);
  assert.deepEqual(reconstructed.state,s);
  assert.equal(reconstructed.path.length,trace.length+1);
  assert.deepEqual(reconstructed.path.at(-1),[s.x,s.y,s.facing]);
});
test('timeout, malformed, incomplete and post-finish traces cannot become a ghost',()=>{
  const {trace}=completeRoute();
  for(const bad of [null,'','8','0'.repeat(MAX_TICKS+1),'0'.repeat(MAX_TICKS),trace+'0',trace.slice(0,-1)]) assert.equal(replay(bad),null);
  const s=newRun();for(let i=0;i<MAX_TICKS;i++)step(s,0);
  assert.equal(s.status,'timeout');
  assert.equal(beats(s,null),false);
});
test('a fall respawns at the last checkpoint and adds two seconds exactly once',()=>{
  const s=newRun();Object.assign(s,{gate:2,x:103000, y:26500,vy:200,ground:false});
  step(s,0);
  assert.equal(s.gate,2);
  assert.equal(s.x,108000);
  assert.equal(s.falls,1);
  assert.equal(totalTicks(s),PENALTY+1);
  step(s,0);
  assert.equal(s.falls,1);
});
test('a crystal is counted once; break equal times by crystals without ignoring penalties',()=>{
  const s=newRun(), [x,y]=GEMS[0];Object.assign(s,{x:x*100-850,y:y*100-1200,ground:false});
  step(s,0); step(s,0);
  assert.equal(countGems(s.gems),1);
  const best={...s,status:'finished',ticks:301,gems:0,falls:0};
  assert.equal(beats({...best,gems:1},best),true);
  assert.equal(beats({...best,ticks:300,gems:1,falls:1},best),false);
});


test('each practice section stops at its own goal and cannot win a medal or record',()=>{
  for(let stage=0;stage<4;stage++){
    const initial=newPractice(stage);
    assert.equal(initial.gate,stage);
    assert.ok(routeProgress(initial)<6);
    const {s}=completeRoute(stage);
    assert.equal(s.status,'practice-finished');
    assert.equal(s.gate,Math.min(3,stage+1));
    assert.equal(routeProgress(s),100);
    assert.equal(medal(s),null);
    assert.equal(beats(s,null),false);
  }
  assert.throws(()=>newPractice(-1),RangeError);
  assert.throws(()=>newPractice(4),RangeError);
  assert.throws(()=>newPractice(1.5),RangeError);
});

test('the Skybridge display skips unchanged frames but immediately shows score events and the final exact time', () => {
  const prior = newRun();
  assert.equal(shouldRefreshHud(prior, null), true);
  assert.equal(shouldRefreshHud({ ...prior, ticks: 5 }, prior), false);
  assert.equal(shouldRefreshHud({ ...prior, ticks: 6 }, prior), true);
  for (const change of [{ gems: 1 }, { falls: 1 }, { gate: 1 }, { status: 'finished' }, { status: 'timeout' }, { status: 'practice-finished' }]) {
    assert.equal(shouldRefreshHud({ ...prior, ticks: 1, ...change }, prior), true);
  }
  const {s,trace}=completeRoute();
  assert.equal(timeText(totalTicks(s)), '0:09.433');
  assert.deepEqual(replay(trace).state,s);
});
