#!/usr/bin/env node
// The certificates and awards, from the command line. It does the fiddly parts (the entry, the
// picture, an equation nobody else has, a section that isn't there yet), checks the result, and
// puts everything back if the checks don't pass. Nothing is committed: that's yours.
//
//   npm run cert -- list
//   npm run cert -- add --name "Falcon 200" --issuer CrowdStrike --date 2027-01-14 --section Security --link https://…
//   npm run cert -- add --name "…" --issuer "…" --date 2027-01 --section Cloud --file ~/Downloads/certificate.pdf --award
//   npm run cert -- move semgrep --to "Semgrep"        every one with that in its name or issuer
//   npm run cert -- rename "Claude and AI" --to "AI"
//   npm run cert -- remove "Falcon 200"
//
// add takes   --short "…"    the name under its pattern, 24 letters at most (needed if the name's longer)
//             --link or --file   a page that proves it, or the certificate itself: pdf, png, jpg, webp
//             --curve key    an equation of your choice from src/certs/spare.js; or `date`, drawn from its date
// and add, move and rename take
//             --maths "…"    the few words beside a section's name, on what its equations are about
// A section that doesn't exist is made. One that's left empty goes.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { SPARE } from '../src/certs/spare.js';
import { GROUPS } from '../src/data/certificates.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = (...p) => path.join(root, ...p);
const FILES = { data: at('src/data/certificates.js'), used: at('src/certs/equations.js'), spare: at('src/certs/spare.js') };
const text = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, readFileSync(f, 'utf8')]));
const before = { ...text };
let picture = null; // a new one, to be taken away again if this doesn't work out

const stop = (why) => {
  console.error(`\n${why}\n`);
  process.exit(1);
};
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const slug = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---- how the file's written
const quote = (s) => `'${s.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
const value = (v) => (Array.isArray(v) ? `[${v.join(', ')}]` : typeof v === 'string' ? quote(v) : String(v));
const entry = (o) => `{ ${Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${value(v)}`).join(', ')} }`;
const list = (groups) =>
  `export const GROUPS = [\n${groups.map((g) => `  {\n    key: ${quote(g.key)},\n    name: ${quote(g.name)},\n    maths: ${quote(g.maths)},\n    hue: ${value(g.hue)},\n    items: [\n${g.items.map((c) => `      ${entry(c)},\n`).join('')}    ],\n  },\n`).join('')}];\n`;
const [from, to] = [text.data.indexOf('export const GROUPS = ['), text.data.indexOf('\n];\n') + 4];
if (text.data.slice(from, to) !== list(GROUPS)) stop('src/data/certificates.js has been edited in a way this script would lose (a comment in the list, perhaps). Add this one by hand: the top of that file says how.');

// ---- equations: the ones in use go to the browser, the rest wait in spare.js
const KIND = {
  sine: 'waves', calm: 'springs', bell: 'marbles', elliptic: 'number theory', powers: 'number theory', times: 'circles', dive: 'spirals', seeds: 'spirals', ramp: 'spirals',
  lorenz: 'chaos', clifford: 'chaos', thomas: 'chaos', mira: 'chaos', icon: 'chaos', hopalong: 'chaos', dejong: 'chaos', mystery: 'circles', banknote: 'circles', nine: 'circles',
  sandLow: 'sand', sandHigh: 'sand', tree: 'branching', heart: 'hearts', square: 'waves', fountain: 'gravity', notes: 'music', ripples: 'ripples', dance: 'planets', magnet: 'magnets',
  rose: 'petals', roots: 'roots', eight: 'waves', fold: 'folds',
};
const kinds = (items) => [...new Set(items.map((c) => KIND[c.curve] || 'dates'))].slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' and $1');
/** An equation's own lines, cut out of one file and put at the end of the list in the other. */
function hand(key, out, into) {
  const start = text[out].indexOf(`\n  ${key}: {\n`);
  const end = text[out].indexOf('\n  },\n', start) + 5;
  if (start < 0 || end < 5) stop(`Couldn't find the equation "${key}".`);
  const block = text[out].slice(start, end);
  text[out] = text[out].slice(0, start) + text[out].slice(end);
  const open = text[into].indexOf(into === 'used' ? 'export const EQUATIONS = {' : 'export const SPARE = armed({');
  const close = text[into].indexOf(into === 'used' ? '\n};' : '\n});', open);
  text[into] = text[into].slice(0, close) + block + text[into].slice(close);
}

// ---- colours: as far as it can get from the ones already there
const apart = (a, b) => Math.min((a - b + 360) % 360, (b - a + 360) % 360);
const fresh = (taken) => Array.from({ length: 36 }, (_, i) => i * 10).reduce((best, h) => (Math.min(...taken.map((t) => apart(h, t)), 180) > Math.min(...taken.map((t) => apart(best, t)), 180) ? h : best), 0);

const { values: o, positionals: [what = 'help', who = ''] } = parseArgs({
  allowPositionals: true,
  options: { ...Object.fromEntries(['name', 'short', 'issuer', 'date', 'section', 'link', 'file', 'curve', 'to', 'maths'].map((k) => [k, { type: 'string' }])), award: { type: 'boolean' }, 'no-check': { type: 'boolean' } },
});

const sections = GROUPS.map((g) => ({ ...g, items: [...g.items] }));
const find = (name) => sections.find((g) => same(g.name, name) || same(g.key, name));
const section = (name) => {
  const there = find(name);
  if (there) return there;
  const made = { key: slug(name), name: name.trim(), maths: '', hue: [], items: [] };
  const hue = fresh(sections.map((g) => g.hue[0]));
  made.hue = [hue, (hue + 335) % 360];
  sections.push(made);
  console.log(`New section: ${made.name}`);
  return made;
};
/** Next to the others from the same place, or at the end. */
const put = (g, c) => {
  const last = g.items.findLastIndex((x) => same(x.issuer, c.issuer));
  g.items.splice(last < 0 ? g.items.length : last + 1, 0, c);
};
const matching = (words) => sections.flatMap((g) => g.items.filter((c) => [c.name, c.short, c.issuer].some((s) => s.toLowerCase().includes(words.trim().toLowerCase()))).map((c) => [g, c]));

/** A picture of it, 1600 across, with nothing in it but the picture. */
function photograph(file, name) {
  const src = path.resolve(file.replace(/^~(?=\/)/, homedir()));
  if (!existsSync(src)) stop(`There's no file at ${src}`);
  const dir = mkdtempSync(path.join(tmpdir(), 'certificate-'));
  const run = (tool, args) => {
    try {
      return execFileSync(tool, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      rmSync(dir, { recursive: true });
      stop(e.code === 'ENOENT' ? `This needs ${tool}. On a Mac: brew install poppler webp. On Linux: sudo apt-get install -y poppler-utils webp` : `${tool} couldn't read that file: ${String(e.stderr).trim().split('\n').pop()}`);
    }
  };
  let img = src;
  if (/\.pdf$/i.test(src)) {
    run('pdftoppm', ['-scale-to-x', '1600', '-scale-to-y', '-1', '-png', '-singlefile', src, path.join(dir, 'page')]);
    img = path.join(dir, 'page.png');
  } else if (!/\.(png|jpe?g|webp)$/i.test(src)) stop('A pdf, png, jpg or webp, please.');
  picture = at('public/certificates', `${name}.webp`);
  if (existsSync(picture)) {
    const taken = picture;
    picture = null;
    stop(`There's already a picture called ${path.basename(taken)}`);
  }
  const webp = (...more) => run('cwebp', ['-quiet', '-metadata', 'none', '-q', '82', ...more, img, '-o', picture]);
  webp();
  if (+/, (\d+)x\d+/.exec(run('file', [picture]))?.[1] > 1600) webp('-resize', '1600', '0');
  rmSync(dir, { recursive: true });
  const kb = Math.round(statSync(picture).size / 1024);
  console.log(`Picture: public/certificates/${name}.webp, ${kb} KB. Look at it before you publish it: it's public.`);
}

const DO = {
  help() {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 22).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(0);
  },
  list() {
    for (const g of sections) console.log(`\n${g.name} (${g.maths})\n${g.items.map((c) => `  ${c.date.padEnd(10)}  ${c.name}, ${c.issuer}${c.award ? ' [award]' : ''}${c.url ? ' [link]' : c.image ? ' [picture]' : ''}`).join('\n')}`);
    console.log(`\nEquations nobody's using yet: ${Object.keys(SPARE).join(', ') || 'none, so new ones are drawn from their dates'}`);
    process.exit(0);
  },
  add() {
    const missing = ['name', 'issuer', 'date', 'section'].filter((k) => !o[k]?.trim());
    if (missing.length) stop(`Still needed: ${missing.map((k) => `--${k}`).join(', ')}`);
    const [name, issuer, date] = [o.name, o.issuer, o.date].map((s) => s.trim());
    if (!/^20\d\d-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/.test(date)) stop('The date looks like 2027-01-14, or 2027-01 if that is all there is.');
    if (date > new Date(Date.now() + 864e5).toISOString().slice(0, 10)) stop("That date hasn't happened yet. Only finished ones go in.");
    if (GROUPS.some((g) => g.items.some((c) => same(c.name, name) && same(c.issuer, issuer)))) stop("That one's there already.");
    if (o.link && o.file) stop('A link or a file, not both: with a link, its name goes straight to the page that proves it.');
    if (o.link && !/^https:\/\/\S+$/.test(o.link)) stop('The link has to start with https://');
    const short = (o.short || name.split(':')[0]).trim();
    if (short.length > 24) stop(`"${short}" is ${short.length} letters. Give it a --short name of 24 at most.`);
    const g = section(o.section);
    const image = o.file ? slug(`${issuer.split(' ')[0]} ${short}`) : undefined;
    if (o.file) photograph(o.file, image);
    const spare = Object.keys(SPARE);
    let curve = o.curve || spare[0] || 'date';
    if (curve !== 'date' && !SPARE[curve]) stop(`No spare equation called "${curve}". There's: ${spare.join(', ')}`);
    if (curve === 'date' && date.length < 10) stop('To be drawn from its date it needs the day as well.');
    if (curve === 'date' && GROUPS.some((x) => x.items.some((c) => !c.curve && c.date === date))) stop('Something else from that day is already drawn from it, and no two can look the same.');
    if (curve === 'date') curve = undefined;
    else hand(curve, 'spare', 'used');
    const hue = fresh(g.items.map((c) => (c.hue || g.hue)[0]));
    put(g, { name, short, issuer, date, url: o.link, image, curve, award: o.award || undefined, hue: [hue, (hue + 40) % 360] });
    console.log(`Added: ${name}, in ${g.name}${curve ? `, drawn by "${SPARE[curve].title}"` : ', drawn from its date'}`);
  },
  move() {
    if (!who || !o.to) stop('Which ones, and --to which section?');
    const all = matching(who);
    if (!all.length) stop(`Nothing has "${who}" in its name or issuer.`);
    const g = section(o.to);
    for (const [old, c] of all) {
      if (old === g) continue;
      old.items.splice(old.items.indexOf(c), 1);
      put(g, c);
      console.log(`${c.name}: ${old.name} → ${g.name}`);
    }
  },
  rename() {
    const g = find(who);
    if (!g || !(o.to || o.maths)) stop(g ? 'And --to what?' : `There's no section called "${who}". There's: ${sections.map((s) => s.name).join(', ')}`);
    if (o.to) g.name = o.to.trim();
  },
  remove() {
    const all = matching(who);
    if (!who || all.length !== 1) stop(all.length > 1 ? `That fits ${all.length} of them: ${all.map(([, c]) => c.name).join('; ')}. Say which.` : `Nothing has "${who}" in its name or issuer.`);
    const [[g, c]] = all;
    g.items.splice(g.items.indexOf(c), 1);
    if (c.curve) hand(c.curve, 'used', 'spare');
    console.log(`Removed: ${c.name}${c.image ? `. Its picture is still in public/certificates (${c.image}.webp): delete it if it's not wanted.` : ''}`);
  },
};
if (!DO[what]) stop(`There's list, add, move, rename and remove. Not "${what}".`);
DO[what]();

const kept = sections.filter((g) => g.items.length);
const touched = o.section || o.to || who;
for (const g of kept) {
  if (o.maths && (same(g.name, touched) || same(g.key, touched) || same(g.name, who))) g.maths = o.maths.trim();
  g.maths ||= kinds(g.items);
}
text.data = text.data.slice(0, from) + list(kept) + text.data.slice(to);
const write = (what_) => Object.entries(FILES).forEach(([k, f]) => what_[k] !== readFileSync(f, 'utf8') && writeFileSync(f, what_[k]));
write(text);

if (!o['no-check']) {
  try {
    execFileSync(process.execPath, [at('node_modules/vitest/vitest.mjs'), 'run', 'tests/unit/certificates.test.js', 'tests/unit/agent.test.js'], { cwd: root, stdio: 'pipe' });
    console.log('Checked: it reads, draws and fits in.');
  } catch (e) {
    write(before);
    if (picture) rmSync(picture, { force: true });
    stop(existsSync(at('node_modules/vitest')) ? `The checks didn't pass, so nothing's changed:\n${`${e.stdout}${e.stderr}`.split('\n').filter((l) => /FAIL|Error:/.test(l)).slice(0, 6).join('\n')}` : 'Run npm install first. Nothing has changed.');
  }
}
