/**
 * What this browser remembers: `local` between visits, `session` for this one. Some
 * browsers don't let a page remember anything, and say so by throwing the moment it's
 * mentioned; then it's remembered until the page is closed, and nothing else changes.
 */
const box = (name) => {
  const here = new Map();
  let there = null;
  try {
    there = window[name];
    there.getItem('');
  } catch {
    there = null;
  }
  return {
    get(key) {
      try {
        return (there ? there.getItem(key) : here.get(key)) ?? null;
      } catch {
        return here.get(key) ?? null;
      }
    },
    set(key, value) {
      here.set(key, String(value));
      try {
        there?.setItem(key, value);
      } catch {
        /* full, or not allowed: it's in `here` */
      }
    },
  };
};
export const local = box('localStorage');
export const session = box('sessionStorage');
/** Something kept as JSON; `other` if there's nothing there, or nothing that makes sense. */
export const parsed = (from, key, other) => {
  try {
    return JSON.parse(from.get(key)) ?? other;
  } catch {
    return other;
  }
};
