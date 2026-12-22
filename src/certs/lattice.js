/**
 * A crossword in three dimensions. Words run across (x), down (y) or into the
 * page (z), and cross where they share a letter. They're placed one by one in
 * the order given, each where it keeps the whole thing most compact, so adding
 * a word at the end never moves the ones already there. No randomness: the
 * same words always build the same sculpture.
 *
 * The rules are a crossword's: letters only touch along a word, so nothing
 * spells anything by accident.
 */
const STEP = { x: [1, 0, 0], y: [0, -1, 0], z: [0, 0, -1] };
const AXES = ['x', 'z', 'y'];
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const key = (p) => p.join(',');
const add = (p, d, n = 1) => [p[0] + d[0] * n, p[1] + d[1] * n, p[2] + d[2] * n];

export const cleanWord = (w) => String(w).toUpperCase().replace(/[^A-Z0-9]/g, '');

/** How many letters it shares if `word` goes there, or 0 if it doesn't fit. */
function fits(cells, word, start, axis) {
  const d = STEP[axis];
  if (cells.has(key(add(start, d, -1))) || cells.has(key(add(start, d, word.length)))) return 0;
  let shared = 0;
  for (let i = 0; i < word.length; i++) {
    const p = add(start, d, i);
    const here = cells.get(key(p));
    if (here) {
      if (here.ch !== word[i] || here.axes.includes(axis)) return 0;
      shared++;
      continue;
    }
    // a new block may only touch the blocks before and after it in its own word
    for (const s of SIDES) {
      if (s.every((v, k) => Math.abs(v) === Math.abs(d[k]))) continue;
      if (cells.has(key(add(p, s)))) return 0;
    }
  }
  return shared;
}

/** Lower is better: small and even in every direction, tied together, using all three directions. */
function cost(cells, word, start, axis, shared, used) {
  const lo = [...start];
  const hi = [...start];
  const grow = (p) => p.forEach((v, k) => {
    lo[k] = Math.min(lo[k], v);
    hi[k] = Math.max(hi[k], v);
  });
  grow(add(start, STEP[axis], word.length - 1));
  for (const c of cells.values()) grow(c.at);
  const [w, h, dp] = hi.map((v, k) => v - lo[k] + 1);
  return Math.hypot(w, h * 1.15, dp) + used[axis] * 1.6 - shared * 1.5;
}

/**
 * @param {string[]} words
 * @returns {{ cells: {at:number[], ch:string, words:number[], order:number}[], words: {axis:string, cells:number[]}[], min:number[], max:number[] }}
 */
export function buildLattice(words) {
  const cells = new Map();
  const placed = [];
  const used = { x: 0, y: 0, z: 0 };
  let order = 0;

  const put = (word, start, axis) => {
    const mine = [];
    for (let i = 0; i < word.length; i++) {
      const at = add(start, STEP[axis], i);
      let c = cells.get(key(at));
      if (!c) {
        c = { at, ch: word[i], words: [], axes: [], order: order++ };
        cells.set(key(at), c);
      }
      c.words.push(placed.length);
      c.axes.push(axis);
      mine.push(c.order);
    }
    used[axis]++;
    placed.push({ axis, cells: mine });
  };

  for (const raw of words) {
    const word = cleanWord(raw);
    if (!cells.size) {
      put(word, [0, 0, 0], 'x');
      continue;
    }
    let best = null;
    for (const c of cells.values()) {
      for (let i = 0; i < word.length; i++) {
        if (word[i] !== c.ch) continue;
        for (const axis of AXES) {
          const start = add(c.at, STEP[axis], -i);
          const shared = fits(cells, word, start, axis);
          if (!shared) continue;
          const price = cost(cells, word, start, axis, shared, used);
          if (!best || price < best.price - 1e-9) best = { price, start, axis };
        }
      }
    }
    if (best) put(word, best.start, best.axis);
    else {
      // shares nothing with anything yet: it lies in front, a step clear, until something does
      const all = [...cells.values()].map((c) => c.at);
      const left = Math.min(...all.map((p) => p[0]));
      const floor = Math.min(...all.map((p) => p[1]));
      const front = Math.max(...all.map((p) => p[2]));
      put(word, [left, floor, front + 2], 'x');
    }
  }

  const list = [...cells.values()].map(({ at, ch, words: w, order: o }) => ({ at, ch, words: w, order: o }));
  const ends = (f) => [0, 1, 2].map((k) => (list.length ? f(...list.map((c) => c.at[k])) : 0));
  return { cells: list, words: placed, min: ends(Math.min), max: ends(Math.max) };
}
