// Scores are always [home wins, draws, away wins].
const Tipping = (() => {
  const sum = a => a.reduce((n,x) => n+x, 0);
  const result = s => [s.actual.homeWins, s.actual.draws, s.actual.awayWins];
  const valid = (a,n) => Array.isArray(a) && a.length === 3 &&
    a.every(x => Number.isInteger(x) && x >= 0) && sum(a) === n;

  function seriesScore(tip, actual, n) {
    if (!valid(tip,n)) return { points: 0, exact: false };
    const matches = sum(tip.map((x,i) => Math.min(x,actual[i])));
    const complete = sum(actual) === n;
    const winner = complete && Math.sign(tip[0]-tip[2]) === Math.sign(actual[0]-actual[2]);
    const exact = complete && matches === n;
    return { points: matches + Number(winner) + 2*Number(exact), exact };
  }

  function ladder(teams, series, scores) {
    const rows = Object.fromEntries(teams.map(({id}) =>
      [id,{id,w:0,d:0,l:0,played:0,points:0,pct:0,series:0,awayPoints:0,awayPlayed:0}]));
    function add(row,w,d,l,away,complete) {
      row.w += w;
      row.d += d;
      row.l += l;
      row.played += w+d+l;
      row.points += 12*w + 4*d;
      row.pct = row.played ? 100*row.points/(12*row.played) : 0;
      if (complete && w>l) row.series++;
      if (away) {
        row.awayPoints += 12*w + 4*d;
        row.awayPlayed += w+d+l;
      }
    }
    for (const s of series) {
      const score = scores[s.id];
      if (!score) continue;
      const [w,d,l] = score;
      const complete = sum(score) === s.matches;
      add(rows[s.home],w,d,l,false,complete);
      add(rows[s.away],l,d,w,true,complete);
    }
    // Raw points only. Break equal percentages by series wins and away PCT.
    return Object.values(rows).sort((a,b) => b.pct-a.pct || b.series-a.series ||
      b.awayPoints/(b.awayPlayed || 1) - a.awayPoints/(a.awayPlayed || 1) ||
      a.id.localeCompare(b.id));
  }

  function positionPoints(rank, target) {
    return Math.max(0, 5 - 2*Math.abs(rank-target));
  }

  function ladderScore(order, target) {
    if (!order) return { positions:0, finalists:0 };
    const positions = sum(order.map((id,i) => positionPoints(i,target.indexOf(id))));
    const finalists = order.slice(0,2).every(id => target.slice(0,2).includes(id)) ? 5 : 0;
    return { positions, finalists };
  }

  function score(series, tips, outcomes, order, target) {
    const parts = series.map(s => seriesScore(tips[s.id],outcomes[s.id],s.matches));
    const earned = sum(parts.map(p => p.points));
    const exact = parts.filter(p => p.exact).length;
    const {positions,finalists} = ladderScore(order,target);
    return {earned,exact,positions,finalists,total:earned+positions+finalists};
  }

  const compare = (a,b) => b.total-a.total || b.exact-a.exact;
  return { sum, result, valid, seriesScore, ladder, ladderScore, positionPoints, score, compare };
})();
if (typeof module !== "undefined") module.exports = Tipping;
