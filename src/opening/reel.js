import { gsap } from 'gsap';
import clipUrl from './clip.mp4';
import stanceUrl from './stance.webp';
import { cue } from '../life/setting';
import { HOME, letterpress, setName, warmPress } from './letterpress';

/**
 * The opening, run: fetches the clip and the film (film.js), plays the one
 * through the other, and when the name's been cut hands the pieces to
 * letterpress.js, which takes them home while he fades back into the page.
 *
 * Played again from the page (no `from`), there's nothing under it but the page:
 * the name comes down out of the masthead to where the film finds it, everything
 * else gets out of the way (`onStage`), and comes back once it's been cut.
 *
 * loadReel() fetches everything it needs and says when it's ready (or that it
 * can't be). playReel() has the same shape as performCut (cut.js), whose Kern
 * steps in whenever the film can't run.
 */
let reel = null;
export function loadReel() {
  warmPress();
  reel ||= (async () => {
    const stance = Object.assign(new Image(), { src: stanceUrl });
    const [film, blob] = await Promise.all([import('./film'), fetch(clipUrl).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('no clip')))), stance.decode()]);
    // from memory, so it can't stall halfway
    const video = document.createElement('video');
    Object.assign(video, { muted: true, playsInline: true, preload: 'auto', src: URL.createObjectURL(blob) });
    await new Promise((yes, no) => {
      video.oncanplaythrough = yes;
      video.onerror = no;
    });
    return { film, video, stance };
  })();
  reel.catch(() => (reel = null)); // it can be tried again
  return reel;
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
  const { film, video, stance } = await loadReel();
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
  const screen = document.createElement('canvas');
  screen.className = 'reel-screen';
  const hint = document.createElement('p');
  hint.className = 'reel-skip';
  hint.textContent = 'Click to skip';
  stage.append(screen, hint);
  const hide = (...els) => els.forEach((el) => (el.style.visibility = 'hidden'));
  const unhide = (...els) => els.forEach((el) => (el.style.visibility = 'visible'));

  let show;
  let type = null;
  try {
    show = film.createFilm({ canvas: screen, video, stance, name: setName(from) });
    type = letterpress(home, from, show.seen);
    if (!type) throw new Error('no letters');
    hide(type.canvas);
    screen.after(type.canvas);
    await video.play(); // (if it won't, better to know now)
    video.pause();
    video.currentTime = 0;
    show.warm();
  } catch {
    // no WebGL, or the browser won't play it by itself
    show?.drop();
    type?.drop();
    ghost?.remove();
    return null;
  }
  type.draw(0.5, { crack: 1 }); // once unseen, so nothing's left to set up later
  type.draw(-1, { crack: 1 });
  document.body.append(stage);
  if (!again) video.play();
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
        video.currentTime = 0;
        video.play();
        unhide(screen);
        hide(type.canvas);
      },
    });
  }

  let t = 0; // s since the name came apart
  let gone = false; // he's off
  let shut = false; // and the sword's home
  let open = false;
  let done = false;
  let stopped = false;
  let still = 0;
  let was = -1;

  const tick = (time, ms) => {
    const dt = Math.min(0.034, ms / 1000);
    if (ride > 0) {
      type.draw(0, { ride });
      return;
    }
    const f = video.ended ? AT.last : video.currentTime * FPS;
    if (!open) {
      // stuck (the tab was away, the decoder gave up): don't keep anybody waiting
      still = f === was ? still + dt : 0;
      was = f;
      if (still > 1.5) return skip();
      if (f >= AT.split) {
        open = true;
        hint.remove();
        unhide(type.canvas);
        onOpen?.(HOME);
      }
    } else t += dt;
    if (again && !gone && f >= AT.go) {
      gone = true;
      cue('cut');
    }
    if (again && !shut && f >= AT.click) {
      shut = true;
      cue('click');
    }
    root.classList.toggle('is-night', show.render(f)); // (the scrollbar's strip is out of the film's reach)
    if (open) type.draw(t, { crack: 1 });
    if (t >= HOME) skip();
  };
  gsap.ticker.add(tick);
  window.addEventListener('resize', skip);

  function stop() {
    if (stopped) return;
    stopped = true;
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
