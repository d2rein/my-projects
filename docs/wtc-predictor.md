# WTC Predictor handover

## December 2026 update

The previous live parser could read a table of contents entry as a match section. This replaced completed series with zero results. Unequal penalties could also make a draw look like a win. The Pages function now reads match outcomes under individual headings and checks all 27 series against the nine standings rows before accepting an update. The bundled results cover 13 December 2026, including England v India (2 wins each, one draw).

The UI adds team filtering, inline dates, explanations and actuals on the right. Predictions use the selected category for the whole series. Projections and simulations use the original series length for probabilities and forecast only remaining Tests. Existing browser picks keep their storage key. An unpicked finished series has no prediction.

R means remaining Tests. The alternatives show wins–draws. The percentage in brackets uses the lowest additional points among the listed records plus current net points, divided by 12 times the full scheduled Test count. The standings use actual results and recorded deductions. The qualification solver groups remaining Tests by opponent. For a guarantee it checks whether any pair of rivals could both match or exceed the team's final percentage for any allocation of the record. For contention it searches for one allocation leaving at most one rival strictly ahead. Equal percentages can require a tie-break. It assumes wins, losses and draws with no future penalties or cancelled games. Simulation percentages are estimates and use the existing model's ranking fallback on ties.

## Historical picks and projected records

Series 1–20 (England v India through Pakistan v Sri Lanka) have fixed historical picks in wtc-predictor/data.js. These take precedence over old browser defaults. They affect the Predicted column only. Keep the original series IDs when editing results. Later picks remain browser-specific.

Projected W–D sums each team's projected series wins and draws after subtracting Tests already played. The final percentage adds those points to the current net total and divides by the points available across the entire cycle. Changing or resetting picks updates this column. Filtering series never changes the calculation.

## Tipping competition

Open `/wtc-predictor/tipping.html` in the browser with your predictor categories. On first use it takes a snapshot of the most likely full series scores for the Monte Carlo entrant. This is separate from the changing projected finish. The projection keeps completed Tests and uses current predictor preferences for the rest. The comparison includes retrospective entries by default. The on-time view excludes both late ladders and any late or unverified series.

A valid manual score is saved automatically. A series closes at midnight in the host country on the first scheduled day. Future dates come from the current schedule or the feed’s first five-day Test range. A dated entry saved before the deadline locks when play starts. Historical entries are comparisons only. These controls use browser time and local storage, with no server enforcement. Ranking ignores deductions and uses series wins, away percentage and then team code to break ties.

Browser data is separate from Git. Before switching machines or clearing site data, use Export tips to save both entries as JSON. Import the file on the PC. Export any existing PC entries first. Keep backups outside the repository and public deploy folder. The main predictor’s categories stay local to its browser. Test with `node tests/wtc-tipping.mjs` and `node tests/wtc.mjs` before publishing.

## Browser caching

The public domain can cache JavaScript for four hours while immediately revalidating HTML. After changing predictor scripts, run `node scripts/wtc-assets.mjs --write` from the repo root. Commit the updated HTML alongside the scripts. The script hashes each JavaScript file to keep its URL in sync on all predictor pages. Run `node tests/wtc.mjs` to check the versions before deploying. Verify that all nine standings rows have the same number of cells as the header and that the historical picks appear with old browser settings.

## Returning to the PC

From the existing repository, inspect first. These commands leave local working files alone.

```powershell
git status --short --branch
git remote -v
git fetch origin
git log --left-right --oneline HEAD...origin/main
git diff --stat HEAD origin/main -- wtc-predictor functions/api/wtc-live.js
```

Confirm origin is d2rein/my-projects. If the WTC update has merged and the PC is on clean main with no local-only commits, run `git pull --ff-only origin main`. If the PC has local edits, untracked work or divergent history, keep that folder intact. Use a separate folder at a new path to inspect the remote version.

```powershell
git worktree add --detach ../my-projects-review origin/main
```

Compare any local WTC changes before integrating them on a separate branch. Preserve local files and commits. Avoid push.bat, which stages unrelated files, force pushes and hard resets. Do not deploy the old PC checkout over the updated site.

### Applying the offline patch only if the update is absent from GitHub

From the original repo after fetching, use a fresh worktree and branch. Change the patch path to match your download. Stop if any command fails.

```powershell
git worktree add -b wtc-patch ../my-projects-wtc origin/main
cd ../my-projects-wtc
git apply --check "$HOME/Downloads/wtc-update.patch"
git apply --index "$HOME/Downloads/wtc-update.patch"
git diff --cached --stat
node tests/wtc.mjs
git commit -m "Repair WTC results and add qualification paths and team filters"
git push -u origin wtc-patch
```

Review the branch before merging. GitHub requires workflow write access for the scheduled check.

## Refresh and verification

The browser requests /api/wtc-live on opening, every six hours while open and on return after an hour. The GitHub Actions job checks the same shared cache at 10:17 Brisbane time daily. The function contacts Wikipedia only when due. Between Tests it refreshes weekly. Where full Test dates are available, it checks after days 2 through 5 until the result appears, with one extra day for late reporting. Undated fixtures use the weekly schedule until dates are published. Failed checks back off for six hours. Concurrent cold requests may overlap during KV replication. This job needs to be on the default branch with Actions enabled. Check its run history if no one visits the site for a long time. GitHub may disable schedules on inactive public repos.

The Pages function caches the next check time and reconciled snapshots under the key `wtc:2025-27:feed:v2` in the existing POGO_TRACKER_KV binding. It never changes the binding or other keys. If the feed is unavailable or inconsistent, the last saved results or bundled data remain visible. A changed source layout, tied Test or schedule change may require updating the parser and fixture counts. The checked time and the latest result date are different.

Run `node tests/wtc.mjs` with Node 22. Use `node tests/wtc.mjs path/to/parse.json` to also validate a Wikipedia action=parse response with formatversion=2 and prop=text|sections. After deployment verify /api/wtc-live reports liveDataAvailable and all 27 series. Check /wtc-predictor/ on mobile and desktop, including the team filter, the remaining Tests and the score explanations.

Check the Cloudflare Pages deployment for the intended commit and verify drein.net before attempting a manual deployment. If manual deployment is needed, follow [the deployment workflow](deployment-workflow.md) from a clean full checkout of the reviewed commit. Never deploy a sparse or stale checkout. To roll back, revert only the WTC update and verify the new Pages deployment.
