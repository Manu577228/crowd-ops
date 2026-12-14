import test from 'node:test';
import assert from 'node:assert/strict';
import {connectLive} from '../src/live.js';
import {socketEvents} from '../src/contract.js';

test('unconfigured realtime integration fails closed',async()=>{
  const statuses=[];
  const stop=await connectLive({}, {status:s=>statuses.push(s)},null,()=>{throw Error('unexpected socket')});
  assert.deepEqual(statuses,['Not configured']);stop();
});
test('confirmed Socket.IO events dispatch through adapters and clean up',async()=>{
  const listeners=new Map(), received=[], statuses=[];
  let disconnected=false, connected=false;
  const fake={on:(name,fn)=>listeners.set(name,fn),connect:()=>{connected=true;listeners.get('connect')()},removeAllListeners:()=>listeners.clear(),disconnect:()=>{disconnected=true}};
  const mapping={url:'https://example.invalid',options:()=>({transports:['websocket']}),readAlert:r=>({action:r.fixture}),readOccupancy:r=>{if(!Number.isFinite(r.fixture))throw Error('invalid');return {count:r.fixture}}};
  const cleanup=await connectLive({}, {status:s=>statuses.push(s),alert:a=>received.push(a),occupancy:o=>received.push(o)},mapping,(url,options)=>{assert.equal(url,mapping.url);assert.equal(options.autoConnect,false);return fake});
  assert.deepEqual(socketEvents,{alert:'alert',occupancy:'live_occupancy'});
  assert.ok(connected);listeners.get('alert')({fixture:'entry'});listeners.get('live_occupancy')({fixture:12});listeners.get('live_occupancy')({});
  assert.deepEqual(received,[{action:'entry'},{count:12}]);assert.deepEqual(statuses,['Connected','Invalid occupancy payload']);
  cleanup();assert.equal(listeners.size,0);assert.ok(disconnected);
});
