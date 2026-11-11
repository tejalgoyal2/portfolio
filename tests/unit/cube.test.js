// The cube engine (src/cube/model.js) against a second cube written a different way: one that
// moves stickers about instead of pieces. They have to agree after every single turn. And the
// solves the page uses (src/cube/solve.js) have to solve it, on both.
import { describe, expect, it } from 'vitest';
import { CubeState, FACES, FACE_COLOUR, formatMoves, invertSequence, parseMoves } from '../../src/cube/model';
import { SOLVES } from '../../src/cube/solve';

const AX = { R: [0, 1], L: [0, -1], U: [1, 1], D: [1, -1], F: [2, 1], B: [2, -1] };
const NORM = { R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1] };
const COL = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'R', L: 'O' };
const key = (p, n) => `${p[0]},${p[1]},${p[2]}|${n[0]},${n[1]},${n[2]}`;
const unkey = (k) => k.split('|').map((s) => s.split(',').map(Number));

function rot(v, a, s) {
  const [x, y, z] = v;
  return a === 0 ? [x, -s * z, s * y] : a === 1 ? [s * z, y, -s * x] : [-s * y, s * x, z];
}
function refSolved() {
  const st = new Map();
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1])
      for (const z of [-1, 0, 1])
        for (const [f, n] of Object.entries(NORM)) {
          const p = [x, y, z];
          if ([0, 1, 2].some((i) => p[i] === n[i] && n[i] !== 0)) st.set(key(p, n), COL[f]);
        }
  return st;
}
function refMove(st, m) {
  const [a, side] = AX[m[0]];
  const times = { '': 1, "'": 3, '2': 2 }[m.slice(1)];
  for (let t = 0; t < times; t++) {
    const next = new Map();
    for (const [k, c] of st) {
      const [p, n] = unkey(k);
      next.set(p[a] === side ? key(rot(p, a, -side), rot(n, a, -side)) : k, c);
    }
    st = next;
  }
  return st;
}
const refApply = (st, seq) => seq.trim().split(/\s+/).reduce(refMove, st);
const sameAsRef = (cube, ref) => {
  const s = cube.stickers();
  return s.size === ref.size && [...ref].every(([k, v]) => s.get(k) === v);
};
const S0 = CubeState.solved();

describe('the cube engine', () => {
  it("(R U R' U')×6 changes nothing, and R lifts green onto the top", () => {
    expect(S0.clone().applyAll(parseMoves("R U R' U' ".repeat(6))).equals(S0)).toBe(true);
    expect(S0.clone().applyAll(parseMoves('R')).stickerAt([1, 1, 1], [0, 1, 0])).toBe('G');
  });
  it('agrees with the other one: every face, every way', () => {
    for (const f of FACES)
      for (const t of ['', "'", '2']) expect(sameAsRef(S0.clone().applyAll(parseMoves(f + t)), refApply(refSolved(), f + t)), f + t).toBe(true);
  });
  it('knows when it is solved, however it is held together', () => {
    expect(S0.isSolved()).toBe(true);
    const c = CubeState.solved();
    for (const m of [...invertSequence(SOLVES[0]), ...SOLVES[0], ...parseMoves("M".replace('M', "U D'")), ...parseMoves("U' D")]) {
      c.apply(m);
      expect(c.isSolved()).toBe(c.equals(S0));
    }
    expect(c.isSolved()).toBe(true);
  });
});

describe('the solves', () => {
  it('there are a few, each of them short and starting its own way', () => {
    expect(SOLVES.length).toBeGreaterThanOrEqual(3);
    for (const s of SOLVES) expect(s.length).toBeLessThanOrEqual(20); // (no cube ever needs more)
    expect(new Set(SOLVES.map((s) => s[0].face)).size).toBe(SOLVES.length);
  });
  it('each really solves its own start, agreed on by both cubes after every turn, and not before the end', () => {
    for (const solve of SOLVES) {
      const c = CubeState.solved();
      let ref = refSolved();
      for (const m of invertSequence(solve)) {
        c.apply(m);
        ref = refMove(ref, formatMoves([m]));
      }
      solve.forEach((m, i) => {
        expect(c.isSolved()).toBe(false);
        c.apply(m);
        ref = refMove(ref, formatMoves([m]));
        expect(sameAsRef(c, ref), `${formatMoves(solve)} at ${i}`).toBe(true);
      });
      expect(c.isSolved()).toBe(true);
    }
  });
  it('each start looks mixed: no side with more than three of a colour', () => {
    for (const solve of SOLVES) {
      const c = CubeState.solved().applyAll(invertSequence(solve));
      for (const f of FACES) {
        const s = [...c.facelets(f)];
        for (const k of Object.values(FACE_COLOUR)) expect(s.filter((x) => x === k).length, `${f} ${k}`).toBeLessThanOrEqual(3);
      }
    }
  });
});
