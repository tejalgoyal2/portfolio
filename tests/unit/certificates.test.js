import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CERTIFICATES, when } from '../../src/data/certificates.js';
import { EQUATIONS, equationOf, settle, write } from '../../src/certs/equations.js';

const furthest = (c) => {
  let r = 0;
  for (let i = 0; i < c.xy.length; i += 2) r = Math.max(r, Math.hypot(c.xy[i], c.xy[i + 1]));
  return r;
};

describe('certificates', () => {
  it('each has a name, an issuer and a date that reads properly', () => {
    for (const c of CERTIFICATES) {
      expect(c.name && c.short && c.issuer, c.name).toBeTruthy();
      expect(when(c), c.name).toMatch(/^([A-Z][a-z]{2} 20\d\d|in progress)$/);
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
    for (const c of CERTIFICATES) {
      const e = equationOf(c);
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
});
