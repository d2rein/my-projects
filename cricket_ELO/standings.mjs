import {units,replay,predict} from './elo.mjs?v=3';

const total=record=>record.reduce((s,n)=>s+n,0);
const score=a=>[a.homeWins,a.draws,a.awayWins];
const names=wtc=>Object.fromEntries(wtc.teams.map(t=>[t.id,t.name]));
const dateOnly=d=>d.length===7?d+'-01':d;
export function championship(saved,live) {
  if (!live?.snapshotDate || live.snapshotDate<saved.snapshotDate || !live.deductions) return saved;
  for (const s of saved.series) {
    const a=live.seriesActuals?.[s.id];
    if (!a || !score(a).every((x,i)=>Number.isInteger(x)&&x>=score(s.actual)[i]) || total(score(a))>s.matches) return saved;
  }
  if (!saved.teams.every(t=>Number.isFinite(live.deductions[t.id]))) return saved;
  return {...saved,snapshotDate:live.snapshotDate,deductions:live.deductions,
    series:saved.series.map(s=>({...s,actual:live.seriesActuals[s.id]}))};
}

// Extend only this cycle's remaining fixtures. Keep feed totals out of the
// scorecard archive until a complete series can be rated as one unit.
export function integrate(data,wtc) {
  const byId=names(wtc),rows=units(data,true),fixtures=[];
  for (const f of data.fixtures) {
    const s=f.date && f.date<'2027-06' && wtc.series.find(s=>byId[s.home]===f.a && byId[s.away]===f.b && f.n===s.matches);
    if (!s) { fixtures.push(f);continue; }
    const record=score(s.actual), played=total(record);
    const open=rows.find(r=>r.open && r.group===f.group);
    const prior=open?total(open.record):0;
    const fixture={...f,wtcId:s.id,record,playedGames:open?.games||[],grounds:f.grounds.slice(Math.max(0,played-prior))};
    if (played<f.n) {
      const nextEnd=s.actual.remainingDates?.[0];
      if (played>prior && nextEnd) {
        fixture.date=new Date(Date.parse(nextEnd)-4*86400000).toISOString().slice(0,10);
        fixture.estimated=true;
      }
      fixtures.push(fixture);
      continue;
    }
    const dates=s.actual.endDates||[];
    const last=dates.length===f.n?dates.at(-1):null;
    const completedDate=last && last<=wtc.snapshotDate?last:wtc.snapshotDate;
    const games=open?[...open.games]:[];
    const sequence=s.actual.results || record.flatMap((n,i)=>Array(n).fill([s.home,'D',s.away][i]));
    const pending=sequence.map(id=>byId[id]||'D');
    for (const g of games) {
      const i=pending.indexOf(g.win);
      if (i>=0) pending.splice(i,1);
    }
    for (const win of pending) games.push({win,date:completedDate,feed:true});
    const row={...f,date:open?.date||dateOnly(f.date),record,games,open:false,completedDate,
      group:f.group||'wtc-'+s.id,index:open?.index??data.matches.length+s.id,end:completedDate};
    if (open) rows.splice(rows.indexOf(open),1);
    rows.push(row);
  }
  fixtures.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
  return {rows,fixtures};
}

function ranked(teams) {
  const current=[...teams].sort((a,b)=>b.current-a.current || (b.nrr??0)-(a.nrr??0) || a.name.localeCompare(b.name));
  current.forEach((t,i)=>t.rank=i+1);
  [...teams].sort((a,b)=>b.projected-a.projected||a.rank-b.rank).forEach((t,i)=>t.projectedRank=i+1);
  return current;
}
function team(name) {
  return {name,w:0,d:0,l:0,r:0,points:0,extra:0};
}
export function wtcLadder(wtc,fixtures,forecast) {
  const teams=Object.fromEntries(wtc.teams.map(t=>[t.id,team(t.name)]));
  for (const s of wtc.series) {
    const [w,d,l]=score(s.actual), remaining=s.matches-w-d-l;
    const f=fixtures.find(f=>f.wtcId===s.id);
    const p=remaining?forecast(f).p:[0,0,0];
    for (const [id,x,y,i] of [[s.home,w,l,0],[s.away,l,w,2]]) {
      const t=teams[id];
      t.w+=x;t.d+=d;t.l+=y;t.r+=remaining;
      t.extra+=remaining*(12*p[i]+4*p[1]);
    }
  }
  for (const [id,t] of Object.entries(teams)) {
    const played=t.w+t.d+t.l;
    t.points=12*t.w+4*t.d+wtc.deductions[id];
    t.current=played?100*t.points/(12*played):0;
    t.projected=100*(t.points+t.extra)/(12*(played+t.r));
  }
  return ranked(Object.values(teams));
}

// Published net run rates for the archive snapshot. Never project a future NRR.
const rates={
  bbl:{'Sydney Sixers':2.800,'Perth Scorchers':1.221,'Melbourne Renegades':-1.221,'Brisbane Heat':-2.800},
  wbbl:{'Sydney Sixers':.893,'Perth Scorchers':.586,'Melbourne Renegades':-.283,'Brisbane Heat':.516,
    'Adelaide Strikers':.053,'Sydney Thunder':-.097,'Melbourne Stars':-.445,'Hobart Hurricanes':-1.290}
};
export function bashLadder(key,data,run,settings) {
  const season=data.matches.at(-1).group;
  const games=data.matches.filter(m=>m.group===season).slice(0,40);
  const teams=new Map([...run.teams.keys()].map(name=>[name,team(name)]));
  for (const m of games) for (const name of [m.a,m.b]) {
    const t=teams.get(name);
    if (m.win===name) t.w++;
    else if (m.win==='-'||m.win==='D') t.d++;
    else t.l++;
  }
  const complete=games.length===40;
  const before=complete?replay(units({matches:data.matches.filter(m=>m.group!==season),fixtures:[]},false),settings):run;
  const schedule=complete?games:data.fixtures.slice(0,40-games.length);
  for (const f of schedule) {
    if (f.a==='TBD'||f.b==='TBD') continue;
    const {p}=predict(before,settings,{...f,n:1,nextSeason:complete});
    for (const [name,i] of [[f.a,0],[f.b,2]]) {
      const t=teams.get(name);
      if (!complete) t.r++;
      t.extra+=2*p[i];
    }
  }
  for (const t of teams.values()) {
    t.current=t.points=2*t.w+t.d;
    t.expectedWins=(complete?0:t.w)+t.extra/2;
    t.projected=(complete?0:t.points)+t.extra;
    if (season==='2026–27' && games.length===(key==='bbl'?2:40)) t.nrr=rates[key][t.name];
  }
  return {season,complete,table:ranked([...teams.values()])};
}
