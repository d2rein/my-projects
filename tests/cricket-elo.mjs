import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {units, replay, probabilities, distribution} from '../cricket_ELO/elo.mjs';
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
