import { prefs } from './prefs';
import { actor, between, clamp01, inkOf, mix, run, thud, track } from './letters';

/**
 * One small thing each headline does while it's pointed at (or when it's tapped): a letter or
 * a word in it acts out what it says, again and again for as long as somebody's there, and
 * then everything's back where it was. Click and it throws off a few bits of its own, too.
 * Nothing happens by itself, nothing needs to know where the cursor is (only that it's on the
 * headline), and no two are the same.
 *
 *   headPlay(root, 'roll')   → the undo
 *
 *   roll     how: the o climbs onto the w and rolls off the far side, and there it is: hwo.
 *            A moment, and it jumps back where it belongs
 *   hammer   what I build with: the I swings over and knocks BUILD in
 *   check    homework: the first O is jelly. It spreads into a box and wobbles there, the rest of
 *            the word is bumped along by it, and it gets ticked in red pen
 *   sling    why: the Y shrugs, and there's a slingshot. It fires pebbles at nothing in particular
 *   tally    counted: a tally, stroke by stroke, and on it goes
 *   duck     behind: something goes by behind the line, and the letters dip under it in turn
 *   quote    let's talk: somebody opens a quotation, and closes it
 *
 * To add one: a function of the headline and `at` ({ turn: how many times it's been round,
 * over(): is somebody still there, clicks(): how many since you last asked }) that starts some
 * animations and returns them (anything with a `finished` and a `cancel`). Transforms and
 * opacity only, or a letter drawn as a shape (letters.js), which is still only one letter.
 */
const EASE = { set: 'cubic-bezier(0.16, 1, 0.3, 1)', drop: 'cubic-bezier(0.34, 1.56, 0.64, 1)', in: 'cubic-bezier(0.5, 0, 0.9, 0.4)', both: 'cubic-bezier(0.6, 0, 0.35, 1)' };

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

    const a = actor(o);
    let marks = [];
    const wait = setTimeout(() => {
      marks = pen(w, ['M6 31C12 38 17 47 20 55C27 33 38 13 53 -3'], {
        box: '0 0 68 60',
        // its elbow in the bottom of the box, and out over the top of it
        style: { left: `calc(${o.offsetLeft}px + 0.11em)`, top: `calc(${(o.offsetTop + base).toFixed(1)}px - 0.83em)`, width: '0.86em' },
        each: 400,
        stay: SHUT - TICK - 400 - 60 - 330,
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
    let was = 0;
    let s = 0; // the shrug
    let mood = 'up';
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
          if (mood === 'up') {
            s = spring(since - 80, 62) - 0.16 * Math.sin(clamp01(since / 120) * Math.PI);
            if (since > RISE) (mood = 'ready'), (since = 0);
          } else if (mood !== 'down') s += (1 - s) * Math.min(1, dt / 70);
          if (mood === 'ready' && since > (owed > 1 ? 0 : 150)) {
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
            if (since >= OFF) aim(loaded, mid), (mood = 'ready'), (since = 0);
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

/** What's written on it goes. */
const wipe = (on, ms) =>
  on.querySelectorAll('.kh-pen').forEach((e) => {
    e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'both' }).onfinish = () => e.remove();
  });

// ms between one go and the next, while somebody's there (a hammer doesn't hang about)
const REST = { roll: 420, hammer: 180, check: 380, sling: 0, tally: 120, duck: 320, quote: 420 };

// what a click throws off it: letters, or a small drawing
const draw = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const BITS = {
  roll: ['h', 'o', 'w', '?'],
  hammer: [draw('M7 3h10M12 3v14M10.500 17 12 21l1.500-4'), draw('M12 3l7.800 4.500v9L12 21l-7.800-4.500v-9ZM12 8.600a3.400 3.400 0 1 0 0 6.800 3.400 3.400 0 1 0 0-6.800')],
  check: [draw('M4 13c2 2 3.600 4.300 4.600 6.400C11 12.800 15 7.200 20.500 3.500'), 'A+', draw('M4 13c2 2 3.600 4.300 4.600 6.400C11 12.800 15 7.200 20.500 3.500')],
  tally: [draw('M12 3.500c.6 5.500-.5 11 0 17'), draw('M8.500 4c.5 5.500-.4 11 0 16.500M15.500 3.500c.4 5.500-.5 11 0 17'), '+1'],
  duck: [draw('M6 3h8.500L18.500 7v14H6ZM14 3v4.500h4.500M9 12h6M9 16h5')],
  quote: ['hi', 'hey', '“', '”', '!'],
};
const MOST = 18; // in the air at once
let flying = 0;
function toss(root, kind, e) {
  const bits = BITS[kind];
  if (!bits) return;
  const box = root.getBoundingClientRect();
  for (let i = 0; i < 3 && flying < MOST; i++) {
    const el = document.createElement('span');
    el.className = 'kh-bit';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = bits[(Math.random() * bits.length) | 0];
    Object.assign(el.style, { left: `${e.clientX - box.left}px`, top: `${e.clientY - box.top}px` });
    root.append(el);
    flying++;
    const [vx, vy, turn, size] = [(i - 1) * 120 + (Math.random() - 0.5) * 130, -270 - Math.random() * 130, (Math.random() - 0.5) * 300, 0.8 + Math.random() * 0.5];
    const n = 16;
    const life = 0.95;
    const frames = Array.from({ length: n + 1 }, (_, k) => {
      const t = (k / n) * life;
      return {
        transform: `translate(-50%, -50%) translate(${(vx * t).toFixed(1)}px, ${(vy * t + 430 * t * t).toFixed(1)}px) rotate(${(turn * t).toFixed(1)}deg) scale(${(size * Math.min(1, 0.3 + k / 3)).toFixed(2)})`,
        opacity: k > n * 0.6 ? 1 - (k - n * 0.6) / (n * 0.4) : 1,
      };
    });
    el.animate(frames, { duration: life * 1000 }).finished.catch(() => {}).then(() => (el.remove(), flying--));
  }
}

export function headPlay(root, kind) {
  const play = PLAYS[kind];
  const set = root?.querySelector('.kh-set');
  if (!play || !set) return () => {};
  let going = [];
  let busy = false;
  let here = false; // somebody's on it
  let clicks = 0;
  let gone = false;
  const at = { turn: 0, over: () => here, clicks: () => [clicks, (clicks = 0)][0] };
  const go = async () => {
    if (busy || gone || prefs.reduced) return;
    busy = true;
    at.turn = 0;
    try {
      do {
        going = play(root, at);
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
  const enter = () => ((here = true), go());
  const leave = () => (here = false);
  const click = (e) => {
    if (prefs.reduced) return;
    clicks++;
    toss(root, kind, e);
    go();
  };
  set.addEventListener('pointerenter', enter);
  set.addEventListener('pointerleave', leave);
  set.addEventListener('click', click);
  return () => {
    gone = true;
    set.removeEventListener('pointerenter', enter);
    set.removeEventListener('pointerleave', leave);
    set.removeEventListener('click', click);
    going.forEach((a) => a.cancel());
    root.querySelectorAll('.kh-pen, .kh-bit').forEach((e) => e.remove());
  };
}
