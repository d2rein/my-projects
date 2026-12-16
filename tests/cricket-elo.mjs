import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {units, replay, probabilities, distribution, presets, predict} from '../cricket_ELO/elo.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9, a+' versus '+b);
const sum=xs=>xs.reduce((a,b)=>a+b,0);
for (const n of [1,2,3,4,5,6]) {
  const p=probabilities(1500,1500,0,.3);
  near(p[1],.3);
  const {scores,odds}=distribution(p,n);
  near(odds[0],odds[2]);
  near(sum(odds),1);
  near(sum(scores.map(s=>s.prob)),1);
  assert.equal(scores.length,(n+1)*(n+2)/2);
}
const active=distribution([.35,.3,.35],4,[0,1,0]);
assert.equal(active.scores.length,10);
assert.ok(active.scores.every(s=>Number(s.key.split('-')[1])>=1));
assert.deepEqual(distribution([.35,.3,.35],3,[2,0,1]).odds,[1,0,0]);
near(probabilities(1500,1500,0,0)[0],.5);
assert.ok(probabilities(1500,1500,50,0)[0]>.5);

for (const [code,count,home] of [['mt',2650,90],['wt',154,0],['bbl',686,30],['wbbl',660,40]]) {
  const data=JSON.parse(readFileSync(new URL('../cricket_ELO/'+code+'.json',import.meta.url)));
  assert.equal(data.matches.length,count);
  for (const m of data.matches) {
    assert.notEqual(m.a,m.b);
    assert.ok([m.a,m.b,'D','-'].includes(m.win));
    assert.ok(m.ground && m.result && m.group && m.date);
    if(m.win!=='-') assert.ok(m.innings.length);
    for(const [team,score] of m.innings){
      assert.ok([m.a,m.b].includes(team));
      assert.match(score,/^\d+(?:\/(?:\d|10))?d?$/);
    }
  }
  const test=code.endsWith('t');
  const rows=units(data,test);
  const config={home,k:test?40:24,draw:!test?0:code==='mt'?.30:.55};
  const {teams,history,mse}=replay(rows,config);
  near(sum([...teams.values()].map(t=>t.rating)),1500*teams.size);
  for (const row of history) {
    assert.ok(row.games.every(m=>m.a===row.a&&m.b===row.b));
    if (row.open || row.win==='-') assert.equal(row.change,0);
  }
  for (const f of data.fixtures) {
    if (f.a==='TBD' || !f.n) continue;
    const p=probabilities(teams.get(f.a).rating,teams.get(f.b).rating,f.neutral?0:home,config.draw);
    near(sum(distribution(p,f.n,f.group?rows.find(u=>u.group===f.group).record:undefined).odds),1);
  }
  for (let h=0; h<=200; h+=10) assert.ok(replay(rows,{...config,home:h}).mse>=mse-1e-10);
  console.log(code,count,rows.length,mse);
}

// Regression checks against the independently replayed research data.
for (const [key,expected] of Object.entries({mt:.14445474881806275,wt:.0933058041111152,bbl:.24436292904761056,wbbl:.2464874711340875})) {
  const data=JSON.parse(readFileSync(new URL('../cricket_ELO/'+key+'.json',import.meta.url)));
  const settings=presets[key], rows=units(data,key.endsWith('t'));
  const run=replay(rows,settings);
  near(run.mse,expected);
  if (key==='mt') {
    assert.equal(run.teams.get('Bangladesh').path[0],1000);
    assert.equal(run.teams.get('England').path[0],1500);
    assert.equal(run.history.filter(r=>r.open).length,1);
    const season=run.history.filter(r=>r.date>='2000' && r.date<'2025');
    let loss=0;
    for (const r of season) {
      const mock={assess:()=>r};
      const out=predict(mock,settings,{n:sum(r.record)});
      loss-=Math.log(out.scores.find(x=>x.key===r.record.join('-')).prob);
    }
    assert.equal(season.length,426);
    assert.equal((loss/season.length).toFixed(7),'1.6352039');
  }
  if (settings.model==='bash') {
    const games=run.history.filter(r=>r.group.slice(0,4)>=(key==='bbl'?'2014':'2018') &&
      !(key==='bbl' && r.group.startsWith('2026')) && [r.a,r.b].includes(r.win));
    assert.equal(games.length,key==='bbl'?567:451);
    assert.equal(games.filter(r=>(r.p[0]>=.5?r.a:r.b)===r.win).length,key==='bbl'?343:273);
  }
  for (const f of data.fixtures.filter(f=>f.n && ![f.a,f.b].includes('TBD'))) {
    const record=f.group?rows.find(r=>r.group===f.group).record:[0,0,0];
    const out=predict(run,settings,f,record);
    near(sum(out.odds),1);
    near(sum(out.scores.map(t=>t.prob)),1);
    assert.ok(out.scores.every(t=>t.key.split('-').every((x,j)=>Number(x)>=record[j])));
  }
}
const fixture={a:'A',b:'B',neutral:true,n:1};
const sample=units({matches:['2024-11-01','2024-11-02','2024-11-03','2024-11-04','2025-11-01'].map(date=>({...fixture,date,group:date.slice(0,4),win:'A'})),fixtures:[]},false);
const first=replay(sample.slice(0,4),presets.wbbl);
near(first.history[0].change,30);
near(first.history[3].change,30*(1-first.history[3].p[0]));
const next=predict(first,presets.wbbl,{...fixture,nextSeason:true});
near(next.gap,predict(first,presets.wbbl,fixture).gap*.25);
near(replay(sample,presets.wbbl).history.at(-1).p[0],next.p[0]);
console.log('Published model regressions passed');

import {championship,integrate,wtcLadder,bashLadder} from '../cricket_ELO/standings.mjs';
globalThis.window={};
await import('../wtc-predictor/data.js');
const wtc=window.WTC_DATA;
const archive=key=>JSON.parse(readFileSync(new URL('../cricket_ELO/'+key+'.json',import.meta.url)));
const mt=archive('mt');
const feed={snapshotDate:'2026-12-21',deductions:wtc.deductions,
  seriesActuals:Object.fromEntries(wtc.series.map(s=>[s.id,{...s.actual}]))};
const check=(data,played)=>{
  const {rows,fixtures}=integrate(mt,data);
  const run=replay(rows,presets.mt);
  const forecast=f=>predict(run,presets.mt,f,f.record);
  const table=wtcLadder(data,fixtures,forecast);
  assert.equal(table.length,9);
  assert.equal(table.find(t=>t.name==='Australia').r,9-played);
  const f=fixtures.find(f=>f.wtcId===21);
  if (played===4) {
    assert.ok(!f);
    assert.equal(rows.filter(r=>r.group==='0891').length,1);
    assert.equal(run.history.find(r=>r.group==='0891').games.length,4);
    assert.equal(run.teams.get('Australia').last,'2027-01-08');
  } else {
    assert.equal(sum(f.record),played);
    assert.ok(forecast(f).scores.every(t=>t.key.split('-').every((v,i)=>Number(v)>=f.record[i])));
  }
};
check(wtc,1);
feed.seriesActuals[21].homeWins=1;
const partial=championship(wtc,feed);
check(partial,2);
assert.equal(championship(partial,{...feed,snapshotDate:'2026-12-01'}),partial);
const complete=structuredClone(feed);
complete.snapshotDate='2027-01-08';
Object.assign(complete.seriesActuals[21],{homeWins:2,awayWins:1,results:['D','AUS','NZ','AUS'],endDates:['2026-12-13','2026-12-21','2026-12-30','2027-01-08']});
check(championship(partial,complete),4);
for(const key of ['bbl','wbbl']) {
  const data=archive(key),settings=presets[key],run=replay(units(data,false),settings);
  const {table,complete}=bashLadder(key,data,run,settings);
  assert.equal(table.length,8);
  near(sum(table.map(t=>t.projected)),80);
  near(sum(table.map(t=>t.expectedWins)),40);
  assert.ok(table.every(t=>t.w+t.d+t.l+t.r===10));
  assert.equal(complete,key==='wbbl');
  assert.equal(table[0].name,'Sydney Sixers');
  assert.equal(table[0].points,complete?18:2);
  assert.ok([...run.teams.values()].every(t=>t.timeline.at(-1)[1]===t.rating));
}
console.log('Dashboard fixtures and ladder checks passed');
