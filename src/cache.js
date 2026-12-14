// Session-scoped memory only. Today's moving end time intentionally shares a key.
export function cacheKey(key,ctx,period){return JSON.stringify([key,ctx.siteId,period,ctx.fromUtc,period==='today'?null:ctx.toUtc,key==='entries'?ctx.page:null,key==='entries'?ctx.pageSize:null]);}
export function createCache({now=Date.now,ttl=60000,maxAge=600000,max=60}={}){
 const items=new Map();
 return {get(key){const item=items.get(key);if(!item)return null;const age=now()-item.at;if(age>=maxAge){items.delete(key);return null;}return {...item,fresh:age<ttl};},set(key,value){items.delete(key);items.set(key,{value,at:now()});while(items.size>max)items.delete(items.keys().next().value);},clear(){items.clear();}};
}
