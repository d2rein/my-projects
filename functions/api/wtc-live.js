const WIKI_PAGE = "2025\u20132027 World Test Championship";
const WIKI_PAGE_URL = "https://en.wikipedia.org/wiki/2025%E2%80%932027_World_Test_Championship";
const WIKI_API_URL = "https://en.wikipedia.org/w/api.php";

const TEAM_NAME_TO_ID = {
  Australia: "AUS",
  Bangladesh: "BAN",
  England: "ENG",
  India: "IND",
  "New Zealand": "NZ",
  Pakistan: "PAK",
  "South Africa": "SA",
  "Sri Lanka": "SL",
  "West Indies": "WI"
};

const TEAM_CODE_TO_ID = {
  AUS: "AUS",
  BAN: "BAN",
  ENG: "ENG",
  IND: "IND",
  NZ: "NZ",
  PAK: "PAK",
  SA: "SA",
  SL: "SL",
  WI: "WI"
};

const SERIES_ID_BY_MATCHUP = {
  "SL|BAN": "2",
  "ENG|IND": "1",
  "WI|AUS": "3",
  "IND|WI": "4",
  "PAK|SA": "5",
  "IND|SA": "6",
  "NZ|WI": "7",
  "AUS|ENG": "8",
  "BAN|PAK": "9",
  "ENG|NZ": "10",
  "WI|SL": "11",
  "WI|PAK": "12",
  "SL|IND": "13",
  "ENG|PAK": "14",
  "AUS|BAN": "15",
  "SA|AUS": "16",
  "BAN|WI": "17",
  "NZ|IND": "18",
  "SA|BAN": "19",
  "PAK|SL": "20",
  "AUS|NZ": "21",
  "SA|ENG": "22",
  "NZ|SL": "23",
  "IND|AUS": "24",
  "BAN|ENG": "25",
  "SL|SA": "26",
  "PAK|NZ": "27"
};

const SERIES_MATCH_COUNTS = {
  "1": 5,
  "2": 2,
  "3": 3,
  "4": 2,
  "5": 2,
  "6": 2,
  "7": 3,
  "8": 5,
  "9": 2,
  "10": 3,
  "11": 2,
  "12": 2,
  "13": 2,
  "14": 3,
  "15": 2,
  "16": 3,
  "17": 2,
  "18": 2,
  "19": 2,
  "20": 2,
  "21": 4,
  "22": 3,
  "23": 2,
  "24": 5,
  "25": 2,
  "26": 2,
  "27": 2
};

const CACHE_KEY = "wtc:2025-27:feed:v2";
const DAY = 86400000;

// A Test can finish early. Check the morning after days 2–5, plus
// one catch-up day for delayed reporting. Finished Tests drop out.
export function nextCheck(liveData, checkedAt) {
  const today = Date.parse(checkedAt.slice(0, 10));
  let next = today + 7 * DAY;
  for (const series of Object.values(liveData.seriesActuals)) {
    for (const end of series.remainingDates) {
      const last = Date.parse(end);
      if (today < last + 2 * DAY) {
        next = Math.min(next, Math.max(today + DAY, last - 2 * DAY));
      }
    }
  }
  return new Date(next).toISOString();
}

export async function onRequestGet({ env }) {
  const store = env.POGO_TRACKER_KV;
  const checkedAt = new Date().toISOString();
  let saved;
  try {
    // Never fall through to per-visitor scraping if storage is unavailable.
    saved = await store.get(CACHE_KEY, "json");
    if (saved && checkedAt < saved.nextCheckAt) return json(saved);
    const liveData = buildLiveData(await fetchWikiPageData());
    const previous = saved?.liveData;
    if (previous && (previous.snapshotDate > liveData.snapshotDate ||
        previous.standings.some(old => liveData.standings.find(r => r.teamId === old.teamId).played < old.played))) {
      throw new Error("Results went backwards");
    }
    const payload = { ok: true, liveDataAvailable: true, checkedAt, liveData,
      nextCheckAt: nextCheck(liveData, checkedAt),
      message: `Results verified against the Wikipedia ladder through ${liveData.snapshotLabel}.` };
    await store.put(CACHE_KEY, JSON.stringify(payload));
    return json(payload);
  } catch (error) {
    console.error("wtc-live sync failed", error);
    const fallback = { ok: true, liveDataAvailable: false, checkedAt,
      liveData: saved?.liveData || null, message: "Live results unavailable or inconsistent.",
      nextCheckAt: new Date(Date.parse(checkedAt) + 6 * 3600000).toISOString() };
    if (saved !== undefined) await store.put(CACHE_KEY, JSON.stringify(fallback)).catch(console.error);
    return json(fallback);
  }
}

async function fetchWikiPageData() {
  const url = new URL(WIKI_API_URL);
  url.searchParams.set("action", "parse");
  url.searchParams.set("page", WIKI_PAGE);
  url.searchParams.set("prop", "text|sections");
  url.searchParams.set("format", "json");
  url.searchParams.set("formatversion", "2");
  url.searchParams.set("redirects", "1");

  const response = await fetch(url.toString(), {
    headers: {
      "User-Agent": "WTC-Predictor/2.0 (https://drein.net/wtc-predictor/)"
    }
  });
  if (!response.ok) {
    throw new Error(`Wikipedia parse request failed with ${response.status}.`);
  }

  const payload = await response.json();
  return payload.parse?.text || "";
}

export function buildLiveData(html) {
  const standings = parseStandingsTable(sliceLeagueTableHtml(html));
  const snapshotLabel = collapseText(html.slice(html.indexOf('id="League_table"')))
    .match(/Updated to match\(es\) played on (\d{1,2} [A-Za-z]+ 20\d\d)/)?.[1];
  const snapshotDate = toIsoDate(snapshotLabel);
  const totals = Object.fromEntries(Object.values(TEAM_NAME_TO_ID).map(id =>
    [id, { wins: 0, losses: 0, draws: 0 }]));
  const seriesActuals = {};
  // Parse the actual headings, never duplicate titles in the contents or links.
  for (const section of html.split(/<h[234]\b/i)) {
    const end = section.indexOf("</h4>");
    if (end < 0) continue;
    const meta = getSeriesMeta(collapseText(section.slice(section.indexOf(">") + 1, end)));
    if (!meta) continue;
    const { home, away } = meta;
    const id = SERIES_ID_BY_MATCHUP[`${home}|${away}`];
    if (!id) continue;
    const text = collapseText(section.slice(end));
    const actual = { homeWins: 0, awayWins: 0, draws: 0 };
    const results = [];
    // Penalties can leave the two sides of a drawn Test with unequal points.
    for (const match of text.matchAll(/Match drawn|(Australia|Bangladesh|England|India|New Zealand|Pakistan|South Africa|Sri Lanka|West Indies) won by/gi)) {
      results.push(match[1] ? TEAM_NAME_TO_ID[match[1]] : "D");
      if (!match[1]) actual.draws++;
      else if (TEAM_NAME_TO_ID[match[1]] === home) actual.homeWins++;
      else if (TEAM_NAME_TO_ID[match[1]] === away) actual.awayWins++;
      else throw new Error("Unexpected winner");
    }
    const played = actual.homeWins + actual.awayWins + actual.draws;
    const matches = SERIES_MATCH_COUNTS[id];
    if (played > matches || seriesActuals[id]) throw new Error("Invalid series " + id);
    // Match date ranges, including those crossing month or year boundaries.
    const ends = Array.from(text.matchAll(/\b\d{1,2}(?: [A-Za-z]+(?: 20\d\d)?)?\s*[–-]\s*(\d{1,2} [A-Za-z]+ 20\d\d)\b/g),
      m => toIsoDate(m[1])).filter(Boolean);
    const remainingDates = ends.slice(played, matches);
    seriesActuals[id] = { ...actual, results, endDates: ends.slice(0, matches), remainingDates,
      status: !played ? "upcoming" : played === matches ? "completed" : "ongoing",
      stageLabel: !played ? "Upcoming" : played === matches ? "Completed" : "In progress" };
    totals[home].wins += actual.homeWins;
    totals[away].losses += actual.homeWins;
    totals[away].wins += actual.awayWins;
    totals[home].losses += actual.awayWins;
    totals[home].draws += actual.draws;
    totals[away].draws += actual.draws;
  }
  if (!snapshotDate || standings.length !== 9 || new Set(standings.map(r => r.teamId)).size !== 9 ||
      Object.keys(seriesActuals).length !== Object.keys(SERIES_MATCH_COUNTS).length) {
    throw new Error("Incomplete WTC snapshot");
  }
  for (const row of standings) {
    const { wins, losses, draws } = totals[row.teamId];
    if (row.wins !== wins || row.losses !== losses || row.draws !== draws ||
        row.played !== wins + losses + draws || row.points !== 12*wins + 4*draws + row.deductions) {
      throw new Error("Results disagree with standings for " + row.teamId);
    }
  }
  return { source: "Wikipedia", sourceUrl: WIKI_PAGE_URL, snapshotLabel, snapshotDate,
    deductions: Object.fromEntries(standings.map(row => [row.teamId, row.deductions])),
    standings, seriesActuals };
}

function parseStandingsTable(html) {
  const tableHtml = firstTable(html);
  if (!tableHtml) {
    throw new Error("Could not find league table HTML.");
  }

  const rows = [];
  for (const rowHtml of matchAll(tableHtml, /<tr[\s\S]*?<\/tr>/gi)) {
    const cells = matchAll(rowHtml, /<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi).map((cellHtml) => cleanCell(cellHtml));
    if (cells.length < 10 || cells[0] === "Pos") {
      continue;
    }

    const teamId = mapTeamNameToId(cells[1]);
    if (!teamId) {
      continue;
    }

    const deductions = parseInt(cells[7], 10);
    rows.push({
      rank: parseInt(cells[0], 10),
      teamId,
      played: parseInt(cells[2], 10),
      wins: parseInt(cells[3], 10),
      losses: parseInt(cells[4], 10),
      draws: parseInt(cells[5], 10),
      rawPoints: parseInt(cells[9], 10) + deductions,
      deductions: -Math.abs(deductions),
      points: parseInt(cells[9], 10),
      pct: parseFloat(cells[10])
    });
  }

  return rows;
}

function getSeriesMeta(sectionTitle) {
  const bracketedMatch = sectionTitle.match(/\(([^)]+?) v ([^)]+?)\)/);
  if (bracketedMatch) {
    return {
      home: mapTeamNameToId(bracketedMatch[1]),
      away: mapTeamNameToId(bracketedMatch[2])
    };
  }

  const directMatch = sectionTitle.match(/^(.+?) v (.+)$/);
  if (directMatch) {
    return {
      home: mapTeamNameToId(directMatch[1]),
      away: mapTeamNameToId(directMatch[2])
    };
  }

  return null;
}

function mapTeamNameToId(text) {
  const normalized = normalizeText(text);
  if (TEAM_CODE_TO_ID[normalized]) {
    return TEAM_CODE_TO_ID[normalized];
  }

  for (const [teamName, teamId] of Object.entries(TEAM_NAME_TO_ID)) {
    if (normalized.includes(normalizeText(teamName))) {
      return teamId;
    }
  }

  return null;
}

function firstTable(html) {
  const match = html.match(/<table[\s\S]*?<\/table>/i);
  return match ? match[0] : null;
}

function sliceLeagueTableHtml(fullHtml) {
  const start = fullHtml.search(/id="League_table"/i);
  if (start === -1) {
    throw new Error("Could not locate League table heading in HTML.");
  }

  const tableMatch = fullHtml.slice(start).match(/<table[\s\S]*?<\/table>/i);
  if (!tableMatch) {
    throw new Error("Could not locate League table after heading.");
  }

  return tableMatch[0];
}

function cleanCell(cellHtml) {
  return normalizeText(decodeEntities(stripTags(cellHtml)))
    .replace(/\[\s*[a-z0-9]+\s*\]$/i, "")
    .trim();
}

function collapseText(html) {
  return normalizeText(
    decodeEntities(
      stripTags(
        html
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<\/p>/gi, "\n")
          .replace(/<\/li>/gi, "\n")
          .replace(/<\/tr>/gi, "\n")
      )
    )
  );
}

function stripTags(value) {
  return value.replace(/<[^>]+>/g, " ");
}

function decodeEntities(value) {
  return value
    .replace(/&#8211;|&#x2013;|&ndash;/gi, "\u2013")
    .replace(/&#8212;|&#x2014;|&mdash;/gi, "\u2014")
    .replace(/&#160;|&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&minus;/gi, "-")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function normalizeText(value) {
  return value
    .replace(/\s+/g, " ")
    .replace(/\u00a0/g, " ")
    .trim();
}

function toIsoDate(label) {
  const parsed = new Date(`${label} UTC`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString().slice(0, 10);
}

function matchAll(value, pattern) {
  return Array.from(value.matchAll(pattern), (match) => match[1] || match[0]);
}

function json(body) {
  return new Response(JSON.stringify(body), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=900"
    }
  });
}
