import { prefs } from './prefs';
import { actor, between, clamp01, inkOf, mix, run, thud, track } from './letters';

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
 *   check    homework: the first O drops into a checkbox, and gets ticked in red pen
 *   sling    why: the Y's a slingshot. It fires a pebble at nothing in particular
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
    const { base } = inkOf(o);
    const a = actor(o);
    // the O itself (Anton's) at 0, and at 1 a box: as wide as ever, thinner walls, squarer
    // corners. `top` is how tall it stands
    const [L, R, B] = [31, 455, -8];
    const box = (top, e) => {
      const [cx, cy, ct] = [mix(212, 58, e), mix(242, 58, e), mix(224, 58, e)]; // a corner: how far along, and up, and down
      const out = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
      const [l, r, lo, hi] = [mix(203, L + 74, e), mix(284, R - 74, e), mix(150, B + 74, e), top - mix(158, 74, e)];
      const [ix, iy, it] = [mix(41, 18, e), mix(75, 18, e), mix(64, 18, e)];
      return (
        `M${out(L + cx, B)}Q${out(L + cx * 0.51, B)} ${out(L + cx * 0.26, B + cy * 0.256)}Q${out(L, B + cy * 0.517)} ${out(L, B + cy)}` +
        `L${out(L, top - ct)}Q${out(L, top - ct * 0.51)} ${out(L + cx * 0.255, top - ct * 0.254)}Q${out(L + cx * 0.51, top)} ${out(L + cx, top)}` +
        `L${out(R - cx, top)}Q${out(R - cx * 0.51, top)} ${out(R - cx * 0.255, top - ct * 0.254)}Q${out(R, top - ct * 0.51)} ${out(R, top - ct)}` +
        `L${out(R, B + cy)}Q${out(R, B + cy * 0.517)} ${out(R - cx * 0.255, B + cy * 0.256)}Q${out(R - cx * 0.51, B)} ${out(R - cx, B)}Z` +
        `M${out(r - ix, lo)}Q${out(r, lo)} ${out(r, lo + iy)}L${out(r, hi - it)}Q${out(r, hi)} ${out(r - ix, hi)}` +
        `L${out(l + ix, hi)}Q${out(l, hi)} ${out(l, hi - it)}L${out(l, lo + iy)}Q${out(l, lo + iy * 0.47)} ${out(l + ix * 0.22, lo + iy * 0.24)}Q${out(l + ix * 0.46, lo)} ${out(l + ix, lo)}Z`
      );
    };
    const spring = (t, k) => (t <= 0 ? 0 : 1 - Math.exp(-t / k) * (Math.cos(t / (k * 0.72)) + 0.72 * Math.sin(t / (k * 0.72))));
    const [TALL, SQUARE] = [867, 416];
    const [DROP, TICK, SHUT, END] = [150, 560, 2680, 3400];
    let marks = [];
    const wait = setTimeout(() => {
      marks = pen(w, ['M6 31C12 38 17 47 20 55C27 33 38 13 53 -3'], {
        box: '0 0 68 60',
        // its elbow in the bottom of the box, and out over the top of it
        style: { left: `calc(${o.offsetLeft}px + 0.045em)`, top: `calc(${(o.offsetTop + base).toFixed(1)}px - 0.585em)`, width: '0.6em' },
        each: 420,
        stay: SHUT - TICK - 420 - 60 - 380,
      });
    }, TICK);
    // it lands, and the ones beside it feel that; and again, less, when it stands up
    const bump = (delay, how) =>
      after.map((l, k) =>
        l.animate([{ transform: 'translateY(0)', easing: 'ease-out' }, { transform: `translateY(${-how * 0.8 ** k}em)`, offset: 0.36, easing: 'ease-in' }, { transform: 'translateY(0)', offset: 0.78 }, { transform: `translateY(${-how * 0.18 * 0.8 ** k}em)`, offset: 0.88 }, { transform: 'translateY(0)' }], {
          duration: 380,
          delay: delay + k * 38,
        })
      );
    return [
      run(
        END,
        (t) => {
          // up on its toes, down with a bounce; later a crouch, and up again
          const down = t < DROP ? -0.075 * Math.sin(((t / DROP) * Math.PI) / 2) : mix(-0.075, 1, spring(t - DROP, 86));
          const s = t - SHUT;
          const now = s < 0 ? down : s < 130 ? 1 + 0.1 * Math.sin(((s / 130) * Math.PI) / 2) : mix(1.1, 0, spring(s - 130, 92));
          const e = s < 0 ? between(t, DROP, DROP + 210) : 1 - between(s, 110, 330);
          a.paths[0].setAttribute('d', box(mix(TALL, SQUARE, now), e));
        },
        () => {
          clearTimeout(wait);
          marks.forEach((m) => m.cancel());
          w.querySelectorAll('.kh-pen').forEach((m) => m.remove());
          a.leave();
        }
      ),
      ...bump(DROP + 120, 0.045),
      ...bump(SHUT + 230, 0.022),
    ];
  },
  sling(root) {
    const y = letters(word(root, 'why'))[2];
    const a = actor(y, 3);
    const [body, stone, band] = a.paths;
    stone.setAttribute('class', 'kh-stone');
    stone.setAttribute('d', 'M-74 -18C-69 -61 -23 -77 20 -69C61 -61 82 -26 74 15C67 56 28 74 -18 69C-59 64 -79 26 -74 -18Z');
    band.setAttribute('class', 'kh-band');
    // the Y itself (Anton's), its arms able to open. `o`: how far, 0 to 1. `lean` in degrees, about its foot
    const shape = (o, lean, give) => {
      const [c, s] = [Math.cos((lean * Math.PI) / 180), Math.sin((lean * Math.PI) / 180)];
      // (it takes a small step clear of the H first)
      const at = (x, h) => [223 + 96 * o + (x - 223) * c - h * s, h * c + (x - 223) * s];
      const p = (x, h) => at(x, h).map((v) => v.toFixed(1)).join(' ');
      // (the hands are drawn after the pouch a little, being what holds it)
      const arm = (k) => {
        const X = (x, much) => 223 + k * x + give[0] * much;
        const H = (h, much) => h + give[1] * much;
        return {
          pit: p(X(81, 0), 283),
          elbow: p(X(149.5 + 40 * o, 0.3), H(571, 0.3)),
          far: p(X(218 + 62 * o, 1), H(859, 1)),
          near: p(X(48 + 86 * o, 1), H(859 + 6 * o, 1)),
          crook: p(X(24 + 40 * o, 0.5), H(713.5 - 24 * o, 0.5)),
          hand: at(X(133 + 74 * o, 1), H(822, 1)),
        };
      };
      const [l, r] = [arm(-1), arm(1)];
      const neck = p(223, 568 - 34 * o);
      return { d: `M${p(142, 0)}L${l.pit}Q${l.elbow} ${l.far}L${l.near}Q${l.crook} ${neck}Q${r.crook} ${r.near}L${r.far}Q${r.elbow} ${r.pit}L${p(304, 0)}Z`, hands: [l.hand, r.hand] };
    };
    const px = a.size / 1000;
    const paper = root.closest('.press-container')?.getBoundingClientRect() ?? root.getBoundingClientRect();
    const room = Math.max(300, (paper.right - a.svg.getBoundingClientRect().left) / px - 330);
    const [PULL, LET, OFF] = [430, 540, 42]; // drawn back by; let go; and off it, ms after that
    const BACK = [-262, -262]; // where the pouch is pulled to, from between the hands
    // up over the line above, and down somewhere on the bare paper
    const far = room * (0.42 + Math.random() * 0.5);
    const rise = 640 + Math.random() * 280;
    const flight = 660 + Math.min(420, far * 0.1);
    let from = [223, 822];
    const drop = from[1] - 46;
    const g = ((Math.sqrt(2 * rise) + Math.sqrt(2 * (rise + drop))) / flight) ** 2;
    const [vx, vy] = [far / flight, Math.sqrt(2 * g * rise)];
    const hop = 2 * Math.sqrt((2 * 120) / g); // it bounces once
    const END = LET + OFF + flight + hop + 420;
    const fly = (t) => {
      if (t < flight) return [from[0] + vx * t, from[1] + vy * t - (g * t * t) / 2, vx, vy - g * t];
      const s = t - flight;
      const x = from[0] + far;
      if (s < hop) return [x + vx * 0.36 * s, 46 + (g * s * (hop - s)) / 2, vx * 0.36, 0];
      const roll = clamp01((s - hop) / 380);
      return [x + vx * 0.36 * hop + 90 * roll * (2 - roll), 46, 0, 0];
    };
    return [
      run(
        END,
        (t) => {
          const s = t - LET;
          // drawn back slow and slower, a tremble at the end of it; let go, it twangs
          const q = s < 0 ? 1 - (1 - clamp01(t / PULL)) ** 2.6 + (t > PULL ? 0.014 * Math.sin(t / 9) : 0) : Math.exp(-s / 95) * Math.cos(s / 24);
          const lean = s < 0 ? 5.5 * q : 6 * Math.exp(-s / 120) * Math.cos(s / 52);
          const o = between(t, 0, 210) * (1 - between(t, LET + 620, LET + 900));
          const y = shape(o, lean, [BACK[0] * 0.13 * Math.max(-0.4, q), BACK[1] * 0.07 * Math.max(-0.4, q)]);
          body.setAttribute('d', y.d);
          const [l, r] = y.hands;
          const mid = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2];
          const pouch = [mid[0] + BACK[0] * q, mid[1] + BACK[1] * q];
          // tight round the back of the stone while it's loaded, and a loose string after
          const via = s < OFF ? `L${pouch.map((v) => (v - 34 * Math.max(0, q)).toFixed(1)).join(' ')}L` : `Q${pouch.map((v, i) => (v * 2 - (l[i] + r[i]) / 2).toFixed(1)).join(' ')} `;
          band.setAttribute('d', `M${l.map((v) => v.toFixed(1)).join(' ')}${via}${r.map((v) => v.toFixed(1)).join(' ')}`);
          band.style.opacity = between(t, 0, 110) * (1 - between(t, LET + 560, LET + 760));
          let [sx, sy, wx, wy] = [...pouch, 0, 0];
          if (s > 0 && s < OFF) {
            // with the pouch, as far as the hands
            const u = (s / OFF) ** 1.6;
            [sx, sy] = [mix(mid[0] + BACK[0], mid[0], u), mix(mid[1] + BACK[1], mid[1], u)];
            from = [mid[0], mid[1]];
            [wx, wy] = [-BACK[0], -BACK[1]];
          } else if (s >= OFF) [sx, sy, wx, wy] = fly(s - OFF);
          const dir = (Math.atan2(wy, wx) * 180) / Math.PI;
          const long = s > 0 ? 0.42 * Math.exp(-s / 210) : 0;
          const spin = s > OFF ? -Math.min(s - OFF, flight + hop) * 0.62 : 0;
          const grow = between(t, 40, 190);
          stone.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)}) rotate(${dir.toFixed(1)}) scale(${(grow * (1 + long)).toFixed(3)} ${(grow * (1 - long * 0.6)).toFixed(3)}) rotate(${(spin - dir).toFixed(1)})`);
          stone.style.opacity = 1 - between(t, END - 260, END);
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
