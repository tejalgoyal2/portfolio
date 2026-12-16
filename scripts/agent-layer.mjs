// The layer made for machines, built from src/data/* on every deploy (build only; the dev
// server and the page itself are untouched). lib/agent-content.js makes all of it:
//   agents.html          /agents, the agents' edition: everything on one plain page
//   agents.md            the same in markdown (and at /index.md, where some agents look)
//   llms.txt             the short index (llmstxt.org); llms-full.txt has every write-up
//   resume.json          jsonresume.org
//   .well-known/mcp.json where to find the MCP server
//   sitemap.xml          with a real lastmod
//   index.html           the whole page as plain semantic HTML inside #root, for whoever reads
//                        it without running scripts, and schema.org JSON-LD at the end
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import { toAgentsHtml, toAgentsMarkdown, toLlmsTxt, toMarkdown, toStaticHtml, toJsonLd, toResume, toServerCard, jsonLdScript } from '../lib/agent-content.js';

const root = fileURLToPath(new URL('..', import.meta.url));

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
    generateBundle() {
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source });
      const json = (x) => `${JSON.stringify(x, null, 2)}\n`;
      emit('agents.html', toAgentsHtml(model, today));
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
