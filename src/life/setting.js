/**
 * The order the front page sets itself in. The name leads and everything else
 * follows it down the page, each thing starting as the one before it settles:
 * nothing is on the paper before its turn.
 *
 * Seconds, counted from the moment the name is whole and at home. The Hero runs
 * the clock (src/sections/Hero.jsx); anything that isn't the Hero's to move
 * (the headline's ink, the cube, the icons in the margins) asks to be told.
 */
export const SETTING = {
  rules: -0.85, // the masthead's rules draw out as the ink arrives between them
  head: -0.55, // the running head, and the line over the name
  lead: -0.4, // the headline
  deck: 0.35, // the paragraph under it
  cube: 0.6,
  foot: 1, // scroll on
  done: 1.25, // all of it: the rest of the page can wake up
};

const passed = new Set();
const waiting = new Map();

/** Run `fn` when `name` comes up, or now if it has. Returns a cancel. */
export function onCue(name, fn) {
  if (passed.has(name)) {
    fn();
    return () => {};
  }
  if (!waiting.has(name)) waiting.set(name, new Set());
  waiting.get(name).add(fn);
  return () => waiting.get(name)?.delete(fn);
}

export function cue(name) {
  if (passed.has(name)) return;
  passed.add(name);
  const fns = waiting.get(name);
  waiting.delete(name);
  fns?.forEach((fn) => fn());
}

/**
 * The page is coming into view: the name will be home in `home` seconds, at
 * `pace` times the usual speed (`now`: skip the ceremony, show everything).
 */
export const openPage = (detail) => window.dispatchEvent(new CustomEvent('press:open', { detail }));
