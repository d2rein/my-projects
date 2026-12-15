window.WTC_DATA = {
  snapshotDate: "2026-12-13",
  snapshotLabel: "13 December 2026",
  updateCadence: "Weekly and after scheduled Tests.",
  sources: [
    { label: "WTC results", url: "https://en.wikipedia.org/wiki/2025%E2%80%932027_World_Test_Championship" },
    {
      label: "ICC WTC schedule 2025-27",
      url: "https://images.icc-cricket.com/image/upload/prd/doztximb3sxhwcc4oo3f.pdf"
    },
    {
      label: "ICC WTC standings",
      url: "https://www.icc-cricket.com/tournaments/world-test-championship/standings"
    },
    {
      label: "ICC Bangladesh v Pakistan standings update",
      url: "https://www.icc-cricket.com/news/bangladesh-jump-india-on-wtc27-standings-after-pakistan-win"
    }
  ],
  teams: [
    { id: "AUS", name: "Australia", short: "AUS" },
    { id: "BAN", name: "Bangladesh", short: "BAN" },
    { id: "ENG", name: "England", short: "ENG" },
    { id: "IND", name: "India", short: "IND" },
    { id: "NZ", name: "New Zealand", short: "NZ" },
    { id: "PAK", name: "Pakistan", short: "PAK" },
    { id: "SA", name: "South Africa", short: "SA" },
    { id: "SL", name: "Sri Lanka", short: "SL" },
    { id: "WI", name: "West Indies", short: "WI" }
  ],
  deductions: {"SA": 0, "AUS": 0, "NZ": 0, "IND": 0, "ENG": -14, "BAN": 0, "WI": -2, "SL": -15, "PAK": -24},
  series: [
    {
      id: 1,
      historicalPick: "favoured_away",
      home: "ENG",
      away: "IND",
      matches: 5,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Jun-Aug 2025",
      actual: { homeWins: 2, awayWins: 2, draws: 1 }
    },
    {
      id: 2,
      historicalPick: "favoured_home",
      home: "SL",
      away: "BAN",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Jun 2025",
      actual: { homeWins: 1, awayWins: 0, draws: 1 }
    },
    {
      id: 3,
      historicalPick: "dominating_away",
      home: "WI",
      away: "AUS",
      matches: 3,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Jun-Jul 2025",
      actual: { homeWins: 0, awayWins: 3, draws: 0 }
    },
    {
      id: 4,
      historicalPick: "dominating_home",
      home: "IND",
      away: "WI",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Oct 2025",
      actual: { homeWins: 2, awayWins: 0, draws: 0 }
    },
    {
      id: 5,
      historicalPick: "strong_away",
      home: "PAK",
      away: "SA",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Oct 2025",
      actual: { homeWins: 1, awayWins: 1, draws: 0 }
    },
    {
      id: 6,
      historicalPick: "strong_home",
      home: "IND",
      away: "SA",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Nov 2025",
      actual: { homeWins: 0, awayWins: 2, draws: 0 }
    },
    {
      id: 7,
      historicalPick: "strong_home",
      home: "NZ",
      away: "WI",
      matches: 3,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Dec 2025",
      actual: { homeWins: 2, awayWins: 0, draws: 1 }
    },
    {
      id: 8,
      historicalPick: "strong_home",
      home: "AUS",
      away: "ENG",
      matches: 5,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Nov 2025-Jan 2026",
      actual: { homeWins: 4, awayWins: 1, draws: 0 }
    },
    {
      id: 9,
      historicalPick: "slight_home",
      home: "BAN",
      away: "PAK",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "8-20 May 2026",
      scheduledEnd: "2026-05-20",
      actual: { homeWins: 2, awayWins: 0, draws: 0 }
    },
    {
      id: 10,
      historicalPick: "favoured_home",
      home: "ENG",
      away: "NZ",
      matches: 3,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Jun 2026",
      actual: { homeWins: 1, awayWins: 2, draws: 0 }
    },
    {
      id: 11,
      historicalPick: "favoured_away",
      home: "WI",
      away: "SL",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Jun–Jul 2026",
      actual: { homeWins: 1, awayWins: 0, draws: 1 }
    },
    {
      id: 12,
      historicalPick: "even",
      home: "WI",
      away: "PAK",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Jul–Aug 2026",
      actual: { homeWins: 1, awayWins: 1, draws: 0 }
    },
    {
      id: 13,
      historicalPick: "strong_away",
      home: "SL",
      away: "IND",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Aug 2026",
      actual: { homeWins: 0, awayWins: 1, draws: 1 }
    },
    {
      id: 14,
      historicalPick: "strong_home",
      home: "ENG",
      away: "PAK",
      matches: 3,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Aug–Sep 2026",
      actual: { homeWins: 3, awayWins: 0, draws: 0 }
    },
    {
      id: 15,
      historicalPick: "dominating_home",
      home: "AUS",
      away: "BAN",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Aug 2026",
      scheduledEnd: "2026-08-26",
      actual: { homeWins: 1, awayWins: 1, draws: 0 }
    },
    {
      id: 16,
      historicalPick: "strong_home",
      home: "SA",
      away: "AUS",
      matches: 3,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Oct 2026",
      scheduledEnd: "2026-10-31",
      actual: { homeWins: 2, awayWins: 1, draws: 0 }
    },
    {
      id: 17,
      historicalPick: "strong_home",
      home: "BAN",
      away: "WI",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Oct–Nov 2026",
      actual: { homeWins: 0, awayWins: 1, draws: 1 }
    },
    {
      id: 18,
      historicalPick: "strong_away",
      home: "NZ",
      away: "IND",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Nov–Dec 2026",
      actual: { homeWins: 0, awayWins: 0, draws: 2 }
    },
    {
      id: 19,
      historicalPick: "dominating_home",
      home: "SA",
      away: "BAN",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Nov 2026",
      scheduledEnd: "2026-11-27",
      actual: { homeWins: 2, awayWins: 0, draws: 0 }
    },
    {
      id: 20,
      historicalPick: "favoured_home",
      home: "PAK",
      away: "SL",
      matches: 2,
      status: "completed",
      stageLabel: "Completed",
      windowLabel: "Nov 2026",
      actual: { homeWins: 1, awayWins: 0, draws: 1 }
    },
    {
      id: 21,
      home: "AUS",
      away: "NZ",
      matches: 4,
      status: "ongoing",
      stageLabel: "In progress",
      windowLabel: "Dec 2026-Jan 2027",
      actual: { homeWins: 0, awayWins: 0, draws: 1 }
    },
    {
      id: 22,
      home: "SA",
      away: "ENG",
      matches: 3,
      status: "upcoming",
      stageLabel: "Upcoming",
      windowLabel: "17 Dec 2026-7 Jan 2027",
      scheduledEnd: "2027-01-07",
      actual: { homeWins: 0, awayWins: 0, draws: 0 }
    },
    {
      id: 23,
      home: "NZ",
      away: "SL",
      matches: 2,
      status: "upcoming",
      stageLabel: "Upcoming",
      windowLabel: "Feb 2027",
      actual: { homeWins: 0, awayWins: 0, draws: 0 }
    },
    {
      id: 24,
      home: "IND",
      away: "AUS",
      matches: 5,
      status: "upcoming",
      stageLabel: "Upcoming",
      windowLabel: "Jan–Mar 2027",
      actual: { homeWins: 0, awayWins: 0, draws: 0 }
    },
    {
      id: 25,
      home: "BAN",
      away: "ENG",
      matches: 2,
      status: "upcoming",
      stageLabel: "Upcoming",
      windowLabel: "Feb 2027",
      actual: { homeWins: 0, awayWins: 0, draws: 0 }
    },
    {
      id: 26,
      home: "SL",
      away: "SA",
      matches: 2,
      status: "upcoming",
      stageLabel: "Upcoming",
      windowLabel: "Feb–Mar 2027",
      actual: { homeWins: 0, awayWins: 0, draws: 0 }
    },
    {
      id: 27,
      home: "PAK",
      away: "NZ",
      matches: 2,
      status: "upcoming",
      stageLabel: "Upcoming",
      windowLabel: "Mar 2027",
      actual: { homeWins: 0, awayWins: 0, draws: 0 }
    }
  ]
};
