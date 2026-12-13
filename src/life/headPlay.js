import { prefs } from './prefs';
import { actor, along, between, brush, clamp01, inkOf, mix, run, thud, track } from './letters';

/**
 * One small thing each headline does when it's pointed at (or tapped): a letter or a
 * word in it acts out what it says, once, and everything's back where it was. Nothing
 * happens by itself, nothing follows the cursor, and no two are the same.
 *
 *   headPlay(root, 'roll')   → the undo
 *
 *   roll     how: the o climbs onto the w and rolls off the far side, and there it is: hwo.
 *            A moment, and it jumps back where it belongs
 *   hammer   what I build with: the I swings over and knocks BUILD in
 *   check    homework: the first O makes room, becomes a box, and gets ticked in red
 *   shrug    why: the Y shrugs
 *   tally    counted: a tally, stroke by stroke
 *   duck     behind: something goes by behind the line, and the letters dip under it in turn
 *   quote    let's talk: somebody opens a quotation, and closes it
 *
 * To add one: a function of the headline's words that starts some animations and returns
 * them (anything with a `finished` and a `cancel`). Transforms and opacity only, or a
 * letter drawn as a shape (letters.js), which is still only one letter.
 */
const EASE = { set: 'cubic-bezier(0.16, 1, 0.3, 1)', drop: 'cubic-bezier(0.34, 1.56, 0.64, 1)', in: 'cubic-bezier(0.5, 0, 0.9, 0.4)', both: 'cubic-bezier(0.6, 0, 0.35, 1)' };

const word = (root, text) => [...root.querySelectorAll('.kh-word')].find((w) => w.textContent.toLowerCase().replace(/[^\p{L}]/gu, '') === text);
const letters = (w) => [...w.querySelectorAll('.kh-char')];

/** Something written on the headline in pen: it draws itself, stays a moment, and fades. */
function pen(on, d, { box, style, each = 160, gap = 60, stay = 1500 }) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'kh-pen');
  svg.setAttribute('viewBox', box);
  Object.assign(svg.style, style);
  svg.innerHTML = d.map((p) => `<path pathLength="1" d="${p}"/>`).join('');
  on.append(svg);
  const drawn = d.length * (each + gap);
  [...svg.children].forEach((p, i) =>
    p.animate([{ strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0.98, opacity: 1, offset: 0.02 }, { strokeDashoffset: 0, opacity: 1 }], { duration: each, delay: i * (each + gap), easing: 'ease-out', fill: 'both' })
  );
  const fade = svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, delay: drawn + stay, fill: 'both' });
  fade.onfinish = () => svg.remove();
  return [fade];
}

const PLAYS = {
  roll(root) {
    const [h, o, w] = letters(word(root, 'how'));
    const O = inkOf(o);
    const W = inkOf(w);
    const em = O.size;
    const up = W.top - O.bottom; // standing on the w
    const [wo, ww] = [O.wide, W.wide];
    // when each part of it starts, ms
    const T = [130, 330, 770, 950, 1520, 1640, 2080, 2400];
    const [CROUCH, ON, EDGE, DOWN, BACK, LEAP, HOME, END] = T;
    const x1 = wo / 2 + ww * 0.2; // on the w, a little way in
    const x2 = ww - wo / 2; // at its far edge, once the w has moved into the gap
    const leap = (t) => clamp01((t - LEAP) / (HOME - LEAP));
    // an o isn't a circle: on its side it stands taller
    const taller = (turn) => {
      const a = (turn * Math.PI) / 180;
      return Math.hypot((O.across / 2) * Math.sin(a), ((O.bottom - O.top) / 2) * Math.cos(a)) - (O.bottom - O.top) / 2;
    };
    const slid = (t) => (t < BACK ? between(t, ON - 20, EDGE - 40) : 1 - between(leap(t), 0.28, 0.72));

    o.style.transformOrigin = `50% ${((O.top + O.bottom) / 2).toFixed(1)}px`;
    w.style.transformOrigin = `50% ${W.base.toFixed(1)}px`;
    h.style.transformOrigin = `50% ${W.base.toFixed(1)}px`;
    const tall = O.bottom - O.top;
    const ball = (t) => {
      let [x, y, turn, press] = [0, 0, 0, 0]; // press: how flat, or, below 0, how stretched
      if (t < CROUCH) press = 0.2 * Math.sin(((t / CROUCH) * Math.PI) / 2);
      else if (t < ON) {
        const u = (t - CROUCH) / (ON - CROUCH);
        [x, y, turn] = [x1 * u, (up - taller(105)) * u - 4 * 0.2 * em * u * (1 - u), 105 * u];
        press = mix(0.2, -0.1, clamp01(u * 3)) * (u < 0.34 ? 1 : 1 - u);
      } else if (t < EDGE) {
        // as far as it rolls is as far as it turns: over the top of a w that's going the other way
        const u = (t - ON) / (EDGE - ON);
        const go = mix(u, u * u, 0.55);
        turn = 105 + 140 * mix(go, slid(t), 0.5);
        [x, y, press] = [mix(x1, x2, go), up - taller(turn), thud(t - ON, 0.13)];
      } else if (t < DOWN) {
        const u = (t - EDGE) / (DOWN - EDGE);
        [x, y, turn] = [mix(x2, ww, Math.sin((Math.min(1, u * 1.5) * Math.PI) / 2)), (up - taller(245)) * (1 - u * u), 245 + 115 * u];
        press = -0.08 * u;
      } else if (t < LEAP) {
        const s = t - DOWN;
        const hop = clamp01(s / 190);
        [x, y] = [ww, -4 * 0.075 * em * hop * (1 - hop)];
        press = thud(s, 0.2) * (hop < 1 ? 1 - hop * 0.6 : 0.5);
        // that's not right, is it
        turn = 360 + 9 * Math.sin(between(t, DOWN + 270, BACK) * Math.PI * 2);
        press += 0.22 * between(t, BACK, LEAP);
      } else {
        const u = leap(t);
        x = ww * (1 - between(u, 0.16, 0.84));
        y = (up - 0.3 * em) * 4 * u * (1 - u);
        turn = 360 * (1 - between(u, 0.06, 0.96));
        press = t < HOME ? 0.22 * clamp01(1 - u * 7) - 0.13 * Math.abs(1 - 2 * u) * between(u, 0.1, 0.25) : thud(t - HOME, 0.22);
      }
      const [sx, sy] = [1 + press * 0.7, 1 - press];
      return `translate(${x.toFixed(2)}px, ${(y + (press * tall) / 2).toFixed(2)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${turn.toFixed(1)}deg)`;
    };
    // the w gives as it's landed on, tips with the weight as it goes over, and slides under it
    const stage = (t) => {
      const over = clamp01((t - ON) / (EDGE - ON));
      const tip = t > ON && t < DOWN ? 3.2 * Math.sin((over - 0.5) * Math.PI) * between(t, ON, ON + 90) * (1 - between(t, EDGE, DOWN)) : 0;
      const give = thud(t - ON, 0.13, 70) + thud(t - HOME, 0.03);
      return `translateX(${(-wo * slid(t)).toFixed(2)}px) rotate(${tip.toFixed(2)}deg) scale(${(1 + give * 0.4).toFixed(3)}, ${(1 - give).toFixed(3)})`;
    };
    const beside = (t) => `rotate(${(-26 * thud(t - HOME, 0.12, 90) + 14 * thud(t - EDGE + 120, 0.1, 90)).toFixed(2)}deg)`;
    return [track(o, END, ball), track(w, END, stage), track(h, END, beside)];
  },
  hammer(root) {
    const [i] = letters(word(root, 'i'));
    i.style.transformOrigin = '60% 96%';
    const swing = i.animate(
      [
        { transform: 'rotate(0deg)', easing: 'ease-out' },
        { transform: 'rotate(-17deg)', offset: 0.34, easing: EASE.in },
        { transform: 'rotate(13deg)', offset: 0.52, easing: 'ease-out' },
        { transform: 'rotate(-5deg)', offset: 0.72, easing: 'ease-in-out' },
        { transform: 'rotate(0deg)' },
      ],
      { duration: 1000 }
    );
    return [
      swing,
      ...letters(word(root, 'build')).map((l, k) =>
        l.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${0.075 - k * 0.008}em)`, offset: 0.3 }, { transform: 'translateX(0)' }], { duration: 460, delay: 505 + k * 42, easing: 'ease-out' })
      ),
    ];
  },
  check(root) {
    const w = word(root, 'homework');
    const [, o, ...after] = letters(w);
    // the O itself (Anton's), cut down the middle so it can be opened out: `d` wider, its walls `e` thinner
    const box = (d, e) => {
      const [r, a, b] = [(x) => x + d, 203 - 40 * e, 284 + 40 * e];
      const [lo, hi, k] = [150 - 34 * e, 709 + 34 * e, 1 - e];
      return (
        `M243 -8Q140 -8 ${mix(86, 70, e)} ${mix(54, 40, e)}Q31 ${mix(117, 88, e)} 31 234L31 643Q31 ${mix(753, 780, e)} ${mix(85, 70, e)} ${mix(810, 823, e)}Q139 867 243 867` +
        `L${r(243)} 867Q${r(347)} 867 ${r(mix(401, 416, e))} ${mix(810, 823, e)}Q${r(455)} ${mix(753, 780, e)} ${r(455)} 643L${r(455)} 234Q${r(455)} ${mix(117, 88, e)} ${r(mix(401, 416, e))} ${mix(54, 40, e)}Q${r(346)} -8 ${r(243)} -8Z` +
        `M${r(245)} ${lo}Q${r(b)} ${lo} ${r(b)} ${lo + 76}L${r(b)} ${hi - 63}Q${r(b)} ${hi} ${r(246)} ${hi}` +
        `L246 ${hi}Q${a} ${hi} ${a} ${hi - 65}L${a} ${lo + 75}Q${a} ${lo + mix(35, 20, e)} ${a + 9 + 6 * e} ${lo + 18 * k + 8 * e}Q${a + 19 + 14 * e} ${lo} 245 ${lo}Z`
      );
    };
    // and the tick: a short stroke down, the pen turns without lifting, and away it goes
    const tick = [
      ...along([[232, 505], [292, 470], [352, 372], [398, 238]], 12, (t) => mix(52, 118, t * t)),
      ...along([[398, 238], [452, 398], [640, 742], [968, 1004]], 26, (t) => mix(118, 26, t ** 0.85)).slice(1),
    ];
    // it opens to the right, as far as there's paper for
    const size = inkOf(o).size;
    const room = root.parentElement.getBoundingClientRect().right - w.getBoundingClientRect().right;
    const wide = Math.max(0, Math.min(400, (room / size) * 1000));
    const a = actor(o, 2);
    a.paths[1].setAttribute('class', 'kh-mark');
    const spring = (t) => (t <= 0 ? 0 : 1 - Math.exp(-t / 92) * (Math.cos(t / 105) + 0.9 * Math.sin(t / 105)));
    const [DRAW, LIFT, SHUT, END] = [390, 2350, 2560, 3150];
    return [
      run(
        END,
        (t) => {
          const d = t < SHUT ? spring(t) : 1 - spring(t - SHUT);
          a.paths[0].setAttribute('d', box(wide * d, clamp01(d)));
          for (const l of after) l.style.transform = `translateX(${((wide * d * size) / 1000).toFixed(2)}px)`;
          // down, a beat in the corner, and up, quick and slowing
          const s = t - DRAW;
          const upTo = s < 0 ? 0 : s < 130 ? (12 / 38) * between(s, -40, 130) : mix(12 / 38, 1, 1 - (1 - clamp01((s - 150) / 230)) ** 2.4);
          a.paths[1].setAttribute('d', brush(tick, upTo));
          a.paths[1].style.opacity = 1 - between(t, LIFT, SHUT);
        },
        () => {
          a.leave();
          after.forEach((l) => (l.style.transform = ''));
        }
      ),
    ];
  },
  shrug(root) {
    const w = word(root, 'why');
    const [, h, y] = letters(w);
    const a = actor(y);
    // the Y itself (Anton's), its arms able to bend. `s`: how much of a shrug, 0 to 1 and a bit
    const body = (s) => {
      const lift = 14 * s;
      const p = (x, py) => `${x.toFixed(1)} ${(py + lift).toFixed(1)}`;
      // one arm: from under it, out to the hand, across the palm, and back to the crook of the neck
      const arm = (k) => {
        const X = (x) => 223 + k * x;
        const out = 128 * s;
        return {
          pit: p(X(81), 283 + 30 * s),
          elbow: p(X(149.5 + out * 1.12), 571 - 188 * s),
          far: p(X(218 + out), 859 - 124 * s),
          near: p(X(48 + out * 0.9), 859 - 40 * s),
          crook: p(X(24 + out * 0.52), 713.5 - 130 * s),
        };
      };
      const [l, r] = [arm(-1), arm(1)];
      const neck = p(223, 568 - 34 * s);
      return `M142 0L${l.pit}Q${l.elbow} ${l.far}L${l.near}Q${l.crook} ${neck}Q${r.crook} ${r.near}L${r.far}Q${r.elbow} ${r.pit}L304 0Z`;
    };
    const HOLD = 760;
    a.svg.style.transformOrigin = '22.3% 100%'; // its foot
    const spring = (t, k) => (t <= 0 ? 0 : 1 - Math.exp(-t / k) * (Math.cos(t / (k * 0.95)) + 0.95 * Math.sin(t / (k * 0.95))));
    h.style.transformOrigin = '50% 100%';
    return [
      run(
        1400,
        (t) => {
          // a dip first, then up, a breath, and it drops
          const s = t < HOLD ? spring(t - 90, 62) - 0.16 * Math.sin(clamp01(t / 130) * Math.PI) : 1 - spring(t - HOLD, 78);
          a.paths[0].setAttribute('d', body(s));
          a.svg.style.transform = `translateX(${(0.112 * s * a.size).toFixed(2)}px) rotate(${(4 * Math.sin(between(t, 180, HOLD + 120) * Math.PI)).toFixed(2)}deg)`;
        },
        () => a.leave()
      ),
    ];
  },
  tally: (root) =>
    pen(word(root, 'counted'), ['M8 5C7 20 9 36 7 52', 'M20 4C21 20 18 37 20 53', 'M32 6C31 22 33 36 31 51', 'M44 4C45 20 42 38 44 54', 'M0 42C18 34 34 24 53 12'], { box: '0 0 54 58', style: { left: 'calc(100% + 0.3em)', top: '0.14em', width: '0.78em' }, each: 130, gap: 90 }),
  duck(root) {
    const w = word(root, 'behind');
    // (only while they're down: a headline that's always cut off at the line would lose its tails)
    w.style.clipPath = 'inset(-20% -10% 0 -10%)';
    const deep = 1.06;
    // up a little, under, and up again a touch too far: one after another, so there's never
    // a moment when the word's gone
    const dip = (t) => {
      if (t < 150) return -0.075 * Math.sin((t / 150) * Math.PI * 0.5);
      if (t < 370) return mix(-0.075, deep, ((t - 150) / 220) ** 2);
      const s = t - 400;
      return s < 0 ? deep : deep * Math.exp(-s / 88) * (Math.cos(s / 118) + 0.75 * Math.sin(s / 118));
    };
    return letters(w).map((l, k) => track(l, 1050 + 6 * 82, (t) => `translateY(${(dip(Math.max(0, t - k * 82)) * 100).toFixed(1)}%)`));
  },
  quote(root) {
    const words = [...root.querySelectorAll('.kh-word')];
    const marks = (flip) => (flip ? ['M10 4C16 10 14 20 5 26', 'M28 4C34 10 32 20 23 26'] : ['M14 26C6 20 8 10 17 4', 'M32 26C24 20 26 10 35 4']);
    const style = (side) => ({ [side]: 'calc(100% + 0.08em)', top: '-0.06em', width: '0.34em' });
    const open = pen(words[0], marks(false), { box: '0 0 40 30', style: style('right'), each: 170, stay: 1700 });
    let close = [];
    const wait = setTimeout(() => (close = pen(words.at(-1), marks(true), { box: '0 0 40 30', style: style('left'), each: 170, stay: 900 })), 650);
    open[0].addEventListener('cancel', () => (clearTimeout(wait), close.forEach((a) => a.cancel())));
    return open;
  },
};

export function headPlay(root, kind) {
  const play = PLAYS[kind];
  const set = root?.querySelector('.kh-set');
  if (!play || !set) return () => {};
  let going = [];
  let busy = false;
  const go = async () => {
    if (busy || prefs.reduced) return;
    busy = true;
    try {
      going = play(root);
      await Promise.all(going.map((a) => a.finished));
    } catch {
      /* cancelled, or a word that isn't there any more: the headline's as it was */
    }
    const w = kind === 'duck' && word(root, 'behind');
    if (w) w.style.clipPath = '';
    busy = false;
  };
  set.addEventListener('pointerenter', go);
  return () => {
    set.removeEventListener('pointerenter', go);
    going.forEach((a) => a.cancel());
    root.querySelectorAll('.kh-pen').forEach((e) => e.remove());
  };
}
