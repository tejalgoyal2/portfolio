import { gsap } from 'gsap';
import { scroll } from './scroll';

/**
 * For anything that happens once: not until there's somebody looking at it.
 *
 *   onSeen(el, fn, { part, calm, by, passed })  → cancel
 *
 *   part     how much of it has to be on the screen, 0 to 1 (of the screen, if it's taller)
 *   calm     and the page going no quicker than this, px/s: they've stopped, or nearly
 *   by       or, however quick they're going, its top's come this far up the screen (0.7: a
 *            bit under a third of the way), so nothing's missing for somebody who doesn't stop
 *   passed   and if it's gone by off the top without any of that, run it anyway (jumped right
 *            over, too: then it's there already for whoever comes back up)
 *
 * Two rules, then, for what's put on this page. What people come to read (a headline, a
 * figure) uses `by` and `passed`: it can be seen late, never missed, and never leaves a hole
 * where somebody's stopped. What's there for show (the plane over the writing) uses neither:
 * it waits, and what's under it is there all along.
 */
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);

export function onSeen(el, fn, { part = 0.5, calm = 500, by = 0, passed = false } = {}) {
  let showing = false;
  let ticking = false;
  const tick = () => {
    if (!document.hidden && Math.abs(scroll.v) <= calm) go();
  };
  const listen = (on) => {
    if (on === ticking) return;
    ticking = on;
    if (on) gsap.ticker.add(tick);
    else gsap.ticker.remove(tick);
  };
  const stop = () => {
    listen(false);
    io.disconnect();
    up?.disconnect();
  };
  const go = () => {
    stop();
    fn();
  };
  const io = new IntersectionObserver(
    (all) => {
      const e = all[all.length - 1];
      const room = Math.min(e.boundingClientRect.height, e.rootBounds?.height || window.innerHeight) || 1;
      showing = e.isIntersecting && e.intersectionRect.height / room >= part - 0.01;
      if (passed && !e.isIntersecting && e.boundingClientRect.bottom < 0) return go();
      listen(showing);
    },
    { threshold: STEPS }
  );
  const up = by
    ? new IntersectionObserver(([e]) => e.isIntersecting && go(), { rootMargin: `${passed ? 99999 : 0}px 0px ${((by - 1) * 100).toFixed(1)}% 0px` })
    : null;
  io.observe(el);
  up?.observe(el);
  return stop;
}
