import {presets,predict,distribution,units,replay} from './elo.mjs?v=3';
import {championship,integrate,wtcLadder,bashLadder} from './standings.mjs?v=3';
import {chart} from './history.mjs?v=3';

const $=id=>document.getElementById(id);
const pct=x=>(x*100).toFixed(1)+'%';
const signed=x=>(x>0?'+':'')+x.toFixed(1);
const colors=['#006652','#e6b450','#50679c'];
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date=d=>!d?'TBC':d.length===4?d:new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const when=d=>d?.length===7?new Date(d+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'}):date(d);
const options=names=>names.map(name=>`<option>${escape(name)}</option>`).join('');
let key,data,test,rows,settings,run,baseline,chosen,full=false,loading=0;

const drawHistory=chart($('plot'),$('legend'),$('asof'));
let wtc=window.WTC_DATA,verified=false,schedule=[],archive=[],sort='rank',direction=1;
const isKnown=f=>f.a!=='TBD' && f.b!=='TBD' && f.n>0;
const names=f=>f.a+' v '+f.b;
const isTeam=(f,t)=>!t||f.a===t||f.b===t;
const futureSeason=f=>key==='wbbl' && (f ? Number(f.date?.slice(0,4))>Number(data.matches.at(-1).group.slice(0,4)) : !data.fixtures.length);
const forecast=f=>{
  const record=f.record?.some(Boolean)?f.record:null;
  return {record,...predict(run,settings,{...f,nextSeason:f.nextSeason??futureSeason(f)},record||undefined)};
};

async function load(next) {
  const seq=++loading;
  const url='./'+next+'.json?v=20261216';
  $('error').textContent='';
  try {
    const response=await fetch(url);
    if (!response.ok) throw Error();
    const fresh=await response.json();
    if (seq!==loading) return;
    data=fresh;
  } catch {
    if (seq===loading) $('error').textContent='Unable to load the archive. Select the competition to try again.';
    return;
  }
  key=next;
  test=key.endsWith('t');
  settings={...presets[key]};
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.key===key)));
  history.replaceState(null,'','?competition='+key);
  $('download').href=url;
  prepare();

  const teams=[...new Set(data.matches.flatMap(m=>[m.a,m.b]))].sort();
  $('a').innerHTML=$('b').innerHTML=options(teams);
  $('fixture-filter').innerHTML='<option value="">All teams</option>'+options(teams);
  $('query').value='';
  $('length').hidden=!test;
  $('season-option').hidden=key!=='wbbl';
  $('length').innerHTML=[1,2,3,4,5,6].map(n=>`<option value="${n}">${n} Test${n===1?'':'s'}</option>`).join('');
  $('home').value=settings.home;
  $('ftitle').textContent=test?'Series forecast':'Match forecast';
  $('coverage').textContent=`${data.matches.length.toLocaleString('en-US')} matches · ${test?rows.length+' series including one-offs':new Set(rows.map(r=>r.group)).size+' seasons'} · Match starts ${when(data.matches[0].date)} – ${when(data.matches.at(-1).date)}`;
  $('method-text').textContent={
    mt:'Men’s Tests use adaptive Elo. The five newest Test nations start at 1,000 and earlier teams at 1,500. The model learns faster after long breaks and from longer series. The home setting is the base advantage. Subtract 60 points for a shared region, then adjust for eight years of host, visitor and head-to-head results.',
    wt:'Women’s Tests use K = 40 per series and a 55% equal-strength draw rate. The limited sample favours keeping the original model. Results within each series are forecast independently.',
    bbl:'BBL uses K = 10 per decided match and keeps the full rating between seasons. The default home advantage is 30 points.',
    wbbl:'WBBL uses K = 30 per decided match, doubled for each team’s first three decisions of the season. Teams keep 25% of their difference from 1,500 each new season. The default home advantage is 70 points.'
  }[key];
  $('schedule-text').textContent={
    mt:'Select a matchup to explore exact scores. Later WTC tours are provisional. Only published opponents and lengths are shown.',
    wt:'The next published women’s Tests. There is no equivalent women’s WTC fixture list.',
    bbl:'Remaining 2026–27 matches and playoff slots. Forecasts are conditional on a result.',
    wbbl:'The 2026–27 season is complete. No verified 2027–28 draw was available at the snapshot. Use the match calculator for a hypothetical fixture.'
  }[key];
  $('drawhead').hidden=!test;
  $('schedule-text').textContent+=' Scroll up for earlier results. Historical predictions replay the model before each '+(test?'series. Scores are home wins – draws – away wins.':'match.');
  sort='rank';direction=1;
  select(schedule.find(isKnown) || null);
  recalc(true);
  if (key==='mt') sync();
}

function select(f) {
  chosen=f;
  full=false;
  $('a').value=f?.a || (test?'Australia':'Sydney Sixers');
  $('b').value=f?.b || (test?'England':'Perth Scorchers');
  $('length').value=f?.n||1;
  $('neutral').checked=!!f?.neutral;
  $('new-season').checked=futureSeason(f);
}
function prepare() {
  if (key==='mt') ({rows,fixtures:schedule}=integrate(data,wtc));
  else {rows=units(data,test);schedule=data.fixtures;}
  baseline=replay(rows,{...settings,home:0}).mse;
  $('next').hidden=!schedule.some(isKnown);
  $('jump').textContent=schedule.length?'Next match':'Latest result';
}

let checking=false,lastCheck=0;
async function sync() {
  if (checking || key!=='mt') return;
  checking=true;lastCheck=Date.now();
  try {
    const response=await fetch('/api/wtc-live',{headers:{Accept:'application/json'}});
    if(!response.ok) throw Error();
    const payload=await response.json();
    const next=championship(wtc,payload.liveData);
    verified=payload.liveDataAvailable && next!==wtc;
    if (key!=='mt') {wtc=next;return;}
    const changed=next.snapshotDate!==wtc.snapshotDate || next.series.some((s,i)=>
      ['homeWins','draws','awayWins'].some(k=>s.actual[k]!==wtc.series[i].actual[k])) ||
      next.teams.some(t=>next.deductions[t.id]!==wtc.deductions[t.id]);
    if (!changed) return;
    const id=chosen?.wtcId;
    wtc=next;
    prepare();
    if (id) select(schedule.find(f=>f.wtcId===id)||schedule.find(isKnown));
    recalc(false,true);
  } catch { verified=false; }
  finally {checking=false;if(key==='mt') ladder();}
}
setInterval(sync,6*3600000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden && Date.now()-lastCheck>3600000) sync()});

function recalc(reset=false,jump=false) {
  settings.home=Number($('home').value);
  $('value').textContent='+'+settings.home;
  run=replay(rows,settings);
  $('comparison').textContent=`Historical mean squared error · ${run.mse.toFixed(4)} at +${settings.home} vs ${baseline.toFixed(4)} at +0 base advantage. Lower is better. Default +${presets[key].home}.`;
  drawHistory(run,rows,reset);
  ladder();
  archive=run.history.filter(u=>!u.open).sort((a,b)=>a.date.localeCompare(b.date)).map(historyRow);
  showForecast();
  fixtures(reset||jump);
}

function showForecast() {
  const f={...chosen,a:$('a').value,b:$('b').value,n:Number($('length').value),neutral:$('neutral').checked,nextSeason:key==='wbbl' && $('new-season').checked};
  const {p,odds,scores,record,gap,q}=forecast(f);
  $('rating-gap').textContent='Adjusted gap '+signed(gap)+' Elo';
  $('fixture-info').textContent=(chosen?[when(f.date),f.label,...f.grounds].filter(Boolean).join(' · '):'Custom matchup')+
    (record?' · Current score '+record.join('–'):'');
  if (q!==undefined) $('fixture-info').textContent+=' · Equal-strength draw setting '+pct(q);
  if (f.nextSeason) $('fixture-info').textContent+=' · After offseason reset';
  const labels=[f.a,'Draw',f.b];
  $('odds').innerHTML='<div class="legend">'+odds.map((v,i)=>!test&&i===1?'':`<div>${escape(labels[i])}<strong>${pct(v)}</strong></div>`).join('')+
    '</div><div class="stack">'+odds.map((v,i)=>`<div style="width:${v*100}%;background:${colors[i]}"></div>`).join('')+'</div>';
  $('scores').innerHTML=test?`
    <div class="row"><h3>Final scorelines</h3><span class="note">Home wins – draws – away wins</span></div>
    <div class="bars">${scores.slice(0,full?scores.length:6).map(s=>{
      const [w,,l]=s.key.split('-').map(Number);
      return `<div class="bar"><span>${s.key.replaceAll('-','–')}</span><div class="track"><div style="width:${100*s.prob/scores[0].prob}%;background:${colors[1-Math.sign(w-l)]}"></div></div><strong>${s.prob<.0005?'&lt;0.1%':pct(s.prob)}</strong></div>`;
    }).join('')}</div>
    ${scores.length>6?`<button id="expand">${full?'Show top six':'All '+scores.length+' scorelines'}</button>`:''}
    <p class="note">Per remaining Test · ${p.map((v,i)=>escape(labels[i])+' '+pct(v)).join(' · ')}</p>`:
    `<p><b>${Math.abs(p[0]-p[2])<1e-10?'Even chances':'Tip · '+escape(p[0]>p[2]?f.a:f.b)}</b></p><p class="note">Forecast conditional on a winner, including a deciding Super Over.</p>`;
  if ($('expand')) $('expand').onclick=()=>{full=!full;showForecast()};
}

function ladder() {
  const box=$('ladder');
  if(key==='wt'){box.replaceChildren();return;}
  const men=key==='mt';
  const {season,complete,table}=men?{table:wtcLadder(wtc,schedule,forecast)}:bashLadder(key,data,run,settings);
  const title=men?'WTC 2025–27':key.toUpperCase()+' '+season;
  const order=column=>sort===column?(direction===1?' ↓':' ↑'):' ↕';
  const metric=men?'PCT':'pts';
  const head=(column,label)=>`<th aria-sort="${sort===column?(direction===1?'descending':'ascending'):'none'}"><button data-sort="${column}">${label} ${metric}${order(column)}</button></th>`;
  const value=v=>men?v.toFixed(2)+'%':v;
  const note=men?`${verified?'Verified':'Saved'} WTC scores through ${when(wtc.snapshotDate)}. Includes deductions. Projected PCT uses Elo for remaining Tests.`:
    complete?'Final league points and preseason expected points, using opening ratings and the full league schedule. Finals excluded.':
    'Projected points include points earned and two times the expected remaining wins. Finals excluded.';
  box.innerHTML=`<div class="row"><h2>${title}</h2><span class="mark">${complete?'League complete':'Standings'}</span></div>
  <div class="shell"><table id="standings"><thead><tr><th>#</th><th class="left">Team</th><th>W</th><th>${men?'D':'NR'}</th><th>L</th><th title="Remaining">R</th><th>${men?'Pts':'NRR'}</th>${head('rank',complete?'Final':'Now')}${men?'':'<th title="Expected total wins">Exp W</th>'}${head('projectedRank',complete?'Preseason':'Projected')}</tr></thead>
  <tbody>${table.sort((a,b)=>direction*(a[sort]-b[sort])).map(t=>`<tr><td>${t[sort]}</td><td class="left">${escape(t.name)}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.r}</td><td>${men?t.points:t.nrr?.toFixed(3)??'—'}</td><td>${value(t.current)}</td>${men?'':'<td>'+t.expectedWins.toFixed(1)+'</td>'}<td>${value(men?t.projected:t.projected.toFixed(1))}</td></tr>`).join('')}</tbody></table></div>
  <p class="note">${note} Select a points or percentage heading to sort. R = remaining.${men?'':' Exp W = expected wins.'}</p>
  ${men?'<a href="/wtc-predictor/">Open WTC predictor ↗</a>':''}`;
}
$('ladder').onclick=e=>{
  const col=e.target.dataset.sort;
  if(!col)return;
  direction=sort===col?-direction:1;
  sort=col;ladder();
  $('ladder').querySelector('[data-sort="'+col+'"]').focus({preventScroll:true});
};

function matchLine(m) {
  if(m.feed) return '<p>WTC feed · '+escape(m.win==='D'?'Draw':m.win+' won')+'</p>';
  const inn=m.innings.map(([team,score])=>team+' '+score).join(' · ');
  return `<p><b>${when(m.date)}</b> · ${escape(m.ground)}<br>${escape(m.result)}<br><small>${escape(inn||'No innings recorded')}</small></p>`;
}
function historyRow(u) {
  const n=u.record.reduce((s,x)=>s+x,0);
  const out=key==='mt'?predict({assess:()=>u},settings,{n}):distribution(u.p,n||1);
  const result=test?(n?u.record.join('–'):'No result'):u.win==='-'?'No result':u.win==='D'?'Tie':u.win;
  const caption=test?u.games.length+' Test'+(u.games.length===1?'':'s'):u.ground;
  const detail=`<details><summary>${escape(caption)}</summary>${u.games.map(matchLine).join('')}<small>Home Elo change ${signed(u.change)}</small></details>`;
  return {u,search:[u.date,names(u),u.group,...u.games.flatMap(m=>[m.ground,m.result])].join(' ').toLowerCase(),
    html:tableRow(u,detail,n||!test?out:null,result)};
}
function tableRow(f,detail,out,result,index) {
  const upcoming=index!==undefined;
  const label=escape(f.a==='TBD'?f.label:names(f));
  const title=upcoming&&isKnown(f)?`<button class="text" data-f="${index}">${label}</button>`:label;
  const prediction=!out?'—':test?out.scores[0].key.replaceAll('-','–'):
    Math.abs(out.odds[0]-out.odds[2])<1e-10?'Even':escape(out.odds[0]>out.odds[2]?f.a:f.b);
  return `<tr ${upcoming?'data-index="'+index+'"':''}><td>${f.estimated?'≈ ':''}${when(f.date)}</td><td class="left">${title}
    <small>${upcoming?(f.record?.some(Boolean)?'In progress':test?(f.n?f.n+' Test'+(f.n===1?'':'s'):'Length TBC'):''):test?'Completed':escape(f.group)}</small></td>
    <td class="left">${detail}</td>${(test?[0,1,2]:[0,2]).map(j=>'<td>'+(out?pct(out.odds[j]):'—')+'</td>').join('')}
    <td class="prediction">${prediction}</td><td>${escape(result)}</td></tr>`;
}
function highlight() {
  $('fixtures').querySelector('.current')?.classList.remove('current');
  $('fixtures').querySelector('[data-index="'+schedule.indexOf(chosen)+'"]')?.classList.add('current');
}
function jumpToNext() {
  const box=$('scroll'),target=$('fixtures').querySelector('[data-index]');
  const table=$('fixtures');
  table.style.marginBottom='';
  if (target) {
    target.setAttribute('data-upcoming','');
    const tail=table.offsetHeight-target.offsetTop;
    table.style.marginBottom=Math.max(0,box.clientHeight-table.tHead.offsetHeight-tail)+'px';
  }
  if (!target && !$('fixtures').querySelector('details')) {box.scrollTop=0;return;}
  box.scrollTop=target?target.offsetTop-$('fixtures').tHead.offsetHeight:box.scrollHeight;
}
function fixtures(jump=false) {
  const filter=$('fixture-filter').value,q=$('query').value.trim().toLowerCase();
  $('fixtures').style.marginBottom='';
  const past=archive.filter(r=>isTeam(r.u,filter)&&r.search.includes(q)).map(r=>r.html);
  const next=schedule.map((f,i)=>{
    if(!isTeam(f,filter)||![f.date,names(f),f.label,...f.grounds,...(f.playedGames||[]).map(m=>m.ground)].join(' ').toLowerCase().includes(q))return '';
    const detail=escape(test?f.label:f.grounds[0]||'TBC')+(f.neutral?' · neutral':'')+
      (f.playedGames?.length?`<details><summary>Played</summary>${f.playedGames.map(matchLine).join('')}</details>`:'')+
      (test&&f.grounds.length?`<details><summary>Venues</summary>${f.grounds.map(g=>'<p>'+escape(g)+'</p>').join('')}</details>`:'');
    return tableRow(f,detail,isKnown(f)?forecast(f):null,f.record?.some(Boolean)?f.record.join('–'):'—',i);
  });
  $('fixtures').tBodies[0].innerHTML=past.concat(next).join('')||'<tr><td colspan="8">No matching games</td></tr>';
  highlight();
  if(jump && (filter||q) && !next.some(Boolean)) $('scroll').scrollTop=0;
  else if(jump)jumpToNext();
  else $('fixtures').querySelector('[data-index]')?.setAttribute('data-upcoming','');
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>load(b.dataset.key));
$('home').oninput=()=>recalc();
$('reset').onclick=()=>{$('home').value=presets[key].home;recalc()};
$('fixture-filter').onchange=()=>fixtures(true);
$('query').oninput=()=>fixtures(true);
$('jump').onclick=()=>{$('fixture-filter').value=$('query').value='';fixtures(true)};
$('next').onclick=()=>{select(schedule.find(isKnown));showForecast();highlight();jumpToNext()};
$('fixtures').onclick=e=>{
  if (!e.target.hasAttribute('data-f')) return;
  select(schedule[Number(e.target.dataset.f)]);
  showForecast();highlight();$('forecast').scrollIntoView({block:'start'});
};
for (const id of ['a','b','length','neutral','new-season']) $(id).onchange=()=>{
  if ($('a').value===$('b').value) {
    const other=$(id==='a'?'b':'a');
    other.selectedIndex=other.selectedIndex===0?1:0;
  }
  if (id!=='neutral') chosen=null;
  full=false;showForecast();highlight();
};
const requested=new URLSearchParams(location.search).get('competition');
load(Object.hasOwn(presets,requested)?requested:'mt');
