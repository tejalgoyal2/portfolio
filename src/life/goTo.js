import { scroll } from './scroll';
import { prefs } from './prefs';

/** "This one": a line round it that comes and goes. */
function mark(el) {
  if (prefs.reduced) return;
  const pen = el.closest('[data-ground]')?.dataset.ground === 'red' ? 'var(--paper)' : 'var(--red)';
  el.animate(
    [
      { outline: '2px solid transparent', outlineOffset: '14px' },
      { outline: `2px solid ${pen}`, outlineOffset: '7px', offset: 0.25 },
      { outline: `2px solid ${pen}`, outlineOffset: '7px', offset: 0.65 },
      { outline: '2px solid transparent', outlineOffset: '7px' },
    ],
    { duration: 1300, easing: 'ease-out' }
  );
}

/**
 * Take the reader to a section, and leave it well placed: its heading near the top, clear
 * of the bar, with nothing left showing of the section before, so as much of it as possible
 * is on the screen. With `name`, to the one thing in it that's called that (`data-name`):
 * all of it on the screen, about the middle, and it's marked for a moment, so there's no
 * looking for it.
 */
export function goTo(key, name) {
  const el = document.querySelector(`[data-section="${key}"]`);
  if (!el) return;
  const bar = document.querySelector('.running-head')?.offsetHeight || 46;
  const top = (e) => e.getBoundingClientRect().top + window.scrollY;
  const one = name && [...el.querySelectorAll('[data-name]')].find((e) => e.dataset.name === name && e.offsetHeight);
  if (one) {
    const spare = window.innerHeight - bar - one.offsetHeight;
    const to = Math.min(top(one) - bar - Math.max(16, spare / 2), scroll.max || Infinity);
    if (window.__lenis) window.__lenis.scrollTo(to, { duration: 1.3, onComplete: () => mark(one) });
    else one.scrollIntoView({ block: 'center' });
    return;
  }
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
