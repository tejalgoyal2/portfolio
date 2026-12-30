import { parsed, session } from './store';

/**
 * Nobody should be reading last week's paper. The build stamps the page with its edition (a
 * hash of what's in it) and leaves the same stamp in /edition.json, a line long and never
 * cached. The page asks for that when it's opened, and again whenever somebody comes back to it
 * after a while, from another tab or another window. If they don't match, it's loaded again, and
 * only the files that really changed are fetched: every one of them has its own hash in its name.
 *
 * For a minute or two after it's published, the new page isn't everywhere yet, and who gets which
 * is luck. So the page itself is looked at first: still the old one, and nothing's lost, it's
 * asked again the next time they come back. And if they're given the old one all the same, it
 * has another go: three for an edition, so it can't go round and round.
 *
 * It's never done under anybody's hands: right at the start, or in the moment they come back,
 * and not if they've half written something. They're put back where they were.
 *
 * (If the page's own script isn't there yet, none of this runs: index.html sees to that itself.)
 */
const AWAY = 5 * 60e3; // ms: gone for longer than this, it's worth asking again
const GOES = 3;
const KEY = 'press-edition';

const mine = document.querySelector('meta[name="edition"]')?.content || '';
const busy = () => !!document.querySelector('dialog[open], [data-busy]') || (/^(input|textarea)$/i.test(document.activeElement?.tagName || '') && !!document.activeElement.value);

function again(edition) {
  const [last, goes] = [].concat(parsed(session, KEY, []));
  const n = last === edition ? goes : 0;
  if (n >= GOES) return;
  session.set(KEY, JSON.stringify([edition, n + 1]));
  location.reload();
}

let asked = 0;
async function look() {
  asked = Date.now();
  try {
    const { edition } = await (await fetch('/edition.json', { cache: 'no-store' })).json();
    if (!edition || edition === mine) return;
    const page = await (await fetch('/', { cache: 'no-store', headers: { Accept: 'text/html' } })).text();
    if (!page.includes(`content="${edition}"`)) asked = 0;
    else if (!busy()) again(edition);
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
  window.addEventListener('focus', back);
  window.addEventListener('pageshow', (e) => e.persisted && back());
}
