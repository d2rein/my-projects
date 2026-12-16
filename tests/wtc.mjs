import "../scripts/wtc-assets.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import qualification from "../wtc-predictor/qualification.js";
import { buildLiveData, nextCheck, onRequestGet } from "../functions/api/wtc-live.js";

globalThis.window = globalThis;
await import("../wtc-predictor/data.js");
await import("../wtc-predictor/model.js");
const { series, teams, deductions } = window.WTC_DATA;
const blank = { homeWins: 0, awayWins: 0, draws: 0 };
const records = teams.map(({id}) => {
  let played = 0, points = deductions[id];
  for (const {home, away, actual} of series) {
    if (home !== id && away !== id) continue;
    played += actual.homeWins + actual.awayWins + actual.draws;
    points += 12*(home === id ? actual.homeWins : actual.awayWins) + 4*actual.draws;
  }
  return { teamId: id, played, points };
});
const paths = qualification(records, series);
assert.equal(paths.AUS.left, 8);
assert.equal(paths.WI.left, 0);
assert.deepEqual(paths.ENG.contention.map(r => [r.w,r.d]), [[4,1]]);
assert.deepEqual(paths.SA.guarantee.map(r => [r.w,r.d]), [[3,0],[2,3]]);
assert.equal(window.WTC_MODEL.getScorelineProbabilities(1, "strong_home", 2)[0].probability, 0.55);

// Independently enumerate every Test in a small league. Compare every
// attainable record with the boundaries returned by the series solver.
const fixtures = ["AB","AB","AC","BC","CD","DA"];
const games = ["AB","AC","BC","CD","DA"].map(([home,away]) =>
  ({home, away, matches: home === "A" && away === "B" ? 2 : 1, actual: blank}));
for (let seed = 0; seed < 12; seed++) {
  const rows = [..."ABCD"].map((teamId,i) =>
    ({teamId, played: 3+i, points: (seed*7+i*11)%35}));
  const results = new Map();
  function walk(i, scores, w, d) {
    if (i === fixtures.length) {
      const key = w+":"+d;
      const row = results.get(key) || {w,d,guarantee:true, contention:false};
      const pct = rows.map(r => scores[r.teamId]/(r.played+fixtures.filter(f => f.includes(r.teamId)).length));
      row.guarantee &&= pct.slice(1).filter(p => p >= pct[0]).length < 2;
      row.contention ||= pct.slice(1).filter(p => p > pct[0]).length < 2;
      results.set(key,row);
      return;
    }
    const [a,b] = fixtures[i];
    for (const [x,y] of [[12,0],[4,4],[0,12]]) {
      const earned = a === "A" ? x : b === "A" ? y : 0;
      walk(i+1, {...scores,[a]:scores[a]+x,[b]:scores[b]+y},w+(earned===12),d+(earned===4));
    }
  }
  walk(0,Object.fromEntries(rows.map(r=>[r.teamId,r.points])),0,0);
  const answer = qualification(rows,games).A;
  for (const key of ["guarantee","contention"]) {
    for (const r of results.values()) {
      assert.equal(answer[key].some(s => s.w<=r.w && s.w+s.d<=r.w+r.d),r[key]);
    }
  }
}

const fixture = { seriesActuals: { 21: {remainingDates: ["2026-12-21"]} } };
assert.equal(nextCheck(fixture, "2026-12-01").slice(0,10), "2026-12-08");
assert.equal(nextCheck(fixture, "2026-12-15").slice(0,10), "2026-12-19");
assert.equal(nextCheck(fixture, "2026-12-19").slice(0,10), "2026-12-20");
fixture.seriesActuals[21].remainingDates = [];
assert.equal(nextCheck(fixture, "2026-12-19").slice(0,10), "2026-12-26");

// Optionally pass a saved Wikipedia action=parse formatversion=2 response.
if (process.argv[2]) {
  const html = JSON.parse(readFileSync(process.argv[2])).parse.text;
  const live = buildLiveData(html);
  let saved = null, requests = 0;
  const env = { POGO_TRACKER_KV: {
    get: async () => saved,
    put: async (_, value) => { saved = JSON.parse(value); }
  }};
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    requests++;
    return Response.json({parse: {text: html}});
  };
  for (let i = 0; i < 10; i++) {
    const result = await (await onRequestGet({env})).json();
    assert.equal(result.liveDataAvailable, true);
  }
  assert.equal(requests, 1);
  globalThis.fetch = original;
  assert.equal(live.seriesActuals[1].stageLabel, "Completed");
  assert.equal(live.seriesActuals[1].draws, 1);
  assert.equal(live.seriesActuals[20].draws, 1);
  assert.throws(() => buildLiveData(html.replace(/Match drawn/g, "Result missing")));
  if (live.snapshotDate === window.WTC_DATA.snapshotDate) {
    for (const r of records) {
      const row = live.standings.find(s => s.teamId === r.teamId);
      assert.equal(row.played,r.played);
      assert.equal(row.points,r.points);
    }
  }
}

assert.equal(series.filter(s => s.historicalPick).length, 20);
assert.equal(series.filter(s => s.historicalPick).map(s =>
  window.WTC_MODEL.getCategoryOption(s.historicalPick).short).join(" "),
  "FA FH DA DH SA SH SH SH sH FH FA EV SA SH DH SH SH SA DH FH");

const projections = window.WTC_MODEL.projectStandings(records, series, s => {
  assert.ok(!s.historicalPick);
  const n = s.matches - s.actual.homeWins - s.actual.awayWins - s.actual.draws;
  const score = window.WTC_MODEL.getMostLikelyScoreline(n, "even", s.matches);
  return {homeWins: score.homeWins + s.actual.homeWins,
    awayWins: score.awayWins + s.actual.awayWins, draws: score.draws + s.actual.draws};
});
assert.equal(projections.AUS.wins, 3);
assert.equal(projections.AUS.draws, 2);
assert.equal(projections.AUS.pct.toFixed(2), "59.09");
assert.equal(projections.WI.pct.toFixed(2), "27.38");
console.log("WTC checks passed");
