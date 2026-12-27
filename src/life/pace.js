import { gsap } from 'gsap';
import { local, parsed } from './store';

/**
 * How well this machine keeps up, so the page can ask less of one that can't. Everybody gets
 * the same page; a slower one gets it a little less sharp instead of a little late.
 *
 *   pace.level   0 keeps up · 1 a bit short · 2 slow · 3 no graphics card to speak of
 *   onPace(fn)   told when it changes
 *   slow(level)  somebody's timed something and knows (the opening does: src/opening/reel.js)
 *
 * What's given up, in order (each of them reads it for itself):
 *   the cube      drawn at the screen's own sharpness, then with fewer frames, then smaller
 *                 (src/gl/stage.js). It's nearly all of what a weak machine spends here
 *   the opening   fewer pixels (src/opening/film.js)
 *   the paper     fewer icons floating on it, then none (src/life/iconDrift.js)
 *   the bar       plain paper instead of glass (html.pace-2, press.css)
 *
 * It's judged by the frames that come late, once the page has settled. It only ever goes down
 * in a visit (going back and forth would be worse than either) and it's remembered for a week,
 * so the next visit starts out right.
 */
const KEY = 'press-pace';
const WEEK = 7 * 864e5;
const LATE = 25; // ms. A frame that took longer was late
const LOOK = 48; // frames to a judgement
const TOO_MANY = 0.5; // of them late, and it's too much
const WORST = 3;

const kept = parsed(local, KEY, null);
export const pace = { level: kept && Date.now() - kept.at < WEEK ? Math.min(WORST, Math.max(0, kept.level | 0)) : 0 };

const subs = new Set();
export function onPace(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

const mark = () => {
  const root = document.documentElement;
  for (let i = 1; i <= WORST; i++) root.classList.toggle(`pace-${i}`, pace.level >= i);
};

export function slow(level) {
  const to = Math.min(WORST, level);
  if (!(to > pace.level)) return;
  pace.level = to;
  local.set(KEY, JSON.stringify({ level: to, at: Date.now() }));
  mark();
  subs.forEach((fn) => fn(to));
}

/** Keep an eye on it. Starts once the front page is set; what comes before is only loading. */
export function watchPace() {
  mark();
  let late = 0;
  let n = 0;
  let rest = 1200; // ms to let things settle before looking (again)
  const tick = (_, ms) => {
    // (a tab that was away, or one long hold-up, says nothing about the machine)
    if (document.hidden || ms > 400) return void (late = n = 0);
    if (rest > 0) return void (rest -= ms);
    n++;
    if (ms > LATE) late++;
    if (n < LOOK) return;
    if (late / n > TOO_MANY) {
      slow(pace.level + 1);
      rest = 900;
      if (pace.level >= WORST) gsap.ticker.remove(tick);
    }
    late = n = 0;
  };
  gsap.ticker.add(tick);
  return () => gsap.ticker.remove(tick);
}
