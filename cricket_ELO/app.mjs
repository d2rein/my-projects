import {probabilities,distribution,units,replay} from './elo.mjs?v=1';

const presets={
  mt:{home:90,k:40,draw:.30},
  wt:{home:0,k:40,draw:.55},
  bbl:{home:30,k:24,draw:0},
  wbbl:{home:40,k:24,draw:0}
};
const $=id=>document.getElementById(id);
const pct=x=>(x*100).toFixed(1)+'%';
const signed=x=>(x>0?'+':'')+x.toFixed(1);
const colors=['#006652','#e6b450','#50679c'];
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date=d=>!d?'TBC':d.length===4?d:new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const when=d=>d?.length===7?new Date(d+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'}):date(d);
const options=names=>names.map(name=>`<option>${escape(name)}</option>`).join('');
let key,data,test,rows,settings,run,baseline,chosen,page,full=false,loading=0;
const rating=t=>run.teams.get(t)?.rating ?? 1500;
const isKnown=f=>f.a!=='TBD' && f.b!=='TBD' && f.n>0;
const names=f=>f.a+' v '+f.b;
const isTeam=(f,t)=>!t||f.a===t||f.b===t;
const forecast=f=>{
  const p=probabilities(rating(f.a),rating(f.b),f.neutral?0:settings.home,settings.draw);
  const record=f.group?rows.find(u=>u.group===f.group)?.record:null;
  return {p,record,...distribution(p,f.n,record||[0,0,0])};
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
  rows=units(data,test);
  baseline=replay(rows,{...settings,home:0}).mse;
  const teams=[...new Set(data.matches.flatMap(m=>[m.a,m.b]))].sort();
  $('a').innerHTML=$('b').innerHTML=options(teams);
  $('fixture-filter').innerHTML=$('team').innerHTML='<option value="">All teams</option>'+options(teams);
  $('view').innerHTML=options(test?['Series','Matches']:['Matches','Seasons']);
  $('query').value='';
  $('length').hidden=!test;
  $('length').innerHTML=[1,2,3,4,5,6].map(n=>`<option value="${n}">${n} Test${n===1?'':'s'}</option>`).join('');
  $('home').value=settings.home;
  $('basis').textContent=test?'After each series':'After each match';
  $('played').textContent=test?'Series':'Rated';
  $('ftitle').textContent=test?'Series forecast':'Match forecast';
  $('coverage').textContent=`${data.matches.length.toLocaleString('en-US')} matches · ${test?rows.length+' series including one-offs':new Set(rows.map(r=>r.group)).size+' seasons'} · Match starts ${when(data.matches[0].date)} – ${when(data.matches.at(-1).date)}`;
  $('method-text').textContent=test?
    `K = ${settings.k} per series. The equal-strength draw assumption is ${pct(settings.draw)} per Test. A series uses the same pre-series ratings for each Test. Remaining results are treated as independent. Completed Tests are fixed in a live series.`:
    `K = ${settings.k} per match. Forecasts are conditional on a winner. The model carries ratings across seasons and does not forecast rain or washouts.`;
  $('rank-note').textContent=test?'Change is from the last completed series. The last column shows the year of that update. One-off Tests count as a series.':'Change is from the last rated match. The last column shows the year. No-results do not move ratings.';
  $('schedule-text').textContent={
    mt:'Select a matchup to explore exact scores. Later WTC tours are provisional. Only published opponents and lengths are shown.',
    wt:'The next published women’s Tests. There is no equivalent women’s WTC fixture list.',
    bbl:'Remaining 2026–27 matches and playoff slots. Forecasts are conditional on a result.',
    wbbl:'The 2026–27 season is complete. No verified 2027–28 draw was available at the snapshot. Use the match calculator for a hypothetical fixture.'
  }[key];
  $('drawhead').hidden=!test;
  $('next').hidden=!data.fixtures.some(isKnown);
  page=0;
  select(data.fixtures.find(isKnown) || null);
  recalc();
}

function select(f) {
  chosen=f;
  full=false;
  $('a').value=f?.a || 'Sydney Sixers';
  $('b').value=f?.b || 'Perth Scorchers';
  $('length').value=f?.n||1;
  $('neutral').checked=!!f?.neutral;
}
function spark(path) {
  const p=path.slice(-21),min=Math.min(...p),span=Math.max(1,Math.max(...p)-min);
  const points=p.map((v,i)=>[i*82/(p.length-1||1),23-21*(v-min)/span].join(',')).join(' ');
  return `<svg width="84" height="26" viewBox="-1 0 84 26" aria-label="Recent Elo trend"><polyline fill="none" stroke="${p.at(-1)>=p[0]?colors[0]:'#b05537'}" stroke-width="2" points="${points}"/></svg>`;
}
function recalc() {
  settings.home=Number($('home').value);
  $('value').textContent='+'+settings.home;
  run=replay(rows,settings);
  $('comparison').textContent=`Historical mean squared error · ${run.mse.toFixed(4)} at +${settings.home} vs ${baseline.toFixed(4)} on neutral grounds. Lower is better. Fitted default +${presets[key].home}.`;
  $('ranks').tBodies[0].innerHTML=[...run.teams.values()].sort((a,b)=>b.rating-a.rating).map((r,i)=>
    `<tr><td>${i+1}</td><td class="left"><button class="text" data-team="${escape(r.name)}">${escape(r.name)}</button></td>
    <td><b>${Math.round(r.rating)}</b></td><td class="${r.change>=0?'good':'bad'}">${signed(r.change)}</td><td>${spark(r.path)}</td><td>${r.played}</td><td>${r.last.slice(0,4)}</td></tr>`).join('');
  showForecast();
  fixtures();
  archive();
}

function showForecast() {
  const f={...chosen,a:$('a').value,b:$('b').value,n:Number($('length').value),neutral:$('neutral').checked};
  const {p,odds,scores,record}=forecast(f);
  const gap=rating(f.a)-rating(f.b)+(f.neutral?0:settings.home);
  $('rating-gap').textContent='Adjusted gap '+signed(gap)+' Elo';
  $('fixture-info').textContent=(chosen?[when(f.date),f.label,...f.grounds].filter(Boolean).join(' · '):'Custom matchup')+
    (record?' · Current score '+record.join('–'):'');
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
    '<p class="note">Chance of winning a completed match, including a deciding Super Over.</p>';
  if ($('expand')) $('expand').onclick=()=>{full=!full;showForecast()};
}

function fixtures() {
  const filter=$('fixture-filter').value;
  $('fixture-filter').hidden=$('fixtures').hidden=!data.fixtures.length;
  if (!data.fixtures.length) {
    $('fixtures').tBodies[0].replaceChildren();
    return;
  }
  $('fixtures').tBodies[0].innerHTML=data.fixtures.map((f,i)=>{
    if (!isTeam(f,filter)) return '';
    const known=isKnown(f), odds=known?forecast(f).odds:[];
    const label=f.a==='TBD'?f.label:names(f);
    return `<tr class="${f===chosen?'current':''}"><td>${when(f.date)}</td><td class="left">${known?`<button class="text" data-f="${i}">${escape(label)}</button>`:escape(label)}
    ${test&&f.a!=='TBD'?`<br><small>${f.n?f.n+' Test'+(f.n===1?'':'s'):'Length TBC'}${f.group?' · in progress':''}</small>`:''}</td>
    <td class="left">${escape(test?f.label:(f.grounds[0]||'TBC'))}${f.neutral?' · neutral':''}</td>
    ${[0,1,2].map(j=>!test&&j===1?'':`<td>${known?pct(odds[j]):'—'}</td>`).join('')}</tr>`;
  }).join('')||'<tr><td colspan="6">No published fixtures for this team.</td></tr>';
}

function matchLine(m) {
  const inn=m.innings.map(([team,score])=>team+' '+score).join(' · ');
  return `<p><b>${when(m.date)}</b> · ${escape(m.ground)}${m.neutral?' · neutral':''}<br>${escape(m.result)}<br><small>${escape(inn||'No innings recorded')}</small></p>`;
}
function archive() {
  const t=$('team').value,q=$('query').value.trim().toLowerCase(), mode=$('view').value;
  const matches=m=>isTeam(m,t)&&(!q||[m.a,m.b,m.date,m.ground,m.result].join(' ').toLowerCase().includes(q));
  const table=$('results');
  let list,headers;
  if (mode==='Seasons') {
    const seasons=new Map();
    for (const r of run.history) {
      if (!seasons.has(r.group)) seasons.set(r.group,[]);
      seasons.get(r.group).push(r);
    }
    list=[...seasons].reverse().map(([year,all])=>({year,all,games:all.filter(matches)})).filter(s=>s.games.length);
    headers=['Season','Matches','Final','Winner'];
  } else if(mode==='Matches'&&test) {
    list=data.matches.filter(matches).reverse();
    headers=['Date','Match','Result & innings','Ground'];
  } else {
    list=run.history.filter(u=>u.games.some(matches)).reverse();
    headers=[test?'Start':'Date','Matchup',test?'Score & match details':'Result & innings','Elo Δ · first team'];
  }
  $('archive-note').textContent='Select a result for innings totals. '+(mode==='Series'?'Scores show home wins, draws and away wins.':mode==='Seasons'?'Expand a season to see the matching games.':'Scores use runs/wickets. A trailing d means declared.');
  table.tHead.innerHTML='<tr>'+headers.map((h,j)=>`<th class="${j===2?'left':''}">${h}</th>`).join('')+'</tr>';
  const size=20;
  table.tBodies[0].innerHTML=list.slice(page*size,(page+1)*size).map(u=>{
    if (mode==='Seasons') {
      const final=u.all.at(-1), open=data.fixtures.length&&u.year===data.matches.at(-1).group;
      return `<tr><td>${u.year}</td><td>${u.games.length}</td><td><details><summary>${open?'Season in progress':escape(names(final))}</summary>${u.games.map(matchLine).join('')}</details></td><td>${open?'Pending':escape(final.win)}</td></tr>`;
    }
    const games=u.games||[u], line=mode==='Series'?u.record.join('–')+(u.open?' · in progress':''):u.result;
    return `<tr><td>${when(u.date)}</td><td>${escape(names(u))}</td>
      <td><details><summary>${escape(line)}</summary>${games.map(matchLine).join('')}</details></td>
      <td>${!u.games?escape(u.ground):u.open||u.win==='-'?'—':signed(u.change)}</td></tr>`;
  }).join('')||'<tr><td colspan="4">No matching results</td></tr>';
  $('prev').disabled=!page;
  $('more').disabled=(page+1)*size>=list.length;
  $('page').textContent=list.length?`${page*size+1}–${Math.min((page+1)*size,list.length)} of ${list.length}`:'0 results';
}

document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>load(b.dataset.key));
$('home').oninput=recalc;
$('reset').onclick=()=>{$('home').value=presets[key].home; recalc()};
$('fixture-filter').onchange=fixtures;
$('next').onclick=()=>{select(data.fixtures.find(isKnown));showForecast();fixtures()};
$('fixtures').onclick=e=>{
  if (!e.target.hasAttribute('data-f')) return;
  select(data.fixtures[Number(e.target.dataset.f)]);
  showForecast();fixtures();$('forecast').scrollIntoView({block:'start'});
};
for (const id of ['a','b','length','neutral']) $(id).onchange=()=>{
  if ($('a').value===$('b').value) {
    const other=$(id==='a'?'b':'a');
    other.selectedIndex=other.selectedIndex===0?1:0;
  }
  if (id!=='neutral') chosen=null;
  full=false;showForecast();fixtures();
};
$('ranks').onclick=e=>{
  if (!e.target.dataset.team) return;
  $('team').value=e.target.dataset.team;
  $('query').value='';page=0;archive();$('archive').scrollIntoView();
};
for (const id of ['team','view','query']) $(id).oninput=()=>{page=0;archive()};
$('prev').onclick=()=>{page--;archive();$('archive').scrollIntoView()};
$('more').onclick=()=>{page++;archive();$('archive').scrollIntoView()};
const requested=new URLSearchParams(location.search).get('competition');
load(Object.hasOwn(presets,requested)?requested:'mt');
