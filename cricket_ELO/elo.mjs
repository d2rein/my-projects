// The Davidson extension of Bradley–Terry allows draws. With drawRate=0
// this reduces to the usual 400-point Elo curve.
export function probabilities(a,b,home,drawRate) {
  const ratio = 10 ** ((a + home - b) / 400);
  const draw = 2 * drawRate / (1 - drawRate) * Math.sqrt(ratio);
  const total = ratio + draw + 1;
  return [ratio / total, draw / total, 1 / total];
}

export function distribution(p, length, played = [0,0,0]) {
  const remaining = length - played.reduce((x,y)=>x+y,0);
  if (remaining < 0) throw Error("More results than scheduled matches");
  let states = new Map([[played.join("-"),1]]);
  for (let i=0; i<remaining; i++) {
    const next = new Map();
    for (const [key, chance] of states) {
      p.forEach((prob,j) => {
        if (!prob) return;
        const counts = key.split("-").map(Number);
        counts[j]++;
        const id = counts.join("-");
        next.set(id,(next.get(id) || 0)+prob*chance);
      });
    }
    states = next;
  }
  const odds = [0,0,0];
  const scores = Array.from(states,([key,prob])=>{
    const [w,,l] = key.split("-").map(Number);
    odds[1-Math.sign(w-l)]+=prob;
    return {key,prob};
  }).sort((x,y)=>y.prob-x.prob);
  return {odds,scores};
}

export function units(data,test) {
  const groups = new Map();
  data.matches.forEach((m,i)=>{
    const id = test ? m.group : i;
    if (!groups.has(id)) groups.set(id,{...m, index:i, games:[], record:[0,0,0]});
    const u = groups.get(id);
    u.games.push(m);
    u.end = m.date;
    if (m.win !== "-") u.record[m.win===u.a ? 0 : m.win===u.b ? 2 : 1]++;
  });
  const pending = new Set(data.fixtures.map(f=>f.group).filter(Boolean));
  const rows = [...groups.values()];
  for (const u of rows) u.open = test && pending.has(u.group);
  return rows.sort((a,b)=>a.end.localeCompare(b.end));
}

function fixedReplay(rows,{home,k,draw}) {
  const teams = new Map(), history = [];
  let error=0, count=0;
  function side(name) {
    if (!teams.has(name)) teams.set(name,{name,rating:1500,played:0,path:[1500],timeline:[],change:0});
    return teams.get(name);
  }
  for (const u of rows) {
    const a=side(u.a), b=side(u.b);
    const p=probabilities(a.rating,b.rating,u.neutral ? 0 : home,draw);
    const [w,d,l]=u.record;
    const n=w+d+l;
    const expected=p[0]+p[1]/2;
    let change=0;
    if (!u.open && n) {
      change=k*((w+d/2)/n-expected);
      error+=w*(1-expected)**2+d*(0.5-expected)**2+l*expected**2;
      count+=n;
      for (const [team,delta] of [[a,change],[b,-change]]) {
        team.rating+=delta;
        team.change=delta;
        team.played++;
        team.last=u.end;
        team.path.push(team.rating);
        team.timeline.push([team.last,team.rating]);
      }
    }
    history.push({...u,p,change});
  }
  return {teams,history,mse:error/count};
}

import {finishes} from './finishes.mjs?v=2';

export const presets = {
  mt: {model:'adaptive', home:120, offset:150},
  wt: {home:0, k:40, draw:.55},
  bbl: {model:'bash', draw:0, home:30, k:10, carry:1, opening:1},
  wbbl: {model:'bash', draw:0, home:70, k:30, carry:.25, opening:2}
};
const day = date => Date.parse(date.slice(0,10))/86400000;
const established = new Set(['Australia','England','South Africa','West Indies','New Zealand','India','Pakistan','ICC World XI']);
const regions = [
  ['India','Pakistan','Sri Lanka','Bangladesh','Afghanistan'],
  ['Australia','New Zealand'], ['England','Ireland'], ['South Africa','Zimbabwe']
];

function adaptiveReplay(rows, settings) {
  const teams=new Map(), effects=new Map(), history=[], pending=[], draws=[];
  let error=0,count=0,latest=0;
  function team(name) {
    if (!teams.has(name)) {
      const rating=established.has(name)?1500:1000;
      teams.set(name,{name,rating,variance:200**2,played:0,path:[rating],timeline:[],change:0});
    }
    return teams.get(name);
  }
  function correction(key,now,prior) {
    let sum=0, matches=prior;
    for (const event of effects.get(key)||[]) {
      if (now-event.end>=8*365.25) continue;
      sum+=event.n*event.residual;
      matches+=event.n;
    }
    return 600*sum/matches;
  }
  function assess(f,now) {
    const {a,b}=f;
    const regional=regions.some(group=>group.includes(a)&&group.includes(b));
    const home=f.neutral?0:settings.home-(regional?60:0)
      +correction('host/'+a,now,25)+correction('away/'+b,now,25);
    const gap=team(a).rating-team(b).rating+home+correction(a+'/'+b,now,20);
    const q=(draws.reduce((s,v)=>s+v,15))/(draws.length+50);
    return {gap,q,p:probabilities(gap,0,0,q)};
  }
  function settle(before) {
    while(pending.length && pending[0].end<before) {
      const event=pending.shift(),{u,end}=event;
      latest=Math.max(latest,end);
      for (const [t,delta] of event.updates) {
        t.rating+=delta;
        t.change=delta;
        t.path.push(t.rating);
        t.played++;
        t.last=new Date(end*86400000).toISOString().slice(0,10);
        t.timeline.push([t.last,t.rating]);
      }
      for (const m of u.games) draws.push(Number(m.win==='D'));
      if (draws.length>250) draws.splice(0,draws.length-250);
      if (!u.neutral) for (const key of ['host/'+u.a,'away/'+u.b,u.a+'/'+u.b]) {
        if (!effects.has(key)) effects.set(key,[]);
        effects.get(key).push({n:event.n,residual:event.residual,end});
      }
    }
  }
  // Forecast in start order. Only series already finished can affect a forecast.
  for (const u of [...rows].sort((x,y)=>x.date.localeCompare(y.date)||x.index-y.index)) {
    const games=u.games.filter(m=>m.win!=='-');
    const now=day(games[0]?.date||u.date);
    settle(now);
    const {p,gap,q}=assess(u,now);
    const row={...u,p,gap,q,change:0};
    history.push(row);
    const n=games.length;
    if (!n || u.open) continue;
    const a=team(u.a), b=team(u.b);
    for (const t of [a,b]) if (t.last)
      t.variance=Math.min(200**2,t.variance+40**2*(now-day(t.last))/365);
    const [w,d,l]=u.record, e=p[0]+p[1]/2;
    const residual=(w+d/2)/n-e;
    const c=Math.LN10/400, size=Math.sqrt(n);
    const info=c*c*size*(e*(1-e)-p[1]/4);
    const denom=1+info*(a.variance+b.variance);
    const updates=[a,b].map((t,i)=>{
      const gain=c*size*t.variance/denom;
      t.variance*=1-info*t.variance/denom;
      return [t,(i?-1:1)*gain*residual];
    });
    row.change=updates[0][1];
    const final=games.at(-1).date, finish=finishes[u.group+'/'+final];
    const end=u.completedDate?day(u.completedDate):finish?day(finish):day(final)+4;
    pending.push({u:{...u,games},end,n,residual,updates});
    pending.sort((x,y)=>x.end-y.end);
    error+=w*(1-e)**2+d*(.5-e)**2+l*e**2;
    count+=n;
  }
  settle(Infinity);
  return {teams,history,mse:error/count,assess:f=>assess(f,Math.max(latest,day(f.date||'')||0))};
}

function bashReplay(rows,settings) {
  const teams=new Map(),history=[];
  let season,previous,error=0,count=0,updates=[];
  function team(name) {
    if (!teams.has(name)) teams.set(name,{name,rating:1500,path:[1500],timeline:[],played:0,seasonGames:0,change:0});
    return teams.get(name);
  }
  function settle() {
    for (const [t,change] of updates) {
      t.change=change;
      t.rating+=change;
      t.path.push(t.rating);
      t.last=previous;
      t.timeline.push([t.last,t.rating]);
      t.played++;
    }
    updates=[];
  }
  for (const u of rows) {
    if (u.date!==previous) settle();
    previous=u.date;
    if (season!==u.group) {
      for (const t of teams.values()) {
        t.rating=1500+settings.carry*(t.rating-1500);
        t.seasonGames=0;
        if (settings.carry!==1) t.timeline.push([u.date,t.rating]);
      }
      season=u.group;
    }
    const a=team(u.a),b=team(u.b);
    const p=probabilities(a.rating,b.rating,u.neutral?0:settings.home,0);
    const row={...u,p,change:0};
    history.push(row);
    if (u.win!==u.a && u.win!==u.b) continue;
    const residual=Number(u.win===u.a)-p[0];
    error+=residual**2;
    count++;
    for (const t of [a,b]) {
      const k=settings.k*(t.seasonGames<3?settings.opening:1);
      const change=k*residual*(t===a?1:-1);
      if (t===a) row.change=change;
      updates.push([t,change]);
      t.seasonGames++;
    }
  }
  settle();
  return {teams,history,mse:error/count};
}

export function replay(rows,settings) {
  if (settings.model==='adaptive') return adaptiveReplay(rows,settings);
  if (settings.model==='bash') return bashReplay(rows,settings);
  return fixedReplay(rows,settings);
}

// One form offset applies to the whole tour. Mix scorelines after convolution.
export function predict(run,settings,f,record) {
  if (!run.assess) {
    const retention=f.nextSeason?settings.carry:1;
    const gap=(run.teams.get(f.a).rating-run.teams.get(f.b).rating)*retention+(f.neutral?0:settings.home);
    const p=probabilities(gap,0,0,settings.draw);
    return {gap,p,...distribution(p,f.n,record)};
  }
  const {gap,q}=run.assess(f);
  const p=[0,0,0],odds=[0,0,0],mass=new Map();
  for (const sign of [-1,0,1]) {
    const weight=sign===0 ? .5 : .25;
    const probs=probabilities(gap+sign*settings.offset,0,0,q);
    const dist=distribution(probs,f.n,record);
    for (let i=0;i<3;i++) {
      p[i]+=weight*probs[i];
      odds[i]+=weight*dist.odds[i];
    }
    for (const {key,prob} of dist.scores) mass.set(key,(mass.get(key)||0)+weight*prob);
  }
  const scores=[...mass].map(([key,prob])=>({key,prob})).sort((a,b)=>b.prob-a.prob);
  return {gap,q,p,odds,scores};
}
