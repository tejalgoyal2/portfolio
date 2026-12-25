import { performCut } from './cut';
import { loadReel, playReel } from './reel';

/**
 * The opening act. Two can do it: the clip ('film') and Kern ('kern'). The film
 * needs a big enough screen, WebGL2 and its 0.7 MB in time; Kern needs nothing,
 * so he's the understudy. To give him the part for good, change ACT.
 */
const ACT = 'film';

const suits = () => ACT === 'film' && window.innerWidth >= 900 && window.innerWidth > window.innerHeight && !navigator.connection?.saveData;

/** Start fetching what the act needs, well before it's on. */
export function warmUp() {
  if (suits()) loadReel().catch(() => {});
}

/**
 * On with it. Waits up to `patience` ms for the film, then Kern goes on. Resolves
 * to { skip, stop, opened }, or null if neither can (no WebGL2). `stillOn` says
 * whether anybody's still waiting for it by then.
 */
export async function perform({ patience = 1200, stillOn = () => true, ...cues }) {
  if (suits()) {
    const ready = await Promise.race([loadReel().catch(() => null), new Promise((r) => setTimeout(r, patience, null))]);
    if (!stillOn()) return null;
    const act = ready && (await playReel(cues).catch(() => null));
    if (act) return act;
  }
  return stillOn() ? performCut(cues) : null;
}
