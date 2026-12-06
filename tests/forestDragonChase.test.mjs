import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHASE_START, CHASE_LIP, CHASE_EXIT, CHASE_BRIDGES, createDragonChase, dragonChaseSurfaces, stepDragonChase } from '../app/forest-adventure/dragonChase.mjs';

test('chase begins only at the bridge checkpoint, with room to react',()=>{
 const state=createDragonChase(456);
 assert.equal(stepDragonChase(state,CHASE_START-1,1,true),undefined);
 assert.equal(state.elapsed,0);
 assert.equal(stepDragonChase(state,CHASE_START,.016,true),'started');
 const before=state.front;
 for(let i=0;i<50;i++)stepDragonChase(state,CHASE_START,1/60,true);
 assert.equal(state.front,before);
});

test('both rope spans collapse into the wake behind the dragon and reset on retry',()=>{
 const state=createDragonChase(456);
 stepDragonChase(state,CHASE_START,0,true);
 for(let i=0;i<215;i++) stepDragonChase(state,CHASE_EXIT-1,1/60,true);
 const boards=state.boards.filter(v=>v.fallenAt!==null);
 assert.ok(boards.length>0&&boards.length<state.boards.length);
 const fast=createDragonChase(456);
 stepDragonChase(fast,CHASE_START,0,true);
 stepDragonChase(fast,5060,.5,true);
 assert.ok(fast.boards.some(v=>v.fallenAt!==null));
 assert.ok(fast.boards.filter(v=>v.fallenAt!==null).every(v=>v.x+v.w<4952));
 assert.ok(boards.every(v=>v.x+v.w<Math.max(state.front-10,CHASE_EXIT-109)));
 assert.ok(dragonChaseSurfaces(state)[0].x>CHASE_LIP);
 assert.deepEqual(dragonChaseSurfaces(createDragonChase(456)).map(v=>[v.x,v.x+v.w]),CHASE_BRIDGES);
});

test('standing still loses; a steady pace with two reasonable jumps escapes',()=>{
 const stalled=createDragonChase(456);
 stepDragonChase(stalled,CHASE_START,0,true);
 let caught=false;
 for(let i=0;i<240&&!caught;i++)caught=stepDragonChase(stalled,CHASE_START,1/60,true)==='caught';
 assert.equal(caught,true);
 const runner=createDragonChase(456);
 let x=CHASE_START,escaped=false;
 for(let i=0;i<220&&!escaped;i++){
  const event=stepDragonChase(runner,x,1/60,x>CHASE_EXIT);
  assert.notEqual(event,'caught');
  escaped=event==='escaped';
  x+=280/60;
 }
 assert.equal(escaped,true);
 assert.ok(CHASE_BRIDGES[1][0]-CHASE_BRIDGES[0][1]<100);
 assert.ok(CHASE_EXIT-CHASE_BRIDGES[1][1]<100);
});

test('crossing the river in mid-air is not enough to clear the chase',()=>{
 const state=createDragonChase(456);
 stepDragonChase(state,CHASE_START,0,true);
 assert.equal(stepDragonChase(state,CHASE_EXIT+5,.016,false),undefined);
 assert.equal(stepDragonChase(state,CHASE_EXIT+5,.016,true),'escaped');
 assert.equal(stepDragonChase(state,CHASE_START,.016,true),undefined);
});
