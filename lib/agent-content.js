// One content model for the plain page and everything built for machines, so no copy can go stale:
//   - /agents, for recruiters and AI agents: the whole of it as one plain resume, and
//     /agents.md, the same in markdown. The site shows that page in a sheet too (below)
//   - llms.txt (the short index) and llms-full.txt (every write-up)
//   - resume.json (jsonresume.org), the structured data, and what the home page says before
//     any script runs, which is all most assistants ever see of it
//   - the /mcp endpoint (functions/mcp.js, lib/agent-mcp.js)
// All of it is made from src/data/*, which the page itself renders, so a new project, a new
// role or a new blog post reaches it in the same deploy that shows it.
// Pure functions, no I/O: the build and the Pages Functions both import this.
//
// FOR WHOEVER WORKS ON THIS NEXT. It's my page, so it says "I". Tell an agent what a person
// would be told: nothing hidden from people, nothing that tries to steer whoever's reading, no
// adjectives about me. A highlight needs a `proof` in src/data/profile.js that the tests can
// find on the site. My email's on it as it is, because he says so (2026-12-30: "no need for that [at] or [dot]");
// my phone number isn't.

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
// A page is a list of blocks: ['h2', text], ['p', text], ['ul', [text]], ['pre', code], and
//   ['row', {...}]     one thing on the resume: a job, a project, a group of skills (`row` below)
//   ['ways', [text]]   links side by side
//   ['jump', [[label, heading]]]   the way to each section; only a page you scroll has one
// Text is markdown with only links, **bold** and `code` in it.

const blank = (x) => x == null || x === '' || (Array.isArray(x) && !x.length);

/**
 * A row hangs off one line down the page: what you scan for on the left (`when`, or the
 * `title` if it has no date), and what there is to say about it on the right.
 *   { id, when, title, org, links, text, pairs: [[bold, rest]], items: [{ text, when }], made }
 */
const rowMarkdown = (r) =>
  [
    `### ${r.title}`,
    [r.org, r.when].filter(Boolean).join(', '),
    r.text,
    [
      ...(r.pairs || []).map(([n, l]) => `- **${n}** ${l}`),
      ...(r.items || []).map((x) => `- ${x.text}${x.when ? `, ${x.when}` : ''}`),
      ...(r.made ? [`- Built with ${r.made}`] : []),
      ...(blank(r.links) ? [] : [`- ${r.links.join(', ')}`]),
    ].join('\n'),
  ]
    .filter((x) => !blank(x))
    .join('\n\n');

export function setMarkdown(blocks) {
  const out = [];
  for (const [kind, a] of blocks) {
    if (/^h\d$/.test(kind)) out.push(`${'#'.repeat(+kind[1])} ${a}`);
    else if (kind === 'p') out.push(a);
    else if (kind === 'quote') out.push(`> ${a}`);
    else if (kind === 'ul') out.push(a.map((x) => `- ${x}`).join('\n'));
    else if (kind === 'ways') out.push(a.join(' · '));
    else if (kind === 'pre') out.push(`\`\`\`\n${a}\n\`\`\``);
    else if (kind === 'row') out.push(rowMarkdown(a));
  }
  return `${out.join('\n\n')}\n`;
}

const inline = (s) =>
  esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
    // (Cloudflare swaps an address it finds in a page for "[email protected]" and a script to undo it. Not in here)
    .replace(/\[([^\]]+)\]\((mailto:[^)\s]+)\)/g, '<!--email_off--><a href="$2">$1</a><!--/email_off-->');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function rowHtml(r) {
  const title = `<h3>${inline(r.title)}</h3>`;
  const links = blank(r.links) ? '' : `<p class="go">${r.links.map(inline).join(' ')}</p>`;
  const rail = r.when ? `<p class="when">${inline(r.when)}</p>` : title + links;
  const body = [
    r.when ? title : '',
    r.org ? `<p class="org">${inline(r.org)}</p>` : '',
    r.text ? `<p>${inline(r.text)}</p>` : '',
    blank(r.pairs) ? '' : `<ul class="pairs">${r.pairs.map(([n, l]) => `<li><strong>${inline(n)}</strong> <span>${inline(l)}</span></li>`).join('')}</ul>`,
    blank(r.items) ? '' : `<ul class="items">${r.items.map((x) => `<li><span>${inline(x.text)}</span>${x.when ? ` <span class="when">${esc(x.when)}</span>` : ''}</li>`).join('')}</ul>`,
    r.made ? `<p class="made">${inline(r.made)}</p>` : '',
    r.when ? links : '',
  ].join('');
  return `<div class="row${r.kind ? ` ${r.kind}` : ''}"${r.id ? ` id="${r.id}"` : ''}><div class="rail">${rail}</div><div class="what">${body}</div></div>`;
}

export function setHtml(blocks) {
  return blocks
    .map(([kind, a]) => {
      if (/^h\d$/.test(kind)) return `<${kind} id="${slug(a)}">${inline(a)}</${kind}>`;
      if (kind === 'p') return `<p>${inline(a)}</p>`;
      if (kind === 'quote') return `<p class="lede">${inline(a)}</p>`;
      if (kind === 'ul') return `<ul>${a.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`;
      if (kind === 'ways') return `<ul class="ways">${a.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`;
      if (kind === 'jump') return `<nav aria-label="On this page"><ul class="ways">${a.map(([label, h]) => `<li><a href="#${slug(h)}">${esc(label)}</a></li>`).join('')}</ul></nav>`;
      if (kind === 'pre') return `<pre><code>${esc(a)}</code></pre>`;
      if (kind === 'row') return rowHtml(a);
      return '';
    })
    .join('\n');
}

// ─── /agents: the resume, for people in a hurry and for software ─────────────

const link = (text, url) => (url ? `[${text}](${url})` : text);
const emailLink = (p) => link(p.contact.email, `mailto:${p.contact.email}`);
const roleLine = (e) => `${e.role}, ${e.org}`;
const figure = ([n, l]) => `**${n}** ${l}`;
const post = (b) => `${link(b.title, b.url)}, ${b.date}`;
const capitalise = (s) => s.replace(/^./, (c) => c.toUpperCase());
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const month = (date) => `${MONTHS[+date.slice(5, 7) - 1]} ${date.slice(0, 4)}`;

/** A project's links, and where its numbers can be checked, if that isn't one of them already. */
function projectLinks(m, x) {
  const all = Object.entries(x.links || {}).map(([k, v]) => [{ live: 'Open it', vancouver: 'Vancouver', github: 'Code', youtube: 'Video' }[k] || k, v]);
  const check = m.profile.highlights.find((h) => h.project === x.name)?.check;
  if (check && !all.some(([, url]) => url === check[1])) all.splice(1, 0, check);
  return all.map(([k, v]) => link(k, v));
}

/** The front of the page: who, where else to find me, the way to each section, and the way in for software. */
const agentsHead = (m) => {
  const { profile: p } = m;
  return {
    name: p.name,
    role: p.role,
    // (the name's just above it, in letters two inches tall)
    intro: p.deck.replace(/^(Hi, )?I[’']m Tejal\.\s+/, ''),
    ways: [link('Resume (PDF)', p.contact.resume), emailLink(p), link('LinkedIn', p.contact.linkedin), link('GitHub', p.contact.github), link('Blog', p.contact.blog)],
    software: [`${link('Markdown', `${SITE}/agents.md`)}, as plain text`, `${link('resume.json', `${SITE}/resume.json`)}, for forms`, `${link('MCP', `${SITE}/mcp`)}, for questions`],
  };
};

/** The sections, in the order somebody deciding wants them. */
function agentsSections(m) {
  const { profile: p } = m;
  const awards = m.certificates.flatMap((g) => g.items.filter((c) => c.award));
  const certificate = (c) => ({ text: `${link(c.name, certificateLink(c))}, ${c.issuer}`, when: month(c.date) });
  return [
    ['h2', 'Experience'],
    ...m.experience.map((e) => ['row', { id: slug(roleLine(e)), kind: 'job', when: e.period, title: e.role, org: link(e.org, e.url), text: e.story, pairs: e.figures }]),

    ['h2', 'Education'],
    ...p.education.map((e) => ['row', { kind: 'job', when: e.period, title: e.degree, org: link(e.school, e.url), pairs: [e.mark] }]),

    // four lines, so it costs the projects nothing to come first
    ['h2', 'Skills'],
    ...m.skills.map((g) => ['row', { kind: 'brief', title: g.label, text: g.items.join(', ') }]),

    ['h2', 'Projects'],
    // the leads and the highlights get the plain-words version, and only a highlight gets its numbers:
    // those are the ones the tests check. The rest is a line each
    ...m.projects.map((x) => {
      const high = p.highlights.some((h) => h.project === x.name);
      const lead = high || m.leads.includes(x.name);
      return ['row', { id: slug(x.name), kind: lead ? 'lead' : 'brief', title: x.name, links: projectLinks(m, x), text: lead ? x.eli5 : x.desc, pairs: high ? x.facts : [], made: x.tech.join(', ') }];
    }),

    ...(m.certificates.length
      ? [
          ['h2', 'Certificates and awards'],
          ...(awards.length ? [['row', { title: awards.length > 1 ? 'Awards' : 'Award', items: awards.map(certificate) }]] : []),
          ...m.certificates.map((g) => ['row', { title: g.name, items: g.items.filter((c) => !c.award).map(certificate) }]),
        ]
      : []),

    ['h2', 'Writing'],
    ['row', { title: 'Latest', links: [link('All posts', p.contact.blog)], items: m.posts.slice(0, 6).map((b) => ({ text: link(b.title, b.url), when: month(b.date) })) }],

    ['h2', 'Contact'],
    [
      'row',
      {
        title: 'Say hello',
        kind: 'reach',
        text: 'A role, a project, half an idea: I’d love to hear about it.',
        pairs: [
          ['Email', emailLink(p)],
          ['LinkedIn', link('linkedin.com/in/tejalgoyal', p.contact.linkedin)],
          ['GitHub', link('github.com/tejalgoyal2', p.contact.github)],
          ['Resume', link('tgoyal.me/resume.pdf', p.contact.resume)],
        ],
      },
    ],
  ];
}

/** For whoever's here with a program rather than a pair of eyes. */
const agentsSoftware = () => [
  ['h2', 'For software'],
  [
    'row',
    {
      title: 'MCP server',
      text: `\`${SITE}/mcp\` is read-only, needs no key and keeps nothing. Its \`match_role\` tool takes a job description and gives back what I’ve done that fits each line of it, with links, and says so where there’s nothing. It matches words; the judging is yours.`,
    },
  ],
  ['pre', `curl -s ${SITE}/mcp -H 'content-type: application/json' \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"match_role","arguments":{"description":"Backend engineer, Go and AWS, some machine learning"}}}'`],
  ['row', { title: 'More text', text: `${link('llms-full.txt', `${SITE}/llms-full.txt`)} has the full write-up of every project and what I’ve used each skill for, and ${link('llms.txt', `${SITE}/llms.txt`)} is the short index.` }],
];

export function toAgentsMarkdown(m) {
  const head = agentsHead(m);
  return setMarkdown([['h1', head.name], ['p', `**${head.role}**`], ['p', head.intro], ['ways', head.ways], ['p', `For software: ${head.software.join('; ')}.`], ...agentsSections(m), ...agentsSoftware(m)]);
}

const JUMP = [['Experience'], ['Education'], ['Skills'], ['Projects'], ['Certificates', 'Certificates and awards'], ['Writing'], ['Contact']];

// The pencil drawings in the margins: [icon in src/life/icons, side, how far down the page (%),
// how far across the margin (0 at its outer edge, 1 at the text), size in px, angle]. By hand, so
// they look it. The middles stay between 0.3 and 0.6 and nothing's over 120px: at the narrowest
// page that shows them there's still air between a drawing and the words.
const MARGIN = [
  ['drafting-compass', 'left', 3.5, 0.5, 112, -14],
  ['chart-line', 'right', 9, 0.42, 96, 9],
  ['coffee', 'left', 17, 0.36, 70, 12],
  ['book', 'right', 25, 0.55, 104, -11],
  ['flag', 'left', 33, 0.55, 92, -8],
  ['map', 'right', 40, 0.36, 114, 13],
  ['server', 'left', 48, 0.4, 84, 7],
  ['headphones', 'right', 56, 0.55, 78, -16],
  ['braces', 'left', 64, 0.52, 100, 15],
  ['scissors', 'right', 72, 0.4, 68, 24],
  ['shield-check', 'left', 80, 0.38, 88, -10],
  ['pencil', 'right', 88, 0.52, 106, -6],
  ['send', 'left', 95, 0.5, 74, 10],
];

/** `icon(name)`: the drawing's SVG as the file has it. They share one grain instead of carrying one each. */
function marginHtml(icon) {
  let grain = '';
  const drawn = MARGIN.map(([name, side, down, across, size, angle]) => {
    const svg = icon?.(name) || '';
    const [, lines] = svg.match(/<g filter="[^"]*">([^]*)<\/g>\s*<\/svg>/) || [];
    if (!lines) return '';
    grain ||= (svg.match(/<filter [^]*?<\/filter>/) || [''])[0].replace(/ id="[^"]*"/, ' id="plain-grain"');
    return `<svg viewBox="0 0 24 24" stroke-width="${(76 / size).toFixed(2)}" style="--w:${size}px;--x:${across};top:${down}%;rotate:${angle}deg" class="${side}"><g filter="url(#plain-grain)">${lines}</g></svg>`;
  }).join('');
  return drawn && `<div class="margin" aria-hidden="true"><svg class="grain"><defs>${grain}</defs></svg>${drawn}</div>`;
}

// All of the page's CSS. The site takes this and <main data-plain> out of the page and puts them
// in a shadow root, in a sheet, so: nothing on :root or body, sizes go by the page's own width
// (container queries) and not the window's, and `main` in front of every [data-plain], because
// the <style> has the attribute too.
const PLAIN_CSS = `
main[data-plain]{--paper:oklch(95.5% .014 85);--ink:oklch(20% .018 60);--soft:oklch(38% .012 60);--red:oklch(46% .19 28);--rule:oklch(20% .018 60/.2);--head:"Fraunces","Fraunces Fallback",Didot,"Bodoni 72",Georgia,serif;--read:"Newsreader","Newsreader Fallback","Newsreader Fallback Noto","Iowan Old Style",Georgia,serif;--data:"JetBrains Mono","JetBrains Mono Fallback",ui-monospace,Menlo,Consolas,monospace;--rail:9.25rem;--page:47rem;
display:block;position:relative;container-type:inline-size;min-height:100%;margin:0;background:var(--paper);color:var(--ink);color-scheme:light;font:400 1.0938rem/1.5 var(--read);letter-spacing:normal;text-align:left;text-transform:none;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
main[data-plain] *{box-sizing:border-box}
/* (the sheet keeps its two buttons above the name) */.page{position:relative;max-width:var(--page);margin:0 auto;padding:4.5rem 1.25rem 4rem}
h1,h2,h3,p,ul,pre{margin:0;padding:0}ul{list-style:none}
h1,h2,h3,strong{font-family:var(--head)}
h1{padding:.1em 0 .16em;border-top:3px solid;border-bottom:1px solid;font-size:min(6.85rem,(100cqi - 2.5rem)*.1535);font-weight:900;line-height:.95;letter-spacing:-.012em;font-variation-settings:"opsz" 144;text-transform:uppercase;white-space:nowrap}
h2{margin:3.25rem 0 0;padding-top:.6rem;border-top:3px solid;font-size:1.85rem;font-weight:900;line-height:1.1;letter-spacing:-.01em;scroll-margin-top:1.25rem}
h3{font-size:1.2rem;font-weight:700;line-height:1.2;letter-spacing:-.005em;text-wrap:balance}
strong{font-weight:700}
a{color:var(--red);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.18em}a:hover{text-decoration-thickness:2px}a:focus-visible{outline:2px solid var(--red);outline-offset:3px}
.row{display:grid;grid-template-columns:var(--rail) minmax(0,1fr);column-gap:1.75rem;padding:1.1rem 0;scroll-margin-top:1rem}
.row+.row{border-top:1px solid var(--rule)}
.what>*+*{margin-top:.45rem}.what p{text-wrap:pretty}
.label,.when,.made{font:400 .78rem/1.5 var(--data);color:var(--soft)}.rail .when,.label{padding-top:.28rem}
.org,.org a{color:var(--soft)}.org a{text-decoration-color:var(--rule)}h3+.org{margin-top:.1rem}
.go{display:flex;flex-wrap:wrap;gap:0 .9rem;font-size:1rem}.rail .go{margin-top:.15rem}
.pairs li{display:grid;grid-template-columns:7.5rem minmax(0,1fr);column-gap:1rem;align-items:baseline}
.job .pairs,.lead .pairs{margin-top:.7rem}.job .pairs li,.lead .pairs li{padding:.1rem 0}.job strong,.lead strong{font-size:1.3rem;line-height:1.2;font-weight:900;color:var(--red)}
.brief{padding:.8rem 0}
.items li{display:flex;justify-content:space-between;align-items:baseline;gap:1.25rem}.items li+li{margin-top:.3rem}.items .when{flex:none}
.ways{display:flex;flex-wrap:wrap;gap:.1rem 1.05rem}
.head .row{padding:.7rem 0}.head .row:first-of-type{padding:1.4rem 0 1.5rem}.head .label{padding-top:.2rem}
.lede{font-size:1.4rem;line-height:1.36;text-wrap:pretty}
.take{font-size:1.2rem;column-gap:1.05rem}nav{font-size:1.04rem}.soft{color:var(--soft);font-size:1rem}
code{font:400 .84em/1.5 var(--data)}pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:.2rem 0 1.1rem;padding:.9rem 1rem;border:1px solid var(--rule);line-height:1.5}pre code{font-size:.78rem}
footer{margin-top:2.5rem;padding-top:.7rem;border-top:3px solid;color:var(--soft);font-size:1rem}
.margin{display:none}
@container (min-width:72rem){.margin{display:block;position:absolute;inset:0;overflow:hidden;pointer-events:none;color:var(--ink);opacity:.2}.margin svg{position:absolute;width:var(--w);height:var(--w);margin:0 calc(var(--w)/-2);overflow:visible;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round}.margin .grain{width:0;height:0}.left{left:calc((50% - var(--page)/2)*var(--x))}.right{right:calc((50% - var(--page)/2)*var(--x))}}
@container (max-width:1420px){h2,.row{scroll-margin-top:3.75rem}}
@container (max-width:38rem){.page{padding-top:1.75rem}.row{grid-template-columns:minmax(0,1fr);row-gap:.3rem;padding:1rem 0}.rail .when,.label,.head .label{padding-top:0}.lede{font-size:1.25rem}.pairs li{grid-template-columns:6.25rem minmax(0,1fr)}h2{margin-top:2.75rem}.rail:has(h3){display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 1rem}.rail .go{margin:0}.ways{gap:.35rem 1.2rem}}
/* on paper: three pages, no drawings, nothing you'd have to click, and an address instead of a link */
@media print{@page{margin:11mm 15mm}main[data-plain]{--rail:8rem;--page:none;--paper:#fff;font-size:9.2pt;line-height:1.31}.page{padding:0}.margin,.screen,#writing,#writing+.row,#contact,#contact+.row,footer,.take li:first-child,.go a~a,.go a:not([data-at]){display:none}a{color:inherit;text-decoration:none}a[data-at]{font-size:0}a[data-at]::after{content:attr(data-at);font-size:8.2pt;overflow-wrap:anywhere}
h1{font-size:40pt}h2{margin-top:11pt;padding-top:3pt;border-top-width:1.5pt;font-size:14pt;break-after:avoid}h3{font-size:10.4pt}.row,.head .row{padding:3.2pt 0;column-gap:12pt;break-inside:avoid}.head .row:first-of-type{padding:7pt 0}.rail .when,.head .label{padding-top:1pt}.lede{font-size:11.5pt}.label,.when,.made{font-size:7pt}.org,.go,.take{font-size:9.2pt}.job strong,.lead strong{font-size:10.6pt}.what>*+*{margin-top:1.5pt}.job .pairs,.lead .pairs{margin-top:2pt}.job .pairs li,.lead .pairs li{padding:0}.items li+li{margin-top:0}}
`.trim();

/**
 * /agents. No script and no pictures but the pencil drawings; everything's set in system
 * fonts until the site's own arrive. `faces`: their @font-face rules, for the page on its own
 * (in the sheet the site has them already). `icon(name)`: a drawing from src/life/icons.
 */
export function toAgentsHtml(m, modified, { icon, faces = '' } = {}) {
  const head = agentsHead(m);
  const title = 'Tejal Goyal, software and AI engineer';
  const about = 'My experience, projects, skills, certificates and education on one plain page, with links to the resume, the code and the live projects.';
  // on paper a link is only worth what it says, so the ones that matter print their address (a long one breaks after a slash)
  const printed = (html) => html.replace(/<a href="(https:\/\/[^"]+)">(LinkedIn|GitHub|Blog|Open it|Code|Video)<\/a>/g, (all, url, says) => `<a href="${url}" data-at="${url.replace(/^https:\/\/(www\.)?/, '').replace(/\//g, '/\u200b')}">${says}</a>`);
  const row = (label, what, kind = '') => `<div class="row${kind}"><p class="label">${label}</p><div class="what">${what}</div></div>`;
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
<meta property="og:image" content="${SITE}/og-image.png?v=6">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f4efe6">
<style>body{margin:0;background:oklch(95.5% .014 85)}@media print{body{background:none}}${faces}</style>
<style data-plain>${PLAIN_CSS}</style>
</head>
<body>
<main data-plain>
${marginHtml(icon)}
<div class="page">
<header class="head">
<h1>${esc(head.name)}</h1>
${row(esc(head.role), `<p class="lede">${inline(head.intro)}</p>`)}
${row('Reach me', printed(setHtml([['ways', head.ways]]).replace('"ways"', '"ways take"')))}
${row('On this page', setHtml([['jump', JUMP.map(([label, h]) => [label, h || label])]]), ' screen')}
${row('For software', setHtml([['ways', head.software]]).replace('"ways"', '"ways soft"'), ' screen')}
</header>
${printed(setHtml(agentsSections(m)))}
<div class="screen">
${setHtml(agentsSoftware(m))}
</div>
<footer><p>Updated ${esc(modified)}. The rest of the site is at <a href="${SITE}">tgoyal.me</a>.</p></footer>
</div>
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
    ['quote', p.summary],
    ['h2', 'Start here'],
    [
      'ul',
      [
        `[My resume on one page](${SITE}/agents.md): experience, education, projects, skills and certificates, with links to check`,
        `[MCP server](${SITE}/mcp): read-only, no key. \`match_role\` takes a job description and gives back the evidence, and the gaps`,
        `[resume.json](${SITE}/resume.json): in the jsonresume.org shape`,
        `[Every write-up in full](${SITE}/llms-full.txt)`,
      ],
    ],
    ['h2', 'Highlights'],
    ['ul', p.highlights.map((h) => h.text)],
    ['h2', 'Work'],
    ['ul', [...shown.map((x) => `${link(x.name, primaryLink(x))}: ${x.eli5}`), `...and ${m.projects.length - shown.length} smaller and older ones, all on that one page`]],
    ['h2', 'Elsewhere'],
    ['ul', [`Email: ${p.contact.email}`, link('LinkedIn', p.contact.linkedin), link('GitHub', p.contact.github), link('Blog', p.contact.blog), link('Resume (PDF)', p.contact.resume)]],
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
    ['h2', 'Profile'],
    ['p', p.about],
    ['p', `Favourite subjects: ${p.favouriteSubjects}.`],
    ['h3', 'Education'],
    ['ul', p.education.map((e) => `${e.degree}, ${e.school}, ${e.period} (${e.note})`)],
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
    ['h2', 'Writing'],
    ['ul', m.posts.map((b) => `${post(b)}: ${b.preview}`)],
    ['h2', 'Elsewhere'],
    ['ul', [`Email: ${p.contact.email}`, `GitHub: ${p.contact.github}`, `LinkedIn: ${p.contact.linkedin}`, `Blog: ${p.contact.blog}`, `Resume: ${p.contact.resume}`, `The short version, on one page: ${SITE}/agents.md`, `MCP: ${SITE}/mcp`]],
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
      ['p', `In a hurry? [One plain page](${SITE}/agents) has all of it, set like a resume. For software there’s a [resume.json](${SITE}/resume.json) and an [MCP server](${SITE}/mcp).`],
      ['h2', 'Highlights'],
      ['ul', p.highlights.map((h) => (h.check ? `${h.text} (${link(h.check[0].toLowerCase(), h.check[1])})` : h.text))],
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
      ['ul', [emailLink(p), link('LinkedIn', p.contact.linkedin), link('GitHub', p.contact.github), link('Blog', p.contact.blog), link('Resume (PDF)', p.contact.resume)]],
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
      email: p.contact.email,
      url: SITE,
      summary: p.summary,
      profiles: [
        { network: 'LinkedIn', username: handle(p.contact.linkedin), url: p.contact.linkedin },
        { network: 'GitHub', username: handle(p.contact.github), url: p.contact.github },
      ],
    },
    work: m.experience.map((e) => ({ name: e.org, ...(e.url ? { url: e.url } : {}), position: e.role, startDate: e.from, ...(e.to ? { endDate: e.to } : {}), summary: e.story, highlights: e.figures.map(([n, l]) => `${n} ${l}`) })),
    education: p.education.map((e) => {
      const [studyType, area] = e.degree.split(/,\s*(.*)/);
      return { institution: e.school, url: e.url, area, studyType, startDate: e.from, endDate: e.to, score: e.note };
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
  version: '2.2.0',
  title: 'Tejal Goyal',
  description: 'Read-only facts about Tejal Goyal, software and AI engineer: work, projects, skills and certificates, with where each can be checked. Matches a job description against them.',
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
    email: p.contact.email,
    description: p.summary,
    sameAs: [p.contact.github, p.contact.linkedin, p.contact.blog],
    knowsAbout: m.skills.flatMap((g) => g.items),
    alumniOf: p.education.map((e) => ({ '@type': 'CollegeOrUniversity', name: e.school, url: e.url })),
  };
  const now = m.experience.find((e) => e.active);
  if (now) person.worksFor = { '@type': 'Organization', name: now.org, ...(now.url ? { url: now.url } : {}) };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      { '@type': 'WebSite', '@id': `${SITE}/#site`, url: SITE + '/', name: p.name, description: p.summary, author: { '@id': person['@id'] }, inLanguage: 'en' },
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
  for (const g of m.skills) for (const s of g.items) docs.push({ kind: /\bat work\b/.test(m.used[s]) ? 'work' : 'skill', title: s, text: capitalise(m.used[s] || ''), url: at('skills') });
  for (const h of p.highlights) docs.push({ kind: 'highlight', title: 'Highlight', text: h.text, url: h.check?.[1] || at('experience') });
  for (const g of m.certificates) for (const c of g.items) docs.push({ kind: c.award ? 'award' : 'certificate', title: c.name, text: `${c.name}, ${c.issuer}, ${g.name}, ${c.date.slice(0, 7)}`, url: certificateLink(c) || at('certificates-and-awards') });
  for (const e of p.education) docs.push({ kind: 'education', title: e.degree, text: `${e.degree}, ${e.school}, ${e.period}, ${e.note}`, url: at('education') });
  for (const b of m.posts) docs.push({ kind: 'writing', title: b.title, text: `${b.preview} ${(b.tags || []).join(' ')}`, url: b.url });
  docs.push({ kind: 'profile', title: p.name, text: `${p.deck} ${p.about}`, url: SITE });
  docs.push({ kind: 'contact', title: 'Contact', text: `Email ${p.contact.email}. LinkedIn ${p.contact.linkedin}. GitHub ${p.contact.github}.`, url: at('contact') });
  docs.push({ kind: 'life', title: 'Off the clock', text: p.offTheClock.map(([, a, b]) => `${a} ${b}`).join(' '), url: SITE });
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
