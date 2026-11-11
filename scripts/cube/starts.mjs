// Looks for good starts for the cube (src/cube/solve.js): node scripts/cube/starts.mjs [how many]
//
// Seventeen turns, no two in a row that could be one, played backwards from solved, make a
// cube that's as mixed as any. Of a lot of those, it keeps the ones that look it from every
// side: hardly any stickers on their own face, no two of a colour side by side more than
// chance would have it, and nothing that looks nearly done until it nearly is.
import { CubeState, FACES, FACE_AXIS, FACE_COLOUR, formatMoves, invertSequence } from '../../src/cube/model.js';

const want = +process.argv[2] || 4;
const LONG = 17;
let seed = 20261225;
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const make = () => {
  const out = [];
  while (out.length < LONG) {
    const face = FACES[Math.floor(rnd() * 6)];
    const axis = (i) => (out[i] ? FACE_AXIS[out[i].face].axis : -1);
    const a = FACE_AXIS[face].axis;
    if (axis(out.length - 1) === a) continue; // (opposite faces in a row look like one turn)
    out.push({ face, turns: rnd() < 0.13 ? 2 : rnd() < 0.5 ? 1 : 3 });
  }
  return out;
};
const look = (state) => {
  let home = 0;
  let pairs = 0;
  let worst = 0;
  for (const f of FACES) {
    const s = state.facelets(f);
    const mine = [...s].filter((c) => c === FACE_COLOUR[f]).length;
    home += mine - 1;
    worst = Math.max(worst, ...Object.values([...s].reduce((m, c) => ({ ...m, [c]: (m[c] || 0) + 1 }), {})));
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      if (c < 2 && s[r * 3 + c] === s[r * 3 + c + 1]) pairs++;
      if (r < 2 && s[r * 3 + c] === s[r * 3 + c + 3]) pairs++;
    }
  }
  return { home, pairs, worst };
};
const found = [];
for (let i = 0; i < 60000; i++) {
  const solve = make();
  const start = CubeState.solved().applyAll(invertSequence(solve));
  const l = look(start);
  if (l.home > 5 || l.pairs > 6 || l.worst > 3) continue;
  // and it goes on looking mixed till the last few
  const later = look(start.clone().applyAll(solve.slice(0, 9)));
  if (later.pairs > 14) continue;
  found.push({ solve, score: l.home + l.pairs + later.pairs * 0.4 });
}
found.sort((a, b) => a.score - b.score);
const kept = [];
for (const f of found) {
  if (kept.length >= want) break;
  if (kept.every((k) => k.solve[0].face !== f.solve[0].face)) kept.push(f);
}
kept.forEach((f) => console.log(`  "${formatMoves(f.solve)}",`));
console.log(found.length, 'to choose from');
