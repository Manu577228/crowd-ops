import test from 'node:test';import assert from 'node:assert/strict';import {createApi} from '../src/api.js';import {contract,readLogin,rangeBody,readSites} from '../src/contract.js';import {dayRanges,comparison} from '../src/time.js';
const range={siteId:'fixture',fromUtc:1,toUtc:2,page:2,pageSize:20};
test('documented analytics payload and pagination',()=>{assert.deepEqual(rangeBody(range),{siteId:'fixture',fromUtc:1,toUtc:2});assert.deepEqual(contract.analytics.entries.body(range),{siteId:'fixture',fromUtc:1,toUtc:2,pageNumber:2,pageSize:20});assert.throws(()=>rangeBody({}));});
test('documented metric responses preserve zero',()=>{assert.deepEqual(contract.analytics.dwell.read({avgDwellMinutes:0}),{minutes:0});assert.deepEqual(contract.analytics.footfall.read({footfall:25}),{total:25});assert.throws(()=>contract.analytics.footfall.read({}));});
test('entry records distinguish null exits and absent gender',()=>{const v=contract.analytics.entries.read({totalRecords:1,totalPages:1,records:[{personName:'Fixture',entryLocal:'09:00',exitUtc:null,dwellMinutes:null}]});assert.deepEqual(v,{total:1,totalPages:1,rows:[{name:'Fixture',gender:'Not provided',entry:'09:00',exit:'Still inside',dwell:'—'}]});});
test('missing bucket arrays fail explicitly',()=>{assert.throws(()=>contract.analytics.occupancy.read({}));assert.throws(()=>contract.analytics.demographics.read({}));});
test('site selection uses documented GET with bearer header',async()=>{const api=createApi({fetcher:async(url,o)=>{assert.match(url,/\/api\/sites$/);assert.equal(o.method,'GET');assert.equal(o.headers.Authorization,'Bearer a.b.c');return {ok:true,json:async()=>[{siteId:'fixture',name:'Fixture',timezone:'Asia/Dubai'}]};}});assert.equal((await api.sites({token:'a.b.c'}))[0].siteId,'fixture');assert.throws(()=>readSites({}));});
test('login extracts confirmed token envelope and rejects missing token',()=>{assert.deepEqual(readLogin({token:'a.b.c'}),{token:'a.b.c'});assert.throws(()=>readLogin({}));});
test('venue-local today and yesterday use UTC epoch milliseconds',()=>{const now=Date.parse('2026-12-14T12:00:00Z');assert.deepEqual(dayRanges('Asia/Dubai',now),{today:{fromUtc:Date.parse('2026-12-13T20:00:00Z'),toUtc:now},yesterday:{fromUtc:Date.parse('2026-12-12T20:00:00Z'),toUtc:Date.parse('2026-12-13T19:59:59.999Z')}});assert.equal(dayRanges('America/New_York',Date.parse('2026-03-09T12:00:00Z')).yesterday.toUtc-dayRanges('America/New_York',Date.parse('2026-03-09T12:00:00Z')).yesterday.fromUtc+1,23*3600000);assert.equal(comparison(120,100),'+20.0% vs yesterday');});

test('staging occupancy buckets preserve zeros, local time and chronological order',()=>{
 const t=Date.parse('2026-12-14T04:00:00Z');
 const result=contract.analytics.occupancy.read({timezone:'Asia/Dubai',buckets:[{utc:t+3600000,local:'09:00',avg:12.5},{utc:t,local:'08:00',avg:0}]});
 assert.deepEqual(result.points,[{utc:t,label:'08:00',value:0},{utc:t+3600000,label:'09:00',value:12.5}]);
 assert.equal('live' in result,false);
});
test('staging demographics buckets map both series and sum hourly counts',()=>{
 const r=contract.analytics.demographics.read({timezone:'UTC',buckets:[{utc:0,local:'00:00',male:0,female:0},{utc:3600000,local:'01:00',male:4,female:6},{utc:7200000,local:'02:00',male:6,female:4}]});
 assert.equal(r.male,10);assert.equal(r.female,10);assert.deepEqual(r.malePoints.map(p=>p.value),[0,4,6]);assert.deepEqual(r.femalePoints.map(p=>p.value),[0,6,4]);
 assert.deepEqual(contract.analytics.demographics.read({timezone:'UTC',buckets:[]}),{malePoints:[],femalePoints:[],male:0,female:0});
});
test('invalid, negative or duplicate bucket values are rejected',()=>{
 const b={utc:0,local:'00:00',avg:1};
 for(const buckets of [[{...b,avg:-1}],[{...b,avg:'5'}],[b,b]])assert.throws(()=>contract.analytics.occupancy.read({timezone:'UTC',buckets}));
});
test('dwell record count is preserved when provided',()=>assert.deepEqual(contract.analytics.dwell.read({avgDwellMinutes:0,dwellRecords:0}),{minutes:0,records:0}));
test('only confirmed JWT envelope accepted',()=>{assert.throws(()=>readLogin({accessToken:'a.b.c'}));assert.throws(()=>readLogin({token:'not-jwt'}));});
test('site-level counts distinguished from provisional zone and floor payloads',()=>{
 const read=contract.socket.readOccupancy;
 assert.deepEqual(read({siteId:'A',scope:'site',count:0}),{siteId:'A',scope:'site',count:0});
 assert.deepEqual(read({siteId:'A',zoneId:'Z',count:12}),{siteId:'A',scope:'zone',zoneId:'Z',count:12});
 assert.deepEqual(read({siteId:'A',floorId:'F',count:8}),{siteId:'A',scope:'floor',zoneId:'F',count:8});
 assert.throws(()=>read({siteId:'A',count:12}));assert.throws(()=>read({scope:'site',count:12}));
});
test('provisional alert payload requires explicit site and movement',()=>{
 assert.deepEqual(contract.socket.readAlert({siteId:'A',zoneId:'Z',zoneName:'Lobby',action:'entry',severity:'low'}),{siteId:'A',zone:'Lobby',action:'entry',severity:'low'});
 assert.throws(()=>contract.socket.readAlert({zoneId:'Z',action:'entry'}));
 assert.throws(()=>contract.socket.readAlert({siteId:'A',zoneId:'Z',action:'unknown'}));
});
