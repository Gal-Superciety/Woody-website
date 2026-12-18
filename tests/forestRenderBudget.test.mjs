import test from 'node:test';
import assert from 'node:assert/strict';
import { forestViewport, visibleForestSpan } from '../app/forest-adventure/renderBudget.mjs';

test('a portrait-sized mobile stage uses fewer pixels without changing the course viewport', () => {
  const desktop=forestViewport(960,540);
  const mobile=forestViewport(340,191.25);
  assert.equal(mobile.logicalWidth,desktop.logicalWidth);
  assert.deepEqual(desktop,{logicalWidth:960,backingWidth:960,backingHeight:540});
  assert.deepEqual(mobile,{logicalWidth:960,backingWidth:510,backingHeight:287});
});
test('wide fullscreen framing and missing resize values are bounded', () => {
  assert.equal(forestViewport(900,320).logicalWidth,1519);
  assert.equal(forestViewport(1920,200).logicalWidth,2400);
  assert.equal(forestViewport(0,0).logicalWidth,960);
});
test('edge effects and intersecting objects are kept; remote sprites are skipped', () => {
  assert.equal(visibleForestSpan(70,50,200,960),true);
  assert.equal(visibleForestSpan(30,40,200,960),false);
  assert.equal(visibleForestSpan(1220,0,200,960),true);
  assert.equal(visibleForestSpan(1500,50,200,960),false);
});
