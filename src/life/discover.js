/**
 * Things to find — the little things on the page that do something, as a
 * list in Page settings that ticks itself off as you come across them (you
 * can't tick them by hand). Once it's all found, it can be started again. Remembered on this device: a per-viewer
 * convenience, so plain localStorage, and the page works the same without it.
 *
 *   found('twist')   → marks one found (once), tells anyone listening
 *   isFound('twist') / onFound(fn) → read it, or hear about it (nothing's passed when it's all been forgotten)
 *   forget()         → none of it's found
 */
import { prefs } from './prefs';
import { local, parsed } from './store';

const wide = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 721px)').matches;

// `here`: only listed where it can be done (no pens or cube spin without a
// mouse, no bug on a phone, no boulder toss with reduced motion)
export const FINDS = [
  { key: 'ripple', label: 'Make a wave on the paper', here: () => !prefs.reduced },
  { key: 'pen', label: 'Swap your pen', here: () => prefs.fine },
  { key: 'twist', label: 'Turn a face of the cube' },
  { key: 'orbit', label: 'Spin the whole cube round', here: () => prefs.fine },
  { key: 'bug', label: 'Catch the bug', here: wide },
  { key: 'boulder', label: 'Get the van to toss the boulder', here: () => !prefs.reduced },
  { key: 'sheet', label: 'Leave a stamp on the sheet' },
  { key: 'car', label: 'Find the car' },
  { key: 'duck', label: 'Talk to the duck' },
  { key: 'ruler', label: 'Measure a headline in ducks', here: () => prefs.fine && !prefs.reduced && wide() },
  { key: 'solved', label: 'See the cube solved' },
];

/** The finds this visitor can actually do, on this device and with these settings. */
export const findsHere = () => FINDS.filter((f) => !f.here || f.here());

const KEY = 'press-finds';
const read = () => {
  const list = parsed(local, KEY, []);
  return new Set(Array.isArray(list) ? list : []);
};
const got = read();
const listeners = new Set();

export const isFound = (key) => got.has(key);
export const foundCount = () => FINDS.filter((f) => got.has(f.key)).length;

export function found(key) {
  if (got.has(key) || !FINDS.some((f) => f.key === key)) return;
  got.add(key);
  local.set(KEY, JSON.stringify([...got]));
  listeners.forEach((fn) => fn(key));
}

export function forget() {
  got.clear();
  local.set(KEY, '[]');
  listeners.forEach((fn) => fn());
}

export function onFound(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
