import { session } from './store';

/**
 * Nobody should be reading last week's paper. The build stamps the page with its edition (a
 * hash of what's in it) and leaves the same stamp in /edition.json, a line long and never
 * cached. The page asks for that when it's opened, and again when somebody comes back to a tab
 * they left a while ago. If they don't match, it's loaded again, and only the files that really
 * changed are fetched: every one of them has its own hash in its name.
 *
 * It's never done under anybody's hands: right at the start, or in the moment they come back,
 * and not if they've half written something. Once for each edition, so it can't go round.
 */
const AWAY = 20 * 60e3; // ms: gone for longer than this, it's worth asking again
const KEY = 'press-edition';

const mine = document.querySelector('meta[name="edition"]')?.content || '';
const busy = () => !!document.querySelector('dialog[open], [data-busy]') || (/^(input|textarea)$/i.test(document.activeElement?.tagName || '') && !!document.activeElement.value);

function again(edition) {
  if (session.get(KEY) === edition) return; // (been there: it's the best there is)
  session.set(KEY, edition);
  location.reload();
}

let asked = 0;
async function look() {
  asked = Date.now();
  try {
    const r = await fetch('/edition.json', { cache: 'no-store' });
    const { edition } = await r.json();
    if (edition && edition !== mine && !busy()) again(edition);
  } catch {
    /* offline, or there isn't one: what they have is fine */
  }
}

export function keepFresh() {
  // a part of an older edition that isn't there any more: this one's finished
  window.addEventListener('vite:preloadError', () => again(`gone from ${mine}`));
  if (!/^[0-9a-f]{6,}$/.test(mine)) return; // (not a built page)
  look();
  const back = () => document.visibilityState === 'visible' && Date.now() - asked > AWAY && look();
  document.addEventListener('visibilitychange', back);
  window.addEventListener('pageshow', (e) => e.persisted && back());
}
