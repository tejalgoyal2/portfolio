// The whole page in a real browser: it loads clean, the name is never off the
// screen while the press hands it to the masthead (and never clipped after),
// the pen is the only cursor, the profile reads as a feature, the tiles turn
// over from anywhere but a link, the stamp sheet says plainly what happened
// to your stamp, the things to find tick off, and reduced motion leaves
// everything readable. The gratitude API and Turnstile are stubbed, so
// nothing here touches Cloudflare.
import { STORY } from '../../src/data/lines.js';
import { test, expect } from '@playwright/test';
import { CERTIFICATES } from '../../src/data/certificates.js';
import { AT, FPS } from '../../src/opening/film.js';

const STAMPS = ['coffee', 'the sea', 'rain', 'friends'].map((word, i) => ({ word, x: 0.2 + i * 0.18, y: 0.3 + (i % 2) * 0.3 }));

async function open(page, { fresh = false, post } = {}) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route('**/api/gratitude', (r) =>
    r.request().method() === 'GET'
      ? r.fulfill({ json: { open: true, stamps: STAMPS } })
      : r.fulfill(post || { json: { word: 'naps', printed: true } })
  );
  await page.route('**/turnstile/v0/api.js*', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile={render(el,o){this.ask=()=>setTimeout(()=>o.callback("tok"),30);this.ask();return "w"},reset(){this.ask()}}' })
  );
  await page.route('**/api/bide', (r) => r.fulfill({ json: { days: 49 } }));
  // the projects' own sites are never visited from here
  await page.route(/https:\/\/(?!localhost)[^/]*tgoyal\.me\/.*/, (r) => r.abort());
  if (!fresh) await page.addInitScript(() => sessionStorage.setItem('press-loaded', '1'));
  await page.goto('/');
  await page.waitForTimeout(1500);
  return errors;
}
const scrollTo = (page, sel, off = -120) =>
  page.evaluate(
    ([s, o]) => {
      const y = document.querySelector(s).getBoundingClientRect().top + scrollY + o;
      window.__lenis ? window.__lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y);
    },
    [sel, off]
  );

test('loads clean: no errors, no sideways scroll, every section present', async ({ page }) => {
  const errors = await open(page, { fresh: true });
  await page.waitForTimeout(3500); // the loader runs its course
  for (const s of ['hero', 'about', 'skills', 'projects', 'experience', 'writing', 'contact']) {
    await expect(page.locator(`[data-section="${s}"]`)).toHaveCount(1);
  }
  // nothing wider than the page (with the scrollbar's room kept, it can be a little narrower)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await expect(page.locator('.mast-deck')).toBeVisible();
  await expect(page.locator('.loader-edition')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the press: a scroll during the opening skips ahead, and the page waits for the name to land', async ({ page }) => {
  const errors = await open(page, { fresh: true });
  await page.mouse.move(700, 400);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 600);
  await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 6000 });
  expect(await page.evaluate(() => scrollY)).toBeLessThan(5);
  await expect(page.locator('.mast-plate')).toBeVisible();
  // and once it's home, the page scrolls as normal
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 500);
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(300);
  expect(errors).toEqual([]);
});

test('projects: each tile is dog-eared at the top right; pitwall turns over line by line', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.tile--lead', -80);
  const lead = page.locator('.tile--lead');
  const [t, ear] = await Promise.all([lead.boundingBox(), lead.locator('.tile-ear').boundingBox()]);
  expect(Math.abs(ear.x + ear.width - (t.x + t.width))).toBeLessThan(4);
  expect(Math.abs(ear.y - t.y)).toBeLessThan(4);
  await expect(page.locator('.tile-peek')).toHaveCount(0);
  const pit = page.locator('.tile[data-name="pitwall"]');
  await scrollTo(page, '.tile[data-name="pitwall"]', -200);
  await pit.click({ position: { x: 60, y: 60 } });
  await expect(pit.locator('.tile-scale--x').first()).toBeAttached();
  await expect(pit.locator('.tile-scale')).toHaveCount(0, { timeout: 3000 });
  await expect(pit).toHaveClass(/is-back/);
  await expect(pit.locator('.tile-flip:focus')).toHaveCount(0);
});

test('the front page sets itself in order: nothing shows before its turn, and the name leads', async ({ page }) => {
  // every frame: how much of each piece can be seen, once the sheet over the page has gone
  await page.addInitScript(() => {
    const pieces = { name: '.mast-plate .np-sort', head: '.running-head', headline: '.mast-headline', deck: '.mast-deck', cube: '.stage-canvas', foot: '.mast-cue' };
    window.__shown = {};
    const seen = (el) => {
      let o = 1;
      for (let n = el; n; n = n.parentElement) o *= +getComputedStyle(n).opacity;
      return o;
    };
    const look = (t) => {
      const paper = document.querySelector('.loader-paper');
      if (!paper || +getComputedStyle(paper).opacity < 0.5)
        for (const [name, sel] of Object.entries(pieces)) {
          const el = document.querySelector(sel);
          if (el && !(name in window.__shown) && getComputedStyle(el).visibility !== 'hidden' && seen(el) > 0.1) window.__shown[name] = t;
        }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await open(page, { fresh: true });
  // whatever the cursor's up to meanwhile, and right where the headline's going to be
  for (let i = 0; i < 40; i++) {
    await page.mouse.move(200 + ((i * 37) % 500), 330 + ((i * 23) % 260));
    await page.waitForTimeout(50);
  }
  await page.waitForFunction(() => 'cube' in window.__shown && 'foot' in window.__shown, null, { timeout: 16000 });
  const at = await page.evaluate(() => window.__shown);
  // the menu comes in as the last of the name settles; everything under it comes after that, top to bottom
  for (const [a, b] of [['head', 'headline'], ['name', 'headline'], ['headline', 'deck'], ['name', 'deck'], ['deck', 'cube'], ['deck', 'foot']]) expect(at[a], `${a} before ${b}`).toBeLessThan(at[b]);
});

test('the press: a clean first paint, and the name on screen in every frame of the hand-off', async ({ page }) => {
  // every frame from the first: is the name showing, either the loader's copy or the masthead's own?
  await page.addInitScript(() => {
    window.__frames = [];
    const look = () => {
      const plate = document.querySelector('.loader-plate');
      const paper = document.querySelector('.loader-paper');
      const html = document.documentElement;
      if (plate || window.__frames.length) {
        const cs = plate && getComputedStyle(plate);
        const inked = !!cs && cs.clipPath !== 'none' && !/100%/.test(cs.clipPath);
        // while the opening has the name, it's drawn there
        const lifted = !!plate?.querySelector('.np-sort[style*="opacity: 0"]');
        const pieces = [...document.querySelectorAll('.cut-stage canvas')].some((c) => getComputedStyle(c).visibility === 'visible');
        const copy = !!plate && inked && Number(cs.opacity) > 0.5 && (!lifted || pieces);
        const paperUp = !!paper && Number(getComputedStyle(paper).opacity) > 0.05;
        const real = !html.classList.contains('np-handoff') && !paperUp;
        window.__frames.push({ t: performance.now(), clip: cs?.clipPath || null, inked, copy, real, gone: !plate });
      }
      if (window.__frames.length < 1500) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const errors = await open(page, { fresh: true });
  await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 12000 });
  await page.waitForTimeout(300);
  const frames = await page.evaluate(() => window.__frames);
  expect(frames.length).toBeGreaterThan(30);
  // the very first paint is a blank sheet: the plate is hidden until the roller inks it
  expect(frames[0].clip).toMatch(/100%/);
  // once the name is inked, it never leaves the screen — not for a single frame
  const from = frames.findIndex((f) => f.inked);
  expect(from).toBeGreaterThanOrEqual(0);
  const bare = frames.slice(from).filter((f) => !f.copy && !f.real);
  expect(bare).toEqual([]);
  expect(frames.at(-1).gone).toBe(true);
  expect(errors).toEqual([]);
});

test('the nameplate: nothing ever clips its letters, even as they lift on the way down', async ({ page }) => {
  await open(page);
  for (const y of [0, 160, 360]) {
    await page.evaluate((v) => window.__lenis.scrollTo(v, { immediate: true }), y);
    await page.waitForTimeout(600);
    const clipped = await page.evaluate(() => {
      const out = [];
      for (let el = document.querySelector('.mast-plate .np-sort:last-child'); el && el !== document.body; el = el.parentElement) {
        const cs = getComputedStyle(el);
        if (cs.clipPath !== 'none') out.push(`${el.className}: ${cs.clipPath}`);
        if (!/visible/.test(cs.overflow)) out.push(`${el.className}: overflow ${cs.overflow}`);
      }
      const L = document.querySelector('.mast-plate .np-sort:last-child').getBoundingClientRect();
      if (L.right > innerWidth) out.push('past the edge');
      return out;
    });
    expect(clipped, `at ${y}px`).toEqual([]);
  }
});

test('there’s a cursor through the whole opening, and it’s over everything', async ({ page }) => {
  await page.goto('/');
  await page.mouse.move(300, 300);
  await expect(page.locator('.press-pen svg')).toBeAttached();
  for (let i = 0; i < 12; i++) {
    await page.mouse.move(300 + i * 20, 300 + i * 8);
    // never neither: the pen where the pointer is, or your own
    const [hidden, on, top] = await page.evaluate(() => {
      const pen = document.querySelector('.press-pen');
      const z = (e) => +getComputedStyle(e).zIndex || 0;
      return [document.documentElement.classList.contains('cursor-hidden'), pen.classList.contains('is-on'), [...document.querySelectorAll('.press-loader, .cut-stage, .opening-sound')].every((e) => z(e) < z(pen))];
    });
    expect([hidden === on, top]).toEqual([true, true]);
    await page.waitForTimeout(120);
  }
});

test('the pen is the only cursor once it’s there, over links and inputs too', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit headless reports pointer: none');
  const errors = await open(page);
  await page.mouse.move(400, 400);
  expect(await page.evaluate(() => document.documentElement.classList.contains('cursor-hidden'))).toBe(true);
  for (const sel of ['a', 'button', 'input', '.tile', '.tile-flip', '.grateful-sheet', '.rh-settings-btn']) {
    const cursor = await page.evaluate((s) => getComputedStyle(document.querySelector(s)).cursor, sel);
    expect(cursor, sel).toMatch(/none|url\(/);
  }
  // clicking never brings the OS cursor back
  await page.mouse.click(700, 500);
  expect(await page.evaluate(() => document.documentElement.classList.contains('cursor-hidden'))).toBe(true);
  expect(errors).toEqual([]);
});

test('profile: a paragraph, what I like, education, three questions with a figure each, the Weekend Edition', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.about-grid');
  const about = page.locator('.about');
  await expect(about.locator('.about-standfirst')).toHaveText(STORY);
  await expect(about.locator('.about-col--story .about-aside')).toContainText('math & quantum physics');
  await expect(about.locator('.asked-a b')).toHaveText(['bide', 'Vancouver', 'pitwall', 'dime']);
  await expect(about.locator('.asked-one .fig')).toHaveCount(3);
  await expect(about.locator('.asked-a').first()).toContainText(/\d+ days in a row/);
  await expect(about.locator('.asked-q').nth(1)).toHaveText('Can you out-think an AI at 378 km/h*?');
  // the figure, the question and the answer are the way there. The paper round them isn't
  const goes = await about.locator('.asked-one').first().evaluate((el) => {
    const at = (x, y) => document.elementFromPoint(x, y)?.closest('a')?.href ?? null;
    const box = (q) => { const r = document.createRange(); r.selectNodeContents(el.querySelector(q)); return [...r.getClientRects()].filter((b) => b.width > 20)[0]; };
    el.scrollIntoView({ block: 'center' });
    const [all, fig, q, a, van] = [el.getBoundingClientRect(), el.querySelector('svg').getBoundingClientRect(), box('.asked-q a'), box('.asked-a a'), box('.asked-a a + a')];
    const mid = (b) => at(b.left + b.width / 2, b.top + b.height / 2);
    return [mid(fig), mid(q), mid(a), mid(van), at(all.left + 20, fig.bottom + (q.top - fig.bottom) / 2), at(all.left + 20, all.bottom + 6)];
  });
  expect(goes).toEqual(['https://bide.tgoyal.me/', 'https://bide.tgoyal.me/', 'https://bide.tgoyal.me/', 'https://bide-vancouver.tgoyal.me/', null, null]);
  // pointed at, a figure runs, and when you leave it finishes what it was doing
  const bus = about.locator('.asked-one').first();
  await bus.scrollIntoViewIfNeeded();
  await bus.hover();
  await expect(bus).toHaveClass(/is-running/);
  await page.mouse.move(5, 5);
  await expect(bus).not.toHaveClass(/is-running/, { timeout: 9000 });
  await expect(about.locator('.about-degree')).toContainText([/M\.Eng\. in Applied Data Science.*University of Victoria.*8\.82\/9\.0/, /B\.Eng\. in Electronics.*Thapar.*Top 1%/]);
  await expect(about.locator('.about-pq, .about-dial, .about-margin')).toHaveCount(0);
  await expect(about.locator('.weekend-desk')).toHaveCount(4);
  // a corner at each edge of the box
  const edge = (q) => about.locator(q).last().evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right; });
  expect(Math.abs((await edge('.weekend-meta')) - (await about.locator('.weekend-mast').evaluate((e) => e.getBoundingClientRect().right)))).toBeLessThan(4);
  await expect(about).not.toContainText(/2002|published paper|winter on a security desk/);
});

test('projects: a tile turns over from anywhere on it, in a wave of scales, and back', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.cf-front .tile:nth-child(4)');
  const tile = page.locator('.tile').nth(3);
  await expect(tile.locator('.tile-why')).toContainText('$16 sandwich');
  await expect(tile).toHaveCSS('user-select', 'none');
  // somewhere on the story itself, not the button
  const box = await tile.boundingBox();
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.35);
  await expect(tile).toHaveClass(/is-back/);
  await expect(tile.locator('.tile-scale').first()).toBeAttached();
  await page.waitForTimeout(1400);
  // the scales are gone once it's turned, and the full file is up; a click leaves focus be
  await expect(tile.locator('.tile-morph, .tile-clip')).toHaveCount(0);
  await expect(tile.locator('.tile-back')).toHaveClass(/is-up/);
  await expect(tile.locator('.tile-back .tile-long')).toBeVisible();
  await expect(tile.locator('.tile-back .tile-flip')).not.toBeFocused();
  // from the keyboard, back to the front, and focus follows to the front's button
  await tile.locator('.tile-back .tile-flip').focus();
  await page.keyboard.press('Enter');
  await expect(tile.locator('.tile-front .tile-flip')).toBeFocused();
  await expect(tile).not.toHaveClass(/is-back/);
  await page.waitForTimeout(1400);
  await expect(tile.locator('.tile-front')).toHaveClass(/is-up/);
});

test('projects: a link on a tile opens the project and leaves the tile as it is', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.cf-front .tile:nth-child(4)');
  const tile = page.locator('.tile').nth(3);
  const [popup] = await Promise.all([page.waitForEvent('popup'), tile.locator('.tile-front .story-link').first().click()]);
  expect(popup.url()).toContain('dime.tgoyal.me');
  await popup.close();
  await expect(tile).not.toHaveClass(/is-back/);
  await expect(page.locator('.tile-morph')).toHaveCount(0);
});

test('projects: stamps say LIVE, or one word for what a thing is', async ({ page }) => {
  await open(page);
  const labels = await page.locator('.projects .press-stamp').allTextContents();
  expect(labels.length).toBeGreaterThanOrEqual(4);
  expect(labels.map((l) => l.trim())).not.toContain('REPO');
  for (const l of labels) expect(l.trim()).toMatch(/^[A-Z]+$/);
  await expect(page.locator('.tile[data-name="pitwall"] .press-stamp').first()).toHaveText('LIVE');
});

test('things to find tick themselves off', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.about-grid', 300);
  await page.waitForTimeout(400);
  // a click on bare paper makes a wave
  await page.mouse.click(1380, 600);
  await page.getByRole('button', { name: 'Page settings' }).click();
  await expect(page.locator('.rh-finds li.is-found')).toContainText(['Make a wave on the paper']);
  // and picking another pen counts as changing the cursor (pens are offered to a mouse only)
  const picks = page.locator('.rh-pen-pick');
  if (await picks.count()) {
    await picks.nth(2).click();
    await expect(page.locator('.rh-finds li.is-found')).toHaveCount(2);
    await expect(page.locator('.rh-finds li.is-found')).toContainText(['Swap your pen']);
  }
});

test('page settings over the cube: clicks stay with the settings', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(1500); // the cube arrives after the first paint
  await page.getByRole('button', { name: 'Page settings' }).click();
  const panel = page.locator('.rh-panel');
  await expect(panel).toBeVisible();
  // a bare spot of the panel that has the cube's slot under it
  const spot = await page.evaluate(() => {
    const p = document.querySelector('.rh-panel').getBoundingClientRect();
    const c = document.querySelector('[data-cube-home="hero"]').getBoundingClientRect();
    for (let y = Math.max(p.top, c.top) + 4; y < Math.min(p.bottom, c.bottom) - 4; y += 6)
      for (let x = Math.max(p.left, c.left) + 4; x < Math.min(p.right, c.right) - 4; x += 6) {
        const el = document.elementFromPoint(x, y);
        if (el && el.closest('.rh-panel') && !el.closest('button, input, label, a')) return { x, y };
      }
    return null;
  });
  test.skip(!spot, 'the panel does not sit over the cube at this size');
  await page.mouse.click(spot.x, spot.y);
  await page.waitForTimeout(700);
  const finds = await page.evaluate(() => localStorage.getItem('press-finds') || '');
  expect(finds).not.toContain('twist');
  await expect(panel).toBeVisible();
});

test('stamp sheet: stamps are visible, and yours lands where you click', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.grateful', -200);
  await page.waitForTimeout(800);
  const first = page.locator('.gstamp').first();
  await expect(first).toBeVisible();
  const box = await first.boundingBox();
  expect(box.width).toBeGreaterThan(20);
  expect(Number(await first.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0.5);
  await page.locator('.grateful-input').fill('naps');
  // it's shown on the sheet, in outline, till the pointer's there to say where
  await expect(page.locator('.gstamp-hint')).toContainText('naps');
  await expect(page.locator('.grateful-how')).toContainText('click the sheet');
  const sheet = await page.locator('.grateful-sheet').boundingBox();
  await page.mouse.click(sheet.x + sheet.width * 0.7, sheet.y + sheet.height * 0.5);
  const mine = page.locator('.gstamp.is-mine');
  await expect(mine).toBeVisible();
  const at = await mine.boundingBox();
  expect(Math.abs(at.x + at.width / 2 - (sheet.x + sheet.width * 0.7))).toBeLessThan(40);
  await expect(page.locator('.grateful-how')).toContainText('Stamped');
  // and there's room for two more today
  await expect(page.locator('.grateful-how')).toContainText('Two more today');
  await expect(page.locator('.grateful-input')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('press-letter-day'))).toMatch(/:1$/);
});

test('stamp sheet: three a day, then it says so and takes no more', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('press-letter-day', `${new Date().toISOString().slice(0, 10)}:2`));
  await open(page);
  await scrollTo(page, '.grateful', -200);
  await page.waitForTimeout(600);
  await expect(page.locator('.grateful-how')).toContainText('One more today');
  await page.locator('.grateful-input').fill('naps');
  await page.locator('.grateful-input').press('Enter');
  await expect(page.locator('.grateful-how')).toContainText('Stamped');
  // the form steps aside, and there's no getting at it (it keeps its place, so nothing hops)
  await expect(page.locator('.grateful-form')).toHaveClass(/is-resting/);
  await expect(page.locator('.grateful-form')).toHaveAttribute('inert', '');
  await expect(page.locator('.grateful-sheet')).not.toHaveClass(/is-inked/);
});

test('stamp sheet: a press that jams gives the word back, and one more go works', async ({ page }) => {
  await open(page, { post: { status: 503, json: { error: 'try again' } } });
  await scrollTo(page, '.grateful', -200);
  await page.waitForTimeout(600);
  await page.locator('.grateful-input').fill('naps');
  await page.locator('.grateful-input').press('Enter');
  await expect(page.locator('.grateful-how')).toContainText('The press jammed. Try again?');
  await expect(page.locator('.gstamp.is-mine')).toHaveCount(0);
  await expect(page.locator('.grateful-input')).toHaveValue('naps');
  expect(await page.evaluate(() => localStorage.getItem('press-letter-day'))).toBeNull();
  await page.unroute('**/api/gratitude');
  await page.route('**/api/gratitude', (r) => r.fulfill({ json: { word: 'naps', printed: true, left: 2 } }));
  await page.locator('.grateful-input').press('Enter');
  await expect(page.locator('.grateful-how')).toContainText('Stamped');
});

test('stamp sheet: when the network has stamped today, it says so', async ({ page }) => {
  await open(page, { post: { status: 429, json: { error: 'enough today' } } });
  await scrollTo(page, '.grateful', -200);
  await page.waitForTimeout(600);
  await page.locator('.grateful-input').fill('naps');
  await page.locator('.grateful-input').press('Enter');
  await expect(page.locator('.grateful-how')).toContainText('Someone on your network used up today’s three');
  await expect(page.locator('.gstamp.is-mine')).toHaveCount(0);
});

test('stamp sheet: every stamp is inked dark or red enough to read on the paper', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.grateful', -200);
  await page.waitForTimeout(800);
  // each face's ink, through a canvas, so oklch and rgb read the same
  const light = await page.locator('.gstamp-face').evaluateAll((faces) => {
    const ctx = document.createElement('canvas').getContext('2d');
    return faces
      .map((f) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = getComputedStyle(f).color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return { word: f.textContent, lum: 0.2126 * r + 0.7152 * g + 0.0722 * b };
      })
      .filter((x) => x.lum > 170);
  });
  expect(light).toEqual([]);
});

test('the car: pointing at it winks the lights, shows the note and counts as found', async ({ page }) => {
  const errors = await open(page);
  await scrollTo(page, '.contact-road', -500);
  await expect(page.locator('.car-canvas.is-ready')).toHaveCount(1, { timeout: 15000 });
  await page.waitForTimeout(2500); // it drives in
  await page.locator('.car-hit').hover({ force: true });
  await expect(page.locator('.car-note')).toHaveClass(/is-on/);
  expect(await page.evaluate(() => localStorage.getItem('press-finds') || '')).toContain('car');
  // clicked, it spins round once, smoking, and the page under it doesn't ripple
  await page.locator('.car-hit').click({ force: true });
  await expect(page.locator('.car-smoke').first()).toBeAttached();
  expect(await page.locator('.ripples').evaluate((c) => c.width)).toBe(1);
  await expect(page.locator('.car-smoke')).toHaveCount(0, { timeout: 5000 });
  expect(errors).toEqual([]);
});

test('the cars: a tap’s a tap, and the horn stays on for as long as it’s held', async ({ page }) => {
  await page.addInitScript(() => {
    window.horn = { on: 0, off: 0 };
    const { start, stop } = OscillatorNode.prototype;
    OscillatorNode.prototype.start = function (...a) { return (window.horn.on++, start.apply(this, a)); };
    OscillatorNode.prototype.stop = function (...a) { return (window.horn.off++, stop.apply(this, a)); };
  });
  await open(page);
  const van = page.locator('.press-car.is-toy:has(.car-board)');
  await scrollTo(page, '.press-car.is-toy:has(.car-board)', -400);
  await page.waitForTimeout(3000); // (it drives to where the page is)
  const shaking = () => van.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations === Infinity).length);
  const box = await van.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => window.horn)).toEqual({ on: 2, off: 0 }); // still going
  expect(await shaking()).toBeGreaterThan(0);
  await page.mouse.up();
  expect(await page.evaluate(() => window.horn)).toEqual({ on: 2, off: 2 });
  expect(await shaking()).toBe(0);
  // and moving off it lets go too
  await page.mouse.down();
  await page.mouse.move(box.x, box.y - 200);
  expect(await page.evaluate(() => window.horn)).toEqual({ on: 4, off: 4 });
  await page.mouse.up();
});

test('writing: the plane flies the posts in once, lets go, and they crawl on', async ({ page }) => {
  const errors = await open(page);
  // where it is and which way it's pointing, every frame there is of it
  await page.evaluate(() => {
    window.__flight = [];
    const look = () => {
      const tow = document.querySelector('.tow.is-on');
      if (tow) window.__flight.push([performance.now(), new DOMMatrix(getComputedStyle(tow).transform).e, +/rotate\((\S+)/.exec(tow.querySelector('.tow-plane').getAttribute('transform'))[1]]);
      requestAnimationFrame(look);
    };
    look();
  });
  await scrollTo(page, '.opdesk-strip-wrap', -300);
  await expect(page.locator('.tow.is-on')).toHaveCount(1, { timeout: 1500 }); // (already on its way, not waiting for anybody)
  // off the left edge, and the first clipping is on the spread
  await expect(page.locator('.tow.is-on')).toHaveCount(0, { timeout: 8000 });
  const x = await page.locator('.opdesk-card').first().evaluate((c) => c.getBoundingClientRect().left);
  expect(x).toBeLessThan(await page.evaluate(() => innerWidth));
  expect(await page.evaluate(() => sessionStorage.getItem('press-towed'))).toBe('1');
  // one way all along: in fast, slower across the middle, and away. It never stops or turns over
  const flight = await page.evaluate(() => window.__flight);
  expect(flight.every(([t, x], i) => !i || t === flight[i - 1][0] || x < flight[i - 1][1])).toBe(true);
  expect(Math.max(...flight.map(([, , up]) => Math.abs(up)))).toBeLessThan(12);
  expect(flight.at(-1)[0] - flight[0][0]).toBeLessThan(5000);
  const across = (from, to) => { const of = flight.filter(([, x]) => x < from && x > to); return (of[0][1] - of.at(-1)[1]) / (of.at(-1)[0] - of[0][0]); }; // px a ms
  const W = await page.evaluate(() => innerWidth);
  expect(across(W * 0.62 - 180, W * 0.5 - 180)).toBeLessThan(0.5 * across(W * 0.2 - 180, -180));
  // picked up straight after, it moves with the pointer, never a whole set of posts along
  const card = page.locator('.opdesk-card').first();
  const wrap = await page.locator('.opdesk-strip-wrap').boundingBox();
  const before = await card.evaluate((c) => c.getBoundingClientRect().left);
  const y = wrap.y + wrap.height / 2;
  await page.mouse.move(wrap.x + 700, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(wrap.x + 700 - i * 16, y);
  const during = await card.evaluate((c) => c.getBoundingClientRect().left);
  await page.mouse.up();
  expect(Math.abs(during - (before - 160))).toBeLessThan(40);
  expect(errors).toEqual([]);
});

test('nameplate: back from the bottom, every letter keeps the width it was set at', async ({ page }) => {
  await open(page);
  const widths = () => page.locator('.np-sort').evaluateAll((els) => els.map((e) => e.style.width));
  const before = await widths();
  await page.evaluate(() => (window.__lenis ? window.__lenis.scrollTo(document.documentElement.scrollHeight, { immediate: true }) : scrollTo(0, 1e6)));
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: page.viewportSize().width, height: page.viewportSize().height - 1 });
  await page.waitForTimeout(600);
  await page.evaluate(() => (window.__lenis ? window.__lenis.scrollTo(0, { immediate: true }) : scrollTo(0, 0)));
  await page.waitForTimeout(600);
  expect(await widths()).toEqual(before);
});

test('more projects: the best four, one quiet line each in two columns; the rest open, and close again', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.edition', -100);
  await page.waitForTimeout(800);
  const shown = page.locator('.ed-entry:visible');
  await expect(shown).toHaveCount(4);
  expect(await shown.evaluateAll((els) => els.map((e) => e.dataset.name))).toEqual(['void', 'clearance', 'wiki', 'semgrep-try']);
  await expect(page.locator('.edition .press-stamp, .edition button')).toHaveCount(0);
  const lefts = await shown.evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().left)))]);
  expect(lefts.length).toBe(2);
  await page.locator('.cf-also-more').last().click();
  const all = await page.locator('.ed-entry').count();
  expect(all).toBeGreaterThan(4);
  await expect(shown).toHaveCount(all);
  await expect(page.locator('.ed-entry[data-name="claubi"] a.ed-row')).toHaveAttribute('href', 'https://github.com/tejalgoyal2/claubi');
  // closed from the far end, you're back where the list starts
  await page.locator('.cf-also-more').last().scrollIntoViewIfNeeded();
  await page.locator('.cf-also-more').last().click();
  await expect(shown).toHaveCount(4);
  const y = await page.locator('.cf-also').evaluate((e) => e.getBoundingClientRect().top);
  expect(y).toBeGreaterThan(40);
  expect(y).toBeLessThan(800);
});

test('the front page’s headline: builds, then answers the pointer, and is exactly as it was after', async ({ page }) => {
  const errors = await open(page);
  const h = page.locator('.mast-headline');
  await expect(h).toHaveAttribute('aria-label', 'Building software that feels obvious');
  const places = () => h.evaluate((e) => [...e.querySelectorAll('.hl-l')].map((l) => { const r = l.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10)); }));
  await page.mouse.move(1300, 860);
  await expect(h).toHaveClass(/is-coming/, { timeout: 9000 });
  await expect(h).not.toHaveClass(/is-coming|is-waiting/, { timeout: 4000 });
  const [was, said] = [await places(), await h.textContent()];
  // BUILDING goes up where the pointer is, and nowhere else moves
  await h.locator('.hl-build .hl-l').nth(3).hover();
  await expect.poll(async () => (await places())[3][3]).toBeGreaterThan(was[3][3] * 1.15);
  expect((await places()).slice(8)).toEqual(was.slice(8));
  // OBVIOUS slips off register from the side, and is clear from the middle
  const off = () => h.locator('.hl-plate').evaluate((e) => Math.abs(new DOMMatrix(getComputedStyle(e).transform).e));
  const box = await h.locator('.hl-obvious').boundingBox();
  await page.mouse.move(box.x + box.width * 0.96, box.y + box.height / 2);
  await expect.poll(off).toBeGreaterThan(4);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(off).toBeLessThan(1);
  await page.mouse.move(1300, 860);
  await expect(h).not.toHaveClass(/is-live/, { timeout: 6000 });
  expect(await h.textContent()).toBe(said);
  expect(await places()).toEqual(was);
  expect(errors).toEqual([]);
});

const cutting = (page) => page.evaluate(() => [...document.querySelectorAll('.np-sort')].filter((l) => l.style.opacity === '0').length);

// (the film, or Kern where the browser can't play the clip: Playwright's own Chromium can't)
test('the opening: the name is cut on a first visit, and its halves land whole in the masthead', async ({ page }) => {
  const errors = await open(page, { fresh: true });
  await expect(page.locator('.cut-stage')).toBeAttached();
  await expect.poll(() => cutting(page), { intervals: [60] }).toBeGreaterThanOrEqual(10); // the letters are off the page while it has them
  await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 14000 });
  await expect(page.locator('.cut-stage')).toHaveCount(0, { timeout: 5000 });
  expect(await cutting(page)).toBe(0);
  await expect(page.locator('.mast-plate')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the opening: a key skips it, and clicking the name plays it again', async ({ page }) => {
  const errors = await open(page, { fresh: true });
  await expect.poll(() => cutting(page), { intervals: [60] }).toBeGreaterThanOrEqual(10);
  await page.keyboard.press('Escape');
  await expect(page.locator('.cut-stage')).toHaveCount(0);
  await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 4000 });
  await page.locator('.mast-plate').click();
  await expect.poll(() => cutting(page), { intervals: [60], timeout: 9000 }).toBeGreaterThanOrEqual(10);
  await expect(page.locator('.cut-stage')).toHaveCount(0, { timeout: 14000 });
  expect(await cutting(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('the opening: the replay button clears the page for it, and all of it comes back, even when it is cut short', async ({ page }) => {
  const errors = await open(page);
  const shown = () =>
    page.evaluate(() =>
      ['.running-head', '.mast-kickrow', '.mast-deck', '.mast-cue', '.replay'].map((q) => {
        let o = 1;
        for (let n = document.querySelector(q); n; n = n.parentElement) o *= +getComputedStyle(n).opacity;
        return Math.round(o);
      })
    );
  await expect.poll(shown, { timeout: 8000 }).toEqual([1, 1, 1, 1, 1]);
  await page.getByRole('button', { name: 'Replay the opening' }).click();
  // the page itself makes room: no sheet comes down over it
  await expect.poll(shown, { timeout: 9000 }).toEqual([0, 0, 0, 0, 0]);
  await expect(page.locator('.mast-headline')).toHaveClass(/is-waiting/);
  // the cube's off the page altogether, and stays off
  const cube = () => page.evaluate(() => +getComputedStyle(document.querySelector('.stage-canvas')).opacity);
  await expect.poll(cube, { timeout: 3000 }).toBe(0);
  await page.waitForTimeout(1500);
  expect(await cube()).toBe(0);
  // a click right where the name comes home ends it, and doesn't start it over
  await page.mouse.click(700, 220);
  await expect(page.locator('.cut-stage')).toHaveCount(0);
  await expect.poll(shown, { timeout: 6000 }).toEqual([1, 1, 1, 1, 1]);
  await expect(page.locator('.mast-headline')).not.toHaveClass(/is-waiting/);
  await expect(page.locator('.cut-stage')).toHaveCount(0);
  await expect.poll(cube, { timeout: 4000 }).toBeGreaterThan(0.9);
  expect(await cutting(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('the opening: a phone gets it too, set for a tall screen', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = await open(page, { fresh: true });
  await expect(page.locator('.cut-stage')).toBeAttached();
  if (await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"')))
    await expect(page.locator('.cut-stage.reel .reel-skip')).toHaveText('Tap to skip');
  await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 14000 });
  await expect(page.locator('.cut-stage')).toHaveCount(0, { timeout: 5000 });
  expect(await cutting(page)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('the opening: played again, the sword can be heard: the slash, then it going home', async ({ page }) => {
  await page.addInitScript(() => {
    window.heard = [];
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (when, from, len) {
      if (this.buffer.duration > 2 && len > 0.5) window.heard.push({ at: performance.now(), from });
      return start.call(this, when, from, len);
    };
  });
  await open(page);
  test.skip(!(await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"'))), 'this browser gets Kern');
  await page.getByRole('button', { name: 'Replay the opening' }).click();
  await expect.poll(() => page.evaluate(() => window.heard.length), { timeout: 12000 }).toBe(2);
  const [slash, home] = await page.evaluate(() => window.heard);
  expect(slash.from).toBeLessThan(0.2);
  expect(home.from).toBeGreaterThan(1.1);
  const apart = ((AT.scrape - AT.go) / FPS) * 1000; // as far apart as they are in the film
  expect(Math.abs(home.at - slash.at - apart)).toBeLessThan(90);
});

test('the opening: silent the first time, unless it’s asked for; asking doesn’t skip it', async ({ page }) => {
  await page.addInitScript(() => {
    window.heard = [];
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (when, from, len) {
      if (this.buffer.duration > 2 && len > 0.5) window.heard.push(from);
      return start.call(this, when, from, len);
    };
  });
  await page.route('**/api/*', (r) => r.fulfill({ json: { open: true, stamps: [] } }));
  await page.goto('/');
  const sound = page.locator('.opening-sound');
  await expect(sound).toHaveText('Play with sound');
  await sound.click();
  await expect(sound).toHaveText('Mute');
  await expect(page.locator('.press-loader')).toBeAttached();
  test.skip(!(await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"'))), 'this browser gets Kern');
  await expect.poll(() => page.evaluate(() => window.heard.length), { timeout: 12000 }).toBe(2);
  await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 9000 });
  await expect(sound).toHaveCount(0);
});

test('the opening: without the clip, Kern goes on instead', async ({ page }) => {
  await page.route('**/*.mp4', (r) => r.abort());
  await open(page, { fresh: true });
  await expect(page.locator('.cut-stage')).toBeAttached();
  await expect(page.locator('.cut-stage.reel')).toHaveCount(0);
  await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 14000 });
  expect(await cutting(page)).toBe(0);
});

test('the bug: a click beside it only makes it jump; a click on it, and that’s it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no bug on a phone');
  await open(page);
  await page.locator('.cf-bugzone').scrollIntoViewIfNeeded();
  const bug = page.locator('.cf-bug');
  await expect(bug.locator('svg:not(.cf-bug-dash)')).toBeAttached({ timeout: 9000 });
  await expect(bug).not.toHaveClass(/is-squashed/);
  // let it get well onto the paper, then go for it the way a person would: about where it is
  await page.waitForTimeout(1800);
  const middle = () => bug.evaluate((b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  let [x, y] = await middle();
  await page.mouse.click(x + 44, y + 20);
  await expect(bug).not.toHaveClass(/is-squashed/);
  // (it runs: this is somebody quick, going for it over and over)
  await expect(async () => {
    [x, y] = await middle();
    await page.mouse.click(x, y);
    await expect(bug).toHaveClass(/is-squashed/, { timeout: 60 });
  }).toPass({ timeout: 20000, intervals: [120] });
  await expect(page.locator('.cf-bug-stone')).toBeAttached();
  expect(await page.evaluate(() => localStorage.getItem('press-finds'))).toContain('bug');
});

test('the cursor button is a word until it’s pointed at, then it’s your cursor, never both', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no cursor to change');
  await open(page);
  const b = page.locator('.rh-pen');
  await expect(b.locator('.rh-pen-icon svg')).toBeAttached({ timeout: 9000 });
  const shown = () => b.evaluate((e) => [getComputedStyle(e.querySelector('.rh-pen-word span')).opacity, getComputedStyle(e.querySelector('.rh-pen-icon')).opacity].join());
  expect(await shown()).toBe('1,0');
  await b.hover();
  await expect.poll(shown).toBe('0,1');
  await page.mouse.move(700, 600);
  await expect.poll(shown).toBe('1,0');
});

test('the cursor button in the menu changes the cursor, and says nothing until it’s clicked', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no cursor to change');
  await open(page);
  const b = page.locator('.rh-pen');
  await expect(b).toHaveAccessibleName('Change the cursor (now: Pencil)');
  await b.click();
  await expect(b).toHaveAccessibleName('Change the cursor (now: Fountain pen)');
  await expect(page.locator('[class*=bubble]')).toHaveCount(0);
});

test('nothing pops up on its own: no notes, no hints, no bubbles, all the way down', async ({ page }) => {
  await open(page, { fresh: true });
  await page.evaluate(() => {
    window.__pop = [];
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => /bubble|cube-note|cube-say|hint/.test(n.className || '') && window.__pop.push(n.className)))).observe(document.body, { childList: true, subtree: true });
  });
  await page.waitForTimeout(5000);
  for (let i = 0; i < 14; i++) {
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(180);
  }
  expect(await page.evaluate(() => window.__pop)).toEqual([]);
});

test('skills: pointing at one says what it was used for, in the line that was already there', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.skills', -60);
  await expect(page.locator('.skills.skills-await')).toHaveCount(0, { timeout: 9000 });
  // where the grid sits on the page, wherever the page is scrolled to
  const top = () => page.evaluate(() => document.querySelector('.skill-index').getBoundingClientRect().top - document.querySelector('.skills').getBoundingClientRect().top);
  const before = await top();
  await page.locator('[data-skill="Kubernetes"]').hover();
  // what's in the two windows is its name and what it did
  const inWindow = () =>
    page.locator('.reel-window').evaluateAll((ws) => ws.map((w) => { const b = w.getBoundingClientRect(); return [...w.querySelectorAll('li')].filter((l) => { const r = l.getBoundingClientRect(); return Math.abs(r.top - b.top) < 2; }).map((l) => l.textContent).join(); }));
  await expect.poll(inWindow, { timeout: 4000 }).toEqual(['Kubernetes', expect.stringContaining('16 workers')]);
  expect(Math.abs((await top()) - before)).toBeLessThan(1);
});

test('skills: scrolled past in a hurry they wait; stop there and they come in, and again the next time', async ({ page }) => {
  await open(page);
  const landed = () => page.locator('.skill.is-landed').count();
  const all = await page.locator('.skill').count();
  // there's nothing of one to see before its icon's there, not even faintly
  expect(await page.locator('.skill').evaluateAll((ss) => [...new Set(ss.map((s) => getComputedStyle(s).opacity))])).toEqual(['0']);
  // straight past, without stopping
  await page.evaluate(() => {
    const to = document.querySelector('.projects').offsetTop;
    window.__lenis.scrollTo(to, { duration: 0.7, easing: (t) => t });
  });
  await page.waitForTimeout(1500);
  expect(await landed()).toBe(0); // (well out of sight, they're put away for when somebody's back)
  await scrollTo(page, '.skills', -60);
  await expect.poll(landed, { timeout: 12000 }).toBe(all);
  // well away, and back: they're put away, and come in once more
  await page.evaluate(() => window.__lenis.scrollTo(0, { immediate: true }));
  await expect.poll(landed).toBe(0);
  await scrollTo(page, '.skills', -60);
  await expect.poll(landed, { timeout: 9000 }).toBe(all);
  // left alone, one rolls over by itself; once a few have been tried, none does
  await page.mouse.move(5, 5);
  await expect(page.locator('.skill.is-icon')).toHaveCount(1, { timeout: 8000 });
  for (const s of ['Python', 'Go', 'Rust']) await page.locator(`[data-skill="${s}"]`).hover();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(1600);
  await page.evaluate(() => { window.__rolled = 0; new MutationObserver((ms) => ms.forEach((m) => m.target.classList.contains('is-icon') && window.__rolled++)).observe(document.querySelector('.skill-index'), { subtree: true, attributes: true, attributeFilter: ['class'] }); });
  await page.waitForTimeout(4500);
  expect(await page.evaluate(() => window.__rolled)).toBe(0);
});

const cube = (page) => page.evaluate(() => ({ left: window.__cube.left, solved: window.__cube.solved }));

test('the cube: scrolling down solves it, up does nothing, and it can be shuffled again', async ({ page }) => {
  const errors = await open(page);
  await page.waitForFunction(() => window.__cube, null, { timeout: 9000 });
  const start = await cube(page);
  expect(start.solved).toBe(false);
  const go = async (dy, n) => {
    for (let i = 0; i < n; i++) {
      await page.mouse.wheel(0, dy);
      await page.waitForTimeout(30);
    }
    // until it's played whatever that let out
    let was = -1;
    await expect.poll(async () => { const { left } = await cube(page); const same = left === was; was = left; return same; }, { intervals: [900], timeout: 20000 }).toBe(true);
  };
  await page.mouse.move(700, 500);
  await go(500, 5);
  const down = await cube(page);
  expect(down.left).toBeLessThan(start.left);
  await go(-500, 5);
  expect(await cube(page)).toEqual(down);
  // down and up, down and up: it gets there without ever reaching the end of the page
  for (let i = 0; i < 9 && !(await cube(page)).solved; i++) {
    await go(1000, 5);
    await page.evaluate(() => window.__lenis.scrollTo(0, { immediate: true }));
  }
  expect((await cube(page)).solved).toBe(true);
  const again = page.locator('.cube-again');
  await expect(again).toHaveClass(/is-on/);
  await expect(again).toHaveCSS('opacity', '1', { timeout: 4000 });
  await again.click();
  await expect.poll(() => cube(page).then((c) => c.left), { timeout: 5000 }).toBeGreaterThan(10);
  expect((await cube(page)).solved).toBe(false);
  await expect(again).not.toHaveClass(/is-on/); // (mixed up already)
  expect(errors).toEqual([]);
});

test('the cube: whoever reads to the end sees it solved, big, and staying put beside the page', async ({ page }) => {
  await open(page);
  await page.waitForFunction(() => window.__cube, null, { timeout: 9000 });
  await page.evaluate(() => [...document.querySelectorAll('.rh-list button')].at(-1).click());
  await expect.poll(() => cube(page).then((c) => c.solved), { timeout: 14000 }).toBe(true);
  await page.waitForTimeout(2200);
  const at = () => page.locator('.cube-handle').boundingBox();
  await scrollTo(page, '.contact-lead', -60);
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__lenis.scrollTo(1e6, { immediate: true }));
  await page.waitForTimeout(500);
  const b = await at();
  const sheet = await page.locator('.grateful-sheet').boundingBox();
  const road = await page.locator('.contact-road').boundingBox();
  expect(b.width).toBeGreaterThan(250);
  expect(b.x).toBeGreaterThan(sheet.x + sheet.width - b.width * 0.1);
  expect(b.y).toBeGreaterThan(50);
  expect(b.y + b.height).toBeLessThan(road.y + road.height * 0.5);
  await page.evaluate(() => window.__lenis.scrollTo(scrollY - 150, { immediate: true }));
  await page.waitForTimeout(400);
  expect(Math.abs((await at()).y - b.y)).toBeLessThan(12); // (it bobs a little)
});

test('a refresh leaves you where you were, every time', async ({ page }) => {
  await open(page);
  const where = (key) => page.evaluate((k) => Math.round(document.querySelector(`[data-section="${k}"]`).getBoundingClientRect().top), key);
  for (const key of ['projects', 'experience', 'contact']) {
    await scrollTo(page, `[data-section="${key}"]`, 180);
    await page.waitForTimeout(900);
    const was = await where(key);
    await page.reload();
    await page.waitForTimeout(1200);
    expect(Math.abs((await where(key)) - was), key).toBeLessThan(6);
  }
  // and from there the wheel's theirs
  const y = await page.evaluate(() => scrollY);
  await page.mouse.move(700, 400);
  await page.mouse.wheel(0, -700);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(y - 300);
});

test('scroll on takes you to the profile, all of it on the screen', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Scroll on' }).click();
  await page.waitForTimeout(2200);
  const [head, para, bar] = await Promise.all(['.about-headline', '.about-standfirst', '.running-head'].map((q) => page.locator(q).boundingBox()));
  expect(head.y).toBeGreaterThan(bar.y + bar.height);
  expect(para.y + para.height).toBeLessThan(900);
  expect(await page.locator('.wire').evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(bar.height);
});

test('the strip can be pulled along, letting go of it does nothing, and neither does a click', async ({ page, context }) => {
  await open(page);
  await scrollTo(page, '.wire', -500);
  await page.waitForTimeout(500);
  const x = () => page.locator('.wire-track').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e);
  const [box, was] = [await page.locator('.wire').boundingBox(), await x()];
  await page.mouse.move(900, box.y + 15);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(900 - i * 30, box.y + 15);
  await page.mouse.up();
  expect((await x()) - was).toBeLessThan(-200);
  await page.waitForTimeout(300);
  const y = () => page.evaluate(() => Math.round(scrollY));
  const stood = await y();
  expect(context.pages()).toHaveLength(1);
  await expect(page.locator('.wire a')).toHaveCount(0);
  await expect(page.locator('.wire button')).toHaveCount(0);
  await page.locator('.wire-item', { hasText: 'VOID' }).first().dispatchEvent('click');
  await page.waitForTimeout(400);
  expect(await y()).toBe(stood);
  expect(context.pages()).toHaveLength(1);
});

test('headings: each does its thing for as long as it’s pointed at, and is as it was after', async ({ page }) => {
  const errors = await open(page);
  for (const [section, wait] of [['experience', 3200], ['certificates', 4200], ['projects', 3600]]) {
    await scrollTo(page, `[data-section="${section}"]`, -60);
    await page.mouse.move(5, 895);
    await page.waitForTimeout(3000); // (it's set letter by letter first)
    const set = page.locator(`[data-section="${section}"] .kh-set`);
    const before = await set.boundingBox();
    const moving = () => set.evaluate((e) => e.getAnimations({ subtree: true }).length + e.querySelectorAll('.is-acting').length);
    expect(await moving()).toBe(0);
    await set.hover({ position: { x: 20, y: 30 } });
    expect(await moving()).toBeGreaterThan(0);
    await page.waitForTimeout(wait);
    await expect.poll(moving, { intervals: [50], timeout: 3000 }).toBeGreaterThan(0); // still at it
    await page.mouse.move(5, 895);
    await expect.poll(moving, { timeout: 5000 }).toBe(0);
    expect(await set.boundingBox()).toEqual(before);
    await expect(set.locator('.kh-pen')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('selecting the profile’s headline: the ducks go the way the hand does, from anywhere on a letter', async ({ page }) => {
  const errors = await open(page);
  await scrollTo(page, '[data-section="about"]', -60);
  await expect(page.locator('.about-headline')).not.toHaveClass(/is-coming/, { timeout: 5000 });
  await page.waitForTimeout(1500);
  const boxes = await page.locator('.about-headline .kh-char').evaluateAll((all) => all.map((l) => { const { x, y, width, height } = l.getBoundingClientRect(); return { x, y: y + height / 2, width }; }));
  const at = (n, k) => [boxes[n].x + boxes[n].width * k, boxes[n].y];
  const picked = () => page.locator('.about-headline .is-picked').evaluateAll((all) => all.map((l) => l.textContent.trim()).join(''));
  const row = page.locator('.about-headline .kh-flock');
  const said = page.locator('.about-headline .kh-ducks');
  const all = /^\d+\.\d ducks$/;
  // "I like knowing how things work": 5 to 11 is "knowing", 12 to 14 is "how"
  // from the right half of a letter (a browser left to itself selects nothing), to the left
  await page.mouse.move(...at(14, 0.8));
  await page.mouse.down();
  await page.mouse.move(...at(5, 0.2), { steps: 8 });
  await expect.poll(picked).toBe('knowinghow');
  await expect(row).toHaveAttribute('data-way', 'left');
  await expect(said).toHaveText(all, { timeout: 4000 });
  const long = parseFloat(await said.textContent());
  // some of it given back: fewer of them, still going left
  await page.mouse.move(...at(12, 0.2), { steps: 5 });
  await expect.poll(picked).toBe('how');
  await expect(row).toHaveAttribute('data-way', 'left');
  await expect.poll(async () => parseFloat(await said.textContent())).toBeLessThan(long);
  // and over where it began, to the right
  await page.mouse.move(...at(20, 0.9), { steps: 6 });
  await expect.poll(picked).toBe('things');
  await expect(row).toHaveAttribute('data-way', 'right');
  await page.mouse.up();
  await expect(said).toHaveText(all, { timeout: 4000 });
  // two clicks, the second one held: it goes by words, either way
  await page.waitForTimeout(600);
  await page.mouse.click(...at(13, 0.5));
  await expect.poll(picked).toBe('');
  await page.mouse.down({ clickCount: 2 });
  await expect.poll(picked).toBe('how');
  await page.mouse.move(...at(8, 0.5), { steps: 5 });
  await expect.poll(picked).toBe('knowinghow');
  await expect(row).toHaveAttribute('data-way', 'left');
  await page.mouse.move(...at(17, 0.5), { steps: 6 });
  await expect.poll(picked).toBe('howthings');
  await expect(row).toHaveAttribute('data-way', 'right');
  await page.mouse.up();
  expect(errors).toEqual([]);
});

test('headings: the profile’s shows how a letter’s drawn; in the skills’ the I knocks BUILD, and a click empties it and pours it full, level', async ({ page }) => {
  const errors = await open(page);
  await scrollTo(page, '[data-section="about"]', -60);
  const guides = page.locator('.about-headline .kh-guides');
  await expect(page.locator('.about-headline')).not.toHaveClass(/is-coming/, { timeout: 5000 });
  await page.waitForTimeout(1500);
  await page.locator('.about-headline .kh-char').nth(8).hover();
  await expect(guides).toHaveClass(/is-on/);
  await expect(guides.locator('b')).toHaveText(['cap height', 'x-height', 'baseline', 'descender']);
  await page.mouse.move(5, 895);
  await expect(guides).not.toHaveClass(/is-on/);
  // select some of it, and that's what's measured: twice on a word is the word
  const letter = page.locator('.about-headline .kh-char');
  await letter.nth(8).dblclick();
  await expect(page.locator('.about-headline .is-picked')).toHaveText([...'knowing']);
  // in ducks: they walk in, and say how many when they're all there
  const said = guides.locator('.kh-ducks');
  await expect(said).toHaveText(/^\d+\.\d ducks$/, { timeout: 4000 });
  const ducks = parseFloat(await said.textContent());
  const long = await letter.evaluateAll((all) => { const of = all.filter((l) => l.matches('.is-picked')); return (of.at(-1).getBoundingClientRect().right - of[0].getBoundingClientRect().left) / parseFloat(getComputedStyle(of[0]).fontSize); });
  expect(Math.abs(ducks - long / 0.3)).toBeLessThan(0.15);
  // let go of with the pointer still on it, it's the letter under it again, at once
  await page.waitForTimeout(600); // (or it's a third click)
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator('.about-headline .is-picked')).toHaveCount(0);
  await expect(guides).toHaveClass(/is-on/);
  await expect(guides).not.toHaveClass(/is-sum/);
  await expect(guides.locator('em')).toHaveText(/^w \d+$/);
  // three times is all of it, and a fourth is none
  await letter.nth(8).click({ clickCount: 3, delay: 20 });
  await expect(page.locator('.about-headline .is-picked')).toHaveCount(await page.locator('.about-headline :is(.kh-char, .kh-space)').count());
  await page.mouse.down({ clickCount: 4 });
  await page.mouse.up({ clickCount: 4 });
  await expect(page.locator('.about-headline .is-picked')).toHaveCount(0);
  await expect(guides).toHaveClass(/is-on/);
  // pressed on where it's selected, it's a new selection from there, and not a thing to drag
  await page.waitForTimeout(600);
  await letter.nth(8).dblclick();
  await page.waitForTimeout(600);
  const [w, k] = [await letter.nth(8).boundingBox(), await letter.nth(13).boundingBox()];
  await page.mouse.move(w.x + 3, w.y + w.height / 2);
  await page.mouse.down();
  await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2, { steps: 6 });
  await page.mouse.move(k.x + k.width - 2, k.y + k.height / 2);
  await page.mouse.up();
  await expect(page.locator('.about-headline .is-picked').first()).toHaveText('w');
  await page.locator('.about-standfirst').click();
  await expect(page.locator('.about-headline .is-picked')).toHaveCount(0);
  await expect(guides).not.toHaveClass(/is-on/);

  await scrollTo(page, '[data-section="skills"]', -60);
  await page.waitForTimeout(2200);
  const letters = page.locator('.skills-headline').first().locator('.kh-char');
  const places = () => letters.evaluateAll((all) => all.map((l) => { const r = l.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
  const level = () => letters.evaluateAll((all) => [...new Set(all.map((l) => l.style.backgroundPosition.split(' ').at(-1)))]); // (how far down the solid part starts)
  const was = await places();
  // the I and BUILD's five, and nobody else
  const moved = () => letters.evaluateAll((all) => all.map((l, i) => (l.getAnimations().length ? i : -1)).filter((i) => i >= 0));
  await letters.nth(6).hover();
  await expect.poll(moved).toEqual([4, 5, 6, 7, 8, 9]);
  await page.mouse.move(5, 895);
  await expect.poll(moved, { timeout: 4000 }).toEqual([]);
  expect(await places()).toEqual(was);
  await letters.nth(6).click();
  await page.waitForTimeout(700);
  expect(await level()).toHaveLength(1); // the same all the way across, wherever it was clicked
  expect(parseFloat((await level())[0])).toBeGreaterThan(0.6 * was[0][3]); // and nearly empty
  await page.mouse.move(5, 895);
  await expect.poll(level, { timeout: 6000 }).toEqual(['']);
  await expect.poll(moved, { timeout: 4000 }).toEqual([]);
  expect(await places()).toEqual(was);
  expect(errors).toEqual([]);
});

test('a browser that keeps nothing, or has no 3D, still gets the whole page', async ({ browser }) => {
  const without = {
    storage: () => {
      for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('no', 'SecurityError'); } });
    },
    webgl: () => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) ? null : get.call(this, kind, ...a); };
    },
  };
  await Promise.all(
    Object.values(without).map(async (init) => {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.addInitScript(init);
      const errors = await open(page, { fresh: true });
      await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 16000 });
      await expect(page.locator('[data-section]')).toHaveCount(8);
      expect(errors).toEqual([]);
      await ctx.close();
    })
  );
});

test('the opening: on a slow line Kern goes on early, and nobody goes on downloading a film they won’t see', async ({ page }) => {
  const line = await page.context().newCDPSession(page);
  await line.send('Network.enable');
  await line.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 2e5, uploadThroughput: 1e5 });
  const let_go = [];
  const came = [];
  page.on('requestfailed', (r) => /\.mp4/.test(r.url()) && let_go.push(r.url()));
  page.on('requestfinished', (r) => /\.mp4/.test(r.url()) && came.push(r.url()));
  await open(page, { fresh: true });
  await expect(page.locator('.cut-stage')).toBeAttached({ timeout: 15000 });
  await expect(page.locator('.cut-stage.reel')).toHaveCount(0);
  await expect.poll(() => let_go.length).toBeGreaterThan(0);
  await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 14000 });
  expect(let_go.length + came.length).toBe(2); // (his face, and him: neither's asked for again)
  expect(let_go.length).toBeGreaterThan(came.length);
});

test('the opening can’t hold the page up, even if none of it arrives', async ({ page }) => {
  await page.route(/\/(film|cut)-[\w-]+\.js|\.mp4/, (r) => r.abort());
  await page.route('**/api/gratitude', (r) => r.fulfill({ json: { open: true, stamps: [] } }));
  await page.goto('/');
  await expect(page.locator('.press-loader')).toHaveCount(0, { timeout: 9000 });
  await expect(page.locator('html')).not.toHaveClass(/press-booting/);
});

test('without scripts the page is all there, and the plain page needs none', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'chainlog' })).toBeVisible();
  await page.goto('/agents.html');
  for (const name of ['Experience', 'Education', 'Projects']) await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await ctx.close();
});

test('the cube: it’s only offered a shuffle when it’s solved and big; at the end it’s solved, and that’s seen', async ({ page }) => {
  await open(page);
  await page.waitForFunction(() => window.__cube && document.querySelector('.stage-canvas.is-ready'));
  const again = page.locator('.cube-again');
  await page.waitForTimeout(1200);
  await expect(again).not.toHaveClass(/is-on/); // mixed up already
  expect(await page.evaluate(() => window.__cube.solved)).toBe(false);
  // however it was left, the end of the page is the end of the solve, stickers and all
  await page.evaluate(() => window.__lenis.scrollTo(document.documentElement.scrollHeight, { duration: 1 }));
  await expect(page.locator('.cube-confetti')).toBeAttached({ timeout: 15000 });
  expect(await page.evaluate(() => window.__cube.solved)).toBe(true);
  await expect(again).toHaveClass(/is-on/);
});

test('page settings: all of it fits, at any size', async ({ page }) => {
  await open(page);
  await page.locator('.rh-settings-btn').click();
  for (const [width, height] of [[1440, 900], [1280, 600], [820, 900]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    expect(await page.locator('.rh-panel').evaluate((e) => [e.scrollHeight - e.clientHeight, e.getBoundingClientRect().bottom < innerHeight]), `${width}×${height}`).toEqual([0, true]);
  }
});

test('certificates: the paper between them ripples like the rest of the page, and the canvas for it goes away after', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.certs-body', -60);
  const canvas = () => page.locator('.ripples').evaluate((c) => c.width);
  await page.waitForTimeout(800);
  expect(await canvas()).toBe(1);
  const at = await page.locator('.board').boundingBox();
  await page.mouse.click(at.x + at.width + 30, at.y + 160);
  await expect.poll(canvas).toBeGreaterThan(1000);
  await expect.poll(canvas, { timeout: 9000 }).toBe(1);
  await page.locator('.certs-body .cert-pattern').nth(1).click();
  await page.waitForTimeout(200);
  expect(await canvas()).toBe(1);
});

test('certificates: anyone who wonders what the pictures are can ask', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.certs', -40);
  const how = page.locator('.how');
  await how.locator('summary').click();
  expect(await how.locator('.how-eye g').evaluate((g) => g.getAnimations().length)).toBe(1); // a blink
  await expect(how.locator('.how-note')).toBeVisible();
  // the number in the equation changes by itself, and the wave with it
  const said = () => how.locator('.how-label mn').textContent();
  const drawn = () => how.locator('.how-wave .wave').getAttribute('d');
  const [was, wave] = [await said(), await drawn()];
  await expect.poll(said, { timeout: 5000 }).not.toBe(was);
  expect(await drawn()).not.toBe(wave);
  await expect(how.getByRole('link', { name: '3Blue1Brown' })).toHaveAttribute('href', 'https://www.3blue1brown.com');
  await page.keyboard.press('Escape');
  await expect(how.locator('.how-note')).toBeHidden();
});

test('what’s far off isn’t painted, and nothing’s a pixel out for it', async ({ page }) => {
  const errors = await open(page);
  await scrollTo(page, '[data-section="contact"]', -60);
  await expect.poll(() => page.locator('.is-far').count(), { timeout: 9000 }).toBeGreaterThan(4);
  await expect(page.locator('[data-section="contact"]')).not.toHaveClass(/is-far/);
  const places = () => page.evaluate(() => [document.documentElement.scrollHeight, ...[...document.querySelectorAll('#top > *')].map((e) => Math.round((e.getBoundingClientRect().top + window.scrollY) * 10) / 10)]);
  const same = async () => {
    const was = await places();
    await page.evaluate(() => document.head.append(Object.assign(document.createElement('style'), { id: 'all', textContent: '.is-far{content-visibility:visible!important}' })));
    expect(await places()).toEqual(was);
    await page.evaluate(() => document.getElementById('all').remove());
  };
  await same();
  // another width: they're let go of, measured, and pinned again
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.locator('.is-far')).toHaveCount(0);
  await expect.poll(() => page.locator('.is-far').count(), { timeout: 9000 }).toBeGreaterThan(4);
  await same();
  // and what's in them can still be got to
  await page.locator('.cert-pattern').first().focus();
  await expect(page.locator('[data-section="certificates"]')).not.toHaveClass(/is-far/, { timeout: 5000 });
  expect(errors).toEqual([]);
});

test('things to find: once it’s all found, it can be started again', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('press-finds') || localStorage.setItem('press-finds', JSON.stringify(['ripple', 'pen', 'twist', 'orbit', 'bug', 'boulder', 'sheet', 'car', 'duck', 'ruler', 'solved'])));
  const errors = await open(page);
  await page.getByRole('button', { name: 'Page settings' }).click();
  const found = page.locator('.rh-finds li.is-found');
  await expect(found).toHaveCount(11);
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(found).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reset' })).toHaveCount(0);
  // for good, and they can be found again
  await page.reload();
  await page.getByRole('button', { name: 'Page settings' }).click();
  await expect(found).toHaveCount(0);
  await page.locator('.rh-pen-pick').nth(3).click();
  await expect(found).toHaveText(/Swap your pen/);
  expect(errors).toEqual([]);
});

test('phone: things to find only lists what a phone can do, and all of Page settings fits a small one with its bars up', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await open(page);
  await page.getByRole('button', { name: 'Page settings' }).click();
  const items = page.locator('.rh-finds li');
  await expect(items).not.toContainText(['Swap your pen']);
  const labels = await items.allTextContents();
  expect(labels.join('|')).not.toMatch(/Swap your pen|Spin the whole cube|Catch the bug|ducks/);
  await page.setViewportSize({ width: 375, height: 550 });
  expect(await page.locator('.rh-panel').evaluate((e) => [e.scrollHeight - e.clientHeight, e.getBoundingClientRect().bottom < innerHeight])).toEqual([0, true]);
  await expect(page.locator('.rh-finds legend')).toContainText(`/ ${labels.length}`);
  await ctx.close();
});

test('contact: the resume sits where the stamp was and opens over the page', async ({ page }) => {
  await open(page);
  await expect(page.locator('.postage')).toHaveCount(0);
  await expect(page.locator('.contact-line')).toHaveCount(3);
  await scrollTo(page, '.contact', 0);
  await page.waitForTimeout(600);
  await page.locator('a.resume').click();
  const win = page.locator('.resume-window:not(.cert-window)');
  await expect(win).toHaveAttribute('open', '');
  await expect(win.locator('iframe')).toHaveAttribute('src', /\/resume\.pdf/);
  await page.keyboard.press('Escape');
  await expect(win).not.toHaveAttribute('open', '');
  await expect(win.locator('iframe')).toHaveCount(0);
});

test('contact: the email’s there as it is, on the page and on the plain one', async ({ page }) => {
  await open(page);
  const mail = page.locator('.contact .contact-line-link').first();
  const address = (await mail.getAttribute('href')).replace('mailto:', '');
  expect(address).toMatch(/^\S+@\S+\.\w+$/);
  await expect(mail).toHaveText(`Email: ${address}`);
  await page.goto('/agents');
  await expect(page.locator('a[href^="mailto:"]')).toHaveText([address, address]); // at the top, and under Contact
});

test('the duck: it asks your name and remembers it, sends nothing anywhere, and can be sent away', async ({ page }) => {
  const errors = await open(page);
  const duck = page.locator('.dk');
  await expect(duck).toBeInViewport({ ratio: 1, timeout: 12000 }); // it walks in
  const asked = [];
  page.on('request', (r) => asked.push(r.url()));
  await duck.click({ force: true });
  const chat = page.getByRole('dialog', { name: 'The duck’s brain' });
  const its = chat.locator('li:not(.is-me)');
  await expect(its).toHaveCount(1); // who are you?
  for (const [i, text] of ['i’m Sam', 'can you fix my bug?', '<b>hi</b>'].entries()) {
    await chat.getByRole('textbox').fill(text);
    if (i % 2) await chat.getByRole('button', { name: 'Send' }).click();
    else await page.keyboard.press('Enter');
    await expect(chat.locator('li.is-me').last()).toHaveText(text);
    await expect(its).toHaveCount(2 + i, { timeout: 5000 });
    if (!i) await expect(its.last()).toContainText('Sam');
  }
  expect(asked).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(chat).toHaveCount(0);

  // three days later
  await page.evaluate(() => {
    localStorage.setItem('press-duck', JSON.stringify({ ...JSON.parse(localStorage.getItem('press-duck')), last: Date.now() - 3.2 * 864e5 }));
    sessionStorage.removeItem('press-duck');
  });
  await page.reload();
  await expect(duck).toBeInViewport({ ratio: 1, timeout: 12000 });
  await duck.click({ force: true });
  await expect(its.first()).toContainText('Sam');
  await expect(its.first()).toContainText('3 days');
  await page.keyboard.press('Escape');

  await page.locator('.rh-settings-btn').click();
  await expect(page.locator('.rh-finds li.is-found')).toContainText(['Talk to the duck']);
  await page.locator('.rh-panel').getByText('The duck', { exact: true }).click();
  await expect(duck).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the duck’s chat: scrolling leaves it open, a click anywhere else closes it and still counts', async ({ page }) => {
  await open(page);
  await page.locator('.dk').click({ timeout: 12000 });
  const chat = page.locator('.dk-chat');
  await expect(chat).toContainText('the duck’s brain');
  await page.mouse.move(900, 500);
  await page.mouse.wheel(0, 250);
  await page.waitForTimeout(700);
  await expect(chat).toBeVisible();
  await page.locator('.rh-settings-btn').click();
  await expect(chat).toHaveCount(0);
  await expect(page.locator('.rh-settings')).toHaveClass(/is-open/);
});

test('the slingshot: it fires for as long as it’s pointed at, a click’s one more, and then it’s a Y again', async ({ page }) => {
  const errors = await open(page);
  await scrollTo(page, '.projects h2', -300);
  await page.waitForTimeout(2300);
  const h = page.locator('.projects h2');
  const flying = () => h.locator('.kh-stone').evaluateAll((all) => all.filter((e) => +e.style.opacity > 0.5).length);
  await h.locator('.kh-char').first().hover();
  await expect(h.locator('.kh-band')).toHaveCount(1);
  await expect.poll(flying, { timeout: 3000 }).toBeGreaterThan(0);
  const said = await h.locator('.kh-set').textContent();
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(flying, { timeout: 3000 }).toBeGreaterThan(1);
  expect(await h.locator('.kh-set').textContent()).toBe(said); // (nothing's swapped for anything)
  await page.mouse.move(5, 895);
  await expect(h.locator('.kh-actor')).toHaveCount(0, { timeout: 9000 });
  expect(errors).toEqual([]);
});

test('an old tab catches up, however unevenly the new edition is handed out', async ({ browser }) => {
  const NEW = 'abcdef123456';
  // what each request for the page is given, in turn (the last one goes on): the new edition, or the old
  const visit = async (turns) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    let [loads, asked] = [0, 0];
    page.on('load', () => loads++);
    await page.route('**/edition.json', (r) => r.fulfill({ json: { edition: NEW } }));
    await page.route((url) => url.pathname === '/', async (r) => {
      const got = await r.fetch();
      const body = await got.text();
      const now = turns[Math.min(asked++, turns.length - 1)];
      await r.fulfill({ response: got, body: now === 'new' ? body.replace(/(name="edition" content=")[^"]+/, `$1${NEW}`) : body });
    });
    await open(page);
    await page.waitForTimeout(4500);
    const edition = await page.locator('meta[name="edition"]').getAttribute('content');
    await ctx.close();
    return [loads, edition === NEW];
  };
  const [ready, notYet, unlucky, never] = await Promise.all([
    visit(['old', 'new']), // it's there: one reload
    visit(['old']), // it isn't anywhere yet: nothing's done
    visit(['old', 'new', 'old', 'new']), // it was, and then the reload got the old one: another go
    visit(['old', 'new', 'old', 'new', 'old', 'new', 'old', 'new', 'old', 'new', 'old']), // it can't go round and round
  ]);
  expect(ready).toEqual([2, true]);
  expect(notYet).toEqual([1, false]);
  expect(unlucky).toEqual([3, true]);
  expect(never).toEqual([4, false]);
});

test('just published, and its own script isn’t there yet: it tries again by itself', async ({ page }) => {
  let missing = 2;
  await page.route(/\/assets\/index-[^/]+\.js$/, (r) => (missing-- > 0 ? r.fulfill({ status: 404, body: '' }) : r.continue()));
  await page.goto('/');
  await expect(page.locator('.mast-deck')).toBeAttached({ timeout: 15000 });
});

test('the bug: it dares you to, and only till you’ve had a go', async ({ page }) => {
  await open(page);
  await scrollTo(page, '.projects', -40);
  await expect(page.locator('.projects')).toContainText('bet you can’t click me', { timeout: 9000 });
  await page.evaluate(() => localStorage.setItem('press-finds', JSON.stringify(['bug'])));
  await page.reload();
  await page.waitForTimeout(1500);
  await scrollTo(page, '.projects', -40);
  await page.waitForTimeout(5000);
  await expect(page.locator('.projects')).not.toContainText('bet you can’t click me');
});

test('contact: the closing line is mine, and the colophon has no ©', async ({ page }) => {
  await open(page);
  await expect(page.locator('.contact-sub')).toContainText('love to hear about it');
  await expect(page.locator('.contact-colophon')).toContainText('broken by me (and Claude)');
  await expect(page.locator('.contact-colophon')).not.toContainText('©');
  await expect(page.locator('.contact-colophon').getByRole('link', { name: /There’s a plain page/ })).toHaveAttribute('href', '/agents');
});

test('the plain page: opens over the site from the menu with an address of its own, and Back puts you where you were', async ({ page }) => {
  const errors = await open(page);
  await scrollTo(page, '.projects');
  await page.waitForTimeout(400);
  const y = await page.evaluate(() => scrollY);
  const sheet = page.locator('.plain-sheet');
  await page.locator('.rh-plain').click();
  await expect(sheet).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/agents');
  await expect(sheet.locator('h1')).toContainText('Tejal Goyal');
  await expect(sheet).toContainText('University of Victoria');
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).pathname).toBe('/');
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(3);
  await page.locator('.rh-plain').click();
  await expect(sheet).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/is-covered/); // (one page to scroll: one scroll bar)
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  // and the page under it is awake again
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y + 100);
  expect(errors).toEqual([]);
});

test('what’s opened over the page keeps its clicks: none of them reach it, then or when it’s closed', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => {
    window.__heard = [];
    for (const type of ['life:press', 'life:twist']) window.addEventListener(type, (e) => window.__heard.push(type, e.detail.x));
  });
  const heard = () => page.evaluate(() => window.__heard.length);
  const everywhere = async () => {
    for (const [x, y] of [[30, 300], [30, 600], [1390, 500], [1090, 590], [700, 450]]) await page.mouse.click(x, y);
  };
  await page.locator('.rh-plain').click();
  await expect(page.locator('.plain-sheet')).toBeVisible();
  await page.waitForTimeout(700);
  await everywhere();
  await page.keyboard.press('Escape');
  await expect(page.locator('.plain-sheet')).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(await heard()).toBe(0);
  await expect(page.locator('.reg-mark')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('press-finds') || '')).not.toMatch(/ripple|twist/);
  // the resume (a click beside it closes it, and that's all a click there does)
  await scrollTo(page, '.contact', 0);
  await page.waitForTimeout(900);
  await page.locator('.contact a.resume').click();
  await expect(page.locator('.resume-window[open]')).toHaveCount(1);
  await page.mouse.click(8, 450);
  await expect(page.locator('.resume-window[open]')).toHaveCount(0);
  expect(await heard()).toBe(0);
  // and the page itself still does
  await scrollTo(page, '.about-grid', 300);
  await page.waitForTimeout(500);
  await page.mouse.click(1380, 600);
  expect(await heard()).toBe(2);
  expect(errors).toEqual([]);
});

test('the sound: one switch, in Page settings, and it’s remembered', async ({ page }) => {
  await open(page);
  await page.locator('.rh-settings-btn').click({ timeout: 9000 });
  await expect(page.locator('.rh-settings')).toHaveClass(/is-open/);
  const sounds = page.getByRole('checkbox', { name: 'Sounds' });
  await expect(sounds).toBeChecked();
  await sounds.click();
  await expect(sounds).not.toBeChecked();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('press-settings')).sound)).toBe(false);
});

test('experience: just the line, no nib, no end mark; every employer is a plain link, and nothing in a story is red', async ({ page }) => {
  await open(page);
  await expect(page.locator('.led-org a')).toHaveCount(4);
  await expect(page.locator('.led-org a span')).toHaveCount(0);
  await expect(page.locator('.led-org a').first()).toHaveAttribute('href', 'https://www.bci.ca');
  await expect(page.locator('.led-story').nth(1)).toContainText('I went looking for shadow AI, the tools nobody had approved');
  await expect(page.locator('.led-story .flapboard')).toHaveCount(0); // plain words, that stay put
  await expect(page.locator('.led-nib, .led-end')).toHaveCount(0);
  await expect(page.locator('.led-ink path')).toHaveCount(1);
});

test('phone width: no sideways scroll, and the tiles still turn', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = await open(page);
  // nothing wider than the page (with the scrollbar's room kept, it can be a little narrower)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  // and nothing to read runs off the edge of it
  expect(await page.evaluate(() => [...document.querySelectorAll('main :is(p, h2, h3, dt, dd)')].filter((e) => !e.closest('.opdesk-strip, .wire, [aria-hidden]') && e.offsetWidth > innerWidth).map((e) => e.className))).toEqual([]);
  await scrollTo(page, '.cf-front .tile:nth-child(3)');
  const tile = page.locator('.tile').nth(2);
  await tile.locator('.tile-name').tap();
  await expect(tile).toHaveClass(/is-back/);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('reduced motion: everything readable, nothing hidden, tiles swap at once', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = await open(page, { fresh: true });
  await page.waitForTimeout(1500);
  const hidden = await page.evaluate(() =>
    [...document.querySelectorAll('main h2, main h3, main p, main li')]
      .filter((el) => el.offsetParent && el.textContent.trim() && !el.closest('[aria-hidden="true"], .story-file, .led-more, .tile-face:not(.is-up)'))
      .filter((el) => {
        for (let n = el; n && n !== document.body; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.05) return true;
        return false;
      })
      .map((el) => el.className || el.tagName)
  );
  expect(hidden).toEqual([]);
  const tile = page.locator('.tile').nth(1);
  await tile.locator('.tile-front .tile-flip').click();
  await expect(tile.locator('.tile-back')).toHaveClass(/is-up/);
  await expect(tile.locator('.tile-scale')).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

const cert = (page, name) => page.locator('.cert', { hasText: name });
const upNow = (page) => page.locator('.cert-card:not(.is-going)');

test('certificates: resting on a pattern brings up its equation, passing over it doesn’t, and the red number follows the cursor', async ({ page }) => {
  const errors = await open(page);
  await scrollTo(page, '.certs-body', -60);
  await expect(page.locator('.cert')).toHaveCount(CERTIFICATES.length);
  const title = upNow(page).locator('h3');
  // straight across the row, without stopping
  const a = await cert(page, 'Incident Response').locator('.cert-pattern').boundingBox();
  const b = await cert(page, 'Falcon 100').locator('.cert-pattern').boundingBox();
  await page.mouse.move(b.x + b.width, b.y + 40);
  await page.mouse.move(a.x, a.y + 40, { steps: 12 });
  await page.mouse.move(a.x - 200, a.y - 60);
  await page.waitForTimeout(700);
  await expect(title).toHaveText('Best Secure Build, BCI Invent hackathon');
  // resting on one does it
  await cert(page, 'Falcon 101').locator('.cert-pattern').hover();
  await expect(title).toHaveText('Falcon 101: Platform Essentials');
  const live = upNow(page).locator('.live');
  await expect(live).toHaveText('137.51°');
  // the first drawing, then the change into this one, have to finish before it answers
  const box = await page.locator('.board-top').boundingBox();
  await expect(async () => {
    await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2);
    await page.mouse.move(box.x + box.width * 0.12, box.y + box.height / 2);
    await expect(live).not.toHaveText('137.51°', { timeout: 600 });
  }).toPass({ timeout: 10_000 });
  await page.mouse.move(box.x + box.width / 2, box.y - 40);
  await expect(live).toHaveText('137.51°');
  expect(errors).toEqual([]);
});

test('certificates: clicking a pattern shows it at once; its name opens the certificate', async ({ page }) => {
  const errors = await open(page);
  await scrollTo(page, '.certs-body', -60);
  await cert(page, 'Claude Code 101').locator('.cert-pattern').click();
  await expect(upNow(page).locator('h3')).toHaveText('Claude Code 101', { timeout: 300 });
  await expect(page.locator('.cert-window')).not.toBeVisible();
  await expect(cert(page, 'Claude Code 101').locator('a.cert-name')).toHaveAttribute('href', /^https:\/\/academy\.claude\.com\/verify\//);
  const award = cert(page, 'Best Secure Build');
  await expect(award).toContainText('Award');
  await award.locator('.cert-mark').click(); // (so does the word Award)
  const img = page.locator('.cert-window img');
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(1000);
  await page.keyboard.press('Escape');
  await expect(page.locator('.cert-window')).not.toBeVisible();
  // one with nothing to open isn't dressed up as a link
  await expect(cert(page, 'Power Platform').locator('.cert-name')).toHaveJSProperty('tagName', 'SPAN');
  expect(errors).toEqual([]);
});

test('certificates: a row scrolls sideways by its arrows, a trackpad or a drag, and the page stays put', async ({ page }) => {
  const errors = await open(page);
  await scrollTo(page, '.certs-body', -60);
  const row = page.locator('.cert-row', { hasText: 'Security' });
  const list = row.locator('ul');
  const x = () => list.evaluate((el) => el.scrollLeft);
  const y = await page.evaluate(() => scrollY);
  await expect(row.locator('.cert-row-nav')).toContainText('more');
  await expect(row.getByLabel('Security: back')).toBeDisabled();
  await row.getByLabel('Security: more').click();
  await expect(row.locator('.cert-row-nav')).toContainText('that’s all');
  await expect(row.getByLabel('Security: more')).toBeDisabled();
  await row.getByLabel('Security: back').click();
  await expect.poll(x).toBe(0);
  const box = await list.boundingBox();
  await page.mouse.move(box.x + 300, box.y + 40);
  await page.mouse.wheel(60, 4);
  await expect.poll(x).toBeGreaterThan(20);
  await page.mouse.wheel(-200, 0);
  await expect.poll(x).toBe(0);
  // a drag moves it, and doesn't count as a click on whatever's under it
  const before = await upNow(page).locator('h3').textContent();
  await page.mouse.move(box.x + 400, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 340, box.y + 40, { steps: 5 });
  await page.mouse.up();
  expect(await x()).toBeGreaterThan(30);
  await page.mouse.move(box.x + 300, box.y - 120);
  await expect(upNow(page).locator('h3')).toHaveText(before);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(8);
  expect(errors).toEqual([]);
});

test('certificates, on a phone: a tap on the pattern shows it, a tap on the name opens it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = await open(page);
  await scrollTo(page, '.certs-rows', -120);
  const c = cert(page, 'AI Agent Security');
  await c.locator('.cert-pattern').tap();
  await expect(upNow(page).locator('h3')).toContainText('Prompt Injection');
  await expect(page.locator('.cert-window')).not.toBeVisible();
  await c.locator('.cert-name').tap();
  await expect(page.locator('.cert-window img')).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});
