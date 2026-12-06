import test from 'node:test';
import assert from 'node:assert/strict';
import { woodyRunnerPose } from '../app/forest-adventure/woodyRunner.mjs';

const idle={ground:true,vx:0,vy:0,invuln:0,shotCooldown:0};
test('WOODY runner selects idle, run, jumping, falling and hit reactions',()=>{
  assert.equal(woodyRunnerPose(idle,0).name,'idle');
  assert.equal(woodyRunnerPose({...idle,vx:-280},.17).name,'run');
  assert.equal(woodyRunnerPose({...idle,ground:false,vy:-450},.17).name,'jump');
  assert.equal(woodyRunnerPose({...idle,ground:false,vy:450},.17).name,'fall');
  assert.equal(woodyRunnerPose({...idle,invuln:1.42},.17).name,'hurt');
});
test('running swings opposite feet without changing player state',()=>{
  const player=Object.freeze({...idle,vx:280});
  const first=woodyRunnerPose(player,0),second=woodyRunnerPose(player,Math.PI/22);
  assert.ok(first.nearY<0&&first.farY===0);
  assert.ok(second.farY<0&&second.nearY===0);
  assert.equal(woodyRunnerPose({...idle,shotCooldown:.27},0).firing,true);
  assert.equal(woodyRunnerPose(idle,3.7).blink,true);
  assert.equal(player.vx,280);
});
