export const paths = Object.freeze({login:'/api/auth/login',sites:'/api/sites',dwell:'/api/analytics/dwell',footfall:'/api/analytics/footfall',occupancy:'/api/analytics/occupancy',demographics:'/api/analytics/demographics',entries:'/api/analytics/entry-exit'});
export const socketEvents = Object.freeze({alert:'alert',occupancy:'live_occupancy'});
export const base = 'https://hiring-dev.internal.kloudspot.com';
function requireValue(ok,message){if(!ok)throw new Error(message);}
const numeric=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function rangeBody({siteId,fromUtc,toUtc}){requireValue(typeof siteId==='string'&&siteId&&Number.isSafeInteger(fromUtc)&&Number.isSafeInteger(toUtc)&&fromUtc<=toUtc,'Invalid site or date range.');return {siteId,fromUtc,toUtc};}
export function readSites(raw){requireValue(Array.isArray(raw),'Unexpected site response.');return raw.map(s=>{requireValue(typeof s.siteId==='string'&&typeof s.name==='string'&&typeof s.timezone==='string','Invalid site record.');return {siteId:s.siteId,name:s.name,timezone:s.timezone,city:s.city,country:s.country,zones:Array.isArray(s.zones)?s.zones.filter(z=>typeof z?.zoneId==='string'&&typeof z?.name==='string'):[]};});}
export function readLogin(raw){
 const token=raw?.token;
 requireValue(typeof token==='string'&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token),'Invalid JWT response.');return {token};
}
const metric=(raw,field)=>{requireValue(numeric(raw?.[field]),`Invalid ${field} response.`);return raw[field];};
function entries(raw){requireValue(Array.isArray(raw?.records)&&numeric(raw.totalRecords)&&numeric(raw.totalPages),'Invalid visitor records response.');return {total:raw.totalRecords,totalPages:raw.totalPages,rows:raw.records.map(r=>({name:r.personName,gender:r.gender??'Not provided',entry:r.entryLocal??(numeric(r.entryUtc)?new Date(r.entryUtc).toISOString():'—'),exit:r.exitUtc===null?'Still inside':r.exitLocal??(numeric(r.exitUtc)?new Date(r.exitUtc).toISOString():'—'),dwell:numeric(r.dwellMinutes)?`${r.dwellMinutes} min`:'—'}))};}
// Actual staging response shape: buckets[{utc,local,avg|male,female}].
function buckets(raw,fields){
 requireValue(Array.isArray(raw?.buckets),'Invalid hourly bucket response.');
 const format=new Intl.DateTimeFormat('en-GB',{timeZone:raw.timezone??'UTC',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const seen=new Set();
 return raw.buckets.map(b=>{requireValue(Number.isSafeInteger(b?.utc)&&b.utc>=0&&b.utc<=8640000000000000&&typeof b.local==='string'&&fields.every(f=>numeric(b[f]))&&!seen.has(b.utc),'Invalid hourly bucket.');seen.add(b.utc);return {...b,label:format.format(b.utc)};}).sort((a,b)=>a.utc-b.utc);
}
const points=(rows,field)=>rows.map(b=>({utc:b.utc,label:b.label,value:b[field]}));
export function readOccupancy(raw){return {points:points(buckets(raw,['avg']),'avg')};}
export function readDemographics(raw){const rows=buckets(raw,['male','female']);return {malePoints:points(rows,'male'),femalePoints:points(rows,'female'),male:rows.reduce((sum,b)=>sum+b.male,0),female:rows.reduce((sum,b)=>sum+b.female,0)};}
// No event payload captured. Only accept explicit, site-scoped fields; never infer site total from a zone/floor count.
export function readLiveOccupancy(raw){
 requireValue(typeof raw?.siteId==='string'&&raw.siteId,'Live event lacks site identity.');
 if(numeric(raw.siteOccupancy))return {siteId:raw.siteId,count:raw.siteOccupancy,scope:'site'};
 requireValue(numeric(raw.count),'Live count field not recognized.');
 if(raw.scope==='site'&&!raw.zoneId&&!raw.floorId)return {siteId:raw.siteId,count:raw.count,scope:'site'};
 if(typeof raw.zoneId==='string'&&raw.zoneId)return {siteId:raw.siteId,zoneId:raw.zoneId,count:raw.count,scope:'zone'};
 if(typeof raw.floorId==='string'&&raw.floorId)return {siteId:raw.siteId,zoneId:raw.floorId,count:raw.count,scope:'floor'};
 throw new Error('Live event aggregation scope is unknown.');
}
export function readAlert(raw){
 requireValue(typeof raw?.siteId==='string'&&raw.siteId&&typeof raw.zoneId==='string'&&raw.zoneId&&typeof raw.action==='string'&&['entry','exit'].includes(raw.action.toLowerCase()),'Alert fields not recognized.');
 return {siteId:raw.siteId,action:raw.action,zone:typeof raw.zoneName==='string'?raw.zoneName:raw.zoneId,severity:typeof raw.severity==='string'?raw.severity:'Not provided'};
}
export const contract={loginBody:(email,password)=>({email,password}),loginResponse:readLogin,authHeaders:s=>({Authorization:`Bearer ${s.token}`}),analytics:{
 dwell:{body:rangeBody,read:r=>({minutes:metric(r,'avgDwellMinutes'),...(numeric(r.dwellRecords)?{records:r.dwellRecords}:{})})},
 footfall:{body:rangeBody,read:r=>({total:metric(r,'footfall')})},
 occupancy:{body:rangeBody,read:readOccupancy},
 demographics:{body:rangeBody,read:readDemographics},
 entries:{body:c=>({...rangeBody(c),pageNumber:c.page,pageSize:c.pageSize}),read:entries}
},socket:{url:base,options:s=>({transports:['websocket'],auth:{token:s.token}}),readAlert,readOccupancy:readLiveOccupancy}};
