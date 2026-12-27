import { startTransition, useEffect, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * The page comes in two parts. The front page is drawn first, on its own; everything after it
 * is another file (src/rest.jsx), asked for at the same time, and set a section to a frame
 * while the name's being printed. So nobody waits for ten sections to see one, and a slow
 * machine is never held up for longer than a section takes. By the time the opening's over
 * it's all there.
 *
 * Somebody who's been here already this visit (a reload, part way down perhaps) gets it whole
 * from the start, or the browser couldn't put them back where they were.
 */
let done;
/** Resolves when every section's on the page. */
export const whole = new Promise((yes) => (done = yes));

const get = () => import('../rest').then((m) => m.default);
let asked = null;
/** (Asked for again if it doesn't come.) */
export const loadRest = () => (asked ||= get().catch(() => new Promise((r) => setTimeout(r, 1200)).then(get)));

/** The next frame, once this one's been shown (or in a moment, in a tab nobody's looking at). */
function nextFrame(fn) {
  let t = 0;
  const go = () => {
    cancelAnimationFrame(raf);
    clearTimeout(late);
    t = setTimeout(fn);
  };
  const raf = requestAnimationFrame(go);
  const late = setTimeout(go, 250);
  return () => (cancelAnimationFrame(raf), clearTimeout(late), clearTimeout(t));
}

/** The sections so far. `all`: every one of them, if they're here already. */
export function useRest(all) {
  const [rest, setRest] = useState(all);
  const [n, setN] = useState(all ? all.length : 0);
  useEffect(() => {
    if (rest) return;
    let off = false;
    loadRest().then((r) => !off && setRest(r)).catch(() => done()); // (the front page is better than nothing)
    return () => (off = true);
  }, [rest]);
  useEffect(() => {
    if (!rest) return;
    if (n < rest.length) return nextFrame(() => startTransition(() => setN(n + 1)));
    ScrollTrigger.refresh(); // (everything's where it's going to be)
    done();
  }, [rest, n]);
  return rest ? rest.slice(0, n) : [];
}
