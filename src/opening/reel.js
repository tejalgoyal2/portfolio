import { gsap } from 'gsap';
import clipUrl from './clip.mp4';
import himUrl from './him.mp4';
import handsUrl from './hands.webp';
import { cue } from '../life/setting';
import { slow } from '../life/pace';
import { HOME, letterpress, scrapPress, setName, warmPress } from './letterpress';

/**
 * The opening, run: fetches the film (film.js) and everything it's made of, plays
 * it, and when the name's been cut hands the pieces to letterpress.js, which takes
 * them home while he fades back into the page.
 *
 * Played again from the page (no `from`), there's nothing under it but the page:
 * the name comes down out of the masthead to where the film finds it, everything
 * else gets out of the way (`onStage`), and comes back once it's been cut.
 *
 * loadReel() fetches everything it needs, gets it ready while there's nothing to
 * see, and says when it's done (or that it can't be). It's a lot to keep, so nothing's
 * kept: when it's over, or wasn't wanted, putAway() gives all of it back (and if it's still on
 * its way, stops it: due() says how long it would have been), and standBy()
 * gets it out again when somebody looks like asking for it. playReel() has the same shape
 * as performCut (cut.js), whose Kern steps in whenever the film can't run.
 */
let line = null; // what's coming in: { stop, since, got, all }
async function get(url) {
  const now = (line ||= { stop: new AbortController(), since: performance.now(), got: 0, all: 0 });
  const r = await fetch(url, { signal: now.stop.signal });
  if (!r.ok) throw new Error(`no ${url}`);
  now.all += +r.headers.get('content-length') || 0;
  const parts = [];
  for (const from = r.body.getReader(); ; ) {
    const { done, value } = await from.read();
    if (done) break;
    parts.push(value);
    now.got += value.length;
  }
  return new Blob(parts, { type: r.headers.get('content-type') });
}
/** How many more ms it'll take to arrive, by how it's gone so far. 0 if that can't be said. */
export const due = () => (line?.got > 20000 && line.all > line.got ? ((line.all - line.got) * (performance.now() - line.since)) / line.got : 0);
/** A picture, opened up off the page's own thread. */
async function open(url) {
  const blob = await get(url);
  try {
    return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' });
  } catch {
    const img = Object.assign(new Image(), { src: URL.createObjectURL(blob) }); // (an older browser)
    await img.decode();
    return img;
  }
}
/** A film, from memory, so it can't stall halfway. (Asked to play first: if it won't by itself, better to know now.) */
async function spool(blob) {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true, preload: 'auto', src: URL.createObjectURL(await blob) });
  await new Promise((yes, no) => {
    video.oncanplaythrough = yes;
    video.onerror = no;
    video.load();
  });
  await video.play();
  video.pause();
  return video;
}
const unspool = (video) => {
  URL.revokeObjectURL(video.src);
  video.removeAttribute('src');
  video.load();
};
const coarse = () => window.matchMedia('(pointer: coarse)').matches;
let reel = null;
export function loadReel() {
  const letters = warmPress();
  reel ||= (async () => {
    const drawn = get(himUrl);
    const [film, video, hands, ...him] = await Promise.all([import('./film'), spool(get(clipUrl)), open(handsUrl), spool(drawn), spool(drawn)]);
    const set = await film.develop({ him, hands });
    him.forEach(unspool);
    video.currentTime = 0;
    return { film, video, set };
  })();
  reel.then(() => (line = null), () => (reel = line = null)); // it can be tried again
  return Promise.all([reel, letters]).then(([made]) => {
    if (made.set.alive()) return made;
    reel = null; // the graphics card was taken away while it was put by
    return loadReel();
  });
}

let idle = 0;
/** All of it back: the graphics card's memory, the clip, the pictures. */
export function putAway() {
  clearTimeout(idle);
  scrapPress();
  line?.stop.abort();
  line = null;
  const was = reel;
  reel = null;
  was?.then(({ video, set }) => {
    set.release();
    unspool(video);
  }).catch(() => {});
}
/** Somebody may be about to ask for it. If they don't, it goes back. */
export function standBy() {
  clearTimeout(idle);
  idle = setTimeout(putAway, 15000);
  return loadReel();
}

/** The same letters, the size and place the loader prints them, unseen. */
function centred(home) {
  const el = document.createElement('div');
  el.className = 'reel-ghost';
  el.setAttribute('aria-hidden', 'true');
  const plate = document.createElement('span');
  plate.className = 'loader-plate';
  plate.append(...home[0].closest('.np').cloneNode(true).childNodes);
  plate.querySelectorAll('.np-sort').forEach((l) => l.removeAttribute('style'));
  el.append(plate);
  document.body.append(el);
  return el;
}

export async function playReel({ home, from, onStage, onOpen, onHome, onEnd }) {
  const { film, video, set } = await loadReel();
  clearTimeout(idle);
  // asked for again from the page: the name first goes to where the film finds it
  const again = !from;
  const ghost = again ? centred(home) : null;
  from ||= [...ghost.querySelectorAll('.np-sort')];
  const letters = [...home, ...from];
  const { AT, FPS } = film;
  const root = document.documentElement;

  const stage = document.createElement('div');
  stage.className = 'cut-stage reel';
  stage.setAttribute('aria-hidden', 'true');
  const screen = set.canvas;
  screen.className = 'reel-screen';
  const hint = document.createElement('p');
  hint.className = 'reel-skip';
  hint.textContent = coarse() ? 'Tap to skip' : 'Click to skip';
  stage.append(screen, hint);
  const hide = (...els) => els.forEach((el) => (el.style.visibility = 'hidden'));
  const unhide = (...els) => els.forEach((el) => (el.style.visibility = 'visible'));

  let show;
  let type = null;
  try {
    show = set.shoot({ video, name: setName(from) });
    const kept = await show.warm();
    if (!set.alive()) throw new Error('put away'); // (skipped, meanwhile)
    if (kept < 0.95) slow(kept < 0.6 ? 2 : 1); // (what's hard for this is hard for the rest of the page)
    type = letterpress(home, from, { seen: show.seen, ease: kept });
    if (!type) throw new Error('no letters');
    hide(type.canvas);
    screen.after(type.canvas);
  } catch {
    show?.drop();
    type?.drop();
    ghost?.remove();
    return null;
  }
  type.draw(0.5, { crack: 1 }); // once unseen, so nothing's left to set up later
  type.draw(-1, { crack: 1 });
  document.body.append(stage);
  screen.style.visibility = '';
  video.currentTime = 0;
  if (!again) video.play().catch(() => {}); // (whatever happens to it, the film goes on)
  letters.forEach((l) => (l.style.opacity = '0'));

  let ride = again ? 1 : 0; // how far the name still is from where the film finds it
  if (again) {
    hide(screen);
    unhide(type.canvas);
    onStage?.(); // the page makes room
    gsap.to({ v: 1 }, {
      v: 0,
      duration: 0.95,
      delay: 0.1,
      ease: 'power3.inOut',
      onUpdate() {
        ride = this.targets()[0].v;
      },
      onComplete() {
        ride = 0;
        if (done) return;
        video.play().catch(() => {});
        unhide(screen);
        hide(type.canvas);
      },
    });
  }

  let clock = 0; // s of film so far
  let t = 0; // s since the name came apart
  const heard = new Set(); // which of its moments have been called out
  let open = false;
  let done = false;
  let stopped = false;
  let late = 0; // frames that were, lately

  const call = (name) => {
    if (heard.has(name)) return;
    heard.add(name);
    cue(name);
  };
  const tick = (time, ms) => {
    const dt = Math.min(0.05, ms / 1000);
    if (ride > 0) {
      type.draw(0, { ride });
      return;
    }
    // It keeps its own time: a video's clock only moves when its frames do, and in
    // some browsers in steps. Until his face has been and gone, the two are kept
    // together, by going a little slower or faster; nobody can tell
    let pace = 1;
    if (clock * FPS < AT.shut) {
      const apart = video.currentTime - clock;
      if (Math.abs(apart) > 0.045) pace = Math.max(0.4, Math.min(1.3, 1 + apart * 4));
    }
    clock += dt * pace;
    // it's timed itself before it began, but things change: a few late in a row and it draws less
    late = ms > 27 ? late + 1 : Math.max(0, late - 0.5);
    if (late > 4) {
      late = 0;
      if (!show.lighter()) slow(3);
      else slow(1);
    }
    const f = Math.min(AT.last, clock * FPS);
    if (!open && f >= AT.split) {
      open = true;
      hint.remove();
      unhide(type.canvas);
      onOpen?.(HOME);
    } else if (open) t += dt;
    if (f >= AT.go) call('cut');
    if (f >= AT.scrape) call('sheathe');
    if (f < AT.last) root.classList.toggle('is-night', show.render(f)); // (the scrollbar's strip is out of the film's reach)
    else screen.style.visibility = 'hidden';
    if (open) type.draw(t, { crack: 1 });
    if (t >= HOME) skip();
  };
  gsap.ticker.add(tick);
  window.addEventListener('resize', skip);

  function stop() {
    if (stopped) return;
    stopped = true;
    call('hush');
    gsap.ticker.remove(tick);
    window.removeEventListener('resize', skip);
    video.pause();
    root.classList.remove('is-night');
    letters.forEach((l) => (l.style.opacity = ''));
    show.drop();
    type.drop();
    stage.remove();
    ghost?.remove();
    onEnd?.();
    putAway();
  }
  /** Over, wherever it had got to: the name's at home, whole. */
  function skip() {
    if (done) return;
    done = true;
    stop();
    if (!open) onOpen?.(0);
    onHome?.();
  }
  return { skip, stop, opened: () => open };
}
