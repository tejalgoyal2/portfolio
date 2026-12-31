// The picture people see when they share the link: node scripts/og/make.mjs
//
// Only type, nothing off the page and nothing in 3D (Tejal, 2026-12-25), and only who, what and
// where: my name, what I do, and the address. No headline, and nothing saying it's a website (2026-12-30).
// The name steps down along a cut from corner to corner, the way the opening does it: ink on
// paper above it, paper on ink below, the halves a hair out of line. It has to work at the size
// of a thumbnail in a chat, so the name's as big as it goes and there's nothing else to look at.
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
const SHARP = 2; // laid out at 1200 by 630 and drawn at twice that: LinkedIn makes its own copies of it, and shows them on screens with two dots to a pixel, where 1200 across was a blur (2026-12-30)

const [paper, ink, red] = ['#f5f0e6', '#1e1712', '#ff5a52'];
const [LEFT, RIGHT] = [408, 212]; // px down each side, where the cut starts and ends
const slide = 10; // px, each half, along it
const tilt = (LEFT - RIGHT) / 1200;
const half = (which) => `<div class="half ${which}"><p class="name"><span>Tejal</span><span>Goyal</span></p></div>`;
const html = `<!DOCTYPE html><meta charset="utf-8"><style>
@font-face{font-family:Plate;src:url(${font('fraunces-nameplate')});font-weight:100 900}
@font-face{font-family:Data;src:url(${font('jetbrains')});font-weight:100 800}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:${paper}}
.half{position:absolute;inset:0;overflow:hidden}
.top{background:${paper};color:${ink};clip-path:polygon(0 0,100% 0,100% ${RIGHT}px,0 ${LEFT}px)}
.low{background:${ink};color:${paper};clip-path:polygon(0 ${LEFT}px,100% ${RIGHT}px,100% 100%,0 100%)}
.name{position:absolute;inset:4px 40px auto 44px;font:860 300px/1 Plate;font-variation-settings:"opsz" 144,"wght" 860,"SOFT" 0,"WONK" 0;letter-spacing:-.025em;text-transform:uppercase}
.name span{position:absolute;top:0;left:0;white-space:nowrap}
.name span+span{top:262px;left:auto;right:0}
.top .name{transform:translate(${-slide}px,${(slide * tilt).toFixed(2)}px)}
.low .name{transform:translate(${slide}px,${(-slide * tilt).toFixed(2)}px)}
.small{position:absolute;font:700 26px/1.35 Data;letter-spacing:.1em;text-transform:uppercase}
.what{right:52px;top:46px;text-align:right;color:${ink}}
.at{left:52px;bottom:44px;font-size:35px;line-height:1;letter-spacing:.01em;text-transform:none;color:${red}}
</style><body>${half('top')}${half('low')}
<p class="small what">Software<br>and AI<br>engineer</p>
<p class="small at">tgoyal.me</p></body>`;
const b = await chromium.launch({ channel: 'chrome' });
const card = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: SHARP });
await card.setContent(html);
await card.evaluate(() => document.fonts.ready);
await card.waitForTimeout(300);
writeFileSync(out, await card.screenshot());
await b.close();
console.log(out);
