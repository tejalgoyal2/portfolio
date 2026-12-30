/**
 * How every headline on the site arrives: its letters come up from behind their own baseline,
 * one after another, as a single wave. (What hides them till they're up is a clip on whatever
 * holds them: `.is-coming` in press.css.)
 *
 * They're the browser's own animations, and nothing but transforms, so they run off the page's
 * thread: whatever else is going on, they don't miss a frame.
 */
export const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const LONG = 900; // ms, a letter

/** Run a few of them as one: `finished`, or it's cancelled. */
export const together = (all) => ({
  finished: Promise.all(all.map((a) => a.finished)),
  cancel: () => all.forEach((a) => a.cancel()),
});

/** `wait(i)`: ms before letter `i` sets off. */
export const rise = (letters, wait = (i) => i * 20, from = 'translateY(125%)', easing = OUT) =>
  letters.map((l, i) => l.animate([{ transform: from }, { transform: 'none' }], { duration: LONG, delay: wait(i), easing, fill: 'backwards' }));
