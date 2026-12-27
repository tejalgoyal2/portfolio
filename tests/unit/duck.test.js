import { describe, expect, it } from 'vitest';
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
    for (const said of ['why is the sky blue?', 'i broke the build', 'hm', 'STOP IT NOW', 'quack', 'is there bread', 'are you a bot', 'hire tejal', 'thanks', 'hi', 'bye', 'a'.repeat(200)]) for (let i = 0; i < 30; i++) expect(mind.reply(said)).not.toMatch(/[{}]|undefined/);
    const next = dealer(['a', 'b', 'c']);
    expect([next(), next(), next()].sort()).toEqual(['a', 'b', 'c']);
  });
});
