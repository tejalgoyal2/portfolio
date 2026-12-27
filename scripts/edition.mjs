// Stamps the built page with its edition, a hash of the files it's made of, and leaves the same
// stamp in edition.json, so a page that's open somewhere can tell it's an old one
// (src/life/fresh.js). Every file's name has its own hash in it, so any change shows here.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export default function edition() {
  let out = 'dist';
  return {
    name: 'edition',
    apply: 'build',
    enforce: 'post',
    configResolved: (c) => void (out = resolve(c.root, c.build.outDir)),
    closeBundle: {
      order: 'post',
      sequential: true,
      async handler() {
        const page = join(out, 'index.html');
        const html = await readFile(page, 'utf8');
        const id = createHash('sha256').update(html.match(/\/assets\/[^"']+/g).join()).digest('hex').slice(0, 12);
        await writeFile(page, html.replace('content="%EDITION%"', `content="${id}"`));
        await writeFile(join(out, 'edition.json'), JSON.stringify({ edition: id }));
      },
    },
  };
}
