import { warmLetters } from './letterpress';
import { loadReel, playReel, putAway, standBy } from './reel';

/**
 * The opening act. Two can do it: the clip ('film') and Kern ('kern'). The film
 * needs WebGL2, a memory to speak of, and its half a megabyte in time; Kern needs
 * nothing, so he's the understudy. To give him the part for good, change ACT.
 */
const ACT = 'film';

const suits = () => ACT === 'film' && !navigator.connection?.saveData && !(navigator.deviceMemory <= 1);

const kern = () => import('./cut');

/** Start fetching what the act needs, well before it's on. */
export function warmUp() {
  // (the cube's next: its script can come in while there's nothing to hold up)
  if (suits())
    loadReel()
      .then(() => import('../gl/stage'))
      .catch(() => {});
  kern().catch(() => {}); // (and somebody's always ready to step in)
}
/** It may be asked for again any moment: get it out. (It goes back by itself if it isn't.) */
export const expectIt = () => suits() && standBy().catch(() => {});
/** And it won't be: whoever this is has skipped it before it began. */
export const forgetIt = putAway;
/** And once the type's in, what depends on that: `home`, the masthead's letters. */
export const warmType = warmLetters;

/**
 * On with it. Waits up to `patience` ms for the film, then Kern goes on. Resolves
 * to { skip, stop, opened }, or null if neither can (no WebGL2, or nothing to be had). `stillOn` says
 * whether anybody's still waiting for it by then.
 */
export async function perform({ patience = 1200, stillOn = () => true, ...cues }) {
  if (suits()) {
    const ready = await Promise.race([loadReel().catch(() => null), new Promise((r) => setTimeout(r, patience, null))]);
    if (!stillOn()) return null;
    const act = ready && (await playReel(cues).catch(() => null));
    if (act) return act;
  }
  const understudy = await kern().catch(() => null);
  return understudy && stillOn() ? understudy.performCut(cues) : null;
}
