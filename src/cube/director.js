// Decides which quarter turn the cube plays next. Pure and clock-free: the
// caller feeds it time with tick(dt) and reads `active` to animate.
//
// Rules:
// - `plan` is always a way to solve the cube from exactly how it stands. It starts as one
//   of the short ones in solve.js;
// - scrolling down lets moves of it out (roll). Scrolling up does nothing. Moves play one
//   at a time, in order, and are never skipped: the more are waiting, the quicker they go,
//   down to a floor that still reads as turning;
// - a visitor's twist is played at once, and stays. The plan takes it into account: the
//   twist's opposite goes on the front (or, if it was the next move anyway, comes off), so
//   whatever anybody does to it, scrolling on still solves it, without a solver;
// - once it's solved it stays solved, until it's twisted or shuffled;
// - it can be shuffled however it stands. Solved, that's the next start played backwards,
//   fast. Mixed up already, it's a dozen turns at random, and where the plan has got long,
//   the first of it: turns that look just as random and leave less to do;
// - the last turn waits until somebody can see it (`hold`): there's something to see;
// - reduced motion: everything applies instantly.
//
// Move kinds: 'solve' | 'visitor' | 'shuffle'
// ActiveMove { move, kind, duration, elapsed }   Committed { move, kind, solved? }
import { CubeState, FACES, FACE_AXIS, invertMove, invertSequence } from './model.js';

const DEAL = 12; // turns at random in a shuffle
const KEEP = 14; // of the plan it had

const opposite = (a, b) => a !== b && FACE_AXIS[a].axis === FACE_AXIS[b].axis;

/** The way to solve it after somebody's played `m`, given the way to solve it before. */
export function mend(plan, m) {
  const back = invertMove(m);
  // the same face is next, or next but one behind the opposite face (those two can swap)
  const at = plan[0]?.face === m.face ? 0 : plan[1]?.face === m.face && opposite(plan[0].face, m.face) ? 1 : -1;
  if (at < 0) return [back, ...plan];
  const turns = (plan[at].turns + back.turns) % 4;
  const rest = plan.filter((_, i) => i !== at);
  return turns ? [{ face: m.face, turns }, ...rest] : rest;
}

export class Director {
  /**
   * solves             the ways to solve it: each is also a start (played backwards from solved)
   * opts.first         which to start with
   * opts.baseDuration  seconds for one quarter turn when nothing's waiting
   * opts.minDuration   the fastest a move plays with a few waiting
   * opts.catchUp       with more than this many waiting, it hurries
   * opts.rushDuration  the fastest it may hurry
   * opts.random        0 to 1, for the shuffles
   * opts.instant       reduced motion: moves apply instantly
   */
  constructor(solves, opts = {}) {
    this.solves = solves;
    this.which = (opts.first ?? 0) % solves.length;
    this.plan = [...solves[this.which]];
    this.state = CubeState.solved().applyAll(invertSequence(this.plan));
    /** Moves scrolling has let out and that haven't been played. */
    this.due = 0;
    this.played = 0;
    this.clicks = [];
    this.shuffling = [];
    this.mixing = false;
    /** Nobody would see it: leave the last turn for when they would. */
    this.hold = false;
    /** Twists the visitor has made. */
    this.twists = 0;
    this.active = null;
    this.instant = opts.instant ?? false;
    this.random = opts.random ?? Math.random;

    this.base = opts.baseDuration ?? 0.5;
    this.min = opts.minDuration ?? 0.26;
    this.catchUp = opts.catchUp ?? 4;
    // not so fast that a turn is only a frame or two: it reads as a fluid run, not a strobe
    this.rushMin = opts.rushDuration ?? 0.062;
  }

  get solved() {
    return !this.plan.length && !this.mixing;
  }

  /** Moves left that scrolling hasn't let out yet. */
  get left() {
    return Math.max(0, this.plan.length - Math.floor(this.due));
  }

  /** The page went down by enough for `n` moves (or part of one: it adds up). */
  roll(n) {
    if (n > 0 && this.plan.length) this.due = Math.min(this.plan.length + 0.999, this.due + n);
  }

  /** The page was opened part way down: as if `n` had been played already. Nothing to watch. */
  arrive(n) {
    for (const m of this.plan.splice(0, n)) {
      this.state.apply(m);
      this.played++;
    }
  }

  /** A visitor's twist: turns 1 = clockwise, 3 = anticlockwise. */
  click(face, turns = 1) {
    this.clicks.push({ face, turns });
  }

  /** Mix it up, whatever state it's in. (Once at a time.) */
  shuffle() {
    if (this.mixing) return false;
    this.mixing = true;
    return true;
  }

  /** The turns of a shuffle, from how it stands now. */
  deal() {
    this.due = 0;
    if (!this.plan.length) {
      this.which = (this.which + 1) % this.solves.length;
      return invertSequence(this.solves[this.which]);
    }
    const turns = this.plan.slice(0, Math.max(0, this.plan.length - KEEP));
    // (never the same face twice running, nor the one the plan starts with: those undo each other)
    let last = this.plan[turns.length]?.face;
    for (let i = 0; i < DEAL; i++) {
      const faces = FACES.filter((f) => f !== last && !(last && opposite(f, last)));
      last = faces[Math.floor(this.random() * faces.length)];
      turns.push({ face: last, turns: this.random() < 0.5 ? 1 : 3 });
    }
    return turns;
  }

  /** 0..1 progress of the move in flight. */
  get progress() {
    return this.active ? Math.min(1, this.active.elapsed / this.active.duration) : 0;
  }

  /** Moves waiting to be played. */
  get waiting() {
    return (this.mixing ? Math.max(1, this.shuffling.length) : 0) + this.clicks.length + Math.min(this.plan.length, Math.floor(this.due));
  }

  tick(dt) {
    const done = [];
    let budget = Math.max(0, dt);
    // Bounded so a pathological state can never spin forever.
    for (let guard = 0; guard < 512; guard++) {
      if (!this.active) {
        this.active = this.next();
        if (!this.active) break;
      }
      const a = this.active;
      if (this.instant || a.duration <= 0) {
        done.push(this.commit(a));
        continue;
      }
      a.elapsed += budget;
      budget = 0;
      if (a.elapsed < a.duration) break;
      budget = a.elapsed - a.duration; // carry leftover time into the next move
      done.push(this.commit(a));
    }
    return done;
  }

  next() {
    const go = (move, kind, duration) => ({ move, kind, duration: this.instant ? 0 : duration, elapsed: 0 });
    if (this.mixing && !this.shuffling.length && !this.clicks.length) this.shuffling = this.deal();
    if (this.shuffling.length) return go(this.shuffling[0], 'shuffle', 0.072);
    const waiting = this.waiting;
    // few waiting: a little quicker each. Many (a jump down the page): it hurries, quickest
    // when it's furthest behind, easing back as it catches up
    const pace = Math.max(this.min, this.base / (1 + 0.12 * Math.max(0, waiting - 1)));
    // your own twists are quick (and click home with a little overshoot, in the view)
    if (this.clicks.length) return go(this.clicks.shift(), 'visitor', Math.max(0.22, pace * 0.62));
    if (!this.plan.length || this.due < 1) return null;
    if (this.hold && this.plan.length === 1 && !this.instant) return null;
    return go(this.plan[0], 'solve', waiting > this.catchUp ? Math.max(this.rushMin, this.base / (1 + 0.5 * (waiting - 1))) : pace);
  }

  commit(a) {
    this.state.apply(a.move);
    this.active = null;
    const c = { move: a.move, kind: a.kind };
    if (a.kind === 'shuffle') {
      this.shuffling.shift();
      this.plan = mend(this.plan, a.move);
      if (!this.shuffling.length) this.mixing = false;
      this.due = 0;
      return c;
    }
    if (a.kind === 'solve') {
      this.plan.shift();
      this.due -= 1;
      this.played++;
    } else {
      this.plan = mend(this.plan, a.move);
      this.twists++;
    }
    // (by the plan, or somebody beat it to it)
    if (this.state.isSolved()) {
      this.plan = [];
      this.due = 0;
      c.solved = true;
    }
    return c;
  }
}
