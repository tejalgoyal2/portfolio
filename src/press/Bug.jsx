import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { pointer } from '../life/pointer';
import { prefs } from '../life/prefs';
import { scroll } from '../life/scroll';
import { onLayout } from '../life/layout';
import { handHTML } from '../life/hand';
import { afterPrint } from '../life/idle';
import { found, isFound } from '../life/discover';
import { onSeen } from '../life/seen';
import { iconSet } from '../life/iconSet';

/**
 * A bug loose in the empty paper beside the Projects headline: one of the hand-drawn
 * icons, wandering about on its own, legs going. Go after it and it scurries off, speed
 * lines trailing, and every time you nearly have it, it jinks out from under the cursor. A
 * click beside it only makes it jump. But running costs it breath: four or five jumps in a
 * row and it has to stop and pant, and that's when to get it. One hit and it's gone: a
 * headstone where it was, and its soul floats up out of it. A while later another one
 * wanders in, because there's always another one. When you first get to it, it dares you to
 * (three times at most, and not once you've had a go), or nobody'd know it can be clicked.
 *
 * (Three lives was too hard, and slower than this too easy. These are the speeds it
 * started with, and they're right: Tejal, 2026-12-26.)
 *
 * One small element moved with a transform, only while it's on screen; its
 * place on the page is measured when the layout changes, never per frame.
 * Reduced motion: it sits still (you can still squash it).
 */
const SPEED = 34; // px/s, ambling
const FLEE = 230; // px/s, running away
const NEAR = 130; // px: this close and it notices
const JINK = 74; // px: this close and it jumps
const LEAP = 560; // px/s, for as long as a jump lasts
const JINK_FOR = 0.2; // s
const BREATH = 0.22; // what a jump costs, out of 1
const PANT = 0.95; // s it needs to get it back
const REACH = 23; // px: a click this close to its middle has hit it
const DARES = ['bet you can’t click me', 'go on. click me', 'scared of a little bug?'];
const DARE_AGAIN = 7; // s between them
const GLOAT = 'i’m fast af baby';
const TAUNTS = ['too slow!', 'nope', 'zoom zoom', 'nice try'];
const PUFFED = ['huff… huff…', 'one sec…', 'ok ok, timeout'];
const any = (list) => list[(Math.random() * list.length) | 0];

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
    let taunt = 0; // when, in seconds of being chased, it says something next
    let breath = 1; // how much running it has left in it
    let jink = 0; // s left of a jump
    let side = 1; // which way it's jumping
    let pant = 0; // s until it's got its breath back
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
      chased = jink = pant = 0;
      breath = 1;
      gloated = false;
      alive = true;
      bug.classList.remove('is-squashed');
    };

    // ---- the dare: once somebody's stopped here, till they've had a go
    let dares = isFound('bug') ? [] : [...DARES];
    let dareIn = Infinity;
    const offSeen = onSeen(zone, () => (dareIn = 0.9), { part: 0.6, calm: 200 });

    let on = false;
    const io = new IntersectionObserver(([e]) => (on = e.isIntersecting));
    io.observe(zone);

    let dash = 0;
    const tick = (time, deltaMs) => {
      if (!on || !alive || document.hidden) return;
      const dt = Math.min(0.05, deltaMs / 1000);
      if (!prefs.reduced) {
        b.t += dt;
        const px = pointer.x - left;
        const py = pointer.y - (docTop - scroll.y);
        const far = pointer.active ? Math.hypot(px - b.x, py - b.y) : Infinity;
        const close = far < NEAR;
        pant = Math.max(0, pant - dt);
        jink = Math.max(0, jink - dt);
        let want = b.th + Math.sin(b.t * 0.9) * 0.9 * dt + (Math.random() - 0.5) * 1.6 * dt;
        let speed = SPEED;
        if (pant) {
          speed = close ? SPEED * 1.6 : 0; // it can hardly walk
          breath = Math.min(1, breath + (dt / PANT) * 0.95);
        } else if (close) {
          want = Math.atan2(b.y - py, b.x - px);
          speed = FLEE;
          chased += dt;
          if (!jink && far < JINK) {
            if (breath < BREATH) {
              pant = PANT;
              speak(any(PUFFED), PANT);
            } else {
              // out from under it, sideways, to whichever side has the room
              breath -= BREATH;
              jink = JINK_FOR;
              side = Math.cos(want + 1.35) * (W / 2 - b.x) + Math.sin(want + 1.35) * (H / 2 - b.y) > 0 ? 1 : -1;
            }
          }
        } else breath = Math.min(1, breath + dt * 0.22);
        if (jink) {
          want += side * 1.35;
          speed = LEAP;
        }
        // keep to the paper: turn back towards the middle near the edges
        const m = 24;
        if (b.x < m || b.x > W - m || b.y < m || b.y > H - m) want = Math.atan2(H / 2 - b.y, W / 2 - b.x);
        const turn = Math.atan2(Math.sin(want - b.th), Math.cos(want - b.th));
        b.th += turn * Math.min(1, dt * (jink ? 40 : speed > SPEED ? 9 : 2.5));
        b.v += (speed - b.v) * Math.min(1, dt * (jink ? 30 : pant ? 12 : 5));
        b.x = Math.max(-24, Math.min(W + 24, b.x + Math.cos(b.th) * b.v * dt));
        b.y = Math.max(-24, Math.min(H + 24, b.y + Math.sin(b.th) * b.v * dt));
        if (!gloated && chased > 1.3) {
          gloated = true;
          taunt = chased + 3;
          speak(GLOAT, 2.4);
        } else if (gloated && chased > taunt && sayFor <= 0) {
          taunt = chased + 3 + Math.random() * 3;
          speak(any(TAUNTS), 1.6);
        }
      }
      if (chased > 0.6) dares = [];
      if (dares.length && (dareIn -= dt) <= 0 && b.x > 20 && b.x < W - 20 && b.y > 30) {
        // (only where they can see who's talking)
        const y = zone.getBoundingClientRect().top + b.y;
        dareIn = 0.3;
        if (y > 110 && y < window.innerHeight - 50) {
          dareIn = DARE_AGAIN;
          speak(dares.shift(), 4);
        }
      }
      if (sayFor > 0 && (sayFor -= dt) <= 0) hush();
      // its legs going: a little waddle as it walks; speed lines when it hurries
      const waddle = prefs.reduced ? 0 : pant ? Math.sin(b.t * 16) * 2.5 : Math.sin(b.t * (b.v / 3)) * 7;
      bug.style.transform = `translate3d(${(b.x - 20).toFixed(1)}px,${(b.y - 20).toFixed(1)}px,0) rotate(${((b.th * 180) / Math.PI + 90 + waddle).toFixed(1)}deg)`;
      dash += ((b.v > SPEED * 2.2 ? 1 : 0) - dash) * Math.min(1, dt * 10);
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
    // on it, that's it; beside it, it jumps
    const press = (e) => {
      if (!on || !alive || e.button || e.target.closest?.('a, button')) return;
      const far = Math.hypot(e.clientX - left - b.x, e.clientY - (docTop - scroll.y) - b.y);
      if (far < REACH) {
        e.stopPropagation(); // (not a ripple as well)
        got();
      } else if (far < NEAR && !pant && !prefs.reduced) {
        jink = JINK_FOR * 1.3;
        side = Math.random() < 0.5 ? -1 : 1;
      }
    };
    window.addEventListener('pointerdown', press, true);

    return () => {
      cancelled = true;
      stopIcons();
      offSeen();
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
