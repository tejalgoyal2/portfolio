/**
 * The order the front page sets itself in. The name leads and everything else
 * follows it down the page, each thing starting as the one before it settles:
 * nothing is on the paper before its turn.
 *
 * Seconds, counted from the moment the name is whole and at home. The Hero runs
 * the clock (src/sections/Hero.jsx); anything that isn't the Hero's to move
 * (the headline, the cube, the icons in the margins) asks to be told.
 */
export const SETTING = {
  rules: -0.85, // the masthead's rules draw out as the ink arrives between them
  head: -0.55, // the running head, and the line over the name
  lead: 0.02, // the headline, never before the name's home
  deck: 0.45, // the paragraph under it
  cube: 0.65,
  foot: 1.05, // scroll on
  edit: 1.25, // and the headline's corrected, in red, once there's nothing else to look at
  done: 1.3, // all of it: the rest of the page can wake up
};

const passed = new Set();
const waiting = new Map(); // name → Map of fn → whether it wants to hear every time

/**
 * Run `fn` when `name` comes up, or now if it has. `every`: and each time the
 * page is set again (the opening can be played again, on the page as it stands).
 * Returns a cancel.
 */
export function onCue(name, fn, every = false) {
  if (passed.has(name)) fn();
  if (passed.has(name) && !every) return () => {};
  if (!waiting.has(name)) waiting.set(name, new Map());
  waiting.get(name).set(fn, every);
  return () => waiting.get(name)?.delete(fn);
}

export function cue(name) {
  if (name in SETTING) passed.add(name);
  const fns = waiting.get(name);
  if (!fns) return;
  for (const [fn, every] of [...fns]) {
    if (!every) fns.delete(fn);
    fn();
  }
}
/*
 * Another comes before any of these, on a first visit: `ready`, once the type's in and
 * before anything moves, for whatever can be set up ahead of its turn.
 *
 * And some more, from the opening itself (src/opening/reel.js). The first only when it's
 * played again, the rest every time:
 *   gust     he's coming: everything on the front page gets out of the way
 *   cut      and there he goes
 *   sheathe  the sword's on its way home
 *   hush     that's it, or somebody's had enough of it
 */

/**
 * The page is coming into view: the name will be home in `home` seconds, at
 * `pace` times the usual speed (`now`: skip the ceremony, show everything).
 */
export const openPage = (detail) => window.dispatchEvent(new CustomEvent('press:open', { detail }));
