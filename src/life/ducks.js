import { gsap } from 'gsap';
import { DUCK, STILL, rig, walk } from '../press/duckArt';

/**
 * Ducks in single file, walking along a line: what the Profile's headline is measured in
 * (src/life/headPlay.js, `inspect`). They come in at one end, one behind the other with no
 * gaps, till the first one's at the other, and stop. However many are in is how long it is. The
 * last one's usually only half in, and that's the point one. They go whichever way they're told to,
 * facing it; and when there's less to measure than there was, they back up.
 *
 * It's the duck in the corner, the same drawing on the same legs (src/press/duckArt.js), in a heavier
 * pen for being so small: a few moments of its walk are drawn once, and the row's painted from those
 * onto one canvas. Nothing runs while they're standing still.
 *
 *   const row = await flock(canvas, { wide, long, face })   wide: px to a duck; long: the canvas, px
 *   row.measure(from, to, say)   from where they come in to where the first one stops, either way
 *                                round. say(how many are in, are they all there yet)
 *   row.stop()                   that's enough: the next time, they come in again
 */
const [N, W, H] = [10, 100, 112]; // moments of a walk; and the size of one, in the drawing's own numbers
const PACE = 5.2; // the most times round their feet go in a second

const CSS = (ink) =>
  `path{fill:none;stroke-linecap:round;stroke-linejoin:round}.dk-line{stroke:${ink};stroke-width:5}.dk-body{fill:#fdfbf6}.dk-beak{fill:#f5c02f;stroke-width:3.8}.dk-leg{stroke:#dd9a1c;stroke-width:5.6}.dk-hat{display:none}` +
  '.dk-all{transform-origin:40px 90px}.dk-a .dk-shank{transform-origin:33.5px 88.5px}.dk-a .dk-foot{transform-origin:33.3px 102.5px}.dk-b .dk-shank{transform-origin:47px 88.5px}.dk-b .dk-foot{transform-origin:47.3px 102.2px}';

/** Its walk, side by side in one picture, and at the end of it standing. */
async function film(px, ink) {
  const going = walk({ x: 0, way: 1 }, { to: 9000, size: 90 });
  const step = 430; // ms (what `walk` takes for one)
  const cells = Array.from({ length: N + 1 }, (_, i) => {
    const duck = document.createElement('div');
    duck.innerHTML = DUCK;
    rig(duck)(i < N ? { ...STILL, ...going.at(4 * step + (i / N) * 2 * step), x: 0 } : STILL);
    return `<svg x="${i * W}" y="0" width="${W}" height="${H}" viewBox="-5 -4 ${W} ${H}">${duck.firstElementChild.innerHTML}</svg>`;
  });
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${(N + 1) * W}" height="${H}" viewBox="0 0 ${(N + 1) * W} ${H}"><style>${CSS(ink)}</style>${cells.join('')}</svg>`)}`;
  await img.decode();
  const strip = document.createElement('canvas');
  strip.width = Math.ceil(px * W) * (N + 1);
  strip.height = Math.ceil(px * H);
  strip.getContext('2d').drawImage(img, 0, 0, strip.width, strip.height);
  return strip;
}

export async function flock(canvas, { wide, long, ink }) {
  const k = Math.min(3, window.devicePixelRatio || 1);
  const unit = (wide / 90) * k; // px on the canvas to one of the drawing's
  const strip = await film(unit, ink);
  const [cw, ch] = [strip.width / (N + 1), strip.height];
  canvas.width = Math.ceil(long * k);
  canvas.height = ch;
  Object.assign(canvas.style, { width: `${canvas.width / k}px`, height: `${ch / k}px` });
  const g = canvas.getContext('2d');

  // all of it's counted from where they come in, whichever way that is
  let from = 0;
  let way = 1; // 1: off to the right; -1: to the left
  let far = 0; // how far the first one's going
  let lead = null; // and how far it's got, px
  let v = 0;
  let feet = 0; // times round
  let halt = null; // `feet`, when they got there: each finishes the step it's on
  let say = null;
  let going = false;

  const near = (i) => (((feet + i * 0.37) % 1) + 1) % 1;
  const paint = () => {
    g.clearRect(0, 0, canvas.width, ch);
    g.save();
    g.translate(from * k, 0);
    g.scale(way, 1);
    g.beginPath();
    g.rect(0, 0, far * k, ch);
    g.clip();
    for (let i = 0; lead - i * wide > 0; i++) {
      const left = lead - (i + 1) * wide;
      if (left > far) continue;
      const stood = halt !== null && Math.abs(feet - halt) >= 0.5 - (((halt + i * 0.37) % 0.5) + 0.5) % 0.5;
      const cell = stood ? N : Math.floor(near(i) * N) % N;
      g.drawImage(strip, cell * cw, 0, cw, ch, left * k - 5 * unit, 0, cw, ch);
    }
    g.restore();
  };
  const tick = (_, ms) => {
    const dt = Math.min(0.05, ms / 1000);
    if (halt === null) {
      // off at a walk, and slower as the first one comes up to the line
      const most = 300 + far * 0.75;
      const want = Math.max(-most, Math.min(most, (far - lead) * 7));
      v += (want - v) * (1 - Math.exp(-16 * dt));
      lead += v * dt;
      feet += Math.max(-PACE, Math.min(PACE, v / (wide * 0.62))) * dt;
      if (Math.abs(far - lead) < 0.4 && Math.abs(v) < 14) {
        lead = far;
        v = 0;
        halt = feet;
      }
    } else feet += 2.6 * dt;
    paint();
    say?.(Math.max(0, Math.min(lead, far)) / wide, halt !== null);
    if (halt !== null && feet - halt >= 0.5) rest();
  };
  const rest = () => {
    going = false;
    gsap.ticker.remove(tick);
  };

  return {
    measure(a, b, fn) {
      const w = b < a ? -1 : 1;
      if (lead === null || a !== from || w !== way) {
        // from somewhere else, so they come in again. Unless it's from where the first one's standing, back over
        // the rest of them: then they turn round where they are, and the last one's the first
        lead = halt !== null && lead !== null && w !== way && a === from + way * far ? far : 0;
        v = 0;
      }
      [from, way, far, say, halt] = [a, w, Math.abs(b - a), fn, null];
      canvas.dataset.way = w < 0 ? 'left' : 'right';
      if (!going) gsap.ticker.add(tick);
      going = true;
    },
    stop() {
      rest();
      lead = null;
    },
  };
}
