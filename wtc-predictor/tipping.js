(() => {
  const data = window.WTC_DATA, model = window.WTC_MODEL;
  const { series, teams } = data;
  const { sum, result, valid, seriesScore, ladder, positionPoints, score, compare } = Tipping;
  const $ = id => document.getElementById(id);
  const body = id => $(id).tBodies[0];
  const ids = teams.map(t => t.id);
  const key = "wtc-tipping-2025-27-v1";
  const names = { me:"My tips", mc:"Monte Carlo" };
  const record = a => a ? a.join("–") : "—";
  const bySeries = fn => Object.fromEntries(series.map(s => [s.id,fn(s)]));
  const complete = s => sum(result(s)) === s.matches;
  const orderOf = rows => rows.map(r => r.id);
  const entrants = Object.keys(names);
  let projections, state, savedOK = true;
  let dates = {};
  const zones = { SA:"Africa/Johannesburg", NZ:"Pacific/Auckland", IND:"Asia/Kolkata",
    BAN:"Asia/Dhaka", SL:"Asia/Colombo", PAK:"Asia/Karachi" };
  const starts = {22:"2026-12-17",23:"2027-02-04",24:"2027-01-21",25:"2027-02-14"};
  function localDay(s,time) {
    return new Intl.DateTimeFormat("sv-SE",{timeZone:zones[s.home] || "UTC"}).format(time);
  }
  function closed(s) {
    return sum(result(s)) > 0 || (dates[s.id] && localDay(s,Date.now()) >= dates[s.id]);
  }
  function timely(s,entry) {
    return !!entry && !entry.late && !!dates[s.id] && localDay(s,entry.time) < dates[s.id];
  }
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function write() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      savedOK = true;
    } catch { savedOK = false; }
    $("save").className = savedOK ? "note" : "error";
    $("save").textContent = savedOK ? "Saved on this device · Export a backup before switching browsers."
      : "Browser storage unavailable. Export your tips before leaving.";
  }
  function categories() {
    const picks = read("wtc-predictor-category-picks-v1") || {};
    return bySeries(s => s.historicalPick || model.getCategoryOption(picks[s.id]).key);
  }
  function predicted(s,n,category) {
    if (!n) return [0,0,0];
    const a = model.getMostLikelyScoreline(n,category,s.matches);
    return [a.homeWins,a.draws,a.awayWins];
  }
  function fresh() {
    const picks = categories();
    return {
      version:1, dates,
      me:{tips:{},order:null},
      mc:{tips:bySeries(s => ({score:predicted(s,s.matches,picks[s.id]),time:Date.now(),late:!!closed(s)})),order:null}
    };
  }
  function check(input) {
    if (input?.version !== 1) throw Error("Unknown file version");
    for (const who of entrants) {
      const {tips,order} = input[who];
      if (order !== null && (!Array.isArray(order) || order.length !== ids.length ||
        !ids.every(id => order.includes(id)))) throw Error("Invalid ladder");
      for (const s of series) {
        const t = tips[s.id];
        if (!t && who === "me") continue;
        if (!valid(t.score,s.matches) || !Number.isSafeInteger(t.time) || t.time <= 0 ||
            t.time > Date.now() || typeof t.late !== "boolean") throw Error("Invalid series tip");
      }
    }
    return input;
  }
  function refreshDates(live) {
    dates = { ...starts };
    for (const s of series) {
      const saved = state?.dates?.[s.id];
      if (!dates[s.id] && /^20\d\d-\d\d-\d\d$/.test(saved)) dates[s.id] = saved;
      const ends = live?.seriesActuals[s.id]?.remainingDates;
      // Upcoming Tests have a scheduled five-day range, even if play ends early.
      if (!dates[s.id] && ends?.length === s.matches && !sum(result(s))) {
        dates[s.id] = new Date(Date.parse(ends[0])-4*86400000).toISOString().slice(0,10);
      }
    }
    if (state) state.dates = dates;
  }
  function updateProjection() {
    const picks = categories();
    projections = bySeries(s => {
      const actual = result(s);
      const forecast = predicted(s,s.matches-sum(actual),picks[s.id]);
      return actual.map((x,i) => x+forecast[i]);
    });
  }
  function entry(who) {
    const tips = state[who].tips;
    const rows = ladder(teams,series,bySeries(s => tips[s.id]?.score));
    const ready = series.every(s => tips[s.id]);
    const manual = state[who].order;
    const order = manual || orderOf(rows);
    const counted = bySeries(s => !$("strict").checked || timely(s,tips[s.id]) ? tips[s.id]?.score : null);
    // Both entrants were created after the 2025 cycle deadline.
    const eligibleOrder = !$("strict").checked && (ready || manual) ? order : null;
    return {rows,ready,order,manual,counted,eligibleOrder};
  }

  function renderScores(entries,current,forecast) {
    const mode = $("scenario").value;
    const projected = mode === "projected";
    const settled = series.every(complete);
    const withLadder = mode !== "earned" || settled;
    const target = orderOf(projected || mode === "ladder" ? forecast : current);
    const outcomes = projected ? projections : bySeries(result);
    const scores = entrants.map(who => {
      const e = entries[who];
      const order = withLadder && e.eligibleOrder;
      return { who, order, ...score(series,e.counted,outcomes,order,target) };
    }).sort(compare);
    $("explanation").textContent = settled ? "Final scores from all completed Tests and series, including eligible ladders." :
      projected ? "Forecast of all 27 series and the finishing ladder using your predictor categories." :
      mode === "ladder" ? "Earned Test and series points plus ladder points for the predictor’s projected finish." :
      withLadder ? "Earned Test and series points plus indicative ladder points if the cycle ended today." :
      "Completed Tests and series bonuses only. Ladder points become final at the end of the cycle.";
    body("scores").innerHTML = scores.map(r => `<tr><td>${names[r.who]}</td><td>${r.earned}</td><td>${r.exact}</td>
      <td>${r.order ? r.positions : "—"}</td><td>${r.order ? r.finalists : "—"}</td><td>${r.total}</td></tr>`).join("");
    const [first,second] = scores;
    const lead = first.total - second.total;
    const verdict = !compare(first,second) ? (settled ? "Shared win" : "Level on points and exact scores")
      : names[first.who] + (settled ? " wins" : " leads") + (lead ? ` by ${lead} point${lead===1?"":"s"}` : " on exact series scores");
    $("lead").textContent = ((projected || mode==="ladder") && !settled ? "Projected • " : "") + verdict;
    $("eligibility").textContent = $("strict").checked
      ? "Only verified dates count. Both ladders missed the cycle deadline."
      : "Comparison includes retrospective entries. Both ladders are retrospective.";
  }

  function renderLadder(entries,current,forecast) {
    const who = $("entrant").value;
    const {rows,ready,manual,order,eligibleOrder} = entries[who];
    const auto = orderOf(rows);
    $("auto").setAttribute("aria-pressed",String(!manual));
    $("manual").setAttribute("aria-pressed",String(!!manual));
    $("ladder-note").textContent = manual ? "Manual order stays fixed when series tips change. W–D–L and percentages still reflect the tips entered."
      : ready ? "Ranked by the points percentage from all 27 tips."
      : "Partial ladder. Finish all 27 tips or set a manual order to score ladder points.";
    body("standings").innerHTML = order.map((id,i) => {
      const r = rows.find(row => row.id === id);
      const delta = auto.indexOf(id)-i;
      const change = delta ? `<span class="${delta>0?"positive":"negative"}">${delta>0?"▲":"▼"}${Math.abs(delta)}</span>` : "";
      return `<tr><td>${i+1}. ${id} ${change}</td><td>${record([r.w,r.d,r.l])}</td><td>${r.points}</td>
        <td>${r.played ? r.pct.toFixed(2)+"%" : "—"}</td>
        <td>${manual ? `<button class="move up" data-from="${i}" data-step="-1" aria-label="Move ${id} up" ${i===0?"disabled":""}>↑</button>
          <button class="move down" data-from="${i}" data-step="1" aria-label="Move ${id} down" ${i===order.length-1?"disabled":""}>↓</button>` : "—"}</td></tr>`;
    }).join("");
    function rankCell(r,i) {
      const points = eligibleOrder ? ` (${positionPoints(order.indexOf(r.id),i)})` : "";
      return `<td>${r.id} <small>${r.pct.toFixed(2)}%</small> <b>${points}</b></td>`;
    }
    body("comparison").innerHTML = current.map((r,i) =>
      `<tr><td>${i+1}</td>${rankCell(r,i)}${rankCell(forecast[i],i)}</tr>`).join("");
  }

  const drafts = {};
  function controls(s) {
    const tip = state.me.tips[s.id];
    if (closed(s) && tip && !tip.late) return record(tip.score)+" 🔒";
    const values = drafts[s.id] || tip?.score || [null,null,null];
    return '<div class="tip">'+values.map((value,i) => {
      const other = values.find((x,j) => j!==i && x!==null);
      const limit = drafts[s.id] && other!=null ? s.matches-other : s.matches;
      const options = Array.from({length:limit+1},(_,n) =>
        `<option ${n===value?"selected":""}>${n}</option>`).join("");
      return `<select data-id="${s.id}" data-index="${i}" aria-label="${s.home} v ${s.away} ${["wins","draws","losses"][i]}"><option value="">–</option>${options}</select>`;
    }).join("")+"</div>";
  }
  function renderSeries(entries) {
    const count = series.filter(s => state.me.tips[s.id]).length;
    $("progress").textContent = `${count} of ${series.length} tipped`;
    $("meter").value = count;
    const filter = $("filter").value;
    body("fixtures").innerHTML = series.map(s => {
      const tip = state.me.tips[s.id];
      if (filter==="missing" && tip || filter==="open" && closed(s) || filter==="played" && !closed(s)) return "";
      const status = closed(s) ? (tip && !tip.late ? "Locked" : "Retrospective")
        : dates[s.id] ? "Closes "+dates[s.id] : "Date pending";
      const points = who => {
        const t = entries[who].counted[s.id];
        return t && sum(result(s)) ? seriesScore(t,result(s),s.matches).points : "—";
      };
      return `<tr><td><b>${s.home} v ${s.away}</b><small>${s.windowLabel}</small><small>${status}</small></td>
        <td>${s.matches}</td><td>${controls(s)}</td><td>${record(state.mc.tips[s.id].score)}</td>
        <td>${sum(result(s)) ? record(result(s)) : "—"}</td><td>${points("me")}</td><td>${points("mc")}</td></tr>`;
    }).join("") || '<tr><td colspan="7">No series in this view.</td></tr>';
  }
  function render() {
    const entries = { me:entry("me"), mc:entry("mc") };
    const current = ladder(teams,series,bySeries(result));
    const forecast = ladder(teams,series,projections);
    renderScores(entries,current,forecast);
    renderLadder(entries,current,forecast);
    renderSeries(entries);
  }

  $("fixtures").onchange = event => {
    const {id,index} = event.target.dataset;
    const s = series.find(s => s.id===Number(id));
    const tip = state.me.tips[id];
    if (closed(s) && tip && !tip.late) return render();
    const values = [...(drafts[id] || tip?.score || [null,null,null])];
    const i = Number(index);
    if (event.target.value === "") {
      delete state.me.tips[id];
      delete drafts[id];
    } else {
      values[i] = Number(event.target.value);
      const known = values.filter(x => x!==null);
      if (known.length === 1) drafts[id] = values;
      else {
        // Keep wins when editing draws or losses, and keep draws when editing wins.
        const fill = known.length === 2 ? values.indexOf(null) : i===2 ? 1 : 2;
        const keep = 3-i-fill;
        values[keep] = Math.min(values[keep], s.matches-values[i]);
        values[fill] = s.matches-values[i]-values[keep];
        state.me.tips[id] = {score:values, time:Date.now(), late:!!closed(s)};
        delete drafts[id];
      }
    }
    write();
    render();
    const next = drafts[id] ? drafts[id].indexOf(null) : i;
    document.querySelector(`[data-id="${id}"][data-index="${next}"]`)?.focus({preventScroll:true});
  };
  $("manual").onclick = () => {
    const who = $("entrant").value;
    state[who].order = entry(who).order;
    write(); render();
  };
  $("auto").onclick = () => {
    state[$("entrant").value].order = null;
    write(); render();
  };
  $("standings").onclick = event => {
    const b = event.target.closest("button");
    if (!b) return;
    const order = state[$("entrant").value].order;
    const from = Number(b.dataset.from), to = from+Number(b.dataset.step);
    [order[from],order[to]] = [order[to],order[from]];
    write(); render();
    $("standings").querySelector(`[data-from="${to}"][data-step="${b.dataset.step}"]`)?.focus({preventScroll:true});
  };
  for (const id of ["entrant","strict","scenario","filter"]) $(id).onchange = render;
  $("export").onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));
    const a = document.createElement("a");
    a.href = url;
    a.download = "wtc-tips-2025-27.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  };
  $("import").onclick = () => $("file").click();
  $("file").onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const backup = check(JSON.parse(await file.text()));
      for (const s of series) {
        const saved = state.me.tips[s.id];
        if (saved && !saved.late && closed(s) &&
            record(saved.score) !== record(backup.me.tips[s.id]?.score)) {
          alert("This backup conflicts with a locked tip for "+s.home+" v "+s.away+". Your entries are unchanged.");
          return;
        }
      }
      if (!confirm("Replace both entries on this device with the imported tips?")) return;
      state = backup;
      refreshDates();
      Object.keys(drafts).forEach(id => delete drafts[id]);
      write(); render();
    } catch { alert("Could not read this WTC tips file. Choose an exported 2025–27 backup."); }
    finally { event.target.value = ""; }
  };

  async function sync() {
    try {
      const response = await fetch("/api/wtc-live");
      const {liveData:live,liveDataAvailable} = await response.json();
      if (!live || live.snapshotDate < data.snapshotDate || !series.every(s => {
        const next = live.seriesActuals?.[s.id];
        return next && next.homeWins+next.draws+next.awayWins >= sum(result(s));
      })) throw Error("Missing or older results");
      for (const s of series) s.actual = live.seriesActuals[s.id];
      data.snapshotDate = live.snapshotDate;
      data.snapshotLabel = live.snapshotLabel;
      const priorDates = JSON.stringify(dates);
      refreshDates(live);
      if (JSON.stringify(dates) !== priorDates) write();
      $("source").textContent = (liveDataAvailable?"Verified":"Saved")+" results through "+data.snapshotLabel;
    } catch {
      $("source").textContent = "Saved results through "+data.snapshotLabel+" · Live update unavailable";
    }
    updateProjection();
    render();
  }
  refreshDates();
  const saved = read(key);
  state = saved ? check(saved) : fresh();
  refreshDates();
  updateProjection();
  write(); render(); sync();
  window.addEventListener("storage", event => {
    if (event.key === key && event.newValue) {
      state = check(JSON.parse(event.newValue));
      refreshDates();
      Object.keys(drafts).forEach(id => delete drafts[id]);
      render();
    }
    if (event.key === "wtc-predictor-category-picks-v1") {
      updateProjection();
      render();
    }
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      state = check(read(key) || state);
      refreshDates();
      sync();
    }
  });
  setInterval(sync,6*3600000);
})();
