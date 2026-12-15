// Enumerate series records, not permutations of individual Tests.
// Points are compared by cross multiplication so equal PCTs stay equal.
function qualification(rows, series) {
  const teams = rows.map(r => r.teamId);
  const left = Object.fromEntries(teams.map(id => [id, 0]));
  const games = [];
  const outcomes = n => {
    const records = [];
    for (let w = 0; w <= n; w++) {
      for (let d = 0; d <= n - w; d++) {
        records.push({ w, d, a: 12*w + 4*d, b: 12*(n-w-d) + 4*d });
      }
    }
    return records;
  };
  for (const { home, away, matches, actual } of series) {
    const n = matches - actual.homeWins - actual.awayWins - actual.draws;
    if (!n) continue;
    left[home] += n;
    left[away] += n;
    games.push({ home, away, n, options: outcomes(n) });
  }
  const total = Object.fromEntries(rows.map(r => [r.teamId, r.played + left[r.teamId]]));
  const points = Object.fromEntries(rows.map(r => [r.teamId, r.points]));
  const result = {};
  for (const id of teams) {
    const rivals = teams.filter(t => t !== id);
    const own = games.filter(g => g.home === id || g.away === id);
    const others = games.filter(g => !own.includes(g));
    const max = { ...points };
    for (const { home, away, n } of others) {
      max[home] += n*12;
      max[away] += n*12;
    }

    // Two rivals can both catch us if they win everything else and
    // some split of their head-to-head Tests puts both at or above us.
    function canBeCaught(target) {
      const possible = rivals.filter(t => max[t]*total[id] >= target*total[t]);
      return possible.some((a, i) => possible.slice(i+1).some(b => {
        const joint = others.find(g => (g.home === a && g.away === b) || (g.home === b && g.away === a));
        if (!joint) return true;
        return joint.options.some(o =>
          (max[a] - joint.n*12 + o.a)*total[id] >= target*total[a] &&
          (max[b] - joint.n*12 + o.b)*total[id] >= target*total[b]);
      }));
    }

    // Allow one rival to finish ahead. Giving them every win minimises
    // everyone else's points. Fit the rest under their individual PCT caps.
    function canContend(target) {
      const cap = Object.fromEntries(rivals.map(t =>
        [t, Math.floor(target*total[t]/total[id]) - points[t]]));
      return rivals.some(exempt => {
        if (rivals.some(t => t !== exempt && cap[t] < 0)) return false;
        const pending = others.filter(g => g.home !== exempt && g.away !== exempt);
        function fit(i) {
          if (i === pending.length) return true;
          const { home, away, options } = pending[i];
          for (const { a, b } of options) {
            if (a > cap[home] || b > cap[away]) continue;
            cap[home] -= a;
            cap[away] -= b;
            const ok = fit(i+1);
            cap[home] += a;
            cap[away] += b;
            if (ok) return true;
          }
          return false;
        }
        return fit(0);
      });
    }

    const records = new Map();
    function visit(i, w, d) {
      if (i === own.length) {
        const key = w + ',' + d;
        const record = records.get(key) || { w, d, guaranteed: true, possible: false };
        const target = points[id] + 12*w + 4*d;
        record.guaranteed &&= !canBeCaught(target);
        record.possible ||= canContend(target);
        records.set(key, record);
        return;
      }
      const g = own[i];
      const rival = g.home === id ? g.away : g.home;
      for (const o of g.options) {
        points[rival] += o.b;
        max[rival] += o.b;
        visit(i+1, w+o.w, d+o.d);
        points[rival] -= o.b;
        max[rival] -= o.b;
      }
    }
    visit(0, 0, 0);
    // Keep alternatives where replacing a win with a draw or a draw
    // with a loss would no longer suffice.
    function minimum(key) {
      const valid = [...records.values()].filter(r => r[key]);
      return valid.filter(r => !valid.some(s =>
        s !== r && s.w <= r.w && s.w+s.d <= r.w+r.d)).sort((a,b) => b.w-a.w);
    }
    result[id] = { left: left[id], guarantee: minimum('guaranteed'), contention: minimum('possible') };
  }
  return result;
}

if (typeof module !== 'undefined') module.exports = qualification;
