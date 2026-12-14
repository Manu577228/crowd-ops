// Limit concurrent read-heavy requests to avoid overwhelming staging.
export async function runLimited(items, limit, task, active=()=>true) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('Invalid concurrency limit');
  let next=0;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    while(active() && next<items.length){ const item=items[next++]; await task(item); }
  }));
}
