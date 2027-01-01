import { parsed, session } from './store';

/**
 * A refresh leaves you where you were. The browser means to do that by itself, but it tries
 * the moment the page has loaded, and this one's put together by its script: whether it was
 * tall enough yet by then was luck, and when it wasn't you were at the top (2026-12-31: eight
 * times out of twelve). So it's done here: which section, and how far into it, noted down on
 * the way out, and gone back to before the page is first seen. For a moment after that the
 * place is held while the type and the pictures come in, and let go the moment anybody moves.
 *
 * Only a refresh, or coming back with the back button. Typing the address starts at the top.
 */
const KEY = 'press-place';
const HELD = 2500; // ms

const top = (el) => el.getBoundingClientRect().top;

function note() {
  const at = [...document.querySelectorAll('[data-section]')].filter((s) => top(s) <= 1).pop();
  session.set(KEY, JSON.stringify(at && window.scrollY > 40 ? { key: at.dataset.section, by: Math.round(-top(at)) } : null));
}

export function keepPlace() {
  window.history.scrollRestoration = 'manual';
  window.addEventListener('pagehide', note);
}

/** Back to it, if there is one. For when every section's there. */
export function takeBack() {
  const how = performance.getEntriesByType('navigation')[0]?.type;
  const was = how === 'reload' || how === 'back_forward' ? parsed(session, KEY, null) : null;
  const el = was && document.querySelector(`[data-section="${CSS.escape(was.key)}"]`);
  if (!el || !(was.by >= 0)) return;
  const put = () => {
    const to = Math.round(top(el) + window.scrollY + was.by);
    if (Math.abs(to - window.scrollY) < 2) return;
    if (window.__lenis) window.__lenis.scrollTo(to, { immediate: true, force: true });
    else window.scrollTo(0, to);
  };
  put();
  const hold = new ResizeObserver(put);
  hold.observe(document.querySelector('main'));
  const theirs = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const letGo = () => {
    hold.disconnect();
    clearTimeout(late);
    theirs.forEach((name) => window.removeEventListener(name, letGo));
  };
  const late = setTimeout(letGo, HELD);
  theirs.forEach((name) => window.addEventListener(name, letGo, { passive: true }));
}
