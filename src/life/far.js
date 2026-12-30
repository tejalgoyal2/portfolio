import { gsap } from 'gsap';

/**
 * What nobody's near isn't painted. A page this long is a couple of hundred layers, and the
 * browser goes through all of them for every frame, seen or not: on a slow machine that was most
 * of what the page cost, and it got worse the further down you were.
 *
 * So whatever's more than a screen away is left to the browser's own `content-visibility: auto`
 * (.is-far, base.css): it's still there to be searched, tabbed to and read out, and it still
 * takes up exactly the room it did, because its height is pinned first. It's only ever on
 * something that's far: up close it would cut off whatever hangs over a section's edge.
 *
 * A new width, or new fonts, and the pins are wrong: they all come off at once, before anybody
 * measures anything, and go back when it's been quiet for a moment.
 */
const NEAR = '100% 0px'; // a screen above, and one below (nearer than that makes no difference: the browser keeps about as much ready)
const QUIET = 600; // ms
const EDGES = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'];

export function startFar(main = document.getElementById('top')) {
  if (!main || !window.CSS?.supports?.('content-visibility', 'auto')) return () => {};
  const far = (el) => {
    const cs = getComputedStyle(el);
    const inside = EDGES.reduce((h, k) => h - (parseFloat(cs[k]) || 0), el.getBoundingClientRect().height);
    el.style.containIntrinsicBlockSize = `${inside}px`;
    el.classList.add('is-far');
  };
  const near = (el) => {
    el.classList.remove('is-far');
    el.style.containIntrinsicBlockSize = '';
  };
  const io = new IntersectionObserver((all) => all.forEach((e) => (e.isIntersecting ? near : far)(e.target)), { rootMargin: NEAR });
  const watch = () => [...main.children].forEach((el) => io.observe(el));
  const soon = gsap.delayedCall(QUIET / 1000, watch);
  const loose = () => {
    io.disconnect();
    [...main.children].forEach(near);
    soon.restart(true);
  };
  window.addEventListener('resize', loose, true);
  document.fonts?.addEventListener('loadingdone', loose);
  return () => {
    window.removeEventListener('resize', loose, true);
    document.fonts?.removeEventListener('loadingdone', loose);
    loose();
    soon.kill();
  };
}
