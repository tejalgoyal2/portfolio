// GET /api/bide — how many days in a row bide's bus predictions have beaten the bus company's
// (lib/bide.js), so the number on the page grows by itself. Read from bide's own public
// scoreboard and kept for an hour; if that's down, 503, and the page keeps the number it shipped with.
import { bestRun } from '../../lib/bide.js';

const json = (data, status, cache) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': cache, 'x-content-type-options': 'nosniff' } });

export async function onRequestGet() {
  try {
    const r = await fetch('https://bide.tgoyal.me/api/scores', { cf: { cacheTtl: 3600, cacheEverything: true }, signal: AbortSignal.timeout(6000) });
    const run = r.ok && bestRun(await r.json());
    if (run) return json(run, 200, 'public, max-age=3600');
  } catch {
    /* fall through */
  }
  return json({ error: 'unavailable' }, 503, 'no-store');
}
