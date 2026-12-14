import test from 'node:test';
import assert from 'node:assert/strict';
import {cacheKey,createCache} from '../src/cache.js';
import {chart} from '../src/view.js';
const ctx={siteId:'site-a',fromUtc:100,toUtc:200,page:1,pageSize:20};
test('today key shares moving end but isolates site, local date and endpoint',()=>{
 const k=cacheKey('footfall',ctx,'today');
 assert.equal(k,cacheKey('footfall',{...ctx,toUtc:250},'today'));
 for(const changed of [{siteId:'site-b'},{fromUtc:101}])assert.notEqual(k,cacheKey('footfall',{...ctx,...changed},'today'));
 assert.notEqual(k,cacheKey('dwell',ctx,'today'));assert.notEqual(k,cacheKey('footfall',ctx,'yesterday'));
});
test('visitor page and size isolate results',()=>{const k=cacheKey('entries',ctx,'today');assert.notEqual(k,cacheKey('entries',{...ctx,page:2},'today'));assert.notEqual(k,cacheKey('entries',{...ctx,pageSize:50},'today'));});
test('cache retains zeros and distinguishes fresh from stale and expired',()=>{let time=10;const c=createCache({now:()=>time,ttl:20,maxAge:50});c.set('zero',{total:0});assert.equal(c.get('zero').value.total,0);assert.equal(c.get('zero').fresh,true);time=30;assert.equal(c.get('zero').fresh,false);time=60;assert.equal(c.get('zero'),null);});
test('cache is bounded and can be cleared at logout',()=>{const c=createCache({max:2});c.set('a',1);c.set('b',2);c.set('c',3);assert.equal(c.get('a'),null);c.clear();assert.equal(c.get('c'),null);});
test('all-zero chart has distinct axis ticks and accessible label',()=>{const html=chart([{name:'Occupancy',points:[{value:0,label:'00:00'},{value:0,label:'01:00'}]}]);assert.match(html,/all recorded values are zero/);assert.equal((html.match(/>0<\/text>/g)||[]).length,1);assert.equal((html.match(/>1<\/text>/g)||[]).length,1);});
