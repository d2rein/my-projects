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
    if (!groups.has(id)) groups.set(id,{...m, games:[], record:[0,0,0]});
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

export function replay(rows,{home,k,draw}) {
  const teams = new Map(), history = [];
  let error=0, count=0;
  function side(name) {
    if (!teams.has(name)) teams.set(name,{name,rating:1500,played:0,path:[1500],change:0});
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
      }
    }
    history.push({...u,p,change});
  }
  return {teams,history,mse:error/count};
}
