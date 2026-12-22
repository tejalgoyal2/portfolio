import { describe, expect, it } from 'vitest';
import { buildLattice, cleanWord } from '../../src/certs/lattice.js';
import { CERTIFICATES, ISSUERS } from '../../src/data/certificates.js';

const WORDS = CERTIFICATES.map((c) => c.word);
const MANY = [...WORDS, 'TERRAFORM', 'AZ900', 'KUBERNETES', 'PYTHON', 'SECURITY', 'DATABRICKS', 'CLAUDE', 'NETWORKS', 'AGENTS', 'DOCKER'];

const spell = (l, i) => l.words[i].cells.map((o) => l.cells.find((c) => c.order === o).ch).join('');
const near = (a, b) => a.reduce((s, v, k) => s + Math.abs(v - b[k]), 0) === 1;

for (const [name, words] of [['the certificates', WORDS], ['a lot more of them', MANY]]) {
  describe(name, () => {
    const l = buildLattice(words);

    it('spells every word', () => {
      words.forEach((w, i) => expect(spell(l, i)).toBe(cleanWord(w)));
    });

    it('never puts two blocks in one place', () => {
      expect(new Set(l.cells.map((c) => c.at.join())).size).toBe(l.cells.length);
    });

    it('only lets blocks touch along a word', () => {
      for (const a of l.cells) {
        for (const b of l.cells) {
          if (a.order < b.order && near(a.at, b.at)) expect(a.words.some((w) => b.words.includes(w))).toBe(true);
        }
      }
    });

    it('joins them all up, in all three directions', () => {
      const seen = new Set([0]);
      for (let grew = true; grew; ) {
        grew = false;
        for (const c of l.cells) {
          if (!c.words.some((w) => seen.has(w))) continue;
          for (const w of c.words) if (!seen.has(w)) grew = !!seen.add(w);
        }
      }
      expect(seen.size).toBe(words.length);
      expect(new Set(l.words.map((w) => w.axis)).size).toBe(3);
    });
  });
}

it('a new certificate never moves the old ones', () => {
  const before = buildLattice(WORDS);
  const after = buildLattice([...WORDS, 'TERRAFORM']);
  before.cells.forEach((c, i) => expect(after.cells[i].at).toEqual(c.at));
});

it('a word that shares no letters still gets a place', () => {
  const l = buildLattice(['CAB', 'XYZ']);
  expect(spell(l, 1)).toBe('XYZ');
  expect(l.cells).toHaveLength(6);
});

it('every certificate is filled in properly', () => {
  for (const c of CERTIFICATES) {
    expect(ISSUERS[c.issuer]).toBeTruthy();
    expect(c.word).toBe(cleanWord(c.word));
    expect(c.word.length).toBeGreaterThanOrEqual(3);
    expect(c.word.length).toBeLessThanOrEqual(12);
    expect(c.date === null || /^\d{4}-\d{2}$/.test(c.date)).toBe(true);
    expect(c.name && c.clue).toBeTruthy();
  }
});
