// The same address, two readers. A browser asks for HTML and gets the page. A coding agent
// asks for markdown first (Accept: text/markdown) and gets the plain page (/agents) in markdown,
// instead of a page it would have to run a script to read. Used by functions/index.js and
// functions/agents.js.

/** Does this client ask for markdown, and at least as much as it asks for HTML? No browser does. */
export function wantsMarkdown(accept) {
  const q = {};
  for (const part of String(accept || '').toLowerCase().split(',')) {
    const [type, ...params] = part.trim().split(';');
    const weight = params.map((s) => s.trim()).find((s) => s.startsWith('q='));
    q[type.trim()] = weight ? Number(weight.slice(2)) || 0 : 1;
  }
  const md = Math.max(q['text/markdown'] ?? 0, q['text/x-markdown'] ?? 0);
  return md > 0 && md >= (q['text/html'] ?? 0);
}

export async function serve(context) {
  const { request, env, next } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();
  if (wantsMarkdown(request.headers.get('accept'))) {
    try {
      const page = await env.ASSETS.fetch(new URL('/agents.md', request.url));
      if (page.ok)
        return new Response(request.method === 'HEAD' ? null : page.body, {
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Cache-Control': 'public, max-age=300',
            'Access-Control-Allow-Origin': '*',
            'X-Content-Type-Options': 'nosniff',
            Vary: 'Accept',
            Link: '<https://tgoyal.me/agents>; rel="canonical"',
          },
        });
    } catch {
      /* the page itself, then */
    }
  }
  const page = await next();
  const both = new Response(page.body, page);
  both.headers.append('Vary', 'Accept');
  return both;
}
