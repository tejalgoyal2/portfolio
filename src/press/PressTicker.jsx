import { Fragment, useEffect, useRef } from 'react';
import { gsap } from 'gsap';

/**
 * The wire — a newsroom crawl under the nameplate. Mostly monospace dispatch
 * type with the occasional handwritten red aside slipped in, the way an editor
 * scribbles in a margin.
 *
 * The crawl is driven off the shared gsap.ticker (the one Lenis already pumps),
 * not a CSS keyframe: each frame we advance translate3d by a base speed *plus* a
 * term proportional to the current Lenis scroll velocity. So it idles at a slow
 * dispatch pace and quickens as you scroll — the band reacts to the page moving,
 * then settles. Transform-only, so it's compositor-cheap with zero reflow. Two
 * identical runs let the position wrap at one run-width for a seamless loop.
 * Pauses on hover (read it); holds dead still under reduced motion.
 */
const WIRE = [
  { t: 'DEVELOPING — ENGINEER SHIPS SIDE PROJECT, STARTS ANOTHER BY LUNCH' },
  { t: 'correction: the bug was mine', pen: true },
  { t: 'SCIENCE — HEART FOUND INSIDE TIMES TABLE' },
  { t: 'SPORTS — CUBE SOLVED, CROWD GOES MILD' },
  { t: 'the banana bread is ready, the code isn’t', pen: true },
  { t: 'F1 — WEEKENDS ARE SPOKEN FOR' },
  { t: 'COURTS — SUDOKU AD STILL NOT FORGIVEN' },
  { t: 'CLASSIFIEDS — INTERESTING PROBLEMS WANTED' },
  { t: '1,000+ trees planted, none of them binary', pen: true },
];

function Run() {
  return (
    <div className="wire-run">
      {WIRE.map((item, i) => (
        <Fragment key={i}>
          <span className={`wire-item${item.pen ? ' wire-item--pen' : ''}`}>{item.t}</span>
          <span className="wire-sep" aria-hidden="true">◆</span>
        </Fragment>
      ))}
    </div>
  );
}

export default function PressTicker() {
  const wireRef = useRef(null);
  const trackRef = useRef(null);

  useEffect(() => {
    const wire = wireRef.current;
    const track = trackRef.current;
    if (!wire || !track) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // One run-width — the wrap point. Recompute on resize / late font swap.
    let half = track.scrollWidth / 2;
    const recompute = () => { half = track.scrollWidth / 2; };
    window.addEventListener('resize', recompute);
    document.fonts?.ready.then(recompute);
    // the pen's items are set in Caveat, which only comes in after load (life/fonts.js)
    document.fonts?.addEventListener('loadingdone', recompute);

    let paused = false;
    // off screen it doesn't crawl at all
    let seen = true;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(wire);
    const onEnter = () => { paused = true; };
    const onLeave = () => { paused = false; };
    wire.addEventListener('pointerenter', onEnter);
    wire.addEventListener('pointerleave', onLeave);

    const BASE = 26;       // px/s — the idle dispatch crawl
    const BOOST = 4;       // scroll velocity → extra px/s
    const MAX_BOOST = 300; // cap so a hard flick quickens, never smears
    let x = 0;
    let boost = 0; // the extra speed from scrolling: quick to come, slow to go
    let run = 1; // 1 = crawling, 0 = held still (pointing at it)

    const tick = (time, dt) => {
      if (!seen || half <= 0) return;
      const s = Math.min(0.1, dt / 1000);
      const lenis = window.__lenis;
      const want = Math.min((lenis ? Math.abs(lenis.velocity) : 0) * BOOST, MAX_BOOST);
      // the left-leaning bell: it picks up almost at once, then takes its time settling back
      boost += (want - boost) * (1 - Math.exp(-s / (want > boost ? 0.08 : 0.9)));
      // and it eases to a stop under the pointer, then pulls away again
      run += ((paused ? 0 : 1) - run) * (1 - Math.exp(-s / (paused ? 0.18 : 0.45)));
      if (run < 0.002 && paused) return;
      x -= (BASE + boost) * run * s;
      if (x <= -half) x += half;
      track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    };

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      io.disconnect();
      window.removeEventListener('resize', recompute);
      document.fonts?.removeEventListener('loadingdone', recompute);
      wire.removeEventListener('pointerenter', onEnter);
      wire.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div className="wire" role="presentation" aria-hidden="true" ref={wireRef} data-ground="ink">
      <div className="wire-track" ref={trackRef}>
        <Run />
        <Run />
      </div>
    </div>
  );
}
