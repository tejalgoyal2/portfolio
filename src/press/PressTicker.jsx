import { Fragment, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { BLOG_POSTS } from '../data/blog';
import { PROJECTS } from '../data/projects';
import { primaryLink } from '../../lib/agent-content';
import { useBideDays } from '../life/bide';
import { scroll } from '../life/scroll';

/**
 * FOR WHOEVER WORKS ON THE STRIP NEXT
 *
 * What it is: a ticker tape under the front page with what's new. Every item goes
 * somewhere, and it's a tape: take hold of it and pull it along, or throw it, and it
 * settles back to its own pace. It quickens when the page is scrolled, too.
 * To add news: a line in `news`, in capitals, with where it goes. Keep it to things that
 * are true today and will be next month; numbers come from the data, not from here.
 * The `pen` ones are asides in red, and go nowhere.
 * Rules: one line high, never blinks, never stops anybody. It's driven off the shared
 * gsap.ticker, transform only, and not at all while it's off screen. Everything in it is
 * said properly somewhere else on the page, so it's hidden from screen readers.
 * Not used yet: a line for whatever was pushed to GitHub last.
 */
const at = (name) => primaryLink(PROJECTS.find((p) => p.name === name) || {});
const news = (days) => [
  { t: `NEW ON THE BLOG: ${BLOG_POSTS[0].title}`, to: BLOG_POSTS[0].url },
  { t: 'scroll down, and the cube solves itself', pen: true },
  { t: `BIDE: ${days} DAYS IN A ROW CLOSER THAN THE OFFICIAL BUS TIMES`, to: at('bide') },
  { t: 'DIME CAN READ YOUR RECEIPTS NOW', to: at('dime') },
  { t: 'give this a pull', pen: true },
  { t: 'VOID IS OUT FOR MAC, FREE AND OPEN SOURCE', to: at('void') },
  { t: 'CHAINLOG: 592 CRASHES, NOTHING LOST', to: at('chainlog') },
  { t: 'WIKI: ONE NEW LESSON, EVERY DAY', to: at('wiki') },
  { t: 'AI AGENTS: THERE’S A PAGE HERE FOR YOU', to: '/agents' },
];

function Run({ items }) {
  return (
    <div className="wire-run">
      {items.map((item, i) => (
        <Fragment key={i}>
          {item.to ? (
            <a className="wire-item" href={item.to} target="_blank" rel="noopener noreferrer" tabIndex={-1} draggable="false">
              {item.t}
            </a>
          ) : (
            <span className={`wire-item${item.pen ? ' wire-item--pen' : ''}`}>{item.t}</span>
          )}
          <span className="wire-sep">◆</span>
        </Fragment>
      ))}
    </div>
  );
}

const CRAWL = 26; // px/s, left to itself
const BOOST = 0.07; // of the page's own speed
const MOST = 300; // px/s, so a hard flick quickens it and never smears it

export default function PressTicker() {
  const wireRef = useRef(null);
  const trackRef = useRef(null);
  const items = news(useBideDays());

  useEffect(() => {
    const wire = wireRef.current;
    const track = trackRef.current;
    if (!wire || !track) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // one run's width is where it wraps. Again on a resize, and when the faces come in
    let half = track.scrollWidth / 2;
    const recompute = () => (half = track.scrollWidth / 2);
    const size = new ResizeObserver(recompute);
    size.observe(track);

    let seen = true;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(wire);

    let x = 0;
    let boost = 0; // the extra speed from scrolling: quick to come, slow to go
    let run = 1; // 1 crawling, 0 held still (the pointer's on it)
    let paused = false;
    let throwV = 0; // px/s it was let go at
    let held = null; // { id, x, t, v, far }

    const put = () => {
      x = ((x % half) - half) % half; // (-half, 0], whichever way it's been pulled
      track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    };
    const tick = (time, dt) => {
      if (!seen || half <= 0 || held) return;
      const s = Math.min(0.1, dt / 1000);
      const want = Math.min(Math.abs(scroll.v) * BOOST, MOST);
      boost += (want - boost) * (1 - Math.exp(-s / (want > boost ? 0.08 : 0.9)));
      run += ((paused ? 0 : 1) - run) * (1 - Math.exp(-s / (paused ? 0.18 : 0.45)));
      throwV *= Math.exp(-s / 0.75);
      if (run < 0.002 && Math.abs(throwV) < 2) return;
      x += (throwV - (CRAWL + boost) * run) * s;
      put();
    };
    if (!still) gsap.ticker.add(tick);

    const enter = () => (paused = true);
    const leave = () => (paused = false);
    const down = (e) => {
      if (e.button) return;
      held = { id: e.pointerId, x: e.clientX, t: performance.now(), v: 0, far: 0 };
      throwV = 0;
    };
    const move = (e) => {
      if (!held || e.pointerId !== held.id) return;
      const dx = e.clientX - held.x;
      const now = performance.now();
      held.far += Math.abs(dx);
      if (held.far > 5 && !wire.classList.contains('is-held')) {
        wire.classList.add('is-held');
        wire.setPointerCapture?.(e.pointerId);
      }
      held.v = held.v * 0.6 + ((dx / Math.max(1, now - held.t)) * 1000) * 0.4;
      Object.assign(held, { x: e.clientX, t: now });
      if (held.far <= 5) return;
      x += dx;
      put();
    };
    const up = (e) => {
      if (!held || e.pointerId !== held.id) return;
      if (held.far > 5 && performance.now() - held.t < 90) throwV = Math.max(-2600, Math.min(2600, held.v));
      const pulled = held.far > 5;
      held = null;
      if (pulled) setTimeout(() => wire.classList.remove('is-held')); // (after the click it would have been)
    };
    // letting go of it isn't asking for what's under the pointer
    const click = (e) => {
      if (!wire.classList.contains('is-held')) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const on = [['pointerenter', enter], ['pointerleave', leave], ['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['click', click, true], ['dragstart', (e) => e.preventDefault()]];
    on.forEach((l) => wire.addEventListener(...l));
    return () => {
      gsap.ticker.remove(tick);
      io.disconnect();
      size.disconnect();
      on.forEach((l) => wire.removeEventListener(...l));
    };
  }, []);

  return (
    <div className="wire" role="presentation" aria-hidden="true" ref={wireRef} data-ground="ink">
      <div className="wire-track" ref={trackRef}>
        <Run items={items} />
        <Run items={items} />
      </div>
    </div>
  );
}
