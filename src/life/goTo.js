import { scroll } from './scroll';

/**
 * Take the reader to a section, and leave it well placed: its heading near the top, clear
 * of the bar, with nothing left showing of the section before, so as much of it as possible
 * is on the screen.
 */
export function goTo(key) {
  const el = document.querySelector(`[data-section="${key}"]`);
  if (!el) return;
  const bar = document.querySelector('.running-head')?.offsetHeight || 46;
  const top = (e) => e.getBoundingClientRect().top + window.scrollY;
  let to = 0;
  if (key !== 'hero') {
    const head = el.querySelector('.kicker, .contact-kicker, h2') || el;
    // as much air over it as there's room for, once all that can fit on the screen does
    const box = el.querySelector('.press-container');
    const need = box ? box.getBoundingClientRect().bottom - head.getBoundingClientRect().top : Infinity;
    const air = Math.min(window.innerHeight * 0.085, Math.max(26, window.innerHeight - bar - need));
    to = Math.max(top(el) - bar + 2, top(head) - bar - air);
  }
  to = Math.min(to, scroll.max || Infinity);
  if (window.__lenis) window.__lenis.scrollTo(to, { duration: 1.3 });
  else window.scrollTo({ top: to, behavior: 'smooth' });
  // keyboard readers land on the section they chose
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
