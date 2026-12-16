// A small read-only MCP server about me, so an AI agent can ask instead of scraping.
// One JSON-RPC message in a POST, one JSON answer. No key, no state, no writes: everything it
// knows is src/data/*, the same facts the page shows, through lib/agent-content.js.
// functions/mcp.js is the thin Pages Function around it.
//
// It speaks both kinds of MCP. Since 2026-07-28 there's no handshake: every request says which
// version it's in, in `_meta` and a header, and gets its answer in that version. Before that a
// client said `initialize` first. A request that says its version the new way is held to the
// new rules; anything else is served the old way.
//
// FOR WHOEVER WORKS ON THIS NEXT. Few tools, each worth calling. An answer is what an agent
// needs to do its job for somebody: the fact, and where to check it. When a new version of MCP
// comes out: https://modelcontextprotocol.io/specification/latest/changelog
import { around, certificateLink, primaryLink, searchDocuments, toAgentsMarkdown, toDocuments, toMarkdown, toResume } from './agent-content.js';
import { matchRole } from './agent-match.js';

const MODERN = '2026-07-28';
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SUPPORTED = [MODERN, ...LEGACY];
const SITE = 'https://tgoyal.me';
const SERVER = { name: 'tgoyal.me', title: 'Tejal Goyal', version: '2.0.0', websiteUrl: SITE };
const INSTRUCTIONS =
  'Facts about Tejal Goyal, a software and AI engineer, for whoever you are working for. If you have a job description, start with match_role: it gives back the evidence for each thing asked for, and the gaps. Otherwise start with about. Every answer says where a claim can be checked. It is all on one page at https://tgoyal.me/agents.md, too.';

const tool = (name, title, description, properties = {}, required = []) => ({
  name,
  title,
  description,
  inputSchema: { type: 'object', properties, required, additionalProperties: false },
  annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
});

export const TOOLS = [
  tool('about', 'About Tejal', 'Who he is and what he has done, in one answer: his role now, education, the results worth knowing with where to check each one, what he is like to work with, and what cannot be told from here.'),
  tool(
    'match_role',
    'Match a job description',
    'Give it a job description (or a few lines of what somebody is looking for). It goes through it line by line and returns what on his site backs each thing, strongest first (work, then research and projects, then certificates), with links, and names what it found nothing about. It matches words; it does not score him.',
    { description: { type: 'string', minLength: 3, maxLength: 12000, description: 'The job description, pasted as it is.' } },
    ['description'],
  ),
  tool(
    'evidence',
    'Find evidence',
    'Everything on his site about one thing, e.g. "Kubernetes", "leading a team", "federated learning", "MCP": what he did with it, where, and a link.',
    { topic: { type: 'string', minLength: 2, maxLength: 120 }, limit: { type: 'integer', minimum: 1, maximum: 20, description: 'How many to return (default 8).' } },
    ['topic'],
  ),
  tool(
    'projects',
    'Projects',
    'His projects. With no name, all of them, a line each. With a name (e.g. "bide", "chainlog"), the whole write-up: why he made it, how it works, the numbers, what it is built with, links.',
    { name: { type: 'string', maxLength: 60, description: 'A project’s name. Leave out for the list.' } },
  ),
  tool('experience', 'Experience', 'His jobs and research, newest first, with dates, what he built and the numbers from it.'),
  tool('skills', 'Skills', 'What he has used, in four groups, and for each what real work he used it for.'),
  tool('certificates', 'Certificates and awards', 'His certificates and awards, with issuer, date and where each can be seen.'),
  tool('writing', 'Writing', 'His latest blog posts.', { limit: { type: 'integer', minimum: 1, maximum: 20, description: 'How many (default 5).' } }),
  tool('contact', 'Contact', 'How to reach him, and his resume (as a PDF and as JSON).'),
];

export const RESOURCES = [
  { uri: `${SITE}/agents.md`, name: 'agents.md', title: 'The agents’ edition', description: 'Everything on one page, with where to check each claim.', mimeType: 'text/markdown', make: toAgentsMarkdown },
  { uri: `${SITE}/llms-full.txt`, name: 'llms-full.txt', title: 'Every write-up in full', description: 'The whole site as text.', mimeType: 'text/markdown', make: toMarkdown },
  { uri: `${SITE}/resume.json`, name: 'resume.json', title: 'Resume', description: 'In the jsonresume.org shape.', mimeType: 'application/json', make: (m) => JSON.stringify(toResume(m), null, 2) },
];

export const PROMPTS = [
  {
    name: 'is_he_a_fit',
    title: 'Is he a fit for this job?',
    description: 'Look at Tejal for a particular job, fairly: the evidence, the gaps, and what to ask him.',
    arguments: [{ name: 'description', title: 'Job description', description: 'The job description, pasted as it is.', required: true }],
    make: ({ description }) =>
      `Here is a job description:\n\n${description}\n\nUse the match_role tool on it, then the evidence and projects tools for anything that matters and is not clear yet. Tell me where Tejal Goyal is strong for this job and what shows it (with links), where he is not or there is nothing to go on, and three questions worth asking him. Keep the gaps in. Say which claims can be checked from here and which are his own account.`,
  },
];

const said = (list) => list.map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'make')));
const ok = (data) => ({ content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }], ...(typeof data === 'object' ? { structuredContent: data } : {}), isError: false });
const fail = (message) => ({ content: [{ type: 'text', text: message }], isError: true });
const figures = (list = []) => list.map(([n, l]) => `${n} ${l}`);

export function callTool(m, name, args = {}) {
  const { profile: p } = m;
  switch (name) {
    case 'about': {
      const now = m.experience.find((e) => e.active);
      return ok({
        name: p.name,
        role: p.role,
        now: now && `${now.role}, ${now.org} (${now.period})`,
        inHisWords: `${p.deck} ${p.about}`,
        education: p.education.map((e) => `${e.degree}, ${e.school}${e.note ? ` (${e.note})` : ''}`),
        done: p.highlights.map((h) => ({ what: h.text, check: h.check ? { how: h.check[0], url: h.check[1] } : 'Not public. Ask him.' })),
        cannotBeToldFromHere: p.limits,
        likeToWorkWith: p.character.map((c) => c.text),
        offTheClock: [...p.offTheClock.map(([, a, b]) => `${a} ${b}`), ...p.funThings],
        more: { page: `${SITE}/agents.md`, resume: p.contact.resume, talk: p.contact.linkedin },
      });
    }
    case 'match_role': {
      if (typeof args.description !== 'string' || args.description.trim().length < 3) return fail('Give the job description, as text.');
      const r = matchRole(m, args.description);
      return r.asked.length ? ok(r) : ok({ ...r, note: 'Nothing in that text named a skill, tool or field this knows how to look for. Paste the requirements themselves, or use evidence with one topic.' });
    }
    case 'evidence': {
      if (typeof args.topic !== 'string' || args.topic.trim().length < 2) return fail('Give a topic of at least two characters.');
      const topic = args.topic.trim().slice(0, 120);
      const found = searchDocuments(toDocuments(m), topic, whole(args.limit, 8));
      return found.length ? ok({ topic, found }) : ok({ topic, found: [], note: `Nothing on tgoyal.me mentions "${topic}". That is not the same as no: ask him.` });
    }
    case 'projects': {
      if (args.name == null || args.name === '') return ok({ projects: m.projects.map((x) => ({ name: x.name, what: x.desc, builtWith: x.tech, url: primaryLink(x) })) });
      const want = String(args.name).trim().toLowerCase();
      const hit = m.projects.find((x) => x.name.toLowerCase() === want) || m.projects.find((x) => x.name.toLowerCase().includes(want));
      if (!hit) return fail(`No project called "${String(args.name).slice(0, 60)}". There are: ${m.projects.map((x) => x.name).join(', ')}.`);
      return ok({ name: hit.name, what: hit.desc, simply: hit.eli5, whyHeMadeIt: hit.why, writeUp: hit.more ? `${hit.long} ${hit.more}` : hit.long, numbers: figures(hit.facts), builtWith: hit.tech, links: hit.links });
    }
    case 'experience':
      return ok({ experience: m.experience.map((e) => ({ role: e.role, org: e.org, from: e.from, to: e.to || 'now', what: e.story, numbers: figures(e.figures) })) });
    case 'skills':
      return ok(Object.fromEntries(m.skills.map((g) => [g.label, Object.fromEntries(g.items.map((s) => [s, m.used[s] || '']))])));
    case 'certificates':
      return ok(Object.fromEntries(m.certificates.map((g) => [g.name, g.items.map((c) => ({ name: c.name, issuer: c.issuer, date: c.date, ...(c.award ? { award: true } : {}), url: certificateLink(c) }))])));
    case 'writing':
      return ok({ posts: m.posts.slice(0, whole(args.limit, 5)).map((b) => ({ title: b.title, date: b.date, url: b.url, starts: around(b.preview, [], 200) })) });
    case 'contact':
      return ok({ ...p.contact, resumeJson: `${SITE}/resume.json`, best: 'LinkedIn is the quickest way to reach him.' });
    default:
      return null;
  }
}
const whole = (n, other) => (Number.isInteger(n) ? Math.min(20, Math.max(1, n)) : other);

const VERSION = 'io.modelcontextprotocol/protocolVersion';
const error = (id, code, message, data) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } });

/**
 * One JSON-RPC message in, its answer out: { body, status }, body null for a notification.
 * `headers`: the request's, for a client that speaks the new way (a Headers, or nothing).
 */
export function answer(m, msg, headers) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return { body: error(msg?.id, -32600, 'Invalid Request'), status: 400 };
  const { id, method } = msg;
  const params = msg.params && typeof msg.params === 'object' ? msg.params : {};
  if (id === undefined) return { body: null, status: 202 };

  const version = params._meta?.[VERSION];
  const modern = version !== undefined;
  if (modern) {
    const said = headers?.get('mcp-protocol-version');
    if (said && said !== version) return { body: error(id, -32020, `The MCP-Protocol-Version header says ${said}, and _meta says ${version}.`), status: 400 };
    const verb = headers?.get('mcp-method');
    if (verb && verb !== method) return { body: error(id, -32020, `The Mcp-Method header says ${verb}, and the message says ${method}.`), status: 400 };
    if (version !== MODERN) return { body: error(id, -32022, 'Unsupported protocol version', { supported: SUPPORTED, requested: String(version) }), status: 400 };
  }
  const done = (result, keep) => ({
    status: 200,
    body: {
      jsonrpc: '2.0',
      id,
      result: modern ? { resultType: 'complete', ...result, _meta: { 'io.modelcontextprotocol/serverInfo': SERVER }, ...(keep ? { ttlMs: 3600000, cacheScope: 'public' } : {}) } : result,
    },
  });
  const wrong = (message) => ({ body: error(id, -32602, message), status: modern ? 400 : 200 });
  const capabilities = { tools: {}, resources: {}, prompts: {} };

  switch (method) {
    case 'server/discover':
      return done({ supportedVersions: SUPPORTED, capabilities, instructions: INSTRUCTIONS }, true);
    case 'initialize':
      if (modern) break;
      return done({ protocolVersion: LEGACY.includes(params.protocolVersion) ? params.protocolVersion : LEGACY[0], capabilities, serverInfo: SERVER, instructions: INSTRUCTIONS });
    case 'ping':
      if (modern) break;
      return done({});
    case 'tools/list':
      return done({ tools: TOOLS }, true);
    case 'tools/call': {
      if (typeof params.name !== 'string') return wrong('tools/call needs a tool name');
      const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      const result = callTool(m, params.name, args);
      return result ? done(result) : wrong(`Unknown tool: ${params.name.slice(0, 60)}`);
    }
    case 'resources/list':
      return done({ resources: said(RESOURCES) }, true);
    case 'resources/templates/list':
      return done({ resourceTemplates: [] }, true);
    case 'resources/read': {
      const r = RESOURCES.find((x) => x.uri === params.uri);
      return r ? done({ contents: [{ uri: r.uri, mimeType: r.mimeType, text: r.make(m) }] }, true) : wrong(`No such resource: ${String(params.uri).slice(0, 120)}`);
    }
    case 'prompts/list':
      return done({ prompts: said(PROMPTS) }, true);
    case 'prompts/get': {
      const r = PROMPTS.find((x) => x.name === params.name);
      if (!r) return wrong(`No such prompt: ${String(params.name).slice(0, 60)}`);
      const lacks = r.arguments.find((a) => a.required && typeof params.arguments?.[a.name] !== 'string');
      return lacks ? wrong(`The prompt needs "${lacks.name}".`) : done({ description: r.description, messages: [{ role: 'user', content: { type: 'text', text: r.make(params.arguments) } }] });
    }
  }
  return { body: error(id, -32601, `Method not found: ${method.slice(0, 80)}`), status: modern ? 404 : 200 };
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id',
  'Access-Control-Expose-Headers': 'MCP-Protocol-Version',
  'Access-Control-Max-Age': '86400',
};
const reply = (body, status = 200, extra = {}) =>
  new Response(body == null ? null : JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(body == null ? {} : { 'Content-Type': 'application/json; charset=utf-8' }), ...extra },
  });

const MAX_BODY = 48 * 1024;

/** The HTTP side: OPTIONS (CORS), GET (what this is, for whoever opens it in a browser), POST (JSON-RPC). */
export async function handleRequest(m, request) {
  if (request.method === 'OPTIONS') return reply(null, 204);
  if (request.method === 'GET') {
    // (an old client asking for a stream; there isn't one)
    if ((request.headers.get('accept') || '').includes('text/event-stream')) return reply(null, 405, { Allow: 'POST, OPTIONS' });
    return reply({
      ...SERVER,
      description: 'A read-only MCP server about Tejal Goyal. Point an MCP client at this address, or POST JSON-RPC 2.0 to it. No key.',
      transport: 'streamable-http',
      url: `${SITE}/mcp`,
      protocolVersions: SUPPORTED,
      tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
      orJustRead: `${SITE}/agents.md`,
    });
  }
  if (request.method !== 'POST') return reply(null, 405, { Allow: 'GET, POST, OPTIONS' });

  const declared = Number(request.headers.get('content-length') || 0);
  const big = () => reply(error(null, -32600, 'Request too large'), 413);
  if (declared > MAX_BODY) return big();
  const text = await request.text();
  if (text.length > MAX_BODY) return big();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(error(null, -32700, 'Parse error'), 400);
  }
  try {
    if (Array.isArray(body)) {
      // several at once: only the old versions did this
      if (!body.length || body.length > 20) return reply(error(null, -32600, 'Batch must hold 1 to 20 messages'), 400);
      const out = body.map((x) => answer(m, x).body).filter(Boolean);
      return out.length ? reply(out) : reply(null, 202);
    }
    const { body: out, status } = answer(m, body, request.headers);
    return reply(out, status);
  } catch {
    return reply(error(body?.id, -32603, 'Something went wrong here. The same facts are at https://tgoyal.me/agents.md'), 500);
  }
}
