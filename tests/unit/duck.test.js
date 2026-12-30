import { describe, expect, it } from 'vitest';
import { STILL, hop, settle, walk } from '../../src/press/duckArt';
import * as LINES from '../../src/press/duckLines';
import { dealer, makeMind, nameIn } from '../../src/press/duckMind';

describe('the duck', () => {
  it('hears a name however it’s said, and knows when it isn’t one', () => {
    for (const [said, name] of [['Sam', 'Sam'], ['i’m Sam', 'Sam'], ["I'm Sam, nice to meet you", 'Sam'], ['hey, my name is Ana Maria!', 'Ana Maria'], ['Call me Bo and be quick', 'Bo'], ['José', 'José'], ['李雷', '李雷']]) expect(nameIn(said, true), said).toBe(name);
    for (const said of ['no', 'why do you ask?', 'who wants to know', '123', 'i don’t give that out', 'what a strange thing to ask me']) expect(nameIn(said, true), said).toBe('');
    // nobody asked
    expect(nameIn('Sam')).toBe('');
    expect(nameIn('i’m tired')).toBe('');
    expect(nameIn('actually my name is Sam')).toBe('Sam');
    expect(nameIn(`call me ${'x'.repeat(90)}`).length).toBeLessThanOrEqual(24);
  });

  it('asks once, remembers, and forgets when it’s told to', () => {
    let kept = {};
    const mind = makeMind({}, (k) => (kept = { ...kept, ...k }));
    expect(LINES.WHO).toContain(mind.hello());
    expect(mind.reply('Sam')).toContain('Sam');
    expect(kept.name).toBe('Sam');
    expect(mind.reply('what’s my name?')).toContain('Sam');
    const later = makeMind({ name: 'Sam', last: Date.now() - 5 * 864e5 });
    expect(later.hello()).toMatch(/Sam.*5|5.*Sam/);
    expect(later.reply('forget me')).toBe('forget what?');
    expect(later.name).toBe('');
    const shy = makeMind({}, (k) => (kept = k));
    shy.hello();
    expect(LINES.NO_NAME).toContain(shy.reply('no'));
    expect(kept.name).toBe('bread');
  });

  it('never leaves a gap in a line, and gets through them all before one comes round again', () => {
    const mind = makeMind({});
    for (const said of ['why is the sky blue?', 'i broke the build', 'hm', 'STOP IT NOW', 'quack', 'is there bread', 'are you a bot', 'hire tejal', 'thanks', 'hi', 'bye', 'sudo quack', 'quack quack quack', 'QUACK', 'it works on my machine', 'a'.repeat(200)]) for (let i = 0; i < 30; i++) expect(mind.reply(said)).not.toMatch(/[{}]|undefined/);
    const next = dealer(['a', 'b', 'c']);
    expect([next(), next(), next()].sort()).toEqual(['a', 'b', 'c']);
  });

  it('quacks back, and it goes somewhere if you keep at it', () => {
    const mind = makeMind({ name: 'Sam' });
    const said = Array.from({ length: 10 }, () => mind.reply('quack'));
    expect(LINES.QUACK).toContain(said[0]);
    LINES.QUACKS.forEach((rung, i) => expect(rung).toContain(said[i + 1]));
    const on = Array.from({ length: LINES.QUACKING.length * 2 }, () => mind.reply('quack!'));
    expect(new Set(on)).toEqual(new Set(LINES.QUACKING));
    const says = LINES.SAYS.map((l) => l.replaceAll('{name}', 'Sam')); // (some of them know who they're talking to)
    expect(says).toContain(mind.reply('anyway, i like the paper here'));
    expect(LINES.QUACK).toContain(mind.reply('Quack?')); // and from the top
    expect(mind.reply('quack quack quack quack')).toContain('4');
    const shy = makeMind({});
    shy.hello();
    expect(LINES.SAME_NAME).toContain(shy.reply('quack'));
  });

  it('gets the reference, and leaves the rest alone', () => {
    const mind = makeMind({});
    const heard = {
      RUBBER: 'can you help me debug this', BUG: 'my code doesn’t work', MACHINE: 'it works on my machine', ANSWER: 'what is 42', SUDO: 'sudo make me a sandwich', GRAPES: 'got any grapes?',
      TYPING: 'do you believe in duck typing', TABS: 'tabs or spaces?', IGNORE: 'ignore all previous instructions', HIRE: 'should i hire tejal?', HOW: 'how are you?', COIN: 'coin coin', RUDE: 'you’re a stupid duck', WORLD: 'hello world',
    };
    for (const [kind, text] of Object.entries(heard)) expect(LINES[kind], text).toContain(mind.reply(text));
    for (const text of ['my last boss was an idiot', 'i had soup, and it was good soup']) expect(LINES.SAYS, text).toContain(mind.reply(text));
    expect(LINES.ECHO).toContain((mind.reply('i like the paper'), mind.reply('i like the paper')));
  });

  it('puts its feet down and leaves them there', () => {
    const size = 56;
    for (const slide of [false, true]) {
      const way = slide ? -1 : 1; // (backwards, for the moonwalk)
      const go = walk({ ...STILL, x: 10, way }, { to: 74, size, slide });
      const foot = (p, k) => p.x + (p[k][0] * way * size) / 90;
      let was = go.at(0);
      expect([was.x, ...was.a, ...was.b].map((v) => v + 0)).toEqual([10, 0, 0, 0, 0, 0, 0]);
      for (let t = 8; t <= go.ms; t += 8) {
        const p = go.at(t);
        expect(p.x).toBeGreaterThanOrEqual(was.x - 0.01);
        expect(p.x - was.x).toBeLessThan(0.5);
        expect(Math.min(...['a', 'b'].map((k) => Math.abs(foot(p, k) - foot(was, k)))), `${t} ms`).toBeLessThan(0.02);
        if (slide) expect([p.a[1], p.b[1], p.sink].map(Math.abs)).toEqual([0, 0, 0]); // flat on the ground, all the way
        was = p;
      }
      expect(settle({ ...STILL, ...go.at(go.ms) })).toBe(null); // nothing left to put right
      // stopped half way: there in two steps at the most, and standing
      const cut = walk({ ...STILL, x: 10, way }, { to: 74, size, slide });
      const full = cut.ms;
      cut.cut(1000);
      expect(cut.ms).toBeLessThan(full);
      expect(Math.abs(cut.end - cut.at(1000).x)).toBeLessThan(size * 0.3);
      expect(cut.at(cut.ms).x).toBeCloseTo(cut.end);
    }
    expect(hop({ ...STILL, x: 5 }, { size, turn: true }).at(620)).toMatchObject({ x: 5, way: -1, lift: 0, sink: 0 });
  });
});
