import { bus } from './bus';
import { found } from './discover';
import { prefs } from './prefs';
import { settings } from './settings';
import { Spring } from './spring';
import { actor, between, clamp01, inkOf, mix, run, track } from './letters';

/**
 * One small thing each headline does while it's pointed at. Nothing happens by itself, and no two
 * are the same.
 *
 *   headPlay(root, 'check')   → the undo
 *
 *   inspect  how things work: the lines a typeface is drawn on, and the letter you're over
 *            between its two edges, with how wide it is. Nothing but the lines moves. Select some
 *            of it and that's measured instead, in ducks
 *   build    what I build with: the I swings over and knocks BUILD in, and it shakes. Click it and
 *            it's a glass of ink: it empties, and it's poured full again, with waves on it.
 *            (One's `transform`, the other's only paint, so they can both be going)
 *   check    homework: the first O is jelly. It spreads into a box and wobbles there, the rest of
 *            the word is bumped along by it, and it gets ticked in red pen
 *   sling    why: the Y shrugs, and there's a slingshot. It fires pebbles at nothing in particular
 *            for as long as you're there, and a click is one more
 *   tally    counted: a tally, stroke by stroke, and on it goes
 *   duck     behind: something goes by behind the line, and the letters dip under it in turn
 *   quote    let's talk: somebody opens a quotation, and closes it. Click it and it's jelly: one
 *            shove, out from where you clicked, and every letter settles by itself
 *
 * Only `build` and `quote` have anything to say to a click with a mouse. By touch there's no
 * pointing, so a tap gets what pointing would. With reduced motion there's none of it.
 *
 * To add one: in PLAYS, a function of the headline and `at` ({ turn: how many times it's been
 * round, over(): is somebody still there, clicks(): how many since you last asked }) that starts
 * some animations and returns them (anything with a `finished` and a `cancel`). It's asked again
 * and again for as long as somebody's there. Something that answers a click goes in CLICKS.
 */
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
  build(root) {
    const [i, ...row] = [...letters(word(root, 'i')), ...letters(word(root, 'build'))];
    if (row[0].parentElement.offsetTop !== i.parentElement.offsetTop) return []; // (it's on the next line: nothing to knock)
    i.style.transformOrigin = '60% 96%';
    const swing = i.animate(
      [
        { transform: 'rotate(0deg)', easing: 'ease-out' },
        { transform: 'rotate(-17deg)', offset: 0.34, easing: 'cubic-bezier(0.5, 0, 0.9, 0.4)' },
        { transform: 'rotate(13deg)', offset: 0.52, easing: 'ease-out' },
        { transform: 'rotate(-5deg)', offset: 0.72, easing: 'ease-in-out' },
        { transform: 'rotate(0deg)' },
      ],
      { duration: 1000 }
    );
    return [
      swing,
      ...row.map((l, k) =>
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
    const ends = (t) => 1 - between(t, END - 260, END);
    // the tick, in hundredths of an em up from the foot of the box: it starts well inside the
    // box's left side (that's black, and so near enough is the pen), goes down to its floor, and
    // out over its top corner before it gets to the next letter. (Shorter, where
    // there's a line of the headline right above)
    const under = w.offsetTop > root.querySelector('.kh-word').offsetTop + size / 2;
    const wide = (455 + GROW) / 785;
    const X = (x) => (x * wide).toFixed(1);
    const tick = `M${X(25)} 83C${X(30)} 90 ${X(36)} 105 ${X(41)} 122${under ? `C${X(48)} 94 ${X(62)} 56 ${X(82)} 27` : `C${X(50)} 88 ${X(69)} 38 ${X(105)} -4`}`;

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
    return [
      run(
        END,
        (t) => {
          const f = at(t);
          a.paths[0].setAttribute('d', shape(f.k * ends(t), f.sag * ends(t), Math.max(-34, Math.min(34, f.slump)) * ends(t)));
        },
        () => {
          clearTimeout(wait);
          marks.forEach((m) => m.cancel());
          w.querySelectorAll('.kh-pen').forEach((m) => m.remove());
          a.leave();
        }
      ),
      ...shoved,
    ];
  },
  sling(root, at) {
    const y = letters(word(root, 'why'))[2];
    const STONES = 6;
    // back to front: the band, the stones, and the Y before all of it
    const a = actor(y, STONES + 2);
    const [band, ...rest] = a.paths;
    const body = rest.pop();
    band.setAttribute('class', 'kh-band');
    rest.forEach((p) => {
      p.setAttribute('class', 'kh-stone');
      p.setAttribute('d', 'M-74 -18C-69 -61 -23 -77 20 -69C61 -61 82 -26 74 15C67 56 28 74 -18 69C-59 64 -79 26 -74 -18Z');
      p.style.opacity = 0;
    });
    const stones = rest.map((el) => ({ el, t: Infinity }));
    // the Y itself (Anton's), and at 1 a shrug: elbows in, forearms out, palms up. That's what
    // makes a slingshot of it. `pull`: how far the band's drawn, which its hands feel
    const pose = (s, pull) => {
      const step = 112 * s; // (it takes a small step clear of the H)
      const lift = 14 * s;
      const p = (x, h) => `${(x + step).toFixed(1)} ${(h + lift).toFixed(1)}`;
      const arm = (k) => {
        const give = [-26 * pull, -20 * pull];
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
      body.setAttribute('d', `M${p(142, 0)}L${l.pit}Q${l.elbow} ${l.far}L${l.near}Q${l.crook} ${neck}Q${r.crook} ${r.near}L${r.far}Q${r.elbow} ${r.pit}L${p(304, 0)}Z`);
      return [l.palm, r.palm];
    };
    const px = a.size / 1000;
    const paper = root.closest('.press-container')?.getBoundingClientRect() ?? root.getBoundingClientRect();
    const room = Math.max(300, (paper.right - a.svg.getBoundingClientRect().left) / px - 330);
    const BACK = [-262, -430]; // where the pouch is drawn to, from between the hands: down under its arm
    const OFF = 42; // ms from letting go to leaving the band
    /** Where this one's going: up over the line above, and down somewhere on the bare paper. */
    const aim = (stone, from) => {
      const far = room * (0.36 + Math.random() * 0.56);
      const rise = 560 + Math.random() * 380;
      const drop = from[1] - 46;
      const flight = 660 + Math.min(420, far * 0.1);
      const g = ((Math.sqrt(2 * rise) + Math.sqrt(2 * (rise + drop))) / flight) ** 2;
      Object.assign(stone, { t: 0, from, vx: far / flight, vy: Math.sqrt(2 * g * rise), g, flight, far, hop: 2 * Math.sqrt((2 * 120) / g) }); // (it bounces once)
    };
    const spot = ({ t, from, vx, vy, g, flight, far, hop }) => {
      if (t < flight) return [from[0] + vx * t, from[1] + vy * t - (g * t * t) / 2, vx, vy - g * t];
      const s = t - flight;
      const x = from[0] + far;
      if (s < hop) return [x + vx * 0.36 * s, 46 + (g * s * (hop - s)) / 2, vx * 0.36, 0];
      const roll = clamp01((s - hop) / 380);
      return [x + vx * 0.36 * hop + 90 * roll * (2 - roll), 46, 0, 0];
    };
    const put = (el, x, y, [wx, wy], long, spin, size, seen) => {
      const dir = (Math.atan2(wy, wx) * 180) / Math.PI;
      el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${dir.toFixed(1)}) scale(${(size * (1 + long)).toFixed(3)} ${(size * (1 - long * 0.6)).toFixed(3)}) rotate(${(spin - dir).toFixed(1)})`);
      el.style.opacity = seen;
    };
    // up with its arms; then load, draw, let go, as long as somebody's there or has asked for more
    const RISE = 300;
    // (not for somebody who's only crossing it, and a breath between one and the next: it's aiming)
    const [THINKS, BREATH] = [260, 720];
    let was = 0;
    let shot = 0; // how many have gone
    let s = 0; // the shrug
    let mood = 'wait';
    let since = 0; // ms into it
    let owed = 1; // shots
    let pull = 420; // ms this one takes to draw
    let loaded = null;
    let q = 0; // how far it's drawn
    let freed = -1e4; // when the last one went
    return [
      run(
        Infinity,
        (t) => {
          const dt = t - was;
          was = t;
          since += dt;
          owed = Math.min(5, owed + at.clicks());
          const spring = (u, k) => (u <= 0 ? 0 : 1 - Math.exp(-u / k) * (Math.cos(u / (k * 0.95)) + 0.95 * Math.sin(u / (k * 0.95))));
          if (mood === 'wait') {
            if (owed > 1 || (since > THINKS && at.over())) (mood = 'up'), (since = 0);
            else if (since > THINKS) return true;
          } else if (mood === 'up') {
            s = spring(since - 80, 62) - 0.16 * Math.sin(clamp01(since / 120) * Math.PI);
            if (since > RISE) (mood = 'ready'), (since = 0);
          } else if (mood !== 'down') s += (1 - s) * Math.min(1, dt / 70);
          if (mood === 'ready' && since > (owed ? (owed > 1 ? 0 : 150) : shot ? BREATH : 150)) {
            if (owed || at.over()) {
              loaded = stones.find((x) => x !== loaded && x.t === Infinity) || stones[0];
              pull = owed > 1 ? 170 : 420;
              owed = Math.max(0, owed - 1);
              (mood = 'draw'), (since = 0);
            } else if (stones.every((x) => x.t === Infinity)) (mood = 'down'), (since = 0);
          }
          if (mood === 'draw') {
            // slow and slower, and a tremble at the end of it
            q = 1 - (1 - clamp01(since / pull)) ** 2.6 + (since > pull ? 0.012 * Math.sin(since / 9) : 0);
            if (since > pull + (pull > 200 ? 120 : 20)) (mood = 'off'), (since = 0), (freed = t);
          } else q = Math.exp(-(t - freed) / 95) * Math.cos((t - freed) / 24); // let go, it twangs
          if (mood === 'down') s = 1 - spring(since, 78);

          const hands = pose(s, Math.max(-0.4, q));
          const [l, r] = hands;
          const mid = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2];
          const pouch = [mid[0] + BACK[0] * q, mid[1] + BACK[1] * q];
          const full = mood === 'draw' || (mood === 'off' && since < OFF);
          // tight round the back of the stone while it's loaded, and a loose string after
          const n = (v) => v.map((x) => x.toFixed(1)).join(' ');
          band.setAttribute('d', `M${n(l)}${full ? `L${n([pouch[0] - 30, pouch[1] - 44])}L` : `Q${n([pouch[0] * 2 - mid[0], pouch[1] * 2 - mid[1]])} `}${n(r)}`);
          band.style.opacity = clamp01((s - 0.45) * 3);

          if (mood === 'draw') put(loaded.el, ...pouch, [1, 0], 0, 0, between(since, 0, Math.min(150, pull)), 1);
          else if (mood === 'off') {
            // with the pouch, as far as the hands
            const u = clamp01(since / OFF) ** 1.6;
            put(loaded.el, mix(mid[0] + BACK[0], mid[0], u), mix(mid[1] + BACK[1], mid[1], u), [-BACK[0], -BACK[1]], 0.42, 0, 1, 1);
            if (since >= OFF) aim(loaded, mid), shot++, (mood = 'ready'), (since = 0);
          }
          for (const x of stones) {
            if (x.t === Infinity) continue;
            x.t += dt;
            const all = x.flight + x.hop + 420;
            if (x.t > all) {
              x.t = Infinity;
              x.el.style.opacity = 0;
              continue;
            }
            const [sx, sy, wx, wy] = spot(x);
            put(x.el, sx, sy, [wx, wy], 0.42 * Math.exp(-(x.t + OFF) / 210), -Math.min(x.t, x.flight + x.hop) * 0.62, 1, 1 - between(x.t, all - 260, all));
          }
          return mood === 'down' && since > 520;
        },
        () => a.leave()
      ),
    ];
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

/**
 * How type works, on whatever letter you're over: cap height, x-height, baseline and descender,
 * the two edges it keeps clear of its neighbours, and how wide it is between them. All of it's
 * measured off the page there and then, and moved by CSS transitions on a dozen thin lines
 * (press.css, .kh-guides), so it glides from letter to letter by itself.
 *
 * Select some of it, and that's what's measured. There's no block of colour over the letters:
 * they open up into drawings of themselves, each in the space it takes, and ducks walk in along the
 * top of them until they're as long as it is (src/life/ducks.js). That's the only number it says.
 * They follow the hand that's selecting: out from where it started, to wherever it's got to, so
 * from right to left they walk to the left. Give some of it back, and they back up.
 *
 * The two are one thing: the same lines go round the letter you're over, or round what's selected,
 * and there's always one or the other for as long as you're on it. So:
 *   a press       lets go of what was selected, wherever it is, and starts again from there
 *   two clicks    the word;  three: all of it;  a fourth: nothing, and round again. Held down and
 *                 dragged, it goes on the way it began: letter by letter, or word by word
 *   let go of it  and it's the letter under the pointer again, without it having to move
 *   scrolled      the lines go when the headline's gone from under the pointer. What's selected stays
 */
const WIDE = 0.3; // of the letters' size: how wide the ducks it's measured in are
function inspect(root) {
  const LINES = ['cap height', 'x-height', 'baseline', 'descender'];
  const set = root.querySelector('.kh-set');
  const parts = [...set.querySelectorAll('.kh-char, .kh-space')];
  let on = null; // the letter that's being looked at
  let el = null;
  let away = 0;
  let mouse = null; // where the pointer is, while it's on it
  let picked = []; // what's selected
  let row = null; // the ducks (a promise of them)
  let span = null; // and what they're on: [which row of it, its left end, its right end]
  root.classList.add('is-ruled');

  const build = () => {
    el = document.createElement('span');
    el.className = 'kh-guides';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `${LINES.map((l) => `<i class="kh-line"><b>${l}</b></i>`).join('')}<i class="kh-edge"></i><i class="kh-edge"></i><em></em><canvas class="kh-flock"></canvas><span class="kh-ducks"></span>`;
    root.append(el);
  };
  const at = (part) => part.parentElement.offsetLeft + part.offsetLeft;
  const lineOf = (part) => part.parentElement.offsetTop;
  /** The lines go to the row this one's on, and the edges to either side of `from` to `to`. Returns where that all is. */
  const rule = (char, from = at(char), to = from + char.offsetWidth) => {
    if (!el) build();
    const w = char.parentElement;
    const { base, size } = inkOf(char);
    const y = w.offsetTop + char.offsetTop + base;
    const cs = getComputedStyle(char);
    pad.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const high = (c) => pad.measureText(c).actualBoundingBoxAscent;
    const heights = [-high('H'), -high('x'), 0, pad.measureText('p').actualBoundingBoxDescent];
    // the line of the headline it's on, end to end
    const line = [...root.querySelectorAll('.kh-word')].filter((o) => Math.abs(o.offsetTop - w.offsetTop) < size / 2);
    const [start, end] = [line[0].offsetLeft, line.at(-1).offsetLeft + line.at(-1).offsetWidth];
    el.querySelectorAll('.kh-line').forEach((r, i) => {
      r.style.transformOrigin = `${((from + to) / 2 - start).toFixed(1)}px 50%`;
      Object.assign(r.style, { left: `${start}px`, width: `${end - start}px`, translate: `0 ${(y + heights[i]).toFixed(1)}px` });
    });
    const [top, tall] = [y + heights[0], heights[3] - heights[0]];
    // (what's selected is tinted between the outer two, and no higher: that's where the ducks are)
    root.style.setProperty('--cap', `${(base + heights[0]).toFixed(1)}px`);
    root.style.setProperty('--tall', `${tall.toFixed(1)}px`);
    el.querySelectorAll('.kh-edge').forEach((e, i) => Object.assign(e.style, { height: `${tall.toFixed(1)}px`, translate: `${(i ? to : from).toFixed(1)}px ${top.toFixed(1)}px` }));
    if (!el.classList.contains('is-on')) void el.offsetWidth; // (they're there, before they're seen)
    el.classList.add('is-on');
    return { size, top, start, end };
  };
  // (in units: a thousand to the size it's set at, as a typeface is drawn)
  const units = (px, size) => Math.round((px / size) * 1000);

  const look = (char) => {
    if (char === on || !char || picked.length) return;
    clearTimeout(away);
    on?.classList.remove('is-read');
    on = char;
    char.classList.add('is-read');
    const { size, top } = rule(char);
    const note = el.querySelector('em');
    note.textContent = `${char.textContent} ${units(char.offsetWidth, size)}`;
    note.style.translate = `${(at(char) + char.offsetWidth / 2).toFixed(1)}px ${top.toFixed(1)}px`;
  };
  const unlook = () => {
    clearTimeout(away);
    on?.classList.remove('is-read');
    on = null;
    if (!picked.length) el?.classList.remove('is-on');
  };
  const leave = () => ((mouse = null), unlook());
  /** The letter the pointer's on, asked of the page: it may not have moved since. */
  const under = () => mouse && document.elementsFromPoint(mouse.x, mouse.y).find((e) => e.classList.contains('kh-char') && set.contains(e));

  // ── selected ──
  /** What's selected of it, its spaces too if they're between two letters that are. */
  const chosen = () => {
    const sel = window.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return [];
    const r = sel.getRangeAt(0);
    if (!r.intersectsNode(set)) return [];
    const has = (p) => p.firstChild && r.comparePoint(p.firstChild, 0) === 0 && r.comparePoint(p.firstChild, 1) === 0;
    const all = parts.map(has);
    const [first, last] = [all.indexOf(true), all.lastIndexOf(true)];
    if (first < 0) return [];
    const some = parts.slice(first, last + 1);
    while (some.length && some[0].className.includes('kh-space')) some.shift();
    while (some.length && some.at(-1).className.includes('kh-space')) some.pop();
    return some;
  };
  const measure = () => {
    const now = chosen();
    if (now.length === picked.length && now.every((p, i) => p === picked[i])) return;
    picked.forEach((p) => !now.includes(p) && p.classList.remove('is-picked'));
    now.forEach((p) => p.classList.add('is-picked'));
    picked = now;
    if (!now.length) return done();
    unlook();
    // which end's being pulled. (By the handles a phone puts on it, that can be the other one)
    const sel = window.getSelection();
    const r = sel.getRangeAt(0);
    let back = r.startContainer === sel.focusNode && r.startOffset === sel.focusOffset;
    // (on a phone it can go over the end of a line. The lines and the ducks go with the row it's got to)
    const got = back ? now[0] : now.at(-1);
    const here = now.filter((p) => lineOf(p) === lineOf(got));
    const [from, to] = [at(here[0]), at(here.at(-1)) + here.at(-1).offsetWidth];
    if (span?.[0] === lineOf(got) && !pulling?.by && now.length < parts.length && (back ? to !== span[2] && from === span[1] : from !== span[1] && to === span[2])) back = !back;
    span = [lineOf(got), from, to];
    const { size, top, start, end } = rule(here[0], from, to);
    el.classList.add('is-sum');
    const said = el.querySelector('.kh-ducks');
    said.style.translate = `${to.toFixed(1)}px ${top.toFixed(1)}px`;
    const before = now.reduce((n, p) => n + (here.includes(p) ? 0 : p.offsetWidth), 0); // (what's on its other rows)
    const wide = size * WIDE;
    if (settings.duck) march({ from: back ? to : from, to: back ? from : to, start, end, top, wide, before: before / wide });
    else said.textContent = `${units(before + to - from, size).toLocaleString('en-CA')} units`;
    if (now.length > 1) found('ruler');
  };
  /** In they come. */
  const march = async ({ from, to, start, end, top, wide, before }) => {
    const mine = picked;
    const canvas = el.querySelector('.kh-flock');
    const line = `${wide} ${start} ${top}`;
    if (canvas.dataset.line !== line) {
      row?.then((r) => r.stop());
      canvas.dataset.line = line;
      row = import('./ducks').then(({ flock }) => flock(canvas, { wide, long: end - start, ink: getComputedStyle(root).getPropertyValue('--ink').trim() || '#1d1510' }));
    }
    const ducks = await row;
    if (mine !== picked) return; // (it's something else by now)
    canvas.style.left = `${start.toFixed(1)}px`;
    canvas.style.top = `${top.toFixed(1)}px`;
    const said = el.querySelector('.kh-ducks');
    ducks.measure(from - start, to - start, (n, all) => {
      const says = all ? `${(before + n).toFixed(1)} ducks` : `${Math.floor(before + n)}`;
      if (says !== said.textContent) said.textContent = says;
    });
  };
  /** Nothing's selected: back to the letter that's pointed at, if there's one. */
  const done = () => {
    span = null;
    row?.then((r) => !picked.length && r.stop());
    if (!el) return;
    el.classList.remove('is-sum');
    const char = under();
    if (char) look(char);
    else el.classList.remove('is-on');
  };

  // Every press and every drag that starts on it is answered here, because each letter's a box of its own, and
  // browsers get that wrong: a drag from the right half of a letter selects nothing at all (Chrome takes where
  // it started along with it), two clicks take one letter for a word, and a press on what's selected would
  // pick it up to be dragged somewhere, when it should let go of it and start again from there
  let pulling = null; // { by: the word it began with, if it's going by words }
  const caret = ({ clientX: x, clientY: y }) => {
    const c = document.caretPositionFromPoint?.(x, y);
    const r = c ? null : document.caretRangeFromPoint?.(x, y);
    return c ? [c.offsetNode, c.offset] : r && [r.startContainer, r.startOffset];
  };
  /** The word that's nearest: there's space between them, and the pointer can be anywhere while it's held down. */
  const nearest = ({ clientX: x, clientY: y }) => {
    const off = (w) => {
      const b = w.getBoundingClientRect();
      return Math.max(b.left - x, 0, x - b.right) + 9 * Math.max(b.top - y, 0, y - b.bottom);
    };
    return [...set.querySelectorAll('.kh-word')].reduce((a, w) => (off(w) < off(a) ? w : a));
  };
  /** From one word to another, either way round. */
  const words = (a, b) => {
    const [first, last] = [(w) => [letters(w)[0].firstChild, 0], (w) => [letters(w).at(-1).firstChild, 1]];
    const back = a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING;
    window.getSelection().setBaseAndExtent(...(back ? last : first)(a), ...(back ? first : last)(b));
  };
  const press = (e) => {
    const turn = e.detail < 2 ? 1 : e.detail % 3; // (1: the first, and the fourth; 2: a word; 0: all of it)
    if (e.button || e.shiftKey) return;
    e.preventDefault();
    const sel = window.getSelection();
    if (turn === 2) {
      pulling = { by: nearest(e) };
      return words(pulling.by, pulling.by);
    }
    if (turn === 0) {
      const all = set.querySelectorAll('.kh-word');
      pulling = null;
      return words(all[0], all[all.length - 1]);
    }
    const from = caret(e);
    sel.removeAllRanges();
    if (!from) return;
    sel.collapse(...from);
    pulling = {};
  };
  const pull = (e) => {
    if (!pulling) return;
    if (!(e.buttons & 1)) return void (pulling = null);
    if (pulling.by) return words(pulling.by, nearest(e));
    const to = caret(e);
    if (to) window.getSelection().extend(...to);
  };
  // (and copied, it's words: the spaces are boxes too, and the browser would leave them out)
  const copy = (e) => {
    if (!picked.length || !set.contains(window.getSelection().getRangeAt(0).commonAncestorContainer)) return; // (there's more to it than this)
    e.preventDefault();
    e.clipboardData.setData('text/plain', picked.map((x) => x.textContent).join(''));
  };
  const HEARS = [[set, 'mousedown', press], [set, 'copy', copy], [set, 'dragstart', (e) => e.preventDefault()], [window, 'pointermove', pull], [document, 'selectionchange', measure]];
  HEARS.forEach(([who, type, fn]) => who.addEventListener(type, fn));

  return {
    over(e) {
      mouse = { x: e.clientX, y: e.clientY };
      look(e.target.closest?.('.kh-char'));
    },
    leave,
    // (a tap: long enough to read it)
    tap(e) {
      look(e.target.closest?.('.kh-char'));
      away = setTimeout(unlook, 2600);
    },
    /** Another width: measured again, if there's anything to. */
    again() {
      leave();
      picked.forEach((p) => p.classList.remove('is-picked'));
      picked = [];
      span = null;
      measure();
    },
    stop() {
      HEARS.forEach(([who, type, fn]) => who.removeEventListener(type, fn));
      picked.forEach((p) => p.classList.remove('is-picked'));
      picked = [];
      leave();
      row?.then((r) => r.stop());
      root.classList.remove('is-ruled');
      el?.remove();
    },
  };
}
const pad = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');

// ── what a click does ──────────────────────────────────────────────────────

/**
 * A glass of ink. The headline's one glass, however many letters (or lines) there are: it goes
 * down, all the way across at once, and it's poured full again, wherever it was clicked. The
 * surface is never flat while it's moving: two waves cross it, one each way, higher the harder it's
 * going, and they die down as it settles. Clicked while it's at it, it's knocked, and it sloshes.
 *
 * All of it's the letters' own background, showing through them: under the surface it's solid, and
 * the surface is one long wave that every letter shows its own piece of. So it's only paint.
 */
const WAVE = (ink) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="20" viewBox="0 0 200 20" preserveAspectRatio="none"><path fill="${ink}" d="M0 20V${Array.from({ length: 41 }, (_, i) => `${i ? 'L' : ''}${i ? i * 5 : ''}${i ? ' ' : ''}${(10 - 10 * Math.sin((i / 40) * Math.PI * 2)).toFixed(2)}`).join('')}V20Z"/></svg>`)}")`;
function fill(root) {
  let going = null;
  let knocked = 0; // ms, when it was clicked again
  const WORN = ['-webkit-text-fill-color', '-webkit-text-stroke-width', '-webkit-text-stroke-color', 'background-image', 'background-repeat', 'background-position', 'background-size', '-webkit-background-clip', 'background-clip'];
  const [OUT, IN, FULL, END] = [820, 900, 2700, 3500]; // ms: it's empty; it's being poured; it's full; it's still
  return {
    click() {
      if (going) return void (knocked = going.at());
      knocked = -1e4;
      const box = root.getBoundingClientRect();
      const all = [...root.querySelectorAll('.kh-char')].map((el) => ({ el, style: el.style, x: el.parentElement.offsetLeft + el.offsetLeft, y: el.parentElement.offsetTop + el.offsetTop, ...inkOf(el) }));
      const size = all[0].size;
      const [top, foot] = [Math.min(...all.map((l) => l.y + l.top)), Math.max(...all.map((l) => l.y + l.base))];
      const pen_ = Math.max(1.2, size * 0.02);
      const ink = getComputedStyle(all[0].el).color;
      const wave = WAVE(ink);
      // two waves, as long as the letters are tall and a bit, and one longer
      const long = [size * 1.15, size * 1.9];
      all.forEach(({ style }) =>
        Object.assign(style, {
          webkitTextFillColor: 'transparent',
          webkitTextStrokeColor: 'currentColor',
          backgroundImage: `${wave}, ${wave}, linear-gradient(${ink}, ${ink})`,
          backgroundRepeat: 'repeat-x, repeat-x, no-repeat',
          webkitBackgroundClip: 'text',
          backgroundClip: 'text',
        })
      );
      const speed = size * 0.0021; // px a ms, the way across
      let was = 0;
      const gone = [0, 0]; // how far each wave's gone along
      let high = 0; // how high they are: 0 to 1
      going = run(
        END,
        (t) => {
          const dt = t - was;
          was = t;
          // out in a rush that slows to nothing, and in at a steady pour, easing off at the brim
          const u = clamp01(t / OUT);
          const v = clamp01((t - IN) / (FULL - IN));
          const level = t < IN ? 1 - u * u * (3 - 2 * u) : 1 - (1 - v) ** 1.7;
          const rough = Math.max(t < IN ? 0.75 * between(t, 0, 200) : 1 - 0.75 * v, Math.exp(-(t - knocked) / 420)) * (1 - between(t, FULL - 100, END - 150));
          high += (rough - high) * Math.min(1, dt / 130);
          gone[0] += speed * dt * (0.55 + 0.6 * high);
          gone[1] -= speed * dt * (0.4 + 0.5 * high);
          // (over the brim at one end and under the floor at the other, waves and all)
          const tall = [size * 0.105 * high, size * 0.075 * high].map((h) => Math.max(0.01, h));
          const over = Math.max(...tall);
          const at = mix(foot + size * 0.02, top - over - size * 0.02, level);
          const line = pen_ * (between(t, 0, 160) - between(t, FULL, END - 200));
          for (const l of all) {
            const y = at - l.y; // the lowest the surface gets, in this letter
            l.style.backgroundPosition = `${(gone[0] - l.x).toFixed(1)}px ${(y + over - tall[0]).toFixed(2)}px, ${(gone[1] - l.x).toFixed(1)}px ${(y + over - tall[1]).toFixed(2)}px, 0 ${(y + over).toFixed(2)}px`;
            l.style.backgroundSize = `${long[0].toFixed(1)}px ${(tall[0] + 1).toFixed(2)}px, ${long[1].toFixed(1)}px ${(tall[1] + 1).toFixed(2)}px, 100% ${Math.max(0, box.height).toFixed(0)}px`;
            l.style.webkitTextStrokeWidth = `${line.toFixed(2)}px`;
          }
        },
        () => {
          going = null;
          all.forEach(({ style }) => WORN.forEach((p) => style.removeProperty(p)));
        }
      );
    },
    busy: () => !!going,
    stop: () => going?.cancel(),
  };
}

/**
 * Jelly. Every letter's on the same spring, so they ring at one pitch, and a click is one shove
 * that goes out from it, weaker the further it gets, and all the way across before the first
 * letter's come back: one body, and not a wave going by. Clicking again shoves whatever's still
 * moving, so there's never a second one going round after the first.
 */
function jiggle(root) {
  let all = null;
  let going = null;
  const start = () => {
    let was = 0;
    going = run(
      Infinity,
      (now) => {
        const dt = (now - was) / 1000;
        was = now;
        let some = false;
        for (const l of all) {
          l.due = l.due.filter(([at, much]) => (at > now ? (some = true) : ((l.up.velocity = Math.max(-9, Math.min(9, l.up.velocity + much))), false)));
          const up = Math.max(-0.4, Math.min(0.3, l.up.step(dt)));
          l.el.style.scale = `${(1 - up * 0.34).toFixed(4)} ${(1 + up).toFixed(4)}`;
          if (!l.up.settled) some = true;
        }
        return !some;
      },
      () => {
        going = null;
        all.forEach(({ el }) => ['scale', 'transform-origin', 'will-change'].forEach((p) => el.style.removeProperty(p)));
        all = null;
      }
    );
  };
  return {
    click(e) {
      const box = root.getBoundingClientRect();
      const { base, size } = inkOf(root.querySelector('.kh-char'));
      all ||= [...root.querySelectorAll('.kh-char')].map((el) => {
        const w = el.parentElement;
        Object.assign(el.style, { transformOrigin: `50% ${base.toFixed(1)}px`, willChange: 'scale' });
        return { el, x: w.offsetLeft + el.offsetLeft + el.offsetWidth / 2, y: w.offsetTop + el.offsetTop + el.offsetHeight / 2, up: new Spring(0, 0.42, 0.34), due: [] };
      });
      if (!going) start();
      for (const l of all) {
        const far = Math.hypot(l.x - (e.clientX - box.left), (l.y - (e.clientY - box.top)) * 1.2) / size;
        l.due.push([going.at() + far * 30, 6.8 * Math.exp(-far / 4)]);
      }
    },
    stop: () => going?.cancel(),
  };
}

const CLICKS = { build: fill, quote: jiggle };

/** What's written on it goes. */
const wipe = (on, ms) =>
  on.querySelectorAll('.kh-pen').forEach((e) => {
    e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'both' }).onfinish = () => e.remove();
  });

// ms between one go and the next, while somebody's there
const REST = { build: 180, check: 380, sling: 0, tally: 120, duck: 320, quote: 420 };

export function headPlay(root, kind) {
  const set = root?.querySelector('.kh-set');
  if (!set || !(kind in PLAYS || kind in CLICKS || kind === 'inspect') || prefs.reduced) return () => {};
  const play = PLAYS[kind];
  const answer = CLICKS[kind]?.(root);
  const eye = kind === 'inspect' ? inspect(root) : null;
  let going = [];
  let busy = false;
  let here = false; // somebody's on it
  let clicks = 0;
  let gone = false;
  const at = { turn: 0, over: () => here, clicks: () => [clicks, (clicks = 0)][0] };
  const go = async () => {
    if (!play || busy || gone) return;
    busy = true;
    at.turn = 0;
    try {
      do {
        going = answer?.busy?.() ? [] : play(root, at); // (one thing at a time: nothing knocks a glass that's being poured)
        await Promise.all(going.map((a) => a.finished));
        at.turn++;
        if (here) await new Promise((r) => setTimeout(r, REST[kind]));
      } while (here && !gone && !document.hidden);
    } catch {
      /* cancelled, or a word that isn't there any more: the headline's as it was */
    }
    if (kind === 'tally') setTimeout(() => !busy && wipe(root, 400), 900);
    const w = kind === 'duck' && word(root, 'behind');
    if (w) w.style.clipPath = '';
    busy = false;
    if (here && clicks && !gone) go();
  };
  // (moving counts as well: it may have come up from under a pointer that was already there)
  const enter = (e) => {
    if (here || e.pointerType === 'touch') return;
    here = true;
    go();
  };
  const leave = () => ((here = false), eye?.leave());
  const over = (e) => e.pointerType !== 'touch' && eye?.over(e);
  let from = null; // where the press went down
  const down = (e) => (from = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', cube: !!bus.cubeAt?.(e.clientX, e.clientY) });
  // clicking away at it isn't selecting it
  const select = (e) => e.detail > 1 && e.preventDefault();
  const click = (e) => {
    const p = from;
    from = null;
    // (the cube's over it, sometimes, and then it's the cube that's clicked: src/life/paper.js)
    if (!p || p.cube || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) return;
    answer?.click(e);
    if (kind === 'sling') clicks++;
    if (kind === 'sling' || p.touch) go();
    if (p.touch) eye?.tap(e);
  };
  // it's all measured in px: another width, and it's as it was, at once
  let wide = window.innerWidth;
  const halt = () => {
    going.forEach((a) => a.cancel());
    answer?.stop();
  };
  const resize = () => {
    if (window.innerWidth === wide) return;
    wide = window.innerWidth;
    halt();
    eye?.again();
  };
  const off = [
    [set, 'pointerenter', enter],
    [set, 'pointermove', enter],
    [set, 'pointerleave', leave],
    [set, 'pointerover', over],
    [set, 'pointermove', over],
    [set, 'pointerdown', down],
    [set, 'mousedown', select],
    [set, 'click', click],
    [window, 'resize', resize],
  ].map(([on, type, fn]) => (on.addEventListener(type, fn), () => on.removeEventListener(type, fn)));
  return () => {
    gone = true;
    off.forEach((fn) => fn());
    halt();
    eye?.stop();
    root.querySelectorAll('.kh-pen').forEach((e) => e.remove());
  };
}
