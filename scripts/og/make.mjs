// The picture people see when they share the link: node scripts/og/make.mjs [site]
// (site: a running copy of the page, for the cube; http://localhost:4173 by default.)
//
// The name, cut in two, the way the opening does it: above the cut it's ink on paper, below it
// it's paper on ink, and the halves have slid apart along the line. Set in the page's own faces,
// with the page's own cube. After changing it, raise the ?v= in index.html and
// lib/agent-content.js, or everybody's app goes on showing the old one.
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../..', import.meta.url));
const site = process.argv[2] || 'http://localhost:4173';
const font = (start) => {
  const file = readdirSync(path.join(root, 'src/fonts')).find((f) => f.startsWith(start) && f.endsWith('.woff2'));
  return `data:font/woff2;base64,${readFileSync(path.join(root, 'src/fonts', file)).toString('base64')}`;
};
const b = await chromium.launch({ channel: 'chrome' });

// the cube, off the page itself, three times the size it's needed at
const page = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 3, reducedMotion: 'reduce' });
await page.addInitScript(() => sessionStorage.setItem('press-loaded', '1'));
await page.goto(site);
await page.waitForFunction(() => window.__cube && document.querySelector('.stage-canvas.is-ready'));
await page.evaluate(() => {
  for (const e of document.body.querySelectorAll('*')) if (!e.closest('.stage-canvas') && !e.querySelector('.stage-canvas') && !e.contains(document.querySelector('.stage-canvas'))) e.style.visibility = 'hidden';
  document.documentElement.style.background = document.body.style.background = 'transparent';
});
await page.waitForTimeout(900);
const box = await page.locator('.stage-canvas').boundingBox();
const cube = (await page.screenshot({ clip: box, omitBackground: true })).toString('base64');

const half = (which) => `<div class="half ${which}"><p class="name">Tejal Goyal</p></div>`;
const html = `<!DOCTYPE html><meta charset="utf-8"><style>
@font-face{font-family:Plate;src:url(${font('fraunces-nameplate')});font-weight:100 900}
@font-face{font-family:Impact2;src:url(${font('anton')})}
@font-face{font-family:Read;src:url(${font('newsreader-')});font-weight:200 800}
@font-face{font-family:Data;src:url(${font('jetbrains')});font-weight:100 800}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#f5f0e6}
.half{position:absolute;inset:0;overflow:hidden}
.top{background:#f5f0e6;color:#1e1712;clip-path:polygon(0 0,100% 0,100% 191px,0 281px)}
.low{background:#1e1712;color:#f5f0e6;clip-path:polygon(0 281px,100% 191px,100% 100%,0 100%)}
.name{position:absolute;left:0;right:0;top:145px;text-align:center;white-space:nowrap;font:860 178px/1 Plate;font-variation-settings:"opsz" 144,"wght" 860,"SOFT" 0,"WONK" 0;letter-spacing:-.025em;text-transform:uppercase}
.top .name{transform:translate(17px,-1.3px)}
.low .name{transform:translate(-17px,1.3px)}
.cut{position:absolute;left:-20px;top:229px;width:1240px;height:14px;transform:rotate(-4.29deg);background:linear-gradient(90deg,#c50d1b00,#c50d1b 6%,#c50d1b);clip-path:polygon(0 50%,100% 0,100% 100%)}
.cut i{position:absolute;inset:4px 0 4px 38%;background:linear-gradient(90deg,#ffc61c00,#ffc61c 40%,#fff6dc);clip-path:polygon(0 50%,100% 0,100% 100%)}
.what{position:absolute;left:58px;top:58px;font:700 25px/1 Data;letter-spacing:.2em;text-transform:uppercase;color:#1e1712}
.at{position:absolute;right:58px;top:58px;font:700 25px/1 Data;letter-spacing:.06em;color:#c50d1b}
.line{position:absolute;left:56px;bottom:54px;font:400 92px/1.03 Impact2;letter-spacing:.005em;text-transform:uppercase;color:#f5f0e6}
.cube{position:absolute;right:18px;bottom:-26px;width:392px;height:392px;transform:rotate(-4deg)}
</style><body>${half('top')}${half('low')}<div class="cut"><i></i></div>
<p class="what">Software and AI engineer</p><p class="at">tgoyal.me</p>
<p class="line">Building software<br>that feels obvious</p>
<img class="cube" src="data:image/png;base64,${cube}"></body>`;
const card = await b.newPage({ viewport: { width: 1200, height: 630 } });
await card.setContent(html);
await card.evaluate(() => document.fonts.ready);
await card.waitForTimeout(300);
writeFileSync(path.join(root, 'public/og-image.png'), await card.screenshot());
await b.close();
console.log('public/og-image.png');
