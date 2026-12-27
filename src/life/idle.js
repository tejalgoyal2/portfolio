import { session } from './store';

/**
 * Run `fn` once the press has finished printing (the loader has lifted) and
 * the browser is idle, so the life layer's setup never competes with first
 * paint. Returns a cancel. `and`: something else to wait for as well.
 */
export function afterPrint(fn, and = null) {
  let cancelled = false;
  let cleanup = null;
  const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 120));
  const go = async () => {
    if (and) await and;
    idle(
      () => {
        if (!cancelled) cleanup = fn() || null;
      },
      { timeout: 1500 }
    );
  };
  if (session.get('press-loaded')) go();
  else window.addEventListener('press:loaded', go, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener('press:loaded', go);
    cleanup?.();
  };
}
