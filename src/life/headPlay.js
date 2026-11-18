import { prefs } from './prefs';

/**
 * One small thing each headline does when it's pointed at (or tapped): a letter or a
 * word in it acts out what it says, once, and everything's back where it was. Nothing
 * happens by itself, nothing follows the cursor, and no two are the same.
 *
 *   headPlay(root, 'roll')   → the undo
 *
 *   roll     how: the o pops out, rolls over the w and drops back in
 *   hammer   what I build with: the I swings over and knocks BUILD in
 *   tick     homework: marked, in red pen
 *   puzzled  why: the Y tips its head
 *   tally    counted: a tally, stroke by stroke
 *   duck     behind: it ducks behind the line, has a look, and comes up again
 *   quote    let's talk: somebody opens a quotation, and closes it
 *
 * To add one: a function of the headline's words that starts some animations and returns
 * them. Transforms and opacity only.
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
    const w = word(root, 'how');
    const [, o, next] = letters(w);
    const up = -0.53; // em: standing on the w
    const over = next.offsetWidth / parseFloat(getComputedStyle(next).fontSize);
    const at = (x, y, turn) => `translate(${x}em, ${y}em) rotate(${turn}deg)`;
    return [
      o.animate(
        [
          { transform: at(0, 0, 0), easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' },
          { transform: at(0, up - 0.16, 0), offset: 0.16, easing: EASE.in },
          { transform: at(0.06, up, 20), offset: 0.26, easing: EASE.both },
          { transform: at(over * 0.98, up, 360), offset: 0.56, easing: EASE.both },
          { transform: at(0.02, up, 0), offset: 0.84, easing: EASE.in },
          { transform: at(0, 0.035, 0), offset: 0.94, easing: 'ease-out' },
          { transform: at(0, 0, 0) },
        ],
        { duration: 1900 }
      ),
    ];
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
  tick: (root) => pen([...root.querySelectorAll('.kh-word')].at(-1), ['M6 34C12 40 17 47 20 55C28 34 42 16 62 5'], { box: '0 0 68 60', style: { left: 'calc(100% + 0.16em)', top: '0.12em', width: '0.92em' }, each: 420 }),
  puzzled(root) {
    const w = word(root, 'why');
    const y = letters(w).at(-1);
    y.style.transformOrigin = '50% 90%';
    return [
      y.animate(
        [
          { transform: 'rotate(0deg)', easing: EASE.set },
          { transform: 'rotate(10deg)', offset: 0.2 },
          { transform: 'rotate(10deg)', offset: 0.62, easing: EASE.both },
          { transform: 'rotate(-3deg)', offset: 0.86, easing: 'ease-out' },
          { transform: 'rotate(0deg)' },
        ],
        { duration: 1900 }
      ),
      ...pen(w, ['M8 18C8 6 34 2 36 17C37 28 22 29 22 42', 'M21.500 54L22.500 55'], { box: '0 0 44 60', style: { left: 'calc(100% + 0.18em)', top: '-0.02em', width: '0.62em' }, each: 380, stay: 700 }),
    ];
  },
  tally: (root) =>
    pen(word(root, 'counted'), ['M8 5C7 20 9 36 7 52', 'M20 4C21 20 18 37 20 53', 'M32 6C31 22 33 36 31 51', 'M44 4C45 20 42 38 44 54', 'M0 42C18 34 34 24 53 12'], { box: '0 0 54 58', style: { left: 'calc(100% + 0.3em)', top: '0.14em', width: '0.78em' }, each: 130, gap: 90 }),
  duck(root) {
    const w = word(root, 'behind');
    // (only while it's down: a headline that's always cut off at the line would lose its tails)
    w.style.clipPath = 'inset(-20% -10% 0 -10%)';
    return letters(w).map((l, k) =>
      l.animate(
        [
          { transform: 'translateY(0)', easing: EASE.both },
          { transform: 'translateY(108%)', offset: 0.2 },
          { transform: 'translateY(108%)', offset: 0.34, easing: EASE.set },
          { transform: 'translateY(66%)', offset: 0.5 },
          { transform: 'translateY(66%)', offset: 0.72, easing: EASE.drop },
          { transform: 'translateY(0)' },
        ],
        { duration: 1700, delay: k * 34 }
      )
    );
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
