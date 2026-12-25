import test from 'node:test';
import assert from 'node:assert/strict';
import {validTrace,validTicket,sampleFrame,checkpoint} from '../app/lib/forestChecks.mjs';
test('allow only issued ticket format and bounded controls',()=>{
 assert.ok(validTicket('12222222-1111-4333-8111-333333333333'));
 assert.ok(!validTicket('-'.repeat(36)));
 for(const bad of [false,null,[],['aa'],'2'.repeat(18001),'h','']) assert.ok(!validTrace(bad));
 assert.ok(validTrace('abc012'));
});
test('checkpoint cadence and rejected samples',async()=>{
 assert.ok(sampleFrame(120)&&sampleFrame(480)&&!sampleFrame(481));
 assert.ok((await checkpoint(null,[],'0'.repeat(119))).error);
 const db={query:async()=>({rows:[]})};
 assert.equal((await checkpoint(db,[],'2'.repeat(120))).accepted,false);
});
