import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CERTIFICATES, when } from '../../src/data/certificates.js';
import { pair, sprinkle } from '../../src/certs/paint.js';
import { EQUATIONS, equationOf, settle, write } from '../../src/certs/equations.js';
import { SPARE } from '../../src/certs/spare.js';

const furthest = (c) => {
  let r = 0;
  for (let i = 0; i < c.xy.length; i += 2) r = Math.max(r, Math.hypot(c.xy[i], c.xy[i + 1]));
  return r;
};

describe('certificates', () => {
  it('each has a name, an issuer and a date that reads properly', () => {
    for (const c of CERTIFICATES) {
      expect(c.name && c.short && c.issuer, c.name).toBeTruthy();
      expect(when(c), c.name).toMatch(/^[A-Z][a-z]{2} 20\d\d$/);
    }
  });

  it('has a real equation, or a full date to be drawn from', () => {
    for (const c of CERTIFICATES) {
      if (c.curve) expect(EQUATIONS[c.curve], c.name).toBeDefined();
      else expect(c.date, c.name).toMatch(/^\d{4}-\d\d-\d\d$/);
    }
  });

  it('every picture is there, and nothing has both a picture and a link', () => {
    for (const c of CERTIFICATES) {
      if (c.image) expect(existsSync(`public/certificates/${c.image}.webp`), c.image).toBe(true);
      expect(c.image && c.url, c.name).toBeFalsy();
    }
  });

  it('no two share a pattern', () => {
    const seen = CERTIFICATES.map((c) => {
      const e = equationOf(c);
      return e.make(e.p).xy.slice(20, 60).join();
    });
    expect(new Set(seen).size).toBe(CERTIFICATES.length);
  });

  it('every equation shows its number, and draws something on the canvas wherever you push it', () => {
    const all = [...CERTIFICATES.map((c) => [c, equationOf(c)]), ...Object.entries(SPARE).map(([name, e]) => [{ name }, e])];
    for (const [c, e] of all) {
      expect(e.tex, c.name).toContain('class="live"');
      expect(e.p >= e.lo && e.p <= e.hi, c.name).toBe(true);
      for (let i = 0; i <= 24; i++) {
        const v = settle(e, e.lo + ((e.hi - e.lo) * i) / 24);
        const pts = e.make(v);
        const r = furthest(pts);
        expect(write(e, v), c.name).not.toMatch(/NaN|undefined/);
        expect(pts.n, `${c.name} at ${v}`).toBeGreaterThan(2);
        expect(r > 0.3 && r < 1.25, `${c.name} at ${v}: reaches ${r}`).toBe(true);
      }
    }
  });

  it('nothing that no certificate uses is sent to the browser: it waits in spare.js', () => {
    const used = new Set(CERTIFICATES.map((c) => c.curve));
    expect(Object.keys(EQUATIONS).filter((k) => !used.has(k))).toEqual([]);
    expect(Object.keys(SPARE).filter((k) => EQUATIONS[k])).toEqual([]);
    for (const e of Object.values(SPARE)) expect(e.title && e.fact && e.more?.[1] ? true : e.title).toBeTruthy();
  });

  it('the ones that never hold still go along smoothly', () => {
    for (const [name, e] of [...Object.entries(EQUATIONS), ...Object.entries(SPARE)]) {
      if (!e.flows || name === 'ripples') continue; // (a ring that's got to the edge starts again from the middle)
      const [a, b] = [e.make(e.p, 3), e.make(e.p, 3 + 1 / 60)];
      expect(b.n).toBe(a.n);
      let most = 0;
      for (let i = 0; i < a.n * 2; i++) most = Math.max(most, Math.abs(a.xy[i] - b.xy[i]));
      expect(most, name).toBeGreaterThan(0);
      expect(most, name).toBeLessThan(0.05);
    }
  });

  it('nudging the number nudges the drawing: nothing leaps about', () => {
    for (const c of CERTIFICATES) {
      const e = equationOf(c);
      if (e.step) continue; // whole steps slide or drift from one to the next instead
      const nudge = (e.hi - e.lo) / 1000;
      for (const at of [0.2, 0.45, 0.7]) {
        const v = e.lo + (e.hi - e.lo) * at;
        const [a, b] = [e.make(v), e.make(v + nudge)];
        if (a.n !== b.n) continue; // (a curve that's cut at the edge can gain or lose a point there)
        let sum = 0;
        for (let i = 0; i < a.n; i++) sum += Math.hypot(a.xy[2 * i] - b.xy[2 * i], a.xy[2 * i + 1] - b.xy[2 * i + 1]);
        expect(sum / a.n, `${c.name} at ${v}`).toBeLessThan(0.04);
      }
    }
  });

  it('every dot has somewhere to go, near where it was', () => {
    const [a, b] = ['dive', 'lorenz'].map((k) => sprinkle(EQUATIONS[k].make(EQUATIONS[k].p), 3000));
    const d = pair(a, null, b, true);
    expect(d.n).toBe(3000);
    let far = 0;
    let far2 = 0;
    for (let i = 0; i < d.n; i++) {
      far += Math.hypot(d.x[2 * i] - d.to[2 * i], d.x[2 * i + 1] - d.to[2 * i + 1]);
      far2 += Math.hypot(a[2 * i] - b[2 * i], a[2 * i + 1] - b[2 * i + 1]);
    }
    expect(far).toBeLessThan(far2 * 0.5);
    expect(Array.from(d.to).sort().join()).toBe(Array.from(b).sort().join());
  });
});
