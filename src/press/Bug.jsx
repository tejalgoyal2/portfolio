import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { pointer } from '../life/pointer';
import { prefs } from '../life/prefs';
import { scroll } from '../life/scroll';
import { onLayout } from '../life/layout';
import { handHTML } from '../life/hand';
import { afterPrint } from '../life/idle';
import { found } from '../life/discover';
import { iconSet } from '../life/iconSet';

/**
 * A bug loose in the empty paper beside the Projects headline: one of the hand-drawn
 * icons, wandering about on its own, legs going. Go after it and it's off like a shot, and
 * the first time or two you're nearly on it, it jumps out from under you. But it's a
 * sprinter: every second of being chased costs it, so whoever doesn't get it at once finds
 * it slower and slower, until it's puffing along and anybody could. One click on it, or
 * near enough, and that's that: a headstone where it was, and its soul floats up out of it.
 * A while later another one wanders in, fresh, because there's always another one.
 *
 * (It's been too hard, with three lives, and too slow. It starts quick now and gives you a
 * hand by itself: Tejal, 2026-12-25.)
 *
 * One small element moved with a transform, only while it's on screen; its
 * place on the page is measured when the layout changes, never per frame.
 * Reduced motion: it sits still (you can still squash it).
 */
const SPEED = 52; // px/s, ambling
const FRESH = 265; // px/s, running, to begin with
const SPENT = 95; // px/s, when it's run itself out
const TIRES = 3.2; // s of being chased that take most of it out of it
const NEAR = 130; // px: this close and it notices
const REACH = 46; // px: a click this close gets it
const JINK = 62; // px: this close, and it jumps
const LEAP = 520; // px/s, for as long as a jump lasts
const JINK_FOR = 0.17; // s
const JINKS = 2; // it's only got so many in it
const GLOAT = 'i’m fast af baby';
const PUFFED = 'ok… ok… slow down';

// its headstone, hand-drawn
const STONE = `<svg viewBox="0 0 36 34" aria-hidden="true">
  <path class="stone" d="M6 32V13C6 6.5 11.4 2 18 2s12 4.5 12 11v19Z"/>
  <path class="stone-grass" d="M2 32.5h32M4 32l1.5-3.5M9 32l-1-3M27 32l1.4-3.2M32 32l-1.2-2.8"/>
  <text x="18" y="21" text-anchor="middle">RIP</text>
</svg>`;
// its soul, the way anime draws one leaving: a round little head on a long wisp
// of a tail, eyes wide, mouth open. Now and then it's wearing a blindfold.
const SOUL = (blind) => `<svg viewBox="0 0 40 72" aria-hidden="true">
  <path class="soul-body" d="M8 14a12 12 0 0 1 24 0c0 7-3 11-6 15-3 4-4 8-3 13 1 5 4 9 2 14-2 4-6 6-9 9 2-4 3-7 1-11-2-4-6-7-6-13 0-5 3-9 3-13C10 25 8 21 8 14Z"/>
  ${
    blind
      ? '<path class="soul-band" d="M6.5 10.5h27v5.5h-27z M33 12l5 -2.5 M33 14.5l4.5 2"/><path class="soul-face" d="M17.5 21.5q2.5 2.2 5 0"/>'
      : '<circle class="soul-face" cx="15" cy="13" r="2.4"/><circle class="soul-face" cx="25" cy="13" r="2.4"/><circle class="soul-dot" cx="15" cy="13" r="0.8"/><circle class="soul-dot" cx="25" cy="13" r="0.8"/><ellipse class="soul-face" cx="20" cy="20.5" rx="2" ry="2.6"/>'
  }
</svg>`;

export default function Bug() {
  const zoneRef = useRef(null);
  const bugRef = useRef(null);
  const sayRef = useRef(null);

  useEffect(() => {
    const zone = zoneRef.current;
    const bug = bugRef.current;
    const say = sayRef.current;
    if (!zone || !bug) return;
    let alive = false;
    let cancelled = false;
    // its drawing comes from the icon set, a big file: fetched once the page has printed.
    // (No drawing, no bug)
    const stopIcons = afterPrint(() => {
      iconSet().then(({ ICON }) => {
        if (cancelled || !ICON.bug) return;
        bug.insertAdjacentHTML('afterbegin', ICON.bug);
        spawn();
      });
    });

    let W = 1;
    let H = 1;
    let left = 0;
    let docTop = 0;
    const measure = () => {
      W = zone.clientWidth;
      H = zone.clientHeight;
      const r = zone.getBoundingClientRect();
      left = r.left;
      docTop = r.top + scroll.y;
    };
    measure();
    const offLayout = onLayout(measure);

    const b = { x: 0, y: 0, th: 0, v: SPEED, t: 0 };
    let sayFor = 0;
    let sayW = 0;
    let chased = 0; // s, this one
    let gloated = false;
    let puffed = false;
    let jinks = 0;
    let jink = 0; // s left of a jump
    let ready = 0; // s till it could again
    const hush = () => {
      sayFor = 0;
      say?.classList.remove('is-on');
    };
    const speak = (text, secs) => {
      if (!say) return;
      say.innerHTML = handHTML(text);
      sayW = say.offsetWidth;
      say.classList.add('is-on');
      sayFor = secs;
    };
    const spawn = () => {
      // in from an edge, heading inwards
      const edge = (Math.random() * 3) | 0;
      b.x = edge === 0 ? W + 20 : edge === 1 ? Math.random() * W : W * (0.3 + Math.random() * 0.7);
      b.y = edge === 0 ? Math.random() * H : edge === 1 ? H + 20 : -20;
      b.th = Math.atan2(H / 2 - b.y, W / 2 - b.x);
      if (prefs.reduced) Object.assign(b, { x: W * 0.6, y: H * 0.5 });
      chased = jinks = jink = ready = 0;
      gloated = puffed = false;
      alive = true;
      bug.classList.remove('is-squashed');
    };

    let on = false;
    const io = new IntersectionObserver(([e]) => (on = e.isIntersecting));
    io.observe(zone);

    let dash = 0;
    const tick = (time, deltaMs) => {
      if (!on || !alive || document.hidden) return;
      const dt = Math.min(0.05, deltaMs / 1000);
      let hurrying = false;
      if (!prefs.reduced) {
        b.t += dt;
        const px = pointer.x - left;
        const py = pointer.y - (docTop - scroll.y);
        const far = pointer.active ? Math.hypot(px - b.x, py - b.y) : Infinity;
        hurrying = far < NEAR;
        // nearly had it: off to one side, whichever has more paper
        jink = Math.max(0, jink - dt);
        ready = Math.max(0, ready - dt);
        if (far < JINK && !jink && !ready && jinks < JINKS && chased > 0.05) {
          jinks++;
          jink = JINK_FOR;
          ready = 0.8;
          const away = Math.atan2(b.y - py, b.x - px);
          const room = (a) => Math.min(b.x + Math.cos(a) * 90, W - b.x - Math.cos(a) * 90, b.y + Math.sin(a) * 90, H - b.y - Math.sin(a) * 90);
          b.th = room(away + 1.1) > room(away - 1.1) ? away + 1.1 : away - 1.1;
        }
        let want = jink ? b.th : hurrying ? Math.atan2(b.y - py, b.x - px) : b.th + Math.sin(b.t * 0.9) * 0.9 * dt + (Math.random() - 0.5) * 1.6 * dt;
        // keep to the paper: turn back towards the middle near the edges
        const m = 24;
        if (b.x < m || b.x > W - m || b.y < m || b.y > H - m) want = Math.atan2(H / 2 - b.y, W / 2 - b.x);
        const turn = Math.atan2(Math.sin(want - b.th), Math.cos(want - b.th));
        b.th += turn * Math.min(1, dt * (hurrying ? 7 : 2.5));
        const run = SPENT + (FRESH - SPENT) * Math.exp(-chased / TIRES);
        b.v += ((jink ? LEAP : hurrying ? run : SPEED) - b.v) * Math.min(1, dt * (jink ? 30 : 7));
        b.x = Math.max(-24, Math.min(W + 24, b.x + Math.cos(b.th) * b.v * dt));
        b.y = Math.max(-24, Math.min(H + 24, b.y + Math.sin(b.th) * b.v * dt));
        chased += hurrying ? dt : 0;
        if (!gloated && chased > 0.9) {
          gloated = true;
          speak(GLOAT, 2.2);
        } else if (!puffed && chased > 6) {
          puffed = true;
          speak(PUFFED, 2.4);
        }
      }
      if (sayFor > 0 && (sayFor -= dt) <= 0) hush();
      // its legs going: a little waddle as it walks; speed lines when it hurries
      const waddle = prefs.reduced ? 0 : Math.sin(b.t * (b.v / 3)) * 7;
      bug.style.transform = `translate3d(${(b.x - 20).toFixed(1)}px,${(b.y - 20).toFixed(1)}px,0) rotate(${((b.th * 180) / Math.PI + 90 + waddle).toFixed(1)}deg)`;
      dash += ((b.v > 150 ? 1 : 0) - dash) * Math.min(1, dt * 10);
      bug.style.setProperty('--dash', dash.toFixed(2));
      if (sayFor > 0 && say) {
        // the bubble rides along just above it, its tail on the bug; near an
        // edge the bubble slides along so it stays whole, the tail doesn't
        const shift = Math.max(sayW / 2 + 4 - b.x, Math.min(0, W - sayW / 2 - 4 - b.x));
        say.style.transform = `translate3d(${b.x.toFixed(1)}px,${(b.y - 16).toFixed(1)}px,0)`;
        say.style.setProperty('--shift', `${shift.toFixed(1)}px`);
      }
    };
    gsap.ticker.add(tick);

    let next = 0;
    const got = () => {
      alive = false;
      hush();
      bug.classList.add('is-squashed');
      found('bug');
      // its soul floats up out of it, swaying, and fades
      if (!prefs.reduced) {
        const soul = document.createElement('span');
        soul.className = 'cf-bug-soul';
        soul.innerHTML = SOUL(Math.random() < 0.3);
        soul.style.left = `${b.x}px`;
        soul.style.top = `${b.y - 10}px`;
        zone.appendChild(soul);
        const sway = (k) => `translate(${(Math.sin(k * Math.PI * 2.2) * 8).toFixed(1)}px, ${(-k * 110).toFixed(1)}px) rotate(${(Math.sin(k * Math.PI * 2.2 + 0.6) * 7).toFixed(1)}deg)`;
        const a = soul.animate(
          [
            { transform: `${sway(0)} scale(0.3, 0.15)`, opacity: 0 },
            { transform: `${sway(0.08)} scale(0.9, 1.1)`, opacity: 0.95, offset: 0.12 },
            { transform: `${sway(0.25)} scale(1)`, opacity: 0.95, offset: 0.3 },
            { transform: `${sway(0.5)} scale(1)`, opacity: 0.8, offset: 0.55 },
            { transform: `${sway(0.75)} scale(1.04, 0.98)`, opacity: 0.45, offset: 0.78 },
            { transform: `${sway(1)} scale(1.1, 1.05)`, opacity: 0 },
          ],
          { duration: 2600, easing: 'cubic-bezier(0.3, 0.6, 0.4, 1)' }
        );
        a.onfinish = () => soul.remove();
      }
      // and a headstone fades up where it fell, stays a moment, and fades away
      const stone = document.createElement('span');
      stone.className = 'cf-bug-stone';
      stone.innerHTML = STONE;
      stone.style.left = `${b.x}px`;
      stone.style.top = `${b.y}px`;
      zone.appendChild(stone);
      const st = stone.animate(
        [
          { opacity: 0, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'translateY(0)', offset: 0.14 },
          { opacity: 1, transform: 'translateY(0)', offset: 0.78 },
          { opacity: 0, transform: 'translateY(0)' },
        ],
        { duration: prefs.reduced ? 2400 : 3600, easing: 'ease-in-out' }
      );
      st.onfinish = () => stone.remove();
      clearTimeout(next);
      next = setTimeout(spawn, 5000 + Math.random() * 4000);
    };
    // on it, or as good as
    const press = (e) => {
      if (!on || !alive || e.button) return;
      const near = Math.hypot(e.clientX - left - b.x, e.clientY - (docTop - scroll.y) - b.y) < REACH;
      if (!near && !bug.contains(e.target)) return;
      if (e.target.closest?.('a, button')) return;
      e.stopPropagation(); // (not a ripple as well)
      got();
    };
    window.addEventListener('pointerdown', press, true);

    return () => {
      cancelled = true;
      stopIcons();
      gsap.ticker.remove(tick);
      window.removeEventListener('pointerdown', press, true);
      io.disconnect();
      offLayout();
      clearTimeout(next);
    };
  }, []);

  return (
    <div ref={zoneRef} className="cf-bugzone" aria-hidden="true">
      <span ref={bugRef} className="cf-bug is-squashed">
        <svg className="cf-bug-dash" viewBox="0 0 40 30">
          <path d="M12 2v12M20 6v18M28 2v12" />
        </svg>
      </span>
      <span ref={sayRef} className="cf-bug-say" />
    </div>
  );
}
