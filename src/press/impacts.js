/** The press's comic-book noises: which, and how to set one off. PressImpacts.jsx draws them. */
export const IMPACT_WORDS = ['CHA-CHUNK', 'KER-CHUNK', 'CLACK', 'STAMP', 'THWACK', 'KLAK'];

export function pickImpact() {
  return IMPACT_WORDS[(Math.random() * IMPACT_WORDS.length) | 0];
}

/** Dispatch an impact. Call this from user-driven handlers only. */
export function fireImpact(word, x, y, tone = 'ink', size = 'lg') {
  window.dispatchEvent(
    new CustomEvent('press:impact', { detail: { word, x, y, tone, size } })
  );
}
