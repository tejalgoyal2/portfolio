// The picture people see when they share the link: node scripts/og/make.mjs
//
// Only type and a pen, nothing off the page and nothing in 3D (Tejal, 2026-12-25). The name is
// cut in two the way the opening does it: ink on paper above the cut, paper on ink below it,
// the halves a hair out of line. Under it the line, and the pencil that's the cursor here has
// just underlined the last word. Set in the page's own faces. It has to work at the size of a
// thumbnail in a chat, so there's one thing to see and one to read.
// After changing it, raise the ?v= in index.html and lib/agent-content.js, or everybody's app
// goes on showing the old one.
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../..', import.meta.url));
const font = (start) => {
  const file = readdirSync(path.join(root, 'src/fonts')).find((f) => f.startsWith(start) && f.endsWith('.woff2'));
  return `data:font/woff2;base64,${readFileSync(path.join(root, 'src/fonts', file)).toString('base64')}`;
};
const out = path.join(root, 'public/og-image.png');
const pencil = readFileSync(path.join(root, 'src/life/icons/pencil.svg'), 'utf8');

const red = '#c50d1b';
const slide = 7; // px, each half
const half = (which) => `<div class="half ${which}"><p class="name">Tejal Goyal</p></div>`;
const html = `<!DOCTYPE html><meta charset="utf-8"><style>
@font-face{font-family:Plate;src:url(${font('fraunces-nameplate')});font-weight:100 900}
@font-face{font-family:Impact2;src:url(${font('anton')})}
@font-face{font-family:Data;src:url(${font('jetbrains')});font-weight:100 800}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#f5f0e6}
.half{position:absolute;inset:0;overflow:hidden}
.top{background:#f5f0e6;color:#1e1712;clip-path:polygon(0 0,100% 0,100% 191px,0 281px)}
.low{background:#1e1712;color:#f5f0e6;clip-path:polygon(0 281px,100% 191px,100% 100%,0 100%)}
.name{position:absolute;left:0;right:0;top:149px;text-align:center;white-space:nowrap;font:860 172px/1 Plate;font-variation-settings:"opsz" 144,"wght" 860,"SOFT" 0,"WONK" 0;letter-spacing:-.025em;text-transform:uppercase}
.top .name{transform:translate(${-slide}px,${(slide * 0.075).toFixed(2)}px)}
.low .name{transform:translate(${slide}px,${(-slide * 0.075).toFixed(2)}px)}
.what,.at{position:absolute;top:58px;font:700 25px/1 Data;color:#1e1712}
.what{left:58px;letter-spacing:.2em;text-transform:uppercase}
.at{right:58px;letter-spacing:.06em;color:${red}}
.line{position:absolute;left:56px;bottom:60px;font:400 112px/1.02 Impact2;letter-spacing:.005em;text-transform:uppercase;color:#f5f0e6;white-space:nowrap}
.line b{position:relative;font-weight:400}
.under{position:absolute;left:-2%;top:93%;width:107%;height:auto;overflow:visible;fill:none;stroke:#e3202c;stroke-width:6.5;stroke-linecap:round}
.pencil{position:absolute;left:880px;bottom:11px;width:176px;height:176px;color:#f5f0e6}
.pencil svg{display:block;width:100%;height:100%;stroke-width:1.5}
</style><body>${half('top')}${half('low')}
<p class="what">Software and AI engineer</p><p class="at">tgoyal.me</p>
<p class="line">Building software<br>that feels <b>obvious<svg class="under" viewBox="0 0 260 22"><path d="M4 13C52 6 118 4 178 7C214 9 240 11 256 9"/></svg></b></p>
<span class="pencil">${pencil}</span></body>`;
const b = await chromium.launch({ channel: 'chrome' });
const card = await b.newPage({ viewport: { width: 1200, height: 630 } });
await card.setContent(html);
await card.evaluate(() => document.fonts.ready);
await card.waitForTimeout(300);
writeFileSync(out, await card.screenshot());
await b.close();
console.log(out);
