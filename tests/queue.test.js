import test from 'node:test';
import assert from 'node:assert/strict';
import {runLimited} from '../src/queue.js';
test('analytics queue never runs more than two requests',async()=>{
 let running=0,peak=0,completed=[];
 await runLimited([1,2,3,4,5],2,async i=>{peak=Math.max(peak,++running);await new Promise(r=>setTimeout(r,5));completed.push(i);running--;});
 assert.equal(peak,2);assert.equal(completed.length,5);
});
test('canceled views do not start queued analytics',async()=>{
 let active=true,started=[];await runLimited([1,2,3],1,async i=>{started.push(i);active=false;},()=>active);assert.deepEqual(started,[1]);
});
