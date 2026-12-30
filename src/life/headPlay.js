import { prefs } from './prefs';
import { bus } from './bus';
import { scroll } from './scroll';
import { Spring } from './spring';
import { actor, between, cast, clamp01, glyph, inkOf, letGo, mix, ring, run, thud, track } from './letters';

/**
 * One small thing each headline does while it's pointed at, and another its letters do when one
 * of them is clicked. Nothing happens by itself, and no two are the same.
 *
 *   headPlay(root, 'roll')   → the undo
 *
 * Pointed at (PLAYS), a letter or a word acts out what the line says, again and again for as long
 * as somebody's there, and then everything's back where it was:
 *
 *   roll     how: the o climbs onto the w and rolls off the far side, and there it is: hwo.
 *            A moment, and it jumps back where it belongs
 *   hammer   what I build with: the I swings over and knocks BUILD in
 *   check    homework: the first O is jelly. It spreads into a box and wobbles there, the rest of
 *            the word is bumped along by it, and it gets ticked in red pen
 *   sling    why: the Y shrugs, and there's a slingshot. It's a real one: hold it to draw it, let
 *            go to fire (`slingshot` below). It never goes off by itself
 *   tally    counted: a tally, stroke by stroke, and on it goes
 *   duck     behind: something goes by behind the line, and the letters dip under it in turn
 *   quote    let's talk: somebody opens a quotation, and closes it
 *
 * Clicked (ANSWERS), it starts at that letter and spreads to the rest, once, in about a second.
 * It's the letters themselves, never a copy over them, and they end where they began:
 *
 *   roll     how things work: a train of gears, each letter turning the next one the other way
 *   hammer   build: back to the drawing (outlines), then filled in from the ground up
 *   check    homework: each letter's worked out, in red, till it comes to the right answer
 *   sling    and why: they flip over, ask, and flip back. (Not the Y, that's the slingshot's)
 *   tally    counted: they roll round like the wheels of a counter, counting from that letter
 *   duck     behind: they swing open like pages, away from the click, and shut again
 *   quote    talk: the line's a voice, loudest where it was clicked
 *
 * Who has the letters: the click. What the pointer had going lets go of them (from wherever they
 * are, no jump), and picks up again a moment after, if somebody's still there. What's in pen
 * beside a word isn't in the way and carries on. By touch there's no pointing, so a tap gets both,
 * one after the other. With reduced motion the word that's clicked fades and inks in again.
 *
 * To add one: in PLAYS, a function of the headline and `at` ({ turn: how many times it's been
 * round }) that starts some animations and returns them (anything with a `finished` and a
 * `cancel`, and a `rest` if it isn't a letter's own animation). They move letters by `transform`,
 * and ANSWERS by `translate`, `rotate` and `scale`, so the two never write over each other.
 */
const SWING = 'cubic-bezier(0.5, 0, 0.9, 0.4)';

const word = (root, text) => [...root.querySelectorAll('.kh-word')].find((w) => w.textContent.toLowerCase().replace(/[^\p{L}]/gu, '') === text);
const letters = (w) => [...w.querySelectorAll('.kh-char')];

/** Something written on the headline in pen: it draws itself, stays a moment, and fades. */
function pen(on, d, { box, style, each = 160, gap = 60, stay = 1500, kept = false }) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'kh-pen');
  svg.setAttribute('viewBox', box);
  Object.assign(svg.style, style);
  svg.innerHTML = d.map((p) => `<path pathLength="1" d="${p}"/>`).join('');
  on.append(svg);
  const drawn = d.length * (each + gap);
  const strokes = [...svg.children].map((p, i) =>
    p.animate([{ strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0.98, opacity: 1, offset: 0.02 }, { strokeDashoffset: 0, opacity: 1 }], { duration: each, delay: i * (each + gap), easing: 'ease-out', fill: 'both' })
  );
  if (kept) return strokes; // (whoever drew it sees to it)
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
        { transform: 'rotate(-17deg)', offset: 0.34, easing: SWING },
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
    const all = letters(w);
    const [o, ...after] = all.slice(1);
    const { base, size } = inkOf(o);
    // the O itself (Anton's) at 0, and at 1 as wide as it's tall, near enough, with square
    // shoulders. It never gets any taller. `sag`: how far its sides belly out; `slump`: how far
    // its top's been left behind by its foot
    const [L, B, TOP] = [31, -8, 867];
    const room = ((document.documentElement.clientWidth - all.at(-1).getBoundingClientRect().right - 8) / size) * 1000;
    const GROW = Math.max(150, Math.min(330, room * 0.8)); // (it goes past, and comes back)
    const shape = (k, sag, slump) => {
      const e = clamp01(k);
      const R = 455 + GROW * k;
      const [cx, cy, ct] = [mix(212, 120, e), mix(242, 120, e), mix(224, 120, e)]; // a corner: how far along, and up, and down
      const out = (x, y) => `${(x + (slump * (y - B)) / (TOP - B)).toFixed(1)} ${y.toFixed(1)}`;
      const [l, r, lo, hi] = [mix(203, L + 118, e), mix(284, R - 118, e), mix(150, B + 118, e), mix(709, TOP - 118, e)];
      const [ix, iy, it] = [mix(41, 40, e), mix(75, 40, e), mix(64, 40, e)];
      const mid = (TOP + B) / 2;
      return (
        `M${out(L + cx, B)}Q${out(L + cx * 0.51, B)} ${out(L + cx * 0.26, B + cy * 0.256)}Q${out(L, B + cy * 0.517)} ${out(L, B + cy)}` +
        `Q${out(L - sag * 0.35, mid)} ${out(L, TOP - ct)}Q${out(L, TOP - ct * 0.51)} ${out(L + cx * 0.255, TOP - ct * 0.254)}Q${out(L + cx * 0.51, TOP)} ${out(L + cx, TOP)}` +
        `L${out(R - cx, TOP)}Q${out(R - cx * 0.51, TOP)} ${out(R - cx * 0.255, TOP - ct * 0.254)}Q${out(R, TOP - ct * 0.51)} ${out(R, TOP - ct)}` +
        `Q${out(R + sag, mid)} ${out(R, B + cy)}Q${out(R, B + cy * 0.517)} ${out(R - cx * 0.255, B + cy * 0.256)}Q${out(R - cx * 0.51, B)} ${out(R - cx, B)}Z` +
        `M${out(r - ix, lo)}Q${out(r, lo)} ${out(r, lo + iy)}Q${out(r + sag * 0.8, mid)} ${out(r, hi - it)}Q${out(r, hi)} ${out(r - ix, hi)}` +
        `L${out(l + ix, hi)}Q${out(l, hi)} ${out(l, hi - it)}Q${out(l - sag * 0.3, mid)} ${out(l, lo + iy)}Q${out(l, lo + iy * 0.47)} ${out(l + ix * 0.22, lo + iy * 0.24)}Q${out(l + ix * 0.46, lo)} ${out(l + ix, lo)}Z`
      );
    };
    const [GO, TICK, SHUT, END] = [120, 980, 2700, 3900];
    // All of it's worked out beforehand, a few ms at a time: jelly on a spring, and then a row of
    // loose letters. Each one stands where it is till the one before it runs into it (there's a
    // little air between them, so it goes down the row), is pushed along, leans away from the
    // push, and rocks back upright. When the jelly shrinks they're drawn in after it
    const DT = 0.004;
    const N = Math.ceil(END / 1000 / DT);
    const AIR = 9; // the least there is between two of them, less than they started with
    const film = [];
    let [k, kv, slump, sv] = [0, 0, 0, 0];
    const row = after.map(() => ({ x: 0, v: 0, lean: 0, lv: 0 }));
    for (let i = 0; i <= N; i++) {
      const t = i * DT * 1000;
      film.push({ k, sag: clamp01(Math.abs(kv) / 9) * Math.sign(kv) * 58, slump, row: row.map(({ x, lean }) => [x, lean]) });
      const to = t < GO ? -0.14 : t < SHUT ? 1 : 0;
      const ka = 270 * (to - k) - 9.6 * kv;
      kv += ka * DT;
      k += kv * DT;
      sv += (-420 * slump - 9 * sv - 26 * ka) * DT;
      slump += sv * DT;
      row.forEach((l, n) => {
        const edge = n ? row[n - 1].x : GROW * k;
        const speed = n ? row[n - 1].v : GROW * kv;
        const next = row[n + 1];
        l.v += (760 * (edge - l.x) + (next ? 330 * (next.x - l.x) : 0) - 30 * l.v) * DT;
        l.x += l.v * DT;
        if (l.x < edge - AIR) {
          l.x = edge - AIR;
          l.v = Math.max(l.v, speed);
        }
        l.lv += (560 * (Math.max(-5, Math.min(7, l.v * 0.0042)) - l.lean) - 17 * l.lv) * DT;
        l.lean += l.lv * DT;
      });
    }
    const at = (t) => film[Math.min(N, Math.round(t / 1000 / DT))];
    // (let go of for good over the last of it, so nothing jumps when it's the real letters again)
    // (and sooner than that, if the letters are wanted for something else)
    let left = 1e9;
    const ends = (t) => (1 - between(t, END - 260, END)) * (1 - between(t, left, left + 240));
    // the tick, in hundredths of an em up from the foot of the box: in at its left, down to its
    // floor, and out over its top corner before it gets to the next letter. (Shorter, where
    // there's a line of the headline right above)
    const under = w.offsetTop > root.querySelector('.kh-word').offsetTop + size / 2;
    const wide = (455 + GROW) / 785;
    const X = (x) => (x * wide).toFixed(1);
    const tick = `M${X(13)} 80C${X(20)} 88 ${X(28)} 104 ${X(34)} 122${under ? `C${X(42)} 94 ${X(58)} 56 ${X(81)} 27` : `C${X(44)} 88 ${X(66)} 38 ${X(104)} -4`}`;

    const a = actor(o);
    let marks = [];
    const wait = setTimeout(() => {
      marks = pen(w, [tick], {
        box: '0 0 120 140',
        style: { left: `${o.offsetLeft}px`, top: `calc(${(o.offsetTop + base).toFixed(1)}px - 1.3em)`, width: '1.2em', strokeWidth: 11 },
        each: 420,
        stay: SHUT - TICK - 420 - 60 - 330,
      });
    }, TICK);
    const shoved = after.map((l, n) => {
      l.style.transformOrigin = `38% ${inkOf(l).base.toFixed(1)}px`;
      return track(l, END, (t) => {
        const [x, lean] = at(t).row[n];
        return `translateX(${((x * ends(t) * size) / 1000).toFixed(2)}px) rotate(${(lean * ends(t)).toFixed(2)}deg)`;
      });
    });
    let now = 0;
    const jelly = run(
      END,
      (t) => {
        now = t;
        const f = at(t);
        a.paths[0].setAttribute('d', shape(f.k * ends(t), f.sag * ends(t), Math.max(-34, Math.min(34, f.slump)) * ends(t)));
        return t > left + 240;
      },
      () => {
        clearTimeout(wait);
        marks.forEach((m) => m.cancel());
        w.querySelectorAll('.kh-pen').forEach((m) => m.remove());
        a.leave();
      }
    );
    jelly.rest = () => {
      left = Math.min(left, now);
      clearTimeout(wait);
      wipe(w, 200);
    };
    return [jelly, ...shoved];
  },
  tally(root, at) {
    const w = word(root, 'counted');
    const em = parseFloat(getComputedStyle(w).fontSize);
    const fits = Math.floor((window.innerWidth - w.getBoundingClientRect().right - 0.3 * em) / (0.98 * em));
    const nth = at.turn % Math.max(1, Math.min(6, fits)); // (as many fives as there's room for, and then a clean start)
    if (!nth) wipe(w, 260);
    return pen(w, ['M8 5C7 20 9 36 7 52', 'M20 4C21 20 18 37 20 53', 'M32 6C31 22 33 36 31 51', 'M44 4C45 20 42 38 44 54', 'M0 42C18 34 34 24 53 12'], {
      box: '0 0 54 58',
      style: { left: `calc(100% + ${(0.3 + nth * 0.98).toFixed(2)}em)`, top: '0.14em', width: '0.78em' },
      each: 130,
      gap: 90,
      kept: true,
    });
  },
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

/** What's written on it goes. */
const wipe = (on, ms) =>
  on.querySelectorAll('.kh-pen').forEach((e) => {
    e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'both' }).onfinish = () => e.remove();
  });

// ms between one go and the next, while somebody's there (a hammer doesn't hang about)
const REST = { roll: 420, hammer: 180, check: 380, tally: 120, duck: 320, quote: 420 };
const AFTER = 650; // and after a click's been answered

const isLetter = (l) => /[\p{L}]/u.test(l.text);
const RED = 'var(--red)'; // whatever isn't the headline is in red while it's there

/**
 * What the letters do when one's clicked. `long`: ms each takes. `spread`: ms till it has got to
 * the furthest one. `most`: how many clicks a letter can have in it at once; where it's 1, one
 * that's in the middle of it finishes before it takes another. `pivot`: what it turns about, px
 * in its box. `step(l, acts)`: put it where it should be, given how far into each it is:
 * { t: ms, n: how many letters it got to before this one, way: 1 or -1, turn about, side: -1 left
 * of the click, 1 right of it, loud: 1 at the click, less further out }.
 */
const ANSWERS = {
  roll: {
    long: 800,
    spread: 360,
    most: 3,
    pivot: (l) => [l.w / 2, (l.ink.top + l.ink.bottom) / 2],
    step(l, acts) {
      const turn = acts.reduce((sum, a) => sum + a.way * (360 * between(a.t, 0, 580) + ring(a.t - 580, 8, 50)), 0);
      l.el.style.rotate = `${turn.toFixed(2)}deg`;
    },
  },
  hammer: {
    long: 780,
    spread: 340,
    most: 1,
    begin({ el }) {
      Object.assign(el.style, {
        webkitTextFillColor: 'transparent',
        webkitTextStrokeColor: 'currentColor',
        backgroundImage: 'linear-gradient(currentColor, currentColor)',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: '0 100%',
        webkitBackgroundClip: 'text',
        backgroundClip: 'text',
      });
    },
    step({ el, size }, [{ t }]) {
      const full = 1 - between(t, 0, 180) + between(t, 290, 580);
      const line = Math.max(1.2, size * 0.02) * (between(t, 0, 70) - between(t, 610, 770));
      el.style.backgroundSize = `100% ${(full * 100).toFixed(1)}%`;
      el.style.webkitTextStrokeWidth = `${line.toFixed(2)}px`;
      // up off the line while it's only drawn, and set down once it's solid
      const up = t < 600 ? between(t, 0, 200) * (1 - clamp01((t - 520) / 80) ** 2) : 0;
      el.style.translate = `0 ${(-0.06 * size * up + ring(t - 600, 0.02 * size, 45)).toFixed(2)}px`;
    },
  },
  check: {
    long: 700,
    spread: 340,
    most: 1,
    only: isLetter,
    begin: (l) => (l.solved = 330 + Math.random() * 130),
    step(l, [{ t }]) {
      const go = Math.floor(t / 62);
      if (t < l.solved) {
        if (l.go !== go) glyph(l, WORKING[(Math.random() * WORKING.length) | 0], RED);
        l.go = go;
        return;
      }
      glyph(l);
      const s = t - l.solved;
      l.el.style.translate = `0 ${(-0.09 * l.size * (1 - clamp01(s / 90) ** 2) + ring(s - 90, 0.025 * l.size, 40)).toFixed(2)}px`;
    },
  },
  sling: {
    long: 860,
    spread: 320,
    most: 1,
    only: isLetter,
    deep: true,
    step(l, [{ t }]) {
      const asks = t > 130 && t < 570;
      glyph(l, asks ? '?' : undefined, RED);
      // each half turn goes in at the top and comes round from underneath, edge on in between
      const flip = (s) => (s < 130 ? 90 * (s / 130) ** 2 : -90 * (1 - clamp01((s - 130) / 130)) ** 2 + ring(s - 260, 13, 42));
      l.el.style.rotate = `x ${(-flip(t < 440 ? t : t - 440)).toFixed(2)}deg`;
    },
  },
  tally: {
    long: 700,
    spread: 420,
    most: 1,
    only: isLetter,
    step(l, [{ t, n }]) {
      // two turns of the wheel: the number comes up, and then the letter again. The window it
      // turns behind goes from the top of an h to the tail of a 5
      const u = between(t, 0, 240) + between(t, 410, 650);
      glyph(l, u > 0.5 && u < 1.5 ? `${(n + 1) % 10}` : undefined, RED);
      const off = ((u + 0.5) % 1) - 0.5;
      const y = -off * 2 * (u < 1 ? 0.8 : 1) * l.size + ring(t - 650, 0.02 * l.size, 20);
      const [top, foot] = [l.ink.base - 0.78 * l.size, l.h - l.ink.base - 0.25 * l.size];
      l.el.style.translate = `0 ${y.toFixed(2)}px`;
      l.el.style.clipPath = `inset(${(top - y).toFixed(2)}px -10% ${(foot + y).toFixed(2)}px)`;
    },
  },
  duck: {
    long: 760,
    spread: 380,
    most: 1,
    deep: true,
    pivot: (l, { side }) => [side > 0 ? l.w : 0, l.h / 2],
    step(l, [{ t, side }]) {
      const open = t < 260 ? 1 - (1 - t / 260) ** 3 : 1 - clamp01((t - 260) / 260) ** 2;
      l.el.style.rotate = `y ${(side * (72 * open + Math.abs(ring(t - 520, 13, 75)))).toFixed(2)}deg`;
    },
  },
  quote: {
    long: 820,
    spread: 300,
    most: 3,
    pivot: (l) => [l.w / 2, l.ink.base],
    step(l, acts) {
      const say = acts.reduce((sum, a) => sum + (a.t < 0 ? 0 : a.loud * between(a.t, 0, 60) * (1 - between(a.t, 560, 820)) * Math.exp(-a.t / 210) * Math.sin(a.t / (24 + 8 * l.seed))), 0);
      const up = Math.max(-0.42, Math.min(0.19, say * 0.34));
      l.el.style.scale = `${(1 - up * 0.22).toFixed(3)} ${(1 + up).toFixed(3)}`;
    },
  },
};
const WORKING = '0123456789+=×%';
// all an answer ever puts on a letter, so all there is to take off again
const WORN = ['translate', 'rotate', 'scale', 'transform-origin', 'clip-path', '-webkit-text-fill-color', '-webkit-text-stroke-width', '-webkit-text-stroke-color', 'background-image', 'background-repeat', 'background-position', 'background-size', '-webkit-background-clip', 'background-clip'];

/** The letters, answering clicks. `not`: one that's spoken for. `rested`: told when they're all back. */
function answers(root, kind, { not, rested }) {
  const how = ANSWERS[kind];
  let all = [];
  let going = null;
  const bare = (l) => {
    glyph(l);
    WORN.forEach((p) => l.el.style.removeProperty(p));
    l.acts = [];
    l.begun = false;
    l.go = -1;
  };
  const start = () => {
    let was = 0;
    going = run(
      Infinity,
      (now) => {
        const dt = now - was;
        was = now;
        let some = false;
        for (const l of all) {
          if (!l.acts.length) continue;
          l.acts.forEach((a) => (a.t += dt));
          if (l.acts[0].t >= how.long) l.acts = l.acts.filter((a) => a.t < how.long);
          if (!l.acts.length) {
            bare(l);
            continue;
          }
          some = true;
          if (l.acts.every((a) => a.t < 0)) continue;
          if (!l.begun) how.begin?.(l);
          l.begun = true;
          how.step(l, l.acts);
        }
        return !some;
      },
      () => {
        going = null;
        all.forEach(bare);
        if (how.deep) all.forEach((l) => l.word.style.removeProperty('perspective'));
      }
    );
    going.finished.then(rested, () => {});
  };
  return {
    going: () => !!going,
    click(x, y) {
      // (measured when there's nothing going on, and good till there isn't again)
      if (!going) all = cast(root).filter((l) => l.el !== not && (!how.only || how.only(l)));
      const box = root.getBoundingClientRect();
      const near = (l) => Math.hypot(l.x + l.w / 2 - (x - box.left), l.y + l.h / 2 - (y - box.top));
      const from = all.reduce((a, b) => (near(b) < near(a) ? b : a));
      const far = (l) => Math.hypot(l.x + l.w / 2 - from.x - from.w / 2, (l.y - from.y) * 1.2);
      const order = [...all].sort((a, b) => far(a) - far(b));
      const end = far(order.at(-1)) || 1;
      const spread = Math.min(how.spread, (end / from.size) * 70);
      order.forEach((l, n) => {
        const d = far(l) / end;
        const act = { t: -spread * d, n, way: (l.i - from.i) % 2 ? -1 : 1, side: l.x > from.x ? 1 : -1, loud: 1 - 0.5 * d };
        const next = l.acts[0];
        // one that's still waiting for the last click goes by whichever gets to it first
        if (how.most === 1 && next) {
          if (next.t < 0 && act.t > next.t) l.acts = [act];
          else return;
        } else if (l.acts.length < how.most) l.acts.push(act);
        const pivot = how.pivot?.(l, act);
        if (pivot) l.el.style.transformOrigin = pivot.map((v) => `${v.toFixed(2)}px`).join(' ');
        if (how.deep) l.word.style.perspective = `${(l.size * 5).toFixed(0)}px`;
      });
      if (!going) start();
    },
    stop: () => going?.cancel(),
  };
}

/** What it does while it's pointed at, round and round. `taken()`: somebody else has the letters. */
function pointedAt(root, kind, taken) {
  const play = PLAYS[kind];
  const pens = kind === 'tally' || kind === 'quote'; // (it's beside the letters, not in them)
  let going = [];
  let busy = false;
  let here = false; // somebody's on it
  let gone = false;
  let gave = false;
  let soon = 0;
  const go = async () => {
    clearTimeout(soon);
    if (busy || gone || taken() || prefs.reduced) return;
    busy = true;
    gave = false;
    const at = { turn: 0 };
    try {
      do {
        going = play(root, at);
        await Promise.all(going.map((a) => a.finished));
        at.turn++;
        if (here && !taken()) await new Promise((r) => setTimeout(r, REST[kind]));
      } while (here && !gone && !taken() && !document.hidden);
    } catch {
      /* cancelled, or a word that isn't there any more: the headline's as it was */
    }
    if (kind === 'tally') setTimeout(() => !busy && wipe(root, 400), 900);
    const w = kind === 'duck' && word(root, 'behind');
    if (w) setTimeout(() => !busy && (w.style.clipPath = ''), gave ? 280 : 0);
    busy = false;
  };
  return {
    on: () => ((here = true), go()),
    off: () => (here = false),
    /** The letters are wanted: they're let go of from here, and set down by what's returned. */
    giveWay() {
      clearTimeout(soon);
      if (!busy || pens) return () => {};
      gave = true;
      const down = going.filter((a) => a.effect?.target.classList.contains('kh-char')).map(letGo);
      going.forEach((a) => a.rest?.());
      return () => down.forEach((set) => set());
    },
    /** They're free again. `once`: go round even if nobody's pointing. */
    resume(once) {
      clearTimeout(soon);
      if (here || once) soon = setTimeout(() => (here || once) && go(), AFTER);
    },
    halt() {
      clearTimeout(soon);
      going.forEach((a) => a.cancel());
    },
    stop() {
      gone = true;
      this.halt();
      root.querySelectorAll('.kh-pen').forEach((e) => e.remove());
    },
  };
}

/**
 * The slingshot the Y makes when it shrugs. Pointing at the headline gets it up, with a stone in
 * it (and, till somebody's had a go, one small tug, to show it gives). Then:
 *
 *   press and hold   it draws, slower and slower, to a limit where it trembles
 *   and drag         the pouch goes where you take it from there; it fires the other way
 *   let go           off goes the stone, as hard as it was drawn; the band twangs and settles.
 *                    A quick click's a small shot. Click faster than it can shoot and it catches up
 *   anything else    (the browser takes the gesture to scroll, the window loses focus, a menu
 *                    opens, a second finger) lets it down gently, and nothing's fired
 *
 * By touch, a swipe that starts on it scrolls the page as it would anywhere; only once it's been
 * held a moment does moving the finger aim it. The stone goes up in front of everything and comes
 * down on whatever letters are under it, which rock.
 */
const DRAWN = 700; // how far it can be drawn, thousandths of an em
const BACK = [-0.52, -0.854]; // which way, till it's told otherwise: down under its arm
const SLACK = [0, -0.1]; // where the pouch hangs
const LEAST = 0.17; // a quick click
const OFF = 42; // ms from letting go to leaving the band
const HELD_FOR = 180; // ms before a finger's holding it, not swiping past
const STONE = 'M-74 -18C-69 -61 -23 -77 20 -69C61 -61 82 -26 74 15C67 56 28 74 -18 69C-59 64 -79 26 -74 -18Z';
let tried = false; // somebody's had a go: no more hints

function slingshot(root, y) {
  const up = new Spring(0, 0.34, 0.6); // the shrug
  let a = null; // the Y as a shape, while it's a slingshot
  let loop = null;
  let px = 0; // a thousandth of an em, px
  let here = false;
  let until = 0; // stay up till then, even with nobody there
  let hold = null; // the press that's drawing it
  let owed = []; // shots let go of before it was ready
  let mode = 'idle'; // idle · held · snap (a shot that's owed) · off (let go) · twang
  let since = 0; // ms into it
  let P = [...SLACK]; // the pouch, from between the hands, in DRAWNs
  let P0 = P; // and where it was let go
  let load = 0; // how much of the stone's there
  let hint = -1; // ms into the tug, below 0 for not
  const air = stones(root, y);

  const long = (v) => Math.hypot(v[0], v[1]);
  const turn = (to) => ((mode = to), (since = 0));
  const reach = () => Math.max(DRAWN * px, 60); // px to drag for all of it

  /** Where whoever's holding it has it. */
  const drawn = () => {
    const t = performance.now() - hold.at;
    // it draws while it's held still; once it's being dragged, it goes with the pointer from there
    if (!hold.moved) hold.kept = 1 - (1 - clamp01((t - 60) / 1150)) ** 1.8;
    const [dx, dy] = hold.moved ? [hold.x - hold.x0, hold.y - hold.y0 + scroll.y - hold.sy] : [0, 0];
    const v = [BACK[0] * hold.kept + dx / reach(), BACK[1] * hold.kept - dy / reach()];
    const l = long(v);
    return l > 1 ? [v[0] / l, v[1] / l] : v;
  };

  // the Y itself (Anton's), and at 1 a shrug: elbows in, forearms out, palms up. That's what
  // makes a slingshot of it. `give`: what its hands feel of the band
  const pose = (s, give) => {
    const step = 112 * s; // (it takes a small step clear of the H)
    const lift = 14 * s;
    const p = (x, h) => `${(x + step).toFixed(1)} ${(h + lift).toFixed(1)}`;
    const arm = (k) => {
      const X = (x, much = 0) => 223 + k * x + give[0] * much;
      const H = (h, much = 0) => h + give[1] * much;
      const out = 128 * s;
      return {
        pit: p(X(81), 283 + 30 * s),
        elbow: p(X(149.5 + out * 1.12, 0.3), H(571 - 188 * s, 0.3)),
        far: p(X(218 + out, 1), H(859 - 124 * s, 1)),
        near: p(X(48 + out * 0.9, 1), H(859 - 40 * s, 1)),
        crook: p(X(24 + out * 0.52, 0.4), H(713.5 - 130 * s, 0.4)),
        palm: [X(133 + out * 0.95, 1) + step, H(859 - 104 * s, 1) + lift],
      };
    };
    const [l, r] = [arm(-1), arm(1)];
    const neck = p(223, 568 - 34 * s);
    a.paths[0].setAttribute('d', `M${p(142, 0)}L${l.pit}Q${l.elbow} ${l.far}L${l.near}Q${l.crook} ${neck}Q${r.crook} ${r.near}L${r.far}Q${r.elbow} ${r.pit}L${p(304, 0)}Z`);
    return [l.palm, r.palm];
  };

  let was = 0;
  const frame = (now) => {
    const dt = now - was;
    was = now;
    since += dt;
    const clock = performance.now();
    const busy = hold || owed.length || mode === 'snap' || mode === 'off' || mode === 'twang';
    up.target = here || busy || clock < until ? 1 : 0;
    const s = up.step(dt / 1000);
    const ready = s > 0.8;

    if (mode === 'idle' || mode === 'twang') {
      if (hold && !owed.length) turn('held');
      else if (owed.length && ready) turn('snap');
    }
    let to = SLACK;
    if (mode === 'held') to = hold ? drawn() : SLACK;
    else if (mode === 'snap') to = owed[0];
    else if (mode === 'idle' && hint >= 0) {
      hint += dt;
      const tug = hint > 420 && hint < 1120 ? 0.24 * Math.sin(((hint - 420) / 700) * Math.PI) ** 2 : 0;
      to = [BACK[0] * tug, SLACK[1] + BACK[1] * tug];
      if (hint > 1120) hint = -1;
    }
    if (mode === 'off') {
      const u = 1 - clamp01(since / OFF) ** 1.6;
      P = [P0[0] * u, P0[1] * u];
    } else if (mode === 'twang') {
      const u = Math.exp(-since / 95) * Math.cos(since / 24);
      P = [P0[0] * u + SLACK[0] * (1 - Math.abs(u)), P0[1] * u + SLACK[1] * (1 - Math.abs(u))];
      if (since > 460) turn('idle');
    } else {
      const k = 1 - Math.exp(-dt / (mode === 'idle' ? 80 : 34));
      P = [mix(P[0], to[0], k), mix(P[1], to[1], k)];
    }
    if (mode === 'snap' && since > 110) {
      owed.shift();
      loose();
    }

    // all the way back, it trembles
    const l = long(P);
    const shake = mode === 'held' ? between(l, 0.93, 0.99) * 0.013 : 0;
    const at = [P[0] + shake * Math.sin(clock / 9), P[1] + shake * Math.cos(clock / 7.3)];
    const [left, right] = pose(s, [36 * at[0], 26 * at[1]]);
    const mid = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
    const pouch = [mid[0] + at[0] * DRAWN * clamp01(s), mid[1] + at[1] * DRAWN * clamp01(s)];
    const away = l > 0.02 ? [P[0] / l, P[1] / l] : [0, -1];
    const full = mode !== 'twang' && load > 0.01;
    load = mode === 'twang' ? 0 : Math.min(1, load + dt / 130);

    // tight round the back of the stone while it's loaded, and a loose string after
    const [, band, stone] = a.paths;
    const n = (v) => `${v[0].toFixed(1)} ${v[1].toFixed(1)}`;
    const [bx, by] = [pouch[0] + away[0] * 53, pouch[1] + away[1] * 53];
    band.setAttribute('d', `M${n(left)}${full ? `L${n([bx, by])}L` : `Q${n([pouch[0] * 2 - mid[0], pouch[1] * 2 - mid[1]])} `}${n(right)}`);
    band.style.opacity = clamp01((s - 0.45) * 3);
    const quick = mode === 'off' ? 0.42 * clamp01(since / OFF) : 0;
    stone.setAttribute('transform', `translate(${n(pouch)}) ${stretched((Math.atan2(-P0[1], -P0[0]) * 180) / Math.PI, quick, 0)}`);
    stone.style.opacity = full ? load * clamp01((s - 0.6) * 4) : 0;

    if (mode === 'off' && since >= OFF) {
      const box = a.svg.getBoundingClientRect();
      air.throw(box.left + mid[0] * px, box.top + (1000 - mid[1]) * px, P0, px);
      until = Math.max(until, clock + 700);
      turn('twang');
    }
    return !up.target && Math.abs(s) < 0.004 && Math.abs(up.velocity) < 0.05;
  };
  const loose = () => {
    P0 = P;
    turn('off');
  };

  const rise = () => {
    if (loop || prefs.reduced) return;
    a = actor(y, 3); // back to front: the Y, the band, and the stone: it's drawn towards you
    a.svg.classList.add('is-sling');
    a.paths[1].setAttribute('class', 'kh-band');
    a.paths[2].setAttribute('class', 'kh-stone');
    a.paths[2].setAttribute('d', STONE);
    px = a.size / 1000;
    up.snap(0).velocity = -5; // (down a little first)
    P = [...SLACK];
    load = was = 0;
    turn('idle');
    if (!tried) hint = 0;
    loop = run(Infinity, frame, () => {
      a.leave();
      loop = null;
      hint = -1;
    });
  };

  /** Not fired: whoever had it hasn't any more. */
  const letDown = () => {
    if (!hold) return;
    const { id } = hold;
    hold = null;
    if (mode === 'held') turn('idle');
    if (y.hasPointerCapture?.(id)) y.releasePointerCapture(id);
  };
  const press = (e) => {
    if (hold || prefs.reduced) return;
    hold = { id: e.pointerId, touch: e.pointerType === 'touch', at: performance.now(), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, sy: scroll.y, moved: false, kept: 0 };
    y.setPointerCapture(e.pointerId);
    tried = true;
    hint = -1;
    rise();
  };
  const mine = (e) => hold && e.pointerId === hold.id;
  const move = (e) => {
    if (!mine(e)) return;
    [hold.x, hold.y] = [e.clientX, e.clientY];
    if (!hold.moved && Math.hypot(hold.x - hold.x0, hold.y - hold.y0) > (hold.touch ? 8 : 5)) {
      // (from here, not from where it was pressed: it doesn't jump)
      Object.assign(hold, { moved: true, x0: hold.x, y0: hold.y, sy: scroll.y });
    }
  };
  const release = (e) => {
    if (!mine(e)) return;
    move(e);
    const v = drawn();
    const l = long(v);
    hold = null;
    until = performance.now() + 700;
    const shot = l < LEAST ? (l > 0.05 ? v : BACK).map((c) => (c * LEAST) / (l > 0.05 ? l : 1)) : v;
    if (mode === 'held' && up.value > 0.8 && l > LEAST) {
      P = shot;
      loose();
    } else {
      if (mode === 'held') turn('idle');
      if (owed.length < 4) owed.push(shot);
    }
  };
  // a finger that's holding it aims it; one that's only passing scrolls the page
  const swipe = (e) => {
    if (!hold?.touch) return;
    if (e.touches.length > 1) letDown();
    else if (e.cancelable && performance.now() - hold.at > HELD_FOR) e.preventDefault();
  };
  const menu = (e) => {
    if (hold?.touch) e.preventDefault(); // (that's what holding does, on some)
    else letDown();
  };
  const off = [
    [y, 'pointermove', move],
    [y, 'pointerup', release],
    [y, 'pointercancel', letDown],
    [y, 'lostpointercapture', (e) => mine(e) && letDown()],
    [y.parentElement, 'touchmove', swipe, { passive: false }],
    [window, 'contextmenu', menu],
    [window, 'blur', letDown],
  ].map(([on, type, fn, opts]) => (on.addEventListener(type, fn, opts), () => on.removeEventListener(type, fn, opts)));
  y.classList.add('is-sling');

  return {
    /** Is this press the slingshot's? The Y, or any of it while it's up. */
    has: (target) => target === y || !!a?.svg.contains(target),
    press,
    on: () => ((here = true), rise()),
    off: () => (here = false),
    giveWay: () => () => {}, // (the Y's never anybody else's)
    /** By touch: up for a moment, to show it's there. */
    resume(once) {
      if (!once || tried || prefs.reduced) return;
      until = performance.now() + 1900;
      rise();
    },
    halt() {
      letDown();
      owed = [];
      loop?.cancel();
    },
    stop() {
      this.halt();
      air.stop();
      off.forEach((fn) => fn());
      y.classList.remove('is-sling');
    },
  };
}

/** Longer the way it's going, narrower the other. */
const stretched = (dir, much, spin, deg = '') => `rotate(${dir.toFixed(1)}${deg}) scale(${(1 + much).toFixed(3)}, ${(1 - much * 0.6).toFixed(3)}) rotate(${(spin - dir).toFixed(1)}${deg})`;

/** The stones that have left it. They're on the page, over all of it, so nothing cuts them off. */
const FALL = 1500; // px/s²
const MOST = 8;
function stones(root, not) {
  let up = [];
  let layer = null;
  let loop = null;
  const land = (s, l, x) => {
    const rock = Math.min(13, 3 + s.vy / 75) * (x < l.x + l.w / 2 ? -1 : 1);
    const foot = l.ink.base - l.h / 2;
    track(l.el, 620, (t) => `translateY(${foot.toFixed(1)}px) rotate(${ring(t, rock, 130).toFixed(2)}deg) translateY(${(-foot).toFixed(1)}px)`);
  };
  const step = (s, dt) => {
    const y0 = s.y;
    s.vy += FALL * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.spin += s.vx * dt * 0.9;
    if (s.vy < 0 || s.hits > 2) return;
    // coming down: has it come to the top of a letter?
    const l = s.tops.find((c) => s.x > c.x - 2 && s.x < c.x + c.w + 2 && y0 + s.r <= c.top && s.y + s.r > c.top);
    if (!l) return;
    land(s, l.l, s.x - s.ox);
    s.hits++;
    s.y = l.top - s.r;
    s.vy *= -0.42;
    s.vx = s.vx * 0.72 + (s.x - l.x - l.w / 2) * 1.5;
  };
  const start = () => {
    let was = 0;
    loop = run(
      Infinity,
      (now) => {
        const dt = (now - was) / 1000;
        was = now;
        up = up.filter((s) => {
          s.age += dt;
          for (let i = 0; i < 3; i++) step(s, dt / 3);
          const here = s.y - scroll.y < scroll.vh + 60 && s.x > -40 && s.x < s.wide + 40 && s.age < 7;
          if (!here) return s.el.remove();
          const dir = (Math.atan2(s.vy, s.vx) * 180) / Math.PI;
          s.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) ${stretched(dir, 0.42 * Math.exp(-s.age / 0.2), s.spin, 'deg')}`;
          return true;
        });
        return !up.length;
      },
      () => {
        layer.remove();
        layer = loop = null;
        up = [];
      }
    );
  };
  return {
    /** From x, y on the screen, the other way from `pull`, as hard as that's long. */
    throw(x, y, pull, px) {
      const [sx, sy] = [window.scrollX, window.scrollY];
      const wide = document.documentElement.clientWidth;
      if (y < -60 || y > window.innerHeight + 60) return; // (scrolled off with it in hand)
      const l = Math.hypot(pull[0], pull[1]);
      const v = Math.sqrt(1.25 * Math.min(1500, wide) * FALL) * mix(0.2, 1, Math.min(1, l));
      const box = root.getBoundingClientRect();
      const [ox, oy] = [box.left + sx, box.top + sy];
      if (!layer) {
        layer = document.createElement('div');
        layer.className = 'kh-air';
        layer.setAttribute('aria-hidden', 'true');
        document.body.append(layer);
      }
      const el = document.createElement('span');
      el.style.width = el.style.height = `${200 * px}px`;
      el.style.margin = `${-100 * px}px`;
      el.innerHTML = `<svg viewBox="-100 -100 200 200"><path class="kh-stone" d="${STONE}" transform="scale(1 -1)"/></svg>`;
      layer.append(el);
      if (up.length >= MOST) up.shift().el.remove();
      up.push({
        el,
        wide,
        ox,
        r: 74 * px,
        x: x + sx,
        y: y + sy,
        vx: (-pull[0] / l) * v,
        vy: (pull[1] / l) * v,
        spin: 0,
        age: 0,
        hits: 0,
        tops: cast(root).filter((c) => c.el !== not && isLetter(c)).map((c) => ({ l: c, x: ox + c.x, w: c.w, top: oy + c.y + c.ink.top })),
      });
      if (!loop) start();
    },
    stop: () => loop?.cancel(),
  };
}

export function headPlay(root, kind) {
  const set = root?.querySelector('.kh-set');
  if (!set || !ANSWERS[kind]) return () => {};
  const y = kind === 'sling' ? word(root, 'why')?.querySelectorAll('.kh-char')[2] : null;
  let owed = false; // a tap: what pointing would have got it
  const letters = answers(root, kind, {
    not: y,
    rested() {
      act.resume(owed);
      owed = false;
    },
  });
  const act = y ? slingshot(root, y) : pointedAt(root, kind, letters.going);

  // the press that's under way: whose it is, and where it went down
  let press = null;
  const enter = (e) => e.pointerType !== 'touch' && act.on();
  const leave = () => act.off();
  const down = (e) => {
    if (e.button || !e.isPrimary) return;
    // (the cube's over it, sometimes, and then it's the cube that's clicked: src/life/paper.js)
    press = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', cube: !!bus.cubeAt?.(e.clientX, e.clientY), sling: !!act.has?.(e.target) };
    if (press.sling && !press.cube) act.press(e);
  };
  // clicking away at it isn't selecting it, and neither is drawing the slingshot
  const select = (e) => (e.detail > 1 || press?.sling) && e.preventDefault();
  const click = (e) => {
    const p = press;
    press = null;
    if (p && (p.cube || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8)) return;
    if (prefs.reduced) {
      const w = e.target.closest('.kh-word');
      w?.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
      return;
    }
    if (p?.sling) return;
    owed = !!p?.touch;
    const set = act.giveWay();
    letters.click(e.clientX, e.clientY);
    set();
  };
  // it's all measured in px: another width, and it's as it was, at once
  let wide = window.innerWidth;
  const resize = () => {
    if (window.innerWidth === wide) return;
    wide = window.innerWidth;
    act.halt();
    letters.stop();
  };
  const off = [
    [set, 'pointerenter', enter],
    [set, 'pointerleave', leave],
    [set, 'pointerdown', down],
    [set, 'mousedown', select],
    [set, 'click', click],
    [window, 'resize', resize],
  ].map(([on, type, fn]) => (on.addEventListener(type, fn), () => on.removeEventListener(type, fn)));
  return () => {
    off.forEach((fn) => fn());
    letters.stop();
    act.stop();
  };
}
