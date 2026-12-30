import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { inkOf } from '../life/letters';
import { prefs } from '../life/prefs';
import { rise, together } from '../life/rise';
import { onCue } from '../life/setting';
import { Spring, clamp } from '../life/spring';

/**
 * The front page's headline. Two of its words do what they say, and the rest are there to be read.
 *
 *   BUILDING   is built: its letters go up from the ground, and once they're up, they go up a
 *              bit more wherever you are, like a skyline that knows you're there
 *   OBVIOUS    is printed the way a poster is, in two plates, red and then ink. They land a
 *              little apart, so it's hard to read, and slide into register, and it isn't.
 *              Pointed at from the side, it slips again; from straight on, it's clear
 *
 * It arrives as one wave across the three lines (src/life/rise.js), on one clock
 * (src/life/setting.js), and until its turn it isn't on the paper, whatever the cursor's up to:
 *
 *   lead   up it comes
 *   gust   the opening's being played again: it blows away with everything else
 *
 * After that everything that moves is on a spring that follows the pointer (`live`). Nothing in
 * it is played from start to finish, so there's nothing to interrupt, queue up or catch halfway,
 * and a click only gives the springs a push. The words themselves never move sideways or change.
 * Reduced motion: the line, as printed.
 */
const LINE = 110; // ms from one line to the next
const EACH = 24; // and from a letter to the next
const BUILT = 'cubic-bezier(0.2, 1.16, 0.32, 1)'; // a hair too tall, and then right
const SLIDE = 'cubic-bezier(0.75, 0, 0.12, 1)';
// off the paper till its turn. (The effect sees to the classes from there: React must never write them again, or it'd undo that)
const START = ['headline is-waiting ', 'headline '];
const TALLER = 0.24; // how much a letter grows with the pointer on it

export default function FrontHeadline({ lines, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    if (prefs.reduced) return;
    const el = ref.current;
    const all = (q, on = el) => [...on.querySelectorAll(q)];
    const [build] = all('.hl-build');
    const [obvious] = all('.hl-obvious');
    const [plate] = all('.hl-plate');
    const tower = all('.hl-l', build);
    let state = 'waiting';
    let going = null; // the way in, or out

    // ── once it's up: springs, and only while there's something for them to do ──
    const tall = tower.map(() => new Spring(1, 0.36, 0.62));
    const [slipX, slipY] = [new Spring(0, 0.42, 0.5), new Spring(0, 0.42, 0.5)];
    const springs = [...tall, slipX, slipY];
    const at = { x: 0, y: 0, here: false };
    let where = null; // where the two words are, for as long as somebody's here
    let live = false;
    const measure = () => {
      const [b, o] = [build, obvious].map((w) => w.getBoundingClientRect());
      const size = parseFloat(getComputedStyle(el).fontSize);
      where = { b, o, size, mid: tower.map((l) => b.left + l.offsetLeft + l.offsetWidth / 2) };
    };
    const aim = () => {
      const { b, o, size, mid } = where;
      // how much of its attention BUILDING has: all of it on the word, and none half a line off it
      const near = at.here ? 1 - clamp(Math.max(b.top - at.y, at.y - b.bottom) / (b.height * 0.5)) : 0;
      tall.forEach((s, i) => (s.target = 1 + TALLER * near * Math.exp(-(((at.x - mid[i]) / (size * 0.62)) ** 2))));
      const on = at.here && at.x > o.left && at.x < o.right && at.y > o.top && at.y < o.bottom;
      slipX.target = on ? 0.085 * clamp(((at.x - o.left) / o.width) * 2 - 1, -1, 1) : 0;
      slipY.target = on ? 0.05 * clamp(((at.y - o.top) / o.height) * 2 - 1, -1, 1) : 0;
    };
    const rest = () => {
      gsap.ticker.remove(tick);
      live = false;
      el.classList.remove('is-live');
      [...tower, plate].forEach((l) => (l.style.transform = ''));
      springs.forEach((s) => s.snap(s.target));
    };
    const tick = (_, ms) => {
      aim();
      const dt = Math.min(0.05, ms / 1000);
      springs.forEach((s) => s.step(dt));
      tower.forEach((l, i) => (l.style.transform = `scaleY(${Math.max(0.3, tall[i].value).toFixed(4)})`));
      plate.style.transform = `translate(${slipX.value.toFixed(4)}em, ${slipY.value.toFixed(4)}em)`;
      if (!at.here && springs.every((s) => s.settled)) rest();
    };
    const wake = (e) => {
      Object.assign(at, { x: e.clientX, y: e.clientY });
      if (state !== 'set') return false;
      if (!live) {
        live = true;
        measure();
        el.classList.add('is-live');
        gsap.ticker.add(tick);
      }
      return true;
    };
    const over = (e) => {
      if (e.pointerType === 'touch') return;
      at.here = true;
      wake(e);
    };
    const off = () => (at.here = false);
    // a push, down on the letters under it or sideways on the plate, and the springs do the rest
    const press = (e) => {
      if (!wake(e)) return;
      const { b, o, size, mid } = where;
      if (at.y < b.bottom) tall.forEach((s, i) => (s.velocity -= 9 * Math.exp(-(((at.x - mid[i]) / (size * 0.9)) ** 2))));
      else if (at.y > o.top && at.x > o.left) slipX.velocity += at.x > (o.left + o.right) / 2 ? 2.6 : -2.6;
    };

    // ── the way in, and out ──────────────────────────────────────────────────
    const stop = () => {
      going?.cancel();
      going = null;
      at.here = false;
      if (live) rest();
      el.classList.remove('is-coming');
    };
    const enter = () => {
      stop();
      state = 'coming';
      el.classList.add('is-coming');
      const { base } = inkOf(tower[0]);
      tower.forEach((l) => (l.style.transformOrigin = `50% ${base.toFixed(1)}px`));
      const anims = all('.hl-line').flatMap((line, n) =>
        // (the red plate's letters come up with the ink's)
        [line.querySelectorAll('.hl-l'), line.querySelectorAll('.hl-r')].flatMap((set, red) => {
          const letters = [...set];
          const first = red ? line.querySelectorAll('.hl-l').length - letters.length : 0;
          return n === 0 ? rise(letters, (i) => i * EACH, 'scaleY(0)', BUILT) : rise(letters, (i) => n * LINE + (first + i) * EACH, 'translateY(108%)');
        })
      );
      anims.push(
        plate.animate([{ transform: 'translateX(0.2em)' }, { transform: 'none' }], { duration: 760, delay: 2 * LINE + 420, easing: SLIDE, fill: 'backwards' })
      );
      const mine = (going = together(anims));
      mine.finished.then(
        () => {
          if (going !== mine) return;
          el.classList.remove('is-coming');
          going = null;
          state = 'set';
        },
        () => {}
      );
      el.classList.remove('is-waiting');
    };
    const leave = () => {
      if (state === 'waiting') return;
      stop();
      state = 'waiting';
      const mine = (going = together([el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-120px) skewX(9deg)', opacity: 0 }], { duration: 500, delay: 80, easing: 'cubic-bezier(0.55, 0, 1, 0.45)', fill: 'forwards' })]));
      mine.finished.then(
        () => {
          if (going !== mine) return;
          el.classList.add('is-waiting');
          stop();
        },
        () => {}
      );
    };

    const HEARS = { pointerenter: over, pointermove: over, pointerleave: off, pointerdown: press };
    for (const [on, fn] of Object.entries(HEARS)) el.addEventListener(on, fn);
    const again = () => live && measure();
    window.addEventListener('scroll', again, { passive: true });
    const offs = [onCue('lead', enter, true), onCue('gust', leave, true)];
    return () => {
      for (const [on, fn] of Object.entries(HEARS)) el.removeEventListener(on, fn);
      window.removeEventListener('scroll', again);
      offs.forEach((fn) => fn());
      stop();
    };
  }, []);

  return (
    <h2 ref={ref} className={START[+prefs.reduced] + className} aria-label={lines.join(' ')} data-content="">
      {lines.map((l) => (
        <span className="hl-line" key={l} aria-hidden="true">
          {l.split(' ').map((w, i) => [i > 0 && ' ', <Word key={w} of={w} />])}
        </span>
      ))}
    </h2>
  );
}

const Letters = ({ of, as }) =>
  [...of].map((c, i) => (
    <span className={as} key={i}>
      {c}
    </span>
  ));

function Word({ of }) {
  const word = of.toLowerCase();
  if (word === 'building')
    return (
      <span className="hl-word hl-build">
        <Letters of={of} as="hl-l" />
      </span>
    );
  if (word !== 'obvious')
    return (
      <span className="hl-word">
        <Letters of={of} as="hl-l" />
      </span>
    );
  return (
    <span className="hl-word hl-obvious">
      {/* the red plate, under the ink: only ever seen when the two are apart */}
      <span className="hl-plate">
        <Letters of={of} as="hl-r" />
      </span>
      <Letters of={of} as="hl-l" />
    </span>
  );
}
