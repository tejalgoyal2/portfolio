import { describe, expect, it } from 'vitest';
import { FACES, formatMoves, invertMove } from '../../src/cube/model';
import { Director, mend } from '../../src/cube/director';
import { SOLVES } from '../../src/cube/solve';

const LONG = SOLVES[0].length;
/** Let time pass until nothing's moving; what was played. */
const settle = (d, dt = 1 / 60) => {
  const out = [];
  for (let i = 0; i < 20000 && (d.active || d.waiting); i++) out.push(...d.tick(dt));
  return out;
};
let seed = 5;
const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;

describe('the cube as you scroll', () => {
  it('starts mixed up, and does nothing until the page goes down', () => {
    const d = new Director(SOLVES);
    expect(d.state.isSolved()).toBe(false);
    expect(d.tick(5)).toEqual([]);
    d.roll(-3);
    d.roll(0);
    expect(d.tick(5)).toEqual([]);
  });

  it('going down plays the solve, in order, and part of a move adds up', () => {
    const d = new Director(SOLVES);
    for (let i = 0; i < 10; i++) d.roll(0.31);
    expect(formatMoves(settle(d).map((c) => c.move))).toBe(formatMoves(SOLVES[0].slice(0, 3)));
    expect(d.left).toBe(LONG - 3);
  });

  it('one move takes about half a second; a jump down the page plays every one of them, fast', () => {
    const d = new Director(SOLVES);
    d.roll(1);
    d.tick(0.3);
    expect(d.active).not.toBeNull();
    d.tick(0.3);
    expect(d.active).toBeNull();
    d.roll(99);
    let t = 0;
    const done = [];
    while (!d.solved && t < 30) {
      done.push(...d.tick(1 / 60));
      t += 1 / 60;
    }
    expect(done).toHaveLength(LONG - 1);
    expect(done.filter((c) => c.solved)).toHaveLength(1);
    expect(t).toBeLessThan(5);
    expect(d.state.isSolved()).toBe(true);
  });

  it('solved, it stays solved, however much more you scroll', () => {
    const d = new Director(SOLVES);
    d.roll(99);
    settle(d);
    d.roll(50);
    expect(settle(d)).toEqual([]);
    expect(d.solved).toBe(true);
  });

  it('opened part way down, it has got that far already', () => {
    const d = new Director(SOLVES);
    d.arrive(6);
    expect(d.active).toBeNull();
    expect(d.left).toBe(LONG - 6);
    const whole = new Director(SOLVES);
    whole.arrive(LONG);
    expect(whole.state.isSolved() && whole.solved).toBe(true);
  });
});

describe('the cube in somebody’s hands', () => {
  it('whatever they do to it, whenever, scrolling on still solves it', () => {
    for (let go = 0; go < 60; go++) {
      const d = new Director(SOLVES, { first: go });
      for (let i = 0; i < 25; i++) {
        if (rnd(3)) d.click(FACES[rnd(6)], rnd(2) ? 1 : 3);
        else d.roll(1 + rnd(3));
        d.tick(rnd(90) / 100);
      }
      settle(d);
      d.roll(99);
      settle(d);
      if (!d.solved) (d.roll(99), settle(d)); // (as long a way down as it takes)
      expect(d.state.isSolved(), `go ${go}`).toBe(true);
      expect(d.plan).toEqual([]);
    }
  });

  it('a twist stays until the page goes down', () => {
    const d = new Director(SOLVES);
    const was = d.state.clone().applyAll([{ face: 'R', turns: 1 }]);
    d.click('R');
    expect(settle(d).map((c) => c.kind)).toEqual(['visitor']);
    d.tick(10);
    expect(d.state.equals(was)).toBe(true);
  });

  it('twists wait their turn, and are never dropped', () => {
    const d = new Director(SOLVES);
    d.roll(1);
    d.tick(0.1);
    for (const f of ['U', 'R', 'F']) d.click(f);
    expect(settle(d).map((c) => c.move.face)).toEqual([SOLVES[0][0].face, 'U', 'R', 'F']);
    expect(d.twists).toBe(3);
  });

  it('beating it to the next move is a move saved, not one to undo', () => {
    const d = new Director(SOLVES);
    const next = SOLVES[0][0];
    d.click(next.face, next.turns);
    settle(d);
    expect(d.left).toBe(LONG - 1);
    expect(mend([{ face: 'R', turns: 1 }], { face: 'R', turns: 3 })).toEqual([{ face: 'R', turns: 2 }]);
    // the opposite face doesn't get in the way
    expect(mend([{ face: 'L', turns: 1 }, { face: 'R', turns: 1 }], { face: 'R', turns: 1 })).toEqual([{ face: 'L', turns: 1 }]);
  });

  it('solved by hand counts', () => {
    const d = new Director(SOLVES);
    d.arrive(LONG - 1);
    const last = SOLVES[0][LONG - 1];
    for (let i = 0; i < (last.turns === 2 ? 2 : 1); i++) d.click(last.face, last.turns === 2 ? 1 : last.turns);
    expect(settle(d).at(-1).solved).toBe(true);
    // and spoiling it means it can be solved again
    d.click('U');
    settle(d);
    expect(d.solved).toBe(false);
    expect(d.plan).toEqual([invertMove({ face: 'U', turns: 1 })]);
  });

  it('shuffled from solved, it’s a new start each time, and solves from there', () => {
    const d = new Director(SOLVES);
    const seen = [];
    for (let i = 0; i < SOLVES.length; i++) {
      d.roll(99);
      settle(d);
      expect(d.shuffle()).toBe(true);
      expect(d.shuffle()).toBe(false); // (one at a time)
      expect(d.solved).toBe(false);
      settle(d);
      seen.push(formatMoves(d.plan));
    }
    expect(new Set(seen).size).toBe(SOLVES.length);
  });

  it('shuffled as often as you like, however it stands, there’s always a way back, and never a long one', () => {
    const d = new Director(SOLVES, { random: () => rnd(1000) / 1000 });
    for (let go = 0; go < 120; go++) {
      const what = rnd(4);
      if (what === 0) d.click(FACES[rnd(6)], rnd(2) ? 1 : 3);
      else if (what === 1) d.roll(rnd(8));
      else d.shuffle();
      if (rnd(2)) d.tick(rnd(200) / 100); // (sometimes the next thing happens in the middle of it)
      else settle(d);
      if (d.mixing || d.active || d.clicks.length) continue;
      expect(d.state.clone().applyAll(d.plan).isSolved(), `go ${go}`).toBe(true);
    }
    d.shuffle();
    settle(d);
    expect(d.plan.length).toBeLessThanOrEqual(26);
    d.roll(99);
    expect(settle(d).filter((c) => c.solved)).toHaveLength(1);
    expect(d.solved).toBe(true);
  });

  it('the last turn waits until it can be seen', () => {
    const d = new Director(SOLVES);
    d.hold = true;
    d.roll(99);
    for (let i = 0; i < 2000; i++) d.tick(1 / 60);
    expect(d.plan).toHaveLength(1);
    expect(d.solved).toBe(false);
    d.hold = false;
    expect(settle(d).at(-1).solved).toBe(true);
  });

  it('reduced motion: everything’s done at once', () => {
    const d = new Director(SOLVES, { instant: true });
    d.click('R');
    d.roll(4);
    expect(d.tick(0)).toHaveLength(5);
    expect(d.active).toBeNull();
  });
});
