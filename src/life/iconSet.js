/**
 * The pencil icons (icons.js), a big file, fetched once and only when something wants them.
 * If they can't be had (a dropped connection, or a tab left open over an update), it's an
 * empty set, and whatever asked does without.
 */
let set = null;
export const iconSet = () =>
  (set ||= import('./icons').catch(() => {
    set = null; // (it can be tried again)
    return { ICON: {}, ICONS: [] };
  }));

/** Just the ones a cursor can be, which is a small file: name → SVG string. */
let pens = null;
export const penSet = () =>
  (pens ||= import('./pens').then(
    (m) => m.PENS,
    () => {
      pens = null;
      return {};
    }
  ));
