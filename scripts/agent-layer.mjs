// The plain page and the layer made for machines, built from src/data/* on every deploy (build
// only; the dev server and the page itself are untouched). lib/agent-content.js makes all of it:
//   agents.html          /agents, for recruiters and agents: the whole site as one plain resume
//   agents.md            the same in markdown (and at /index.md, where some agents look)
//   llms.txt             the short index (llmstxt.org); llms-full.txt has every write-up
//   resume.json          jsonresume.org
//   .well-known/mcp.json where to find the MCP server
//   sitemap.xml          with a real lastmod
//   index.html           the whole page as plain semantic HTML inside #root, for whoever reads
//                        it without running scripts, and schema.org JSON-LD at the end
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { toAgentsHtml, toAgentsMarkdown, toLlmsTxt, toMarkdown, toStaticHtml, toJsonLd, toResume, toServerCard, jsonLdScript } from '../lib/agent-content.js';

const root = fileURLToPath(new URL('..', import.meta.url));

const read = (file) => readFileSync(path.join(root, file), 'utf8');
const icon = (name) => read(`src/life/icons/${name}.svg`);

/**
 * The @font-face rules /agents needs, pointed at the font files the site has just built, so
 * whoever has been to one has the faces for the other. The stand-ins come first and they're
 * sized to match (src/styles/fonts.css): nothing waits for a face, and nothing moves when it lands.
 */
function faces(bundle) {
  const rules = ['fonts', 'fonts-first', 'fonts-late'].flatMap((f) => read(`src/styles/${f}.css`).match(/@font-face \{[^}]*\}/g) || []);
  const built = Object.values(bundle).filter((x) => x.type === 'asset');
  return rules
    .filter((r) => /font-family: "(Newsreader|Fraunces|JetBrains Mono)( Fallback[^"]*)?"/.test(r) && r.includes('font-style: normal'))
    .map((r) => {
      const file = r.match(/url\("[^"]*\/([\w-]+\.woff2)"\)/)?.[1];
      if (!file) return r;
      const at = built.find((x) => x.names?.includes(file))?.fileName;
      return at ? r.replace(/url\("[^"]*"\)/, `url("/${at}")`) : '';
    })
    .join('')
    .replace(/\s+/g, ' ');
}

export const loadModel = async () => (await import(pathToFileURL(path.join(root, 'lib/agent-model.js')).href)).model;

export default function agentLayer() {
  let model;
  const today = new Date().toISOString().slice(0, 10);
  return {
    name: 'agent-layer',
    apply: 'build',
    async buildStart() {
      model = await loadModel();
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const emptyRoot = '<div id="root"></div>';
        if (!html.includes(emptyRoot) || !html.includes('</body>')) {
          throw new Error('agent-layer: index.html no longer has an empty #root and a </body> to fill');
        }
        const ld = `<script type="application/ld+json">${jsonLdScript(toJsonLd(model, today))}</script>`;
        return html.replace(emptyRoot, () => `<div id="root">${toStaticHtml(model)}</div>`).replace('</body>', () => `  ${ld}\n  </body>`);
      },
    },
    generateBundle(_, bundle) {
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source });
      const json = (x) => `${JSON.stringify(x, null, 2)}\n`;
      emit('agents.html', toAgentsHtml(model, today, { icon, faces: faces(bundle) }));
      emit('agents.md', toAgentsMarkdown(model));
      emit('index.md', toAgentsMarkdown(model));
      emit('llms.txt', toLlmsTxt(model));
      emit('llms-full.txt', toMarkdown(model));
      emit('resume.json', json(toResume(model, today)));
      emit('.well-known/mcp.json', json(toServerCard()));
      const url = (loc) => `  <url><loc>https://tgoyal.me${loc}</loc><lastmod>${today}</lastmod></url>\n`;
      emit('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${url('/')}${url('/agents')}</urlset>\n`);
    },
  };
}
