// bide's nightly scores, boiled down to the few numbers this page says. Pure, so it's tested
// without a network (tests/unit/bide.test.js); functions/api/bide.js fetches and calls it.
const DAY = 86400000;

/**
 * scores: https://bide.tgoyal.me/api/scores, one entry a day, with the mean error in seconds of
 * bide+ and of the official prediction (its feed clock corrected, which is the harder rival).
 * → the longest run of consecutive days bide+ was closer, or null if the feed isn't what we expect.
 */
export function bestRun(scores) {
  if (!Array.isArray(scores)) return null;
  const days = scores
    .map((s) => ({ date: s?.date, t: Date.parse(s?.date), ours: s?.overall?.bidePlus, theirs: s?.overall?.officialFixed ?? s?.overall?.official }))
    .filter((d) => /^\d{4}-\d\d-\d\d$/.test(d.date) && Number.isFinite(d.ours?.mae) && Number.isFinite(d.theirs?.mae))
    .sort((a, b) => a.t - b.t);
  let best = null;
  let run = null;
  for (const d of days) {
    if (d.ours.mae >= d.theirs.mae) {
      run = null;
      continue;
    }
    // a missing day ends a run: "in a row" means in a row
    if (run && d.t - run.t !== DAY) run = null;
    run = { days: (run?.days || 0) + 1, since: run?.since || d.date, through: d.date, t: d.t, n: (run?.n || 0) + (d.ours.n || 0) };
    if (!best || run.days > best.days) best = run;
  }
  return best && { days: best.days, since: best.since, through: best.through, predictions: Math.floor(best.n / 1e6) };
}
