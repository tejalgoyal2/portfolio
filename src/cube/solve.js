// Four ways to solve a cube, each from its own start: the cube begins as one of these
// played backwards from solved, so playing it forwards is what solves it. Seventeen turns
// each, which is about as short as a properly mixed cube can be done in (the average
// is just under eighteen, and none ever needs more than twenty). Found by
// scripts/cube/starts.mjs, which looks for ones that are well mixed to look at.
import { parseMoves } from './model.js';

export const SOLVES = [
  "R U' R F U2 F' R D F D B R' D F' L U' R",
  "L F D L' U2 R U L' U R F' D' L' B2 D L' B'",
  "U F D' F R F D' R2 F' D' B L' U' R F' R D2",
  "D' F' L D' B R D' R D R D R2 U2 F' L' B R'",
].map(parseMoves);
