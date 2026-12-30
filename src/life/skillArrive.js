import { prefs } from './prefs';
import { scroll } from './scroll';
import { settings } from './settings';
import { iconSet } from './iconSet';
import { RIPPLE_SPEED } from './iconDrift';
import { SKILL_ICONS } from '../data/skillIcons';

/**
 * The skills arrive as their own icons, assembling like type being set from
 * a scattered case. Each group sets off the moment it's on the screen and you've slowed
 * down, or it's well up the screen. Jump right over it and it's simply there, without the
 * show, and if you go on while they're still flying they drop into place at once: nothing's
 * left empty, and nothing flies about over the next section. Go a good way off and it's put away
 * again, and it's quicker the next time you're back. Its icons come in all at
 * once from every side — one from the left, the next from the right, one from
 * far behind on the left (small, growing), one from past your shoulder on the
 * right (big, shrinking), and so on round — each on its own easy curve,
 * converging on the group. They move the way Tejal likes: most of the
 * distance early, then a long, gentle settle. An icon doesn't land on its word, it turns into
 * it: it comes to rest exactly where the cell keeps its own icon, the cell opens out from
 * behind it, and it rolls over to the word, as it does when it's been pointed at.
 *
 * Until its icon lands there's nothing of a cell on the page, not even faintly (from the very
 * first paint: Skills.jsx sets that up). It was faint once, and looked like a bug (Tejal,
 * 2026-12-30). It keeps its place, and a screen reader has it all along.
 *
 * Afterwards a cell shows its icon when asked — point at it, tap it, or let a
 * click's ripple on the paper nearby pass through it: the word rolls up out
 * of the cell and the icon rolls up into it from below, like a counter
 * turning over (and back again). And so that people know to ask, one does it by
 * itself every few seconds while you're reading here, one at a time and never
 * the one you're on. Once you've tried a few, it stops.
 *
 * Light by design: plain <img>s moved with transforms and opacity only (the
 * compositor does the work), a handful of keyframes each, removed as they
 * land; the hover and the ripple only swap a class. Brand marks in their own
 * colours, generic ones hand-drawn in ink (see src/data/skillIcons.js).
 * Reduced motion (or no JS): the cells are just there.
 */
const INK = '#1c140e';
// where the icons come from, round and round: [dx, dy] off the cell in
// section px (a side off the screen), and how big they start (small = far behind)
const DIRS = [
  { k: 'left', s: 1 },
  { k: 'right', s: 1 },
  { k: 'behind-left', s: 0.2 },
  { k: 'front-right', s: 2.6 },
  { k: 'behind-right', s: 0.2 },
  { k: 'front-left', s: 2.6 },
];
const WAVE_GAP = 120; // ms at least between one group's arrival and the next
const CALM = 520; // px/s: slower than this, and somebody's reading
const HURRY = 2600; // and quicker than this, nobody's looking
const FLYER = 36; // px across, on the way in
const FACE = 22; // and in its cell (sections.css, .skill-face)
const HINT = [2300, 3900]; // ms between one rolling over by itself and the next
const KNOWS = 3; // skills tried before there's nothing left to hint at
const NEAR_WAVE = 260; // px: cells this close to a ripple show their icons

let urls = null;
let loading = null;
function loadIcons() {
  loading ||= Promise.all([import('./brands').catch(() => null), iconSet()]).then(([brands, { ICON }]) => {
    urls = {};
    for (const [skill, m] of Object.entries(SKILL_ICONS)) {
      if (m.brand) urls[skill] = brands?.brandURL(m.brand);
      else if (ICON[m.icon]) {
        const svg = ICON[m.icon].replace(/stroke="currentColor"/g, `stroke="${INK}"`);
        urls[skill] = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      }
    }
  });
  return loading;
}

const rnd = (a, b) => a + Math.random() * (b - a);
/** Most of the way early, then a long gentle settle (the "left-leaning bell" of speed). */
const settle = (t) => 1 - (1 - t) ** 2.6;

/** Where an icon starts, as an offset from its cell (section px). */
function startOf(dir, slot, W, top, vh) {
  const offL = -slot.x - rnd(60, 160);
  const offR = W - slot.x + rnd(60, 160);
  const up = top - slot.y - rnd(40, 120); // above the screen
  const down = top + vh - slot.y + rnd(40, 120); // below it
  switch (dir.k) {
    case 'left':
      return { x: offL, y: rnd(-160, 60) };
    case 'right':
      return { x: offR, y: rnd(-160, 60) };
    case 'behind-left':
      return { x: -slot.x * 0.5 - rnd(0, 120), y: up };
    case 'behind-right':
      return { x: (W - slot.x) * 0.5 + rnd(0, 120), y: up };
    case 'front-right':
      return { x: (W - slot.x) * 0.6 + rnd(0, 80), y: down };
    default:
      return { x: -slot.x * 0.6 - rnd(0, 80), y: down };
  }
}

/** A slug's icon, made once and kept inside it. */
function faceOf(slug) {
  let img = slug.querySelector(':scope > .skill-face');
  const url = urls?.[slug.dataset.skill];
  if (!img && url) {
    img = document.createElement('img');
    img.className = 'skill-face';
    img.alt = '';
    img.src = url;
    slug.appendChild(img);
  }
  return img;
}

export function startSkillArrive(section) {
  if (!section) return () => {};
  const grid = section.querySelector('.skill-index');
  const cats = [...section.querySelectorAll('.skill-cat')];
  const slugs = [...section.querySelectorAll('.skill')];
  if (!grid || !slugs.length) return () => {};
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  const observers = [];

  let layer = null;
  let landedCount = 0;
  const landed = (slug) => {
    if (slug.classList.contains('is-landed') || waiting.size === cats.length) return; // (or it's been put away since)
    slug.classList.add('is-landed');
    if (++landedCount >= slugs.length) {
      section.classList.remove('skills-await');
      layer?.remove();
      layer = null;
    }
  };

  /** Simply there: its word, and no fuss. */
  const there = (slug) => {
    if (!slug.matches(':hover')) slug.classList.remove('is-icon');
    landed(slug);
  };

  // ---- the arrival: a group at a time, once you're there and not just passing
  let quick = false; // it's been done before
  let nextAt = 0;
  let calmFor = 0;
  let here = false;
  const waiting = new Set();
  const look = (dt) => {
    calmFor = Math.abs(scroll.v) < CALM ? calmFor + dt : 0;
    if (document.hidden) return;
    // moved on: whatever's still in the air lands
    if (layer && section.getBoundingClientRect().bottom < scroll.vh * 0.42) settleAll();
    if (!waiting.size) return;
    const now = performance.now();
    for (const c of waiting) {
      const r = cats[c].getBoundingClientRect();
      if (r.top > scroll.vh * 0.96) continue;
      if (r.bottom < scroll.vh * 0.3) {
        // gone by already: there, and no fuss
        const all = waiting.size === cats.length;
        waiting.delete(c);
        if (all) landedCount = 0;
        cats[c].querySelectorAll('.skill').forEach(there);
        continue;
      }
      // (still going, but it's this far up already: it's not left blank)
      const due = r.top < scroll.vh * 0.6 && Math.abs(scroll.v) < HURRY;
      if ((!calmFor && !due) || now < nextAt) continue;
      waiting.delete(c);
      nextAt = now + (quick ? WAVE_GAP * 0.5 : WAVE_GAP);
      Promise.race([loadIcons(), new Promise((r) => setTimeout(r, 600))]).then(() => assemble(c)); // (no icons yet: the words come by themselves)
      return;
    }
  };
  /** All of them where they belong, now. */
  const settleAll = () => {
    timers.forEach(clearTimeout);
    timers.clear();
    layer?.remove();
    layer = null;
    cats.forEach((cat, c) => waiting.has(c) || cat.querySelectorAll('.skill').forEach(there));
  };
  // put away, to be done again
  const reset = () => {
    layer?.remove();
    layer = null;
    landedCount = 0;
    slugs.forEach((sl) => sl.classList.remove('is-landed', 'is-icon'));
    section.classList.add('skills-await');
    cats.forEach((_, c) => waiting.add(c));
  };
  if (!prefs.reduced) {
    reset();
    // fetch the icons only as the case gets near, not with the page
    const soon = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        soon.disconnect();
        loadIcons();
      },
      { rootMargin: '900px 0px' }
    );
    soon.observe(grid);
    const near = new IntersectionObserver(([e]) => (here = e.isIntersecting));
    near.observe(section);
    // a good way off, all of it: out of sight, so nobody sees it go
    const gone = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting || waiting.size === cats.length) return;
        quick = true;
        timers.forEach(clearTimeout);
        timers.clear();
        reset();
      },
      { rootMargin: '70% 0px' }
    );
    gone.observe(section);
    observers.push(soon, near, gone);
  }

  // ---- and one rolling over by itself, now and then
  const tried = new Set();
  let hintIn = HINT[0];
  let last = null;
  const hint = (dt) => {
    if (prefs.reduced || waiting.size || tried.size >= KNOWS || landedCount < slugs.length) return;
    if (calmFor < 500 || document.hidden || (hintIn -= dt) > 0) return;
    hintIn = rnd(...HINT);
    const could = slugs.filter((sl) => {
      const r = sl.getBoundingClientRect();
      return sl !== last && r.top > 60 && r.bottom < scroll.vh - 20 && !sl.matches(':hover') && !sl.classList.contains('is-icon');
    });
    last = could[Math.floor(Math.random() * could.length)];
    if (last) show(last, 1250);
  };
  const BEAT = 90;
  const beat = setInterval(() => {
    if (!here) return;
    look(BEAT);
    hint(BEAT);
  }, BEAT);

  function assemble(c) {
    if (waiting.size === cats.length) return; // (gone again while the icons were coming)
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'skill-flyers';
      layer.setAttribute('aria-hidden', 'true');
      section.appendChild(layer);
    }
    const sr = section.getBoundingClientRect();
    const W = section.clientWidth;
    const top = -sr.top;
    const vh = window.innerHeight;
    const mine = [...cats[c].querySelectorAll('.skill')];
    // whatever happens (an icon that never loads), this group isn't left empty
    later(() => mine.forEach(there), mine.length * 40 + 2400);
    mine.forEach((slug, i) => {
      if (slug.classList.contains('is-landed')) return;
      const url = urls?.[slug.dataset.skill];
      const r = slug.getBoundingClientRect();
      const slot = { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2 };
      const delay = i * (quick ? 20 : 28) + rnd(0, 40);
      const dur = quick ? rnd(600, 720) : rnd(800, 960);
      if (!url) {
        later(() => setIn(slug), delay + dur * 0.8);
        return;
      }
      // its own icon, waiting in the cell (out of sight) for this one to come to rest over it
      faceOf(slug);
      slug.classList.add('is-icon');
      const dir = DIRS[(i + c * 2) % DIRS.length];
      const a = startOf(dir, slot, W, top, vh);
      // one easy curve in: a bend out to the side, then down onto the cell
      const bend = { x: a.x * 0.35 + rnd(-60, 60), y: a.y * 0.2 - rnd(30, 90) };
      const N = 8;
      const frames = [];
      for (let k = 0; k <= N; k++) {
        const t = k / N;
        const u = settle(t);
        const v = 1 - u;
        const x = v * v * a.x + 2 * v * u * bend.x;
        const y = v * v * a.y + 2 * v * u * bend.y;
        const sc = dir.s + (FACE / FLYER - dir.s) * u;
        frames.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${sc.toFixed(3)})`, opacity: k === 0 ? 0 : 1, offset: t });
      }
      const img = document.createElement('img');
      img.className = 'skill-flyer';
      img.alt = '';
      img.src = url;
      img.style.left = `${slot.x - FLYER / 2}px`;
      img.style.top = `${slot.y - FLYER / 2}px`;
      layer.appendChild(img);
      const fly = img.animate(frames, { duration: dur, delay, easing: 'linear', fill: 'both' });
      fly.onfinish = () => {
        img.remove(); // (the cell's own is right there)
        setIn(slug);
      };
    });
  }

  /** A cell opens out from behind its icon, and the icon rolls over to the word. */
  function setIn(slug) {
    if (slug.classList.contains('is-landed') || waiting.size === cats.length) return;
    landed(slug);
    slug.animate([{ clipPath: `inset(0 calc(50% - ${FACE / 2 + 5}px) round 3px)` }, { clipPath: 'inset(0 0 round 3px)' }], { duration: 460, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    later(() => slug.matches(':hover') || slug.classList.remove('is-icon'), 90);
  }

  // ---- afterwards: the slugs show their icons
  const show = async (slug, ms = 0) => {
    await loadIcons();
    if (!faceOf(slug)) return;
    slug.classList.add('is-icon');
    if (ms) {
      clearTimeout(slug._iconT);
      slug._iconT = setTimeout(() => {
        if (!slug.matches(':hover')) slug.classList.remove('is-icon');
      }, ms);
    }
  };
  const hide = (slug) => {
    clearTimeout(slug._iconT);
    slug.classList.remove('is-icon');
  };

  // pointing at one turns it into its icon until you leave
  const onOver = (e) => {
    if (e.pointerType === 'touch') return;
    const slug = e.target.closest?.('.skill');
    if (slug && !slug.contains(e.relatedTarget)) {
      tried.add(slug);
      show(slug);
    }
  };
  const onOut = (e) => {
    if (e.pointerType === 'touch') return;
    const slug = e.target.closest?.('.skill');
    if (slug && !slug.contains(e.relatedTarget)) hide(slug);
  };
  // a tap (touch) turns it for a moment
  const onClick = (e) => {
    const slug = e.target.closest?.('.skill');
    if (!slug) return;
    tried.add(slug);
    show(slug, 1300);
  };
  // a ripple from a click on the paper nearby: each slug it reaches flashes its icon as the wave passes
  const onPress = (e) => {
    if (prefs.reduced || !settings.ripples) return;
    const { x, y } = e.detail;
    const box = section.getBoundingClientRect();
    if (y < box.top - NEAR_WAVE || y > box.bottom + NEAR_WAVE) return;
    for (const slug of slugs) {
      if (!slug.classList.contains('is-landed') && !prefs.reduced) continue;
      const r = slug.getBoundingClientRect();
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const d = Math.hypot(dx, dy);
      if (d > NEAR_WAVE) continue;
      const wait = (d / RIPPLE_SPEED) * 1000;
      const t = setTimeout(() => {
        timers.delete(t);
        show(slug, 950);
      }, wait);
      timers.add(t);
    }
  };
  section.addEventListener('pointerover', onOver);
  section.addEventListener('pointerout', onOut);
  section.addEventListener('click', onClick);
  window.addEventListener('life:press', onPress);

  return () => {
    clearInterval(beat);
    observers.forEach((o) => o.disconnect());
    timers.forEach(clearTimeout);
    slugs.forEach((s) => clearTimeout(s._iconT));
    section.removeEventListener('pointerover', onOver);
    section.removeEventListener('pointerout', onOut);
    section.removeEventListener('click', onClick);
    window.removeEventListener('life:press', onPress);
    section.classList.remove('skills-await');
    layer?.remove();
  };
}
