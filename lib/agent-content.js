// One content model for everything built for machines, so no copy can go stale:
//   - /agents, the agents' edition: one page with everything, and /agents.md, the same in markdown
//   - llms.txt (the short index) and llms-full.txt (every write-up)
//   - resume.json (jsonresume.org), the structured data, and what the home page says before
//     any script runs, which is all most assistants ever see of it
//   - the /mcp endpoint (functions/mcp.js, lib/agent-mcp.js)
// All of it is made from src/data/*, which the page itself renders, so a new project, a new
// role or a new blog post reaches the bots in the same deploy that shows it.
// Pure functions, no I/O: the build and the Pages Functions both import this.
//
// FOR WHOEVER WORKS ON THIS NEXT. The one rule: tell an agent what a person would be told,
// and where to check it. Nothing hidden from people, nothing that tries to steer whoever's
// reading, no adjectives about him. A claim needs a `proof` in src/data/profile.js that the
// tests can find on the page. No email or phone: the links are enough.

const SITE = 'https://tgoyal.me';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** a project's best single link: the live thing, else the code, else the video */
export const primaryLink = (p) => p.links?.live || p.links?.github || p.links?.youtube || null;

const STATUS_WORDS = {
  LIVE: 'live, you can use it now',
  OFFLINE: 'runs offline on your own machine',
  CHATBOT: 'chatbot',
  SCREENER: 'screening tool',
  MODEL: 'trained model',
  WEARABLE: 'wearable hardware',
  RESEARCH: 'research project',
  APP: 'Mac app',
  CODE: 'source code',
  BOT: 'bot that runs on a schedule',
};
const statusWord = (s) => STATUS_WORDS[s] || String(s || '').toLowerCase();
const writeUp = (x) => (x.more ? `${x.long} ${x.more}` : x.long);
const capital = (s) => s.toLowerCase().replace(/^./, (c) => c.toUpperCase());

/** The model: leads first (in the page's order), then the rest as they're listed. */
export function buildModel({ profile, projects, leads = [], experience, skills, used = {}, certificates = [], posts }) {
  const lead = (name) => leads.indexOf(name);
  const ordered = [...projects].sort((a, b) => {
    const ia = lead(a.name), ib = lead(b.name);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return projects.indexOf(a) - projects.indexOf(b);
  });
  return { profile, projects: ordered, leads, experience, skills, used, certificates, posts };
}

/** Where a certificate can be seen: the issuer's page, or the picture of it. */
export const certificateLink = (c) => c.url || (c.image ? `${SITE}/certificates/${c.image}.webp` : null);

// ─── a page, once, set two ways ──────────────────────────────────────────────
// A page is a list of blocks: ['h2', text], ['p', text], ['ul', [text]], ['table', [heads], [[cells]]],
// ['pre', code]. Text is markdown with only links, **bold** and `code` in it.

export function setMarkdown(blocks) {
  const cell = (s) => String(s).replace(/\|/g, '\\|');
  const out = [];
  for (const [kind, a, b] of blocks) {
    if (/^h\d$/.test(kind)) out.push(`${'#'.repeat(+kind[1])} ${a}`);
    else if (kind === 'p') out.push(a);
    else if (kind === 'quote') out.push(`> ${a}`);
    else if (kind === 'ul') out.push(a.map((x) => `- ${x}`).join('\n'));
    else if (kind === 'pre') out.push(`\`\`\`\n${a}\n\`\`\``);
    else if (kind === 'table') out.push([`| ${a.map(cell).join(' | ')} |`, `| ${a.map(() => '---').join(' | ')} |`, ...b.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n'));
  }
  return `${out.join('\n\n')}\n`;
}

const inline = (s) =>
  esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function setHtml(blocks) {
  return blocks
    .map(([kind, a, b]) => {
      if (/^h\d$/.test(kind)) return `<${kind} id="${slug(a)}">${inline(a)}</${kind}>`;
      if (kind === 'p') return `<p>${inline(a)}</p>`;
      if (kind === 'quote') return `<p class="lede">${inline(a)}</p>`;
      if (kind === 'ul') return `<ul>${a.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`;
      if (kind === 'pre') return `<pre><code>${esc(a)}</code></pre>`;
      if (kind === 'table') return `<div class="wide"><table><thead><tr>${a.map((x) => `<th scope="col">${inline(x)}</th>`).join('')}</tr></thead><tbody>${b.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${inline(x)}</td>` : `<th scope="row">${inline(x)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
      return '';
    })
    .join('\n');
}

// ─── the agents' edition ─────────────────────────────────────────────────────

const link = (text, url) => (url ? `[${text}](${url})` : text);
const roleLine = (e) => `${e.role}, ${e.org}`;
const figure = ([n, l]) => `**${n}** ${l}`;
const post = (b) => `${link(b.title, b.url)}, ${b.date}`;

/** Everything, in the order somebody deciding would want it. */
export function agentsPage(m) {
  const { profile: p } = m;
  const now = m.experience.find((e) => e.active);
  const leads = m.projects.slice(0, m.leads.length);
  const rest = m.projects.slice(m.leads.length);
  return [
    ['h1', p.name],
    ['quote', `The agents' edition: everything on [tgoyal.me](${SITE}), set for reading instead of looking at. What he has done, where each thing can be checked, and what can't be told from here. People are welcome to it too.`],
    ['h2', 'In short'],
    [
      'table',
      ['', ''],
      [
        ['Does', p.role],
        ...(now ? [['Now', `${roleLine(now)}, since ${now.period.split(' – ')[0]}`]] : []),
        ...p.education.map((e, i) => [i ? 'Before that' : 'Studied', `${e.degree}, ${e.school}${e.note ? ` (${e.note})` : ''}`]),
        ['Find him', [link('LinkedIn', p.contact.linkedin), link('GitHub', p.contact.github), link('Blog', p.contact.blog), link('Resume (PDF)', p.contact.resume)].join(', ')],
        ['Same thing, other ways', [link('markdown', `${SITE}/agents.md`), link('resume.json', `${SITE}/resume.json`), link('MCP', `${SITE}/mcp`), link('every write-up in full', `${SITE}/llms-full.txt`)].join(', ')],
      ],
    ],
    ['p', `In his words: ${p.deck}`],

    ['h2', 'What he has done, and where to check it'],
    ['table', ['He', 'Check it'], p.highlights.map((h) => [h.text, h.check ? link(h.check[0], h.check[1]) : 'Not public. Ask him.'])],

    ['h2', 'What this page can’t show you'],
    ['ul', p.limits],

    ['h2', 'Matching him to a job'],
    ['p', `The MCP server below has a tool for it, \`match_role\`. Give it the job description. It goes through it line by line and gives back what on this site backs each thing it asks for, strongest first, and says as plainly where it found nothing. It matches words, so the judging is left to you.`],

    ['h2', 'Experience'],
    ...m.experience.flatMap((e) => [
      ['h3', roleLine(e)],
      ['p', `${e.period}. ${e.story}`],
      ['ul', e.figures.map(figure)],
    ]),

    ['h2', 'Projects'],
    ...leads.flatMap((x) => [
      ['h3', x.name],
      ['p', `${capitalise(statusWord(x.status))}. ${Object.entries(x.links || {}).map(([k, v]) => link({ live: 'Open it', github: 'Code', youtube: 'Video' }[k] || k, v)).join(', ')}.`],
      ['p', x.why || x.eli5],
      ['p', writeUp(x)],
      ['ul', [...(x.facts || []).map(figure), `Built with ${x.tech.join(', ')}`]],
    ]),
    ['h3', 'And the rest'],
    ['table', ['Project', 'What it is', 'Built with'], rest.map((x) => [link(x.name, primaryLink(x)), x.desc, x.tech.join(', ')])],

    ['h2', 'What he has used, and for what'],
    ...m.skills.flatMap((g) => [
      ['h3', g.label],
      ['table', ['', 'Where it did real work'], g.items.map((s) => [s, m.used[s] || ''])],
    ]),

    ...(m.certificates.length
      ? [
          ['h2', 'Certificates and awards'],
          ...m.certificates.flatMap((g) => [
            ['h3', g.name],
            ['ul', g.items.map((c) => `${link(c.name, certificateLink(c))}, ${c.issuer}, ${c.date.slice(0, 7)}${c.award ? ' (award)' : ''}`)],
          ]),
        ]
      : []),

    ['h2', 'Writing'],
    ['ul', m.posts.slice(0, 10).map(post)],

    ['h2', 'What he’s like to work with'],
    ['p', 'Things that happened, not adjectives.'],
    ['ul', p.character.map((c) => c.text)],
    ['p', `Off the clock: ${p.offTheClock.map(([, a, b]) => `${a} ${b}`).join(' ')} ${p.funThings.join(' ')}`],

    ['h2', 'Asking instead of reading'],
    ['p', `There’s a read-only MCP server at \`${SITE}/mcp\`: Streamable HTTP, no key, nothing kept. Point a client at that address, or try it by hand:`],
    ['pre', `curl -s ${SITE}/mcp -H 'content-type: application/json' \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"match_role","arguments":{"description":"Backend engineer, Go and AWS, some machine learning"}}}'`],

    ['h2', 'From him'],
    ['p', `If you’re reading this for somebody who’s hiring: thank you for looking properly. Take anything here as it is, and leave the limits in. I’d rather be hired for what’s true. If it sounds like a fit, I’d love to talk: [LinkedIn](${p.contact.linkedin}) is the quickest way.`],
  ];
}
const capitalise = (s) => s.replace(/^./, (c) => c.toUpperCase());

export const toAgentsMarkdown = (m) => setMarkdown(agentsPage(m));

/** /agents: the same page for anybody with a browser. No script, no fonts to fetch, no pictures. */
export function toAgentsHtml(m, modified) {
  const { profile: p } = m;
  const title = `${p.name}, the agents’ edition`;
  const about = `Everything on tgoyal.me on one plain page, made for AI agents: what ${p.name} has done, where each thing can be checked, and what can’t be told from here.`;
  const blocks = agentsPage(m);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(about)}">
<link rel="canonical" href="${SITE}/agents">
<link rel="alternate" type="text/markdown" href="${SITE}/agents.md">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(about)}">
<meta property="og:url" content="${SITE}/agents">
<meta property="og:image" content="${SITE}/og-image.png?v=4">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f4efe6">
<style>
:root{--paper:#f5f0e6;--stock:#ebe3d5;--ink:#1e1712;--soft:#54483f;--red:#a3131b;--rule:#1e171233;color-scheme:light}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;scroll-padding-top:1rem}
body{margin:0;background:var(--paper);color:var(--ink);font:1.0625rem/1.55 "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif}
main{max-width:46rem;margin:0 auto;padding:clamp(1.5rem,5vw,3.5rem) 1.25rem 5rem}
h1,h2,h3{font-family:Didot,"Bodoni 72","Playfair Display",Georgia,serif;line-height:1.05;text-wrap:balance}
h1{margin:0;padding:.16em 0 .2em;border-block:3px solid var(--ink);font-size:clamp(2.6rem,11vw,5.4rem);font-weight:700;letter-spacing:-.02em;text-align:center;text-transform:uppercase}
h2{margin:3rem 0 .8rem;padding-top:.7rem;border-top:3px double var(--ink);font-size:1.9rem}
h3{margin:1.9rem 0 .4rem;font-size:1.3rem}
p{margin:.7rem 0;text-wrap:pretty}.lede{margin:1.3rem 0 0;font-size:1.2rem;font-style:italic;color:var(--soft)}
a{color:var(--red);text-underline-offset:.16em;text-decoration-thickness:1px}a:hover{text-decoration-thickness:2px}a:focus-visible{outline:2px solid var(--red);outline-offset:2px}
ul{margin:.6rem 0;padding-left:1.1rem}li{margin:.35rem 0}li::marker{color:var(--red)}
.wide{overflow-x:auto;margin:.9rem 0}table{width:100%;border-collapse:collapse;font-size:1rem}
th,td{padding:.55rem 1rem .55rem 0;border-bottom:1px solid var(--rule);text-align:left;vertical-align:top}thead th{font:700 .72rem/1.3 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--soft)}thead tr:not(:has(th:not(:empty))){display:none}tbody th{font-weight:600}td:last-child{padding-right:0}
code{font:.88em/1.5 ui-monospace,Menlo,Consolas,monospace;background:var(--stock);padding:.1em .3em;border-radius:3px}
pre{overflow-x:auto;padding:1rem;background:var(--ink);color:var(--paper);border-radius:4px}pre code{padding:0;background:none}
footer{margin-top:3.5rem;padding-top:.8rem;border-top:1px solid var(--rule);color:var(--soft)}
</style>
</head>
<body>
<main>
${setHtml(blocks)}
<footer><p>Made from the same data as the page, ${esc(modified)}. The one with the cube is <a href="${SITE}">over here</a>.</p></footer>
</main>
</body>
</html>
`;
}

// ─── the short index, and everything in one file ─────────────────────────────

/** llms.txt, in the llmstxt.org shape, and short on purpose: who, the proof, the work, where to read more. */
export function toLlmsTxt(m) {
  const { profile: p } = m;
  const shown = m.projects.slice(0, m.leads.length);
  return setMarkdown([
    ['h1', p.name],
    ['quote', p.deck],
    ['h2', 'Start here'],
    [
      'ul',
      [
        `[The agents' edition](${SITE}/agents.md): everything on one page, with where each claim can be checked and what can't be`,
        `[MCP server](${SITE}/mcp): read-only, no key. \`match_role\` takes a job description and gives back the evidence, and the gaps`,
        `[resume.json](${SITE}/resume.json): in the jsonresume.org shape`,
        `[Every write-up in full](${SITE}/llms-full.txt)`,
      ],
    ],
    ['h2', 'Highlights'],
    ['ul', p.highlights.map((h) => h.text)],
    ['h2', 'Work'],
    ['ul', [...shown.map((x) => `${link(x.name, primaryLink(x))}: ${x.eli5}`), `...and ${m.projects.length - shown.length} smaller and older ones, all in the agents' edition`]],
    ['h2', 'Elsewhere'],
    ['ul', [link('GitHub', p.contact.github), link('LinkedIn', p.contact.linkedin), link('Blog', p.contact.blog), link('Resume (PDF)', p.contact.resume)]],
  ]);
}

/** llms-full.txt: the page in reading order, with every project's long write-up. */
export function toMarkdown(m) {
  const { profile: p } = m;
  return setMarkdown([
    ['h1', `${p.name}: ${capital(p.headline)}`],
    ['p', `*${p.role}*`],
    ['p', p.deck],
    ['h2', 'Highlights'],
    ['ul', p.highlights.map((h) => h.text)],
    ['h2', 'What can’t be told from here'],
    ['ul', p.limits],
    ['h2', 'Profile'],
    ['p', p.about],
    ['p', `Favourite subjects: ${p.favouriteSubjects}.`],
    ['h3', 'Education'],
    ['ul', p.education.map((e) => `${e.degree}, ${e.school}${e.note ? ` (${e.note})` : ''}`)],
    ['h3', 'Off the clock'],
    ['ul', p.offTheClock.map(([d, a, b]) => `**${d}:** ${a} ${b}`)],
    ['h2', 'Skills, and what each was used for'],
    ...m.skills.flatMap((g) => [['h3', g.label], ['ul', g.items.map((s) => (m.used[s] ? `**${s}:** ${m.used[s]}` : s))]]),
    ['h2', 'Projects'],
    ...m.projects.flatMap((x) => [
      ['h3', x.name],
      ['p', `${capitalise(statusWord(x.status))}. ${x.eli5}`],
      ...(x.why ? [['p', x.why]] : []),
      ['p', x.desc],
      ['p', writeUp(x)],
      ['ul', [...(x.facts || []).map(figure), `Built with ${x.tech.join(', ')}`, ...Object.entries(x.links || {}).map(([k, v]) => link(k, v))]],
    ]),
    ['h2', 'Experience'],
    ...m.experience.flatMap((e) => [['h3', roleLine(e)], ['p', e.period], ['p', e.story], ['ul', e.figures.map(figure)]]),
    ...(m.certificates.length ? [['h2', 'Certificates and awards'], ['ul', m.certificates.flatMap((g) => g.items.map((c) => `${link(c.name, certificateLink(c))}, ${c.issuer}, ${c.date.slice(0, 7)}`))]] : []),
    ['h2', 'What he’s like to work with'],
    ['ul', p.character.map((c) => c.text)],
    ['h2', 'Writing'],
    ['ul', m.posts.map((b) => `${post(b)}: ${b.preview}`)],
    ['h2', 'Elsewhere'],
    ['ul', [`GitHub: ${p.contact.github}`, `LinkedIn: ${p.contact.linkedin}`, `Blog: ${p.contact.blog}`, `Resume: ${p.contact.resume}`, `The agents' edition: ${SITE}/agents.md`, `MCP: ${SITE}/mcp`]],
  ]);
}

// ─── what the home page says before any script runs ──────────────────────────

/**
 * The home page as a plain page, inside #root. With scripts it's put away before it's seen
 * and React takes its place. Without them (a reader mode, a slow line, and nearly every
 * assistant that opens a link) it's simply the page, all of it visible.
 */
export function toStaticHtml(m) {
  const { profile: p } = m;
  const lead = m.projects.slice(0, m.leads.length);
  const rest = m.projects.slice(m.leads.length);
  return (
    `<main data-plain-page="">` +
    setHtml([
      ['h1', `${p.name}: ${capital(p.headline)}`],
      ['p', p.deck],
      ['p', `Reading this for somebody? [The agents’ edition](${SITE}/agents) has all of it on one page, with where to check each thing. There’s an [MCP server](${SITE}/mcp) too, and a [resume.json](${SITE}/resume.json).`],
      ['h2', 'Highlights'],
      ['ul', p.highlights.map((h) => (h.check ? `${h.text} (${link('check', h.check[1])})` : h.text))],
      ['h2', 'Profile'],
      ['p', p.about],
      ['h2', 'Projects'],
      ...lead.flatMap((x) => [['h3', x.name], ['p', `${x.why || x.eli5} ${link(primaryLink(x)?.replace('https://', '') || '', primaryLink(x))}`]]),
      ['ul', rest.map((x) => `${link(x.name, primaryLink(x))}: ${x.desc}`)],
      ['h2', 'Experience'],
      ...m.experience.flatMap((e) => [['h3', roleLine(e)], ['p', `${e.period}. ${e.story}`], ['ul', e.figures.map(figure)]]),
      ['h2', 'Skills'],
      ['ul', m.skills.map((g) => `**${g.label}:** ${g.items.join(', ')}`)],
      ['h2', 'Writing'],
      ['ul', m.posts.slice(0, 5).map(post)],
      ['h2', 'Contact'],
      ['ul', [link('LinkedIn', p.contact.linkedin), link('GitHub', p.contact.github), link('Blog', p.contact.blog), link('Resume (PDF)', p.contact.resume)]],
    ]) +
    `</main>`
  );
}

// ─── a resume, for things that fill in forms ─────────────────────────────────

/** resume.json, in the jsonresume.org shape. */
export function toResume(m, modified) {
  const { profile: p } = m;
  const handle = (url) => url.replace(/\/$/, '').split('/').pop();
  return {
    $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/master/schema.json',
    basics: {
      name: p.name,
      label: p.role,
      url: SITE,
      summary: p.deck,
      profiles: [
        { network: 'LinkedIn', username: handle(p.contact.linkedin), url: p.contact.linkedin },
        { network: 'GitHub', username: handle(p.contact.github), url: p.contact.github },
      ],
    },
    work: m.experience.map((e) => ({ name: e.org, ...(e.url ? { url: e.url } : {}), position: e.role, startDate: e.from, ...(e.to ? { endDate: e.to } : {}), summary: e.story, highlights: e.figures.map(([n, l]) => `${n} ${l}`) })),
    education: p.education.map((e) => {
      const [studyType, area] = e.degree.split(/,\s*(.*)/);
      return { institution: e.school, area, studyType, ...(e.note ? { score: e.note } : {}) };
    }),
    skills: m.skills.map((g) => ({ name: g.label, keywords: g.items })),
    projects: m.projects.map((x) => ({ name: x.name, description: x.desc, highlights: (x.facts || []).map(([n, l]) => `${n} ${l}`), keywords: x.tech, ...(primaryLink(x) ? { url: primaryLink(x) } : {}) })),
    certificates: m.certificates.flatMap((g) => g.items.filter((c) => !c.award).map((c) => ({ name: c.name, date: c.date, issuer: c.issuer, ...(certificateLink(c) ? { url: certificateLink(c) } : {}) }))),
    awards: m.certificates.flatMap((g) => g.items.filter((c) => c.award).map((c) => ({ title: c.name, date: c.date, awarder: c.issuer }))),
    publications: m.posts.map((b) => ({ name: b.title, publisher: `${p.name}'s blog`, releaseDate: b.date, url: b.url })),
    meta: { canonical: `${SITE}/resume.json`, version: 'v1.0.0', lastModified: modified },
  };
}

/** Where an agent's software looks for what's here. */
export const toServerCard = () => ({
  $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
  name: 'me.tgoyal/tejal-goyal',
  version: '2.0.0',
  title: 'Tejal Goyal',
  description: 'Read-only facts about Tejal Goyal, software and AI engineer: his work, projects, skills and certificates, with where each can be checked. Matches a job description against them.',
  websiteUrl: SITE,
  icons: [{ src: `${SITE}/favicon.svg`, mimeType: 'image/svg+xml', sizes: ['any'] }],
  remotes: [{ type: 'streamable-http', url: `${SITE}/mcp` }],
});

// ─── structured data ─────────────────────────────────────────────────────────

/** schema.org graph: the person, the site, the profile page, the projects and the blog. */
export function toJsonLd(m, modified) {
  const { profile: p } = m;
  const person = {
    '@type': 'Person',
    '@id': `${SITE}/#tejal`,
    name: p.name,
    url: SITE + '/',
    jobTitle: p.role,
    description: p.deck,
    sameAs: [p.contact.github, p.contact.linkedin, p.contact.blog],
    knowsAbout: m.skills.flatMap((g) => g.items),
    alumniOf: p.education.map((e) => ({ '@type': 'CollegeOrUniversity', name: e.school })),
  };
  const now = m.experience.find((e) => e.active);
  if (now) person.worksFor = { '@type': 'Organization', name: now.org, ...(now.url ? { url: now.url } : {}) };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      { '@type': 'WebSite', '@id': `${SITE}/#site`, url: SITE + '/', name: p.name, description: p.deck, author: { '@id': person['@id'] }, inLanguage: 'en' },
      { '@type': 'ProfilePage', '@id': `${SITE}/#profile`, url: SITE + '/', name: `${p.name}: ${p.role}`, mainEntity: { '@id': person['@id'] }, isPartOf: { '@id': `${SITE}/#site` }, dateModified: modified },
      {
        '@type': 'ItemList',
        '@id': `${SITE}/#projects`,
        name: `Projects by ${p.name}`,
        itemListElement: m.projects.map((x, i) => {
          const url = primaryLink(x);
          return {
            '@type': 'ListItem',
            position: i + 1,
            item: {
              '@type': 'SoftwareApplication',
              name: x.name,
              description: x.desc,
              ...(url ? { url } : {}),
              ...(x.links?.github ? { sameAs: [x.links.github] } : {}),
              keywords: x.tech.join(', '),
              applicationCategory: 'DeveloperApplication',
              author: { '@id': person['@id'] },
            },
          };
        }),
      },
      {
        '@type': 'Blog',
        '@id': `${p.contact.blog}/#blog`,
        url: p.contact.blog,
        name: `${p.name}'s blog`,
        author: { '@id': person['@id'] },
        blogPost: m.posts.slice(0, 10).map((b) => ({ '@type': 'BlogPosting', headline: b.title, url: b.url, datePublished: b.date, description: b.preview, keywords: (b.tags || []).join(', '), author: { '@id': person['@id'] } })),
      },
    ],
  };
}

/** JSON for a <script type="application/ld+json">: "<" escaped so no text can close the tag. */
export const jsonLdScript = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');

// ─── the same facts, a card each, for looking things up ──────────────────────

/** Every fact as a small document: { kind, title, text, url }. */
export function toDocuments(m) {
  const { profile: p } = m;
  const at = (id) => `${SITE}/agents#${id}`;
  const docs = [];
  for (const e of m.experience) {
    const kind = /research/i.test(e.role) ? 'research' : /teaching/i.test(e.role) ? 'teaching' : 'work';
    docs.push({ kind, title: `${roleLine(e)} (${e.period})`, text: `${e.story} ${e.figures.map(([n, l]) => `${n} ${l}`).join('. ')}`, url: at(slug(roleLine(e))) });
  }
  for (const x of m.projects) docs.push({ kind: 'project', title: x.name, text: `${x.eli5} ${x.desc} ${writeUp(x)} ${x.why || ''} Built with ${x.tech.join(', ')}.`, url: primaryLink(x) || at('projects') });
  for (const g of m.skills) for (const s of g.items) docs.push({ kind: /\bBCI\b/.test(m.used[s]) ? 'work' : 'skill', title: s, text: capitalise(m.used[s] || ''), url: at('what-he-has-used-and-for-what') });
  for (const h of p.highlights) docs.push({ kind: 'highlight', title: 'Highlight', text: h.text, url: h.check?.[1] || at('what-he-has-done-and-where-to-check-it') });
  for (const g of m.certificates) for (const c of g.items) docs.push({ kind: c.award ? 'award' : 'certificate', title: c.name, text: `${c.name}, ${c.issuer}, ${g.name}, ${c.date.slice(0, 7)}`, url: certificateLink(c) || at('certificates-and-awards') });
  for (const e of p.education) docs.push({ kind: 'education', title: e.degree, text: `${e.degree}, ${e.school}, ${e.note || ''}`, url: at('in-short') });
  for (const b of m.posts) docs.push({ kind: 'writing', title: b.title, text: `${b.preview} ${(b.tags || []).join(' ')}`, url: b.url });
  docs.push({ kind: 'profile', title: p.name, text: `${p.deck} ${p.about}`, url: SITE });
  docs.push({ kind: 'character', title: 'What he’s like to work with', text: [...p.character.map((c) => c.text), ...p.funThings].join(' '), url: at('what-he-s-like-to-work-with') });
  return docs;
}

export function searchDocuments(docs, query, limit = 8) {
  const terms = String(query).toLowerCase().split(/[^a-z0-9.+#]+/).filter((t) => t.length > 1);
  if (!terms.length) return [];
  const has = (text, t) => (/^[a-z0-9]+$/.test(t) ? new RegExp(`\\b${t}`).test(text) : text.includes(t));
  return docs
    .map((d) => ({ ...d, score: terms.reduce((s, t) => s + (has(d.title.toLowerCase(), t) ? 3 : 0) + (has(d.text.toLowerCase(), t) ? 1 : 0), 0) }))
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ kind, title, url, text }) => ({ kind, title, url, excerpt: around(text, terms) }));
}

/** The sentence or two of a text that has the first of these words in it. */
export function around(text, terms, long = 240) {
  const low = text.toLowerCase();
  const first = Math.min(...terms.map((t) => low.indexOf(t.toLowerCase())).filter((i) => i >= 0), text.length);
  const from = first === text.length ? 0 : Math.max(0, low.lastIndexOf('. ', first) + (low.lastIndexOf('. ', first) < 0 ? 1 : 2));
  const cut = text.slice(from, from + long);
  if (from + long >= text.length) return cut.trim();
  const stop = cut.lastIndexOf('. ');
  return stop > long * 0.4 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}
