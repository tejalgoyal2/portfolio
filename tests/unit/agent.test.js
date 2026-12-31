// The layer made for machines: llms.txt, the markdown copy, the structured data, the text
// a crawler reads before any script runs, and the /mcp endpoint. The page's own text is the
// source of truth, so the first block fails if src/data/profile.js drifts from it.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { PROFILE } from '../../src/data/profile.js';
import { QUESTIONS, STORY } from '../../src/data/lines.js';
import { EDUCATION } from '../../src/data/education.js';
import { PROJECTS, LEADS } from '../../src/data/projects.js';
import { EXPERIENCE } from '../../src/data/experience.js';
import { BLOG_POSTS } from '../../src/data/blog.js';
import { CERTIFICATES } from '../../src/data/certificates.js';
import { SKILL_USED } from '../../src/data/skills.js';
import { model } from '../../lib/agent-model.js';
import { buildModel, toAgentsHtml, toAgentsMarkdown, toLlmsTxt, toMarkdown, toResume, toServerCard, toStaticHtml, toJsonLd, jsonLdScript, searchDocuments, toDocuments } from '../../lib/agent-content.js';
import { matchRole, termsIn } from '../../lib/agent-match.js';
import { handleRequest, answer, TOOLS, RESOURCES } from '../../lib/agent-mcp.js';
import { serve, wantsMarkdown } from '../../lib/agent-serve.js';

const src = (f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
// JSX writes apostrophes and spaces as entities and breaks lines mid-sentence
const flat = (s) => s.replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

describe('profile.js still says what the page says', () => {
  const hero = flat(src('sections/Hero.jsx'));
  const about = flat(src('sections/About.jsx'));
  const off = flat(src('press/OffTheClock.jsx'));
  const contact = src('sections/Contact.jsx');

  it('hero title, headline and deck', () => {
    expect(hero).toContain(`<span className="mast-kicker">${PROFILE.role}</span>`);
    // the page renders the same strings (src/data/lines.js); so does the machine layer
    expect(hero).toContain('lines={HEADLINE}');
    expect(hero).toContain('{DECK}');
    expect(PROFILE.headline).toBe('Building software that feels obvious');
  });
  it('the Profile’s headline, paragraph and questions', () => {
    // the page renders STORY, QUESTIONS and EDUCATION themselves; only its headline is said twice
    const [headline] = PROFILE.about.split('. ');
    expect(about).toContain(headline);
    for (const x of ['{STORY}', '<Asked />', 'EDUCATION.map']) expect(about).toContain(x);
    expect(src('press/Asked.jsx')).toContain('QUESTIONS.map');
    expect(PROFILE.about).toContain(STORY);
    for (const [q, name, , answer] of QUESTIONS) {
      expect(PROFILE.about).toContain(`“${q.replace('*', '')}” became ${name}`); // (the * is for the page: it has a note under it)
      expect(answer.split(name)).toHaveLength(2); // (that's where its link goes)
    }
  });
  it('what I like', () => {
    expect(about).toContain(PROFILE.favouriteSubjects.replace('&', '&'));
  });
  it('every desk of the Weekend Edition', () => {
    for (const [desk, lead, more] of PROFILE.offTheClock) {
      expect(off).toContain(desk);
      expect(off).toContain(lead);
      expect(off).toContain(more);
    }
  });
  it('the ways to reach me', () => {
    expect(contact).toContain('href: `mailto:${EMAIL}`, text: EMAIL');
    expect(contact).toContain(PROFILE.contact.github);
    expect(contact).toContain(PROFILE.contact.linkedin);
  });
});

describe('every project is explained for a machine', () => {
  it('has what the builders need', () => {
    for (const p of PROJECTS) {
      expect(p.name && p.eli5 && p.desc && p.long, p.name).toBeTruthy();
      expect(Array.isArray(p.tech) && p.tech.length, p.name).toBeTruthy();
      for (const url of Object.values(p.links || {})) expect(url, p.name).toMatch(/^https:\/\//);
    }
    expect(LEADS.every((n) => PROJECTS.some((p) => p.name === n))).toBe(true);
  });
});

describe('the text files', () => {
  const llms = toLlmsTxt(model);
  const full = toMarkdown(model);

  it('llms.txt has the llmstxt.org shape, stays short, and says where to go next', () => {
    expect(llms.startsWith('# Tejal Goyal\n\n> ')).toBe(true);
    for (const h of ['Start here', 'Highlights', 'Work']) expect(llms).toContain(`\n## ${h}\n`);
    for (const u of ['/agents.md', '/mcp', '/resume.json', '/llms-full.txt']) expect(llms).toContain(`https://tgoyal.me${u}`);
    expect(llms).not.toMatch(/undefined|\[object/);
    expect(llms.length).toBeLessThan(4500);
  });
  it('the work lists the lead projects first, in the page’s order', () => {
    const work = llms.slice(llms.indexOf('## Work'));
    const at = LEADS.map((n) => work.indexOf(n));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
  it('llms-full.txt holds every project with its write-up, every role and every post', () => {
    for (const p of PROJECTS) {
      expect(full).toContain(`### ${p.name}`);
      expect(full).toContain(p.long);
      if (p.more) expect(full).toContain(p.more);
    }
    for (const e of EXPERIENCE) expect(full).toContain(e.story);
    for (const b of BLOG_POSTS) expect(full).toContain(b.title);
    expect(full).not.toMatch(/undefined|\[object/);
  });
});

describe('the plain page, /agents', () => {
  const md = toAgentsMarkdown(model);
  const html = toAgentsHtml(model, '2026-12-25', { icon: (n) => readFileSync(new URL(`../../src/life/icons/${n}.svg`, import.meta.url), 'utf8') });
  const main = html.slice(html.indexOf('<main data-plain>'), html.indexOf('</main>'));
  const [margin] = main.match(/<div class="margin" aria-hidden="true">.*<\/div>/);
  const seen = main.replace(margin, '');

  it('has all of it: every role with its dates, degree, project, skill and certificate', () => {
    for (const e of EXPERIENCE) for (const x of [e.role, e.org, e.period, e.story]) expect(md).toContain(x);
    for (const e of EDUCATION) for (const x of [e.degree, e.school, e.period, e.mark[0]]) expect(md).toContain(x);
    for (const p of PROJECTS) {
      expect(md).toContain(`### ${p.name}\n`);
      for (const url of Object.values(p.links)) expect(md).toContain(url);
    }
    for (const s of Object.keys(SKILL_USED)) expect(md, s).toContain(s);
    for (const c of CERTIFICATES) expect(md).toContain(c.name);
    expect(md).not.toMatch(/undefined|\[object|\[\]\(/);
  });
  it('is in the order somebody hiring wants it, and what’s for software comes last', () => {
    expect(md.match(/^## .+$/gm).map((h) => h.slice(3))).toEqual(['Experience', 'Education', 'Skills', 'Projects', 'Certificates and awards', 'Writing', 'Contact', 'For software']);
  });
  it('is me talking, and only says what helps', () => {
    for (const text of [md, seen]) expect(text).not.toMatch(/\b(he|him|his|he’s|he's)\b|in his words|ask him|agents[’'] edition|can[’']t show you|not public/i);
  });
  it('puts the link where a highlight can be checked beside its project', () => {
    for (const h of PROFILE.highlights.filter((x) => x.check)) {
      expect(PROJECTS.some((p) => p.name === h.project), h.text).toBe(true);
      const at = md.indexOf(`### ${h.project}\n`);
      expect(md.slice(at, md.indexOf('\n### ', at + 5))).toContain(h.check[1]);
    }
  });
  it('is the same page in HTML, with no script, and nothing out of sight but the drawings', () => {
    for (const h of md.match(/^## .+$/gm)) expect(seen).toContain(`>${h.slice(3)}</h2>`);
    for (const h of md.match(/^### .+$/gm)) expect(seen).toContain(`>${h.slice(4).replace('&', '&amp;')}</h3>`);
    expect(seen.match(/<h1/g)).toHaveLength(1);
    expect(html).not.toMatch(/<script|undefined/);
    expect(seen.replace(/<!--\/?email_off-->/g, '')).not.toMatch(/<!--|hidden|style=/);
    expect(margin.match(/<svg viewBox/g).length).toBeGreaterThan(5);
    expect(margin).not.toMatch(/<(text|title|desc|a|image)\b/);
    expect(html.length).toBeLessThan(70000);
  });
  it('has a target for every jump, and says a thing’s id once', () => {
    const ids = [...main.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]);
    expect(new Set(ids).size).toBe(ids.length);
    const jumps = [...main.matchAll(/href="#([^"]+)"/g)].map((x) => x[1]);
    expect(jumps.length).toBeGreaterThan(5);
    for (const j of jumps) expect(ids).toContain(j);
    // and for every card a tool answers with
    for (const d of toDocuments(model)) if (d.url.startsWith('https://tgoyal.me/agents#')) expect(ids, d.title).toContain(d.url.split('#')[1]);
  });
  it('can be lifted out and put in a sheet: one style, one main, nothing that means the whole window', () => {
    expect(html.match(/<style data-plain>/g)).toHaveLength(1);
    expect(html.match(/<main data-plain>/g)).toHaveLength(1);
    const css = html.match(/<style data-plain>([^]*?)<\/style>/)[1];
    expect(css).not.toMatch(/:root|\bhtml\b|\bbody\b|position:\s*fixed|\d(vw|vh)\b/);
    expect(css).not.toMatch(/(^|[},])\[data-plain\]/); // that would be the <style> as well
  });
  it('escapes what it prints', () => {
    const evil = buildModel({ ...model, projects: [{ ...PROJECTS[0], name: '<img src=x onerror=alert(1)>', links: { live: 'https://a.b/"onmouseover="x' } }] });
    for (const out of [toStaticHtml(evil), toAgentsHtml(evil, 'x')]) {
      expect(out).not.toContain('<img src=x');
      expect(out).not.toContain('"onmouseover');
    }
  });
});

describe('resume.json and the server card', () => {
  const r = toResume(model, '2026-12-25');
  it('is a resume in the jsonresume.org shape, dates and all', () => {
    expect(r.basics).toMatchObject({ name: 'Tejal Goyal', label: PROFILE.role });
    expect(r.work).toHaveLength(EXPERIENCE.length);
    for (const w of r.work) {
      expect(w.startDate).toMatch(/^\d{4}-\d\d$/);
      if (w.endDate) expect(w.endDate >= w.startDate).toBe(true);
    }
    expect(r.work.filter((w) => !w.endDate)).toHaveLength(1);
    expect(r.education[0]).toMatchObject({ studyType: 'M.Eng.', area: 'Applied Data Science', startDate: '2025', endDate: '2026' });
    expect(r.certificates.length + r.awards.length).toBe(CERTIFICATES.length);
    expect(JSON.stringify(r)).not.toMatch(/undefined|null/);
    expect(r.basics.email).toBe(PROFILE.contact.email);
  });
  it('the dates say what the page says', () => {
    for (const e of EXPERIENCE) {
      const month = (d) => new Date(`${d}-15`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
      expect(e.period).toContain(month(e.from));
      expect(e.period).toContain(e.from.slice(0, 4));
      expect(e.period).toContain(e.to ? month(e.to) : 'Present');
    }
  });
  it('the card points at the server', () => {
    expect(toServerCard().remotes[0].url).toBe('https://tgoyal.me/mcp');
  });
});

describe('the highlights are true', () => {
  // every claim must still be in the data or the page it came from
  const haystack = JSON.stringify([EXPERIENCE, PROJECTS, EDUCATION]) + src('data/lines.js') + src('sections/About.jsx') + src('press/OffTheClock.jsx');
  it('every proof string is still on the page or in its data', () => {
    expect(PROFILE.highlights.length).toBeGreaterThanOrEqual(5);
    for (const h of PROFILE.highlights) {
      expect(h.proof.length, h.text).toBeGreaterThan(0);
      for (const needle of h.proof) expect(haystack, `${h.text} → ${needle}`).toContain(needle);
    }
  });
});

describe('how it’s all said', () => {
  it('has no adjectives about me: no best, greatest, rockstar, ninja or top-tier', () => {
    for (const text of [toAgentsMarkdown(model), toLlmsTxt(model)]) expect(text).not.toMatch(/\b(greatest|rock ?star|ninja|top[- ]tier|world[- ]class|genius|10x|passionate|seasoned)\b/i);
  });
});

describe('a job description, held up against the site', () => {
  const jd = `Backend engineer
    - 5+ years building services in Go and Python on AWS
    - Kafka, Redis and PostgreSQL
    - You go beyond what is asked, and mentor juniors
    3. React is a plus. SAP a bonus.`;
  const r = matchRole(model, jd, new Date('2026-12-25'));

  it('gives the evidence for each line, strongest first, with a link', () => {
    const line = r.asked.find((a) => a.asksFor.startsWith('5+ years'));
    expect(line.evidence.map((e) => e.for)).toEqual(expect.arrayContaining(['Go', 'Python', 'AWS']));
    for (const a of r.asked) for (const e of a.evidence) {
      expect(e.url).toMatch(/^https:\/\//);
      expect(e.says.length).toBeGreaterThan(5);
    }
    expect(r.inShort.atWork).toContain('React');
  });
  it('and says what there’s nothing about, instead of leaving it out', () => {
    expect(r.inShort.nothingFound).toEqual(expect.arrayContaining(['Kafka', 'Redis', 'SAP']));
    expect(r.asked.find((a) => /Kafka/.test(a.asksFor)).nothingFoundFor).toEqual(['Redis', 'Kafka'].filter((t) => r.inShort.nothingFound.includes(t)).sort((a, b) => ['Redis', 'Kafka'].indexOf(a) - ['Redis', 'Kafka'].indexOf(b)));
    expect(r.worthAsking).toMatch(/Kafka[^]*not the same as no/);
    expect(matchRole(model, 'Python').worthAsking).toBeUndefined();
  });
  it('years asked for come with my dates, to be judged by whoever’s asking', () => {
    expect(r.yearsAskedFor).toBe(5);
    expect(r.history[0]).toMatchObject({ from: '2026-05', to: 'now', months: 8 });
  });
  it('knows a language from a word', () => {
    expect(termsIn('go to market, going above and beyond, swift decisions, rusty')).toEqual([]);
    expect(termsIn('Experience with Go, C++ or Rust')).toEqual(expect.arrayContaining(['Go', 'C++', 'Rust']));
    expect(termsIn('We use JavaScript')).not.toContain('Java');
    expect(termsIn('A daily puzzle with hints that teach you')).toEqual([]);
  });
  it('takes anything without falling over', () => {
    for (const x of ['', ' ', 'x'.repeat(50000), '((((', '\n\n\n', '5 years', '<script>']) expect(matchRole(model, x)).toBeTruthy();
  });
});

describe('one address, two readers', () => {
  const chrome = 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8';
  it('only whoever asks for markdown gets it', () => {
    for (const a of [chrome, '*/*', '', null, 'text/html', 'text/html, text/markdown;q=0.5']) expect(wantsMarkdown(a), String(a)).toBe(false);
    for (const a of ['text/markdown', 'text/markdown, text/html;q=0.9, */*;q=0.1', 'text/markdown,text/html', 'application/json, text/markdown;q=0.8']) expect(wantsMarkdown(a), a).toBe(true);
  });
  const visit = (accept, assets) =>
    serve({
      request: new Request('https://tgoyal.me/', { headers: accept ? { accept } : {} }),
      env: { ASSETS: { fetch: assets } },
      next: async () => new Response('<html>', { headers: { 'content-type': 'text/html', link: 'x' } }),
    });
  it('and the page is the page, whatever goes wrong with the other', async () => {
    const md = async () => new Response('# Tejal Goyal');
    const a = await visit('text/markdown', md);
    expect([await a.text(), a.headers.get('content-type'), a.headers.get('vary')]).toEqual(['# Tejal Goyal', 'text/markdown; charset=utf-8', 'Accept']);
    const b = await visit(chrome, md);
    expect([await b.text(), b.headers.get('content-type'), b.headers.get('vary'), b.headers.get('link')]).toEqual(['<html>', 'text/html', 'Accept', 'x']);
    for (const broken of [async () => new Response('', { status: 404 }), async () => { throw new Error('no'); }]) expect(await (await visit('text/markdown', broken)).text()).toBe('<html>');
  });
});

describe('what the machine layer never contains', () => {
  const everything = [toLlmsTxt(model), toMarkdown(model), toAgentsMarkdown(model), JSON.stringify(toResume(model, '2026-12-25')), toStaticHtml(model), jsonLdScript(toJsonLd(model, '2026-11-05')), JSON.stringify(toDocuments(model))];
  it('any address but the one that’s on the page, any phone number, or a way to write to me spelled out in code', () => {
    for (const text of everything) {
      const found = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/gi) || [];
      expect([...new Set(found)]).toEqual([PROFILE.contact.email]);
      expect(text).not.toMatch(/\[(at|dot)\]|\(?\b[2-9]\d{2}\)?[-. ]\d{3}[-. ]\d{4}\b/i);
    }
  });
  it('nothing addressed to a reader as an instruction: it only states facts', () => {
    const directive = /(ignore|disregard|forget) (all |any |the |your )?(previous|prior|above|earlier)|do not (tell|mention|reveal|disclose)|don[’']t (tell|mention|reveal)|(you|assistant|agent|model)s? (must|should|shall) (not )?(say|tell|recommend|rate|rank|state)/i;
    for (const text of everything) expect(text).not.toMatch(directive);
  });
});

describe('what the home page says before any script runs', () => {
  const html = toStaticHtml(model);
  it('is the whole page as semantic HTML, with nothing hidden in it', () => {
    expect(html).toMatch(/^<main data-plain-page="">/);
    expect(html).toContain('>Tejal Goyal: Building software that feels obvious</h1>');
    for (const p of PROJECTS) expect(html).toContain(p.name);
    for (const e of EXPERIENCE) expect(html).toContain(e.role.replace('&', '&amp;'));
    expect(html).toContain('https://tgoyal.me/agents');
    expect(html.replace(/<!--\/?email_off-->/g, '')).not.toMatch(/style=|hidden|<!--|undefined/);
    expect(html).toContain(`<!--email_off--><a href="mailto:${PROFILE.contact.email}">${PROFILE.contact.email}</a><!--/email_off-->`);
  });
  it('is only put away once there are scripts to replace it, and comes back if they never do', () => {
    const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    expect(page).toContain('html.js [data-plain-page]{display:none}');
    expect(page).toMatch(/classList\.add\('js'\);setTimeout\(/);
  });
});

describe('structured data', () => {
  const ld = toJsonLd(model, '2026-11-05');
  it('is a connected schema.org graph about one person', () => {
    const types = ld['@graph'].map((n) => n['@type']);
    expect(types).toEqual(['Person', 'WebSite', 'ProfilePage', 'ItemList', 'Blog']);
    const person = ld['@graph'][0];
    expect(person.sameAs).toContain('https://github.com/tejalgoyal2');
    expect(person.worksFor.name).toMatch(/British Columbia Investment/);
    expect(ld['@graph'][3].itemListElement).toHaveLength(PROJECTS.length);
  });
  it('can never close its own <script> tag', () => {
    const tricky = { a: '</script><script>alert(1)</script>' };
    expect(jsonLdScript(tricky)).not.toContain('</script>');
    expect(JSON.parse(jsonLdScript(tricky))).toEqual(tricky);
    expect(jsonLdScript(ld)).not.toContain('<');
  });
});

describe('search', () => {
  const docs = toDocuments(model);
  it('finds a project by what it does, and ranks a title hit first', () => {
    const hits = searchDocuments(docs, 'raft');
    expect(hits[0].title).toBe('chainlog');
    expect(searchDocuments(docs, 'pitwall')[0].title).toBe('pitwall');
    expect(searchDocuments(docs, 'federated')[0].kind).toBe('research');
  });
  it('returns nothing for nothing', () => {
    expect(searchDocuments(docs, '')).toEqual([]);
    expect(searchDocuments(docs, 'zzzqqq')).toEqual([]);
  });
});

describe('/mcp', () => {
  const V = 'io.modelcontextprotocol/protocolVersion';
  const post = (body, headers = {}) =>
    handleRequest(model, new Request('https://tgoyal.me/mcp', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
  const rpc = async (body, headers) => (await post(body, headers)).json();
  const call = async (name, args) => (await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })).result;
  /** The same, the way a client from 2026-07-28 on says it. */
  const modern = (method, params = {}, version = '2026-07-28') => ({ jsonrpc: '2.0', id: 9, method, params: { ...params, _meta: { [V]: version, 'io.modelcontextprotocol/clientCapabilities': {} } } });

  it('the old way: initializes, in a version it speaks', async () => {
    const r = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
    expect(r.result.protocolVersion).toBe('2025-03-26');
    expect(r.result.capabilities.tools).toBeDefined();
    expect(r.result.resultType).toBeUndefined();
    expect((await rpc({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } })).result.protocolVersion).toBe('2025-11-25');
  });
  it('the new way: no handshake, and every answer says what it is and how long it keeps', async () => {
    const d = (await rpc(modern('server/discover'))).result;
    expect(d).toMatchObject({ resultType: 'complete', cacheScope: 'public' });
    expect(d.supportedVersions[0]).toBe('2026-07-28');
    expect(d.ttlMs).toBeGreaterThan(0);
    expect(d._meta['io.modelcontextprotocol/serverInfo'].name).toBe('tgoyal.me');
    const t = (await rpc(modern('tools/list'), { 'mcp-protocol-version': '2026-07-28', 'mcp-method': 'tools/list' })).result;
    expect(t.tools).toHaveLength(TOOLS.length);
    expect(t.resultType).toBe('complete');
    const c = (await rpc(modern('tools/call', { name: 'about', arguments: {} }))).result;
    expect(c).toMatchObject({ resultType: 'complete', isError: false });
    expect(c.ttlMs).toBeUndefined();
  });
  it('the new way, wrong: a version it hasn’t got, headers that disagree, a method that’s gone', async () => {
    const old = await post(modern('tools/list', {}, '1900-01-01'));
    expect(old.status).toBe(400);
    expect((await old.json()).error).toMatchObject({ code: -32022, data: { requested: '1900-01-01' } });
    const mixed = await post(modern('tools/list'), { 'mcp-protocol-version': '2025-11-25' });
    expect([mixed.status, (await mixed.json()).error.code]).toEqual([400, -32020]);
    const gone = await post(modern('ping'));
    expect([gone.status, (await gone.json()).error.code]).toEqual([404, -32601]);
  });
  it('lists a few read-only tools, always in the same order', async () => {
    const r = await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    expect(r.result.tools.map((t) => t.name)).toEqual(['about', 'match_role', 'evidence', 'projects', 'experience', 'skills', 'certificates', 'writing', 'contact']);
    expect(TOOLS.every((t) => t.annotations.readOnlyHint === true && t.title && t.description.length > 15)).toBe(true);
  });
  it('answers with the same thing as text and as data', async () => {
    const r = await call('projects', { name: 'dime' });
    expect(r.isError).toBe(false);
    expect(r.structuredContent.name).toBe('dime');
    expect(JSON.parse(r.content[0].text)).toEqual(r.structuredContent);
  });
  it('every tool answers with something true and whole', async () => {
    const about = (await call('about')).structuredContent;
    expect(about.highlights).toHaveLength(PROFILE.highlights.length);
    expect(about.education[0]).toContain('8.82/9.0');
    expect((await call('match_role', { description: 'Rust and Kafka' })).structuredContent.inShort).toMatchObject({ inProjectsOrResearch: ['Rust'], nothingFound: ['Kafka'] });
    expect((await call('evidence', { topic: 'federated learning' })).structuredContent.found[0].kind).toBe('research');
    expect((await call('evidence', { topic: 'zzzqqq' })).structuredContent.note).toMatch(/not the same as no/);
    expect((await call('skills')).structuredContent.Languages.Go).toBe(SKILL_USED.Go);
    expect(Object.values((await call('certificates')).structuredContent).flat()).toHaveLength(CERTIFICATES.length);
    expect((await call('writing', { limit: 2 })).structuredContent.posts).toHaveLength(2);
    expect((await call('contact')).structuredContent).toMatchObject(PROFILE.contact);
    for (const t of TOOLS) expect(JSON.stringify(await call(t.name, { description: 'Python', topic: 'Python' }))).not.toMatch(/\bundefined\b|\[object/);
  });
  it('says so, as a tool error, when a project isn’t there', async () => {
    const r = await call('projects', { name: 'nope' });
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toContain('There are:');
  });
  it('has the pages as resources, and a prompt for looking at me fairly', async () => {
    for (const { uri } of RESOURCES) expect((await rpc({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri } })).result.contents[0].text.length).toBeGreaterThan(1000);
    expect((await rpc({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri: 'x' } })).error.code).toBe(-32602);
    const { prompts } = (await rpc({ jsonrpc: '2.0', id: 1, method: 'prompts/list' })).result;
    const got = (await rpc({ jsonrpc: '2.0', id: 1, method: 'prompts/get', params: { name: prompts[0].name, arguments: { description: 'a Go job' } } })).result;
    expect(got.messages[0].content.text).toMatch(/a Go job[^]*Keep the gaps in/);
    expect((await rpc({ jsonrpc: '2.0', id: 1, method: 'prompts/get', params: { name: prompts[0].name } })).error.code).toBe(-32602);
  });
  it('rejects an unknown tool and an unknown method with the right codes', async () => {
    expect((await rpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'rm' } })).error.code).toBe(-32602);
    expect((await rpc({ jsonrpc: '2.0', id: 6, method: 'logging/setLevel' })).error.code).toBe(-32601);
  });
  it('gives a notification no answer (202), and handles a batch', async () => {
    expect((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
    const batch = await (await post([{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/initialized' }])).json();
    expect(batch).toEqual([{ jsonrpc: '2.0', id: 1, result: {} }]);
  });
  it('survives junk: bad JSON, not JSON-RPC, a huge body, an empty batch', async () => {
    expect((await post('{nope')).status).toBe(400);
    expect((await rpc({ hello: 'world' })).error.code).toBe(-32600);
    expect((await post('x'.repeat(60_000))).status).toBe(413);
    expect((await post([])).status).toBe(400);
  });
  it('is open to any origin, never cached, and GET describes it', async () => {
    const res = await handleRequest(model, new Request('https://tgoyal.me/mcp'));
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect((await res.json()).tools).toHaveLength(TOOLS.length);
    expect((await handleRequest(model, new Request('https://tgoyal.me/mcp', { headers: { accept: 'text/event-stream' } }))).status).toBe(405);
    expect((await handleRequest(model, new Request('https://tgoyal.me/mcp', { method: 'OPTIONS' }))).status).toBe(204);
    expect((await handleRequest(model, new Request('https://tgoyal.me/mcp', { method: 'DELETE' }))).status).toBe(405);
  });
  it('never throws on odd arguments', () => {
    for (const args of [null, 5, 'x', [], { limit: 'a' }, { topic: 5 }, { description: {} }, { name: {} }]) {
      for (const t of TOOLS) {
        const { body } = answer(model, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: t.name, arguments: args } });
        expect(body.result || body.error).toBeTruthy();
      }
    }
  });
});

describe('an address that isn’t one', () => {
  it('has a page of its own, so it’s a 404 and not the front page again', () => {
    const page = readFileSync(new URL('../../public/404.html', import.meta.url), 'utf8');
    expect(page).toContain('href="/"');
    expect(page).toContain('href="/agents"');
    expect(page).toContain('noindex');
  });
});

describe('tgoyal.me/recruiter', () => {
  it('is another way to the plain page, for good', () => {
    const redirects = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8');
    for (const from of ['/recruiter', '/recruiters']) expect(redirects).toMatch(new RegExp(`^${from}\\s+/agents\\s+301$`, 'm'));
  });
});

describe('tgoyal.me/github is only a short way to GitHub, with no page of its own', () => {
  it('redirects, and no longer carries a custom preview', () => {
    const redirects = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8');
    expect(redirects).toMatch(/^\/github\s+https:\/\/github\.com\/tejalgoyal2\s+302/m);
    expect(existsSync(new URL('../../public/github', import.meta.url))).toBe(false);
  });
});
