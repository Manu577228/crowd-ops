export const esc=value=>String(value??'—').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
export const formatNumber=n=>Number.isFinite(n)?new Intl.NumberFormat('en-IN').format(n):'—';
export function chart(series,key="chart"){
  const valid=series.filter(s=>Array.isArray(s.points)&&s.points.some(p=>Number.isFinite(p.value)));
  if(!valid.length)return '<div class="empty chart-empty">No verified data available</div>';
  const all=valid.flatMap(s=>s.points.map(p=>p.value).filter(Number.isFinite));
  const max=Math.max(1,...all), min=Math.min(0,...all), range=max-min;
  const n=Math.max(2,...valid.map(s=>s.points.length));
  const x=i=>40+i*640/(n-1), y=v=>156-(v-min)*132/range;
  const palette=['#287c70','#5b9eaa'];
  const lines=valid.map((s,j)=>{let d='',started=false;s.points.forEach((p,i)=>{if(!Number.isFinite(p.value)){started=false;return;}d+=`${started?'L':'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)} `;started=true;});return `<path d="${d}" fill="none" stroke="${palette[j%2]}" stroke-width="2" stroke-linejoin="round"/>`;}).join('');
  const ticks=max===1&&min===0?[0,1]:[...new Set([0,1,2,3].map(i=>Number((min+range*i/3).toFixed(2))))];
  const rows=valid.flatMap(s=>s.points.map(p=>`<tr><td>${esc(s.name)}</td><td>${esc(p.label)}</td><td>${esc(formatNumber(p.value))}</td></tr>`)).join('');
  const dataTable=`<details class="chart-data" id="chart-data-${esc(key)}"><summary>View chart data</summary><div class="table-scroll"><table><caption class="sr-only">${esc(valid.map(s=>s.name).join(' and '))} chart values</caption><thead><tr><th scope="col">Series</th><th scope="col">Time</th><th scope="col">Count</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  const labels=ticks.map(v=>{return `<line x1="40" x2="680" y1="${y(v)}" y2="${y(v)}" stroke="#e2ebea" stroke-dasharray="3 4"/><text x="34" y="${y(v)+4}" text-anchor="end">${v}</text>`;}).join('');
  return `<svg class="chart-svg" viewBox="0 0 700 184" role="img" aria-label="${esc(valid.map(s=>s.name).join(' and '))} time series${all.every(v=>v===0)?' — all recorded values are zero':''}">${labels}${lines}<text x="40" y="179">${esc(valid[0].points[0]?.label??'')}</text><text x="680" y="179" text-anchor="end">${esc(valid[0].points.at(-1)?.label??'')}</text></svg><div class="legend">${valid.map((s,i)=>`<span><i style="background:${palette[i%2]}"></i>${esc(s.name)}</span>`).join('')}</div>${dataTable}`;
}
