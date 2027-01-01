// `npm run cert` (scripts/certificate.mjs), on a copy: the real list is never touched from here.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { GROUPS } from '../../src/data/certificates.js';

let dir;
const read = (f) => readFileSync(path.join(dir, f), 'utf8');
const cert = (...args) => execFileSync(process.execPath, [path.join(dir, 'scripts/certificate.mjs'), ...args], { encoding: 'utf8', stdio: 'pipe' });
const keys = (f) => [...read(f).matchAll(/^ {2}(\w+): \{$/gm)].map((m) => m[1]).sort();

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'cert-test-'));
  for (const f of ['scripts/certificate.mjs', 'src/certs', 'src/data']) cpSync(f, path.join(dir, f), { recursive: true });
  writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

test('the list is written the way the script writes it, so it can change it', () => {
  const out = cert('list');
  for (const g of GROUPS) for (const c of g.items) expect(out).toContain(c.name);
});

test('one goes in, to a section of its own, and comes out again without a trace', () => {
  const was = { data: read('src/data/certificates.js'), used: keys('src/certs/equations.js'), spare: keys('src/certs/spare.js') };
  cert('add', '--name', "It's a Test: of Quotes", '--short', 'A Test', '--issuer', 'Semgrep', '--date', '2026-12-30', '--section', 'Brand New', '--link', 'https://example.com/a', '--no-check');
  const now = read('src/data/certificates.js');
  expect(now).toContain("name: 'Brand New'");
  expect(now).toContain("name: 'It\\'s a Test: of Quotes'");
  expect(keys('src/certs/equations.js')).toHaveLength(was.used.length + 1);
  expect(keys('src/certs/spare.js')).toHaveLength(was.spare.length - 1);
  cert('remove', 'of quotes', '--no-check');
  expect(read('src/data/certificates.js')).toBe(was.data);
  expect(keys('src/certs/equations.js')).toEqual(was.used);
  expect(keys('src/certs/spare.js')).toEqual(was.spare);
});

test('it says no to what would break the page', () => {
  const ok = ['--name', 'X', '--issuer', 'Y', '--section', 'Cloud', '--no-check'];
  expect(() => cert('add', ...ok, '--date', 'last May')).toThrow(/2027-01-14/);
  expect(() => cert('add', ...ok, '--date', '2026-12-30', '--link', 'javascript:alert(1)')).toThrow(/https/);
  expect(() => cert('add', ...ok, '--date', '2026-12-30', '--short', 'far too long a name to go under it')).toThrow(/24/);
  const there = GROUPS[0].items[0];
  expect(() => cert('add', '--name', there.name, '--issuer', there.issuer, '--section', 'Cloud', '--date', '2026-12-30', '--no-check')).toThrow(/already/);
});
