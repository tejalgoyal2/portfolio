import * as C from './curves.js';

/**
 * Each pattern's equation, as it's set on the page (MathML, which browsers
 * typeset themselves), with the one number a visitor can change, and a line on
 * what it is. The numbers in `tex` and the numbers in `make` are the same ones:
 * change both together.
 *
 *   p, lo, hi, step   the red number: its own value, how far it goes, whole steps or not
 *   show              how to write it
 *   life              what moves on the big drawing while you look at it (src/certs/Board.jsx)
 *   open              not finished: the pen's still on the paper
 */

/* a little shorthand for MathML */
const i = (s) => `<mi>${s}</mi>`;
const n = (s) => `<mn>${s}</mn>`;
const o = (s) => `<mo>${s}</mo>`;
const row = (...a) => `<mrow>${a.join('')}</mrow>`;
const sup = (a, b) => `<msup>${row(a)}${row(b)}</msup>`;
const sub = (a, b) => `<msub>${row(a)}${row(b)}</msub>`;
const frac = (a, b) => `<mfrac>${row(a)}${row(b)}</mfrac>`;
const root = (a) => `<msqrt>${a}</msqrt>`;
const fn = (name, a) => row(`<mi>${name}</mi>`, o('('), a, o(')'));
const P = '<mn class="live"></mn>'; // the red number goes here
const eq = o('=');
const to = o('→');
const plus = o('+');
const minus = o('−');
const lines = (...rows) =>
  `<mtable>${rows.map((r) => `<mtr><mtd>${r}</mtd></mtr>`).join('')}</mtable>`;
const d = (v) => sup(i(v), o('′')); // its rate of change
const gap = '<mspace width="1.2em"></mspace>';

const signed = (places) => (v) => v.toFixed(places).replace('-', '−');
const PI = i('π');
const turn = (k) => sup(i('e'), row(k, i('i'), i('t')));
const mod = (m) => row('<mspace width="0.6em"></mspace>', o('('), '<mi>mod</mi>', '<mspace width="0.3em"></mspace>', n(m), o(')'));

export const EQUATIONS = {
  /* number theory */
  elliptic: {
    title: 'The padlock curve',
    fact: 'The padlock in your browser relies on a curve like these. Moving along one is easy. Working out how far somebody moved isn’t.',
    p: -3, lo: -7, hi: 3, show: signed(1), life: 'trace',
    make: C.elliptic,
    tex: row(sup(i('y'), n(2)), eq, sup(i('x'), n(3)), plus, i('a'), i('x'), plus, i('b'), gap, i('a'), eq, P),
  },
  powers: {
    title: 'Easy one way',
    fact: 'Put 211 numbers round a clock and join n to 2 times itself n times. On a much bigger clock nobody knows a quick way to run it backwards, and secrets online depend on that.',
    p: 2, lo: 2, hi: 30, step: 1, life: 'trace', slow: 0.35,
    make: (g) => C.powers(g),
    tex: row(i('n'), to, sup(P, i('n')), mod(211)),
  },
  times: {
    title: 'The heart in the times table',
    fact: 'Put 240 numbers round a clock and join each one to its double. Nobody drew the heart. Times three gives it two lobes, times four gives it three.',
    p: 2, lo: 2, hi: 9, show: (v) => String(+v.toFixed(1)), life: 'trace', slow: 0.35,
    make: C.times,
    tex: row(i('n'), to, P, i('n'), mod(240)),
  },

  /* spirals */
  dive: {
    title: 'A falcon’s dive',
    fact: 'A falcon sees sharpest about 40° to one side. So it dives along this spiral, which keeps its prey at that angle all the way in.',
    p: 40, lo: 15, hi: 80, show: (v) => `${v.toFixed(0)}°`, life: 'trace',
    make: C.dive,
    tex: row(i('r'), eq, i('a'), sup(i('e'), row(i('θ'), fn('cot', i('ψ')))), gap, i('ψ'), eq, P),
  },
  seeds: {
    title: 'The golden angle',
    fact: 'Turn this far between one seed and the next, and no two ever line up. Sunflowers do it. Move the angle by a tenth of a degree and gaps open.',
    p: 137.508, lo: 136.6, hi: 138.4, show: (v) => `${v.toFixed(2)}°`, life: 'hop',
    make: C.seeds,
    tex: row(i('θ'), eq, i('n'), o('×'), P, gap, i('r'), eq, root(i('n'))),
  },
  ramp: {
    title: 'The on-ramp',
    fact: 'It bends a little more with every metre, at a steady rate. Motorway ramps are laid out like this so you can turn the wheel smoothly.',
    p: 2, lo: 1, hi: 3, show: signed(2), life: 'trace',
    make: C.ramp,
    tex: row(i('z'), o('('), i('t'), o(')'), eq, `<msubsup><mo largeop="true">∫</mo>${n(0)}${i('t')}</msubsup>`, sup(i('e'), row(i('i'), sup(i('s'), P))), '<mspace width="0.2em"></mspace>', i('d'), i('s')),
  },
  roots: {
    title: 'The spiral of Theodorus',
    fact: 'Each triangle is built on the long side of the last one, so there’s always room for one more. This one’s still going up.',
    p: 11, lo: 1, hi: 60, step: 1, open: true,
    make: C.roots,
    tex: row(sub(i('h'), i('n')), eq, root(row(i('n'), plus, n(1))), gap, i('n'), eq, n(1), o('…'), P),
  },

  /* chaos */
  lorenz: {
    title: 'The butterfly effect',
    fact: 'Three lines meant as a toy model of the weather. Start a hair to one side and you end up somewhere else entirely.',
    p: 28, lo: 14, hi: 60, show: signed(1), life: 'trace',
    make: C.lorenz,
    tex: lines(
      row(d('x'), eq, n(10), o('('), i('y'), minus, i('x'), o(')')),
      row(d('y'), eq, i('x'), o('('), P, minus, i('z'), o(')'), minus, i('y')),
      row(d('z'), eq, i('x'), i('y'), minus, frac(n(8), n(3)), i('z'))
    ),
  },
  clifford: {
    title: 'Two lines of arithmetic',
    fact: 'Take a point, work out the next one, and do it 14,000 times. That’s all this is.',
    p: -1.4, lo: -1.9, hi: -1.05, show: signed(2), life: 'hop',
    make: (a) => C.clifford(a),
    tex: lines(
      row(i('x'), to, fn('sin', row(P, i('y'))), plus, fn('cos', row(P, i('x')))),
      row(i('y'), to, fn('sin', row(n(1.6), i('x'))), plus, n(0.7), fn('cos', row(n(1.6), i('y'))))
    ),
  },
  thomas: {
    title: 'Three, chasing each other',
    fact: 'x follows y, y follows z, and z follows x. The same line three times over, and none of them is in charge.',
    p: 0.19, lo: 0.11, hi: 0.28, show: signed(3), life: 'trace',
    make: C.thomas,
    tex: lines(
      row(d('x'), eq, fn('sin', i('y')), minus, P, i('x')),
      row(d('y'), eq, fn('sin', i('z')), minus, P, i('y')),
      row(d('z'), eq, fn('sin', i('x')), minus, P, i('z'))
    ),
  },
  mira: {
    title: 'Found at CERN',
    fact: 'Two physicists there were working out how particles behave going round a ring, and this kind of thing kept turning up.',
    p: -0.496, lo: -0.8, hi: -0.2, show: signed(3), life: 'hop',
    make: (a) => C.mira(a),
    tex: lines(
      row(i('x'), to, i('y'), plus, i('g'), o('('), i('x'), o(')'), gap, i('y'), to, i('g'), o('('), sub(i('x'), '<mtext>new</mtext>'), o(')'), minus, i('x')),
      row(i('g'), o('('), i('x'), o(')'), eq, i('a'), i('x'), plus, frac(row(n(2), o('('), n(1), minus, i('a'), o(')'), sup(i('x'), n(2))), row(n(1), plus, sup(i('x'), n(2)))), gap, i('a'), eq, P)
    ),
  },
  icon: {
    title: 'Chaos with manners',
    fact: 'You can’t guess where the next dot lands. A few thousand dots later it has six matching sides anyway.',
    p: -2.7, lo: -2.75, hi: -2.3, show: signed(2), life: 'hop',
    make: (l) => C.icon(l, 6, 5, 1.5, 1, 0),
    tex: row(i('z'), to, o('('), P, plus, n(5), sup(row(o('|'), i('z'), o('|')), n(2)), plus, n(1.5), '<mi>Re</mi>', '<mspace width="0.17em"></mspace>', sup(i('z'), n(6)), o(')'), i('z'), plus, sup(`<mover accent="true">${i('z')}<mo>¯</mo></mover>`, n(5))),
  },
  hopalong: {
    title: 'Hopalong',
    fact: 'It hops from spot to spot, and each spot only knows about the one before. The ring looks planned. It isn’t.',
    p: -11, lo: -20, hi: -4, show: signed(1), life: 'hop',
    make: (a) => C.hopalong(a, 0.05, 0.5),
    tex: lines(
      row(i('x'), to, i('y'), minus, fn('sgn', i('x')), root(row(o('|'), n(0.05), i('x'), minus, n(0.5), o('|')))),
      row(i('y'), to, P, minus, i('x'))
    ),
  },
  dejong: {
    title: 'Folded over and over',
    fact: 'Sines and cosines never go past 1, so the dots can’t escape. They fold back over themselves instead.',
    p: 1.4, lo: 0.9, hi: 1.9, show: signed(2), life: 'hop',
    make: (a) => C.dejong(a),
    tex: lines(
      row(i('x'), to, fn('sin', row(P, i('y'))), minus, fn('cos', row(n(2.3), i('x')))),
      row(i('y'), to, fn('sin', row(n(2.4), i('x'))), minus, fn('cos', row(n(2.1), i('y'))))
    ),
  },

  /* circles on circles */
  mystery: {
    title: 'The mystery curve',
    fact: 'Three circles riding on each other. Divide 1, 6 or −14 by five and you’re left with 1 every time, which is why it comes out five-sided.',
    p: 0.33, lo: 0, hi: 0.9, show: signed(2), life: 'arms',
    arms: (a) => [[1, 1], [0.5, 6], [a, -14, 0.25]],
    tex: row(i('z'), eq, turn(''), plus, n(0.5), turn(n(6)), plus, P, i('i'), turn(row(minus, n(14)))),
  },
  eight: {
    title: 'Eights apart',
    fact: 'Same idea with different numbers: 1, −7 and 17 are all eights apart, so this one gets eight points.',
    p: 0.6, lo: 0, hi: 1.2, show: signed(2), life: 'arms',
    arms: (a) => [[1, 1], [a, -7], [0.3, 17]],
    tex: row(i('z'), eq, turn(''), plus, P, turn(row(minus, n(7))), plus, n(0.3), turn(n(17))),
  },
  banknote: {
    title: 'The banknote line',
    fact: 'Two circles and one unbroken line, with 37 petals because 11 and −26 are 37 apart. The fine pattern on banknotes is made this way.',
    p: 0.42, lo: 0.05, hi: 0.9, show: signed(2), life: 'arms',
    arms: (a) => [[0.6, 11], [a, -26]], n: 5000,
    tex: row(i('z'), eq, n(0.6), turn(n(11)), plus, P, turn(row(minus, n(26)))),
  },
  nine: {
    title: 'Add enough circles',
    fact: 'Fourier’s idea: with enough turning circles you can draw anything at all. I used to help teach this one as a TA.',
    p: 0.75, lo: 0, hi: 1.4, show: signed(2), life: 'arms',
    arms: (a) => [[1, 2], [a, -7], [0.35, 20]],
    tex: row(i('z'), eq, turn(n(2)), plus, P, turn(row(minus, n(7))), plus, n(0.35), turn(n(20))),
  },

  /* sand */
  sandLow: {
    title: 'Sand on a plate',
    fact: 'Scatter sand on a metal plate and play it a note. The sand runs away from everything that shakes and stops where the plate is still.',
    p: 5, lo: 1, hi: 12, step: 1, skip: 3, glide: true,
    make: (m) => C.sand(3, m),
    tex: row(fn('cos', row(n(3), PI, i('x'))), fn('cos', row(P, PI, i('y'))), eq, fn('cos', row(P, PI, i('x'))), fn('cos', row(n(3), PI, i('y')))),
  },
  sandHigh: {
    title: 'A higher note',
    fact: 'The same plate with a higher note. The higher it goes, the finer the pattern the sand settles into.',
    p: 8, lo: 1, hi: 14, step: 1, skip: 5, glide: true,
    make: (m) => C.sand(5, m),
    tex: row(fn('cos', row(n(5), PI, i('x'))), fn('cos', row(P, PI, i('y'))), eq, fn('cos', row(P, PI, i('x'))), fn('cos', row(n(5), PI, i('y')))),
  },

  /* the same step, again */
  tree: {
    title: 'Keep branching',
    fact: 'One rule: split in two, a bit shorter each time. Do it ten times and you have a tree, or a commit history.',
    p: 26, lo: 4, hi: 90, show: (v) => `${v.toFixed(0)}°`,
    make: C.tree,
    tex: row(i('θ'), to, i('θ'), o('±'), P, gap, i('ℓ'), to, n(0.74), i('ℓ')),
  },
  fold: {
    title: 'Folded paper',
    fact: 'Fold a strip of paper in half, always the same way, then open every crease to 90°. This is eight folds in. I haven’t stopped folding.',
    p: 90, lo: 20, hi: 125, show: (v) => `${v.toFixed(0)}°`, open: true,
    make: (d) => C.fold(d, 8),
    tex: row(sub('<mtext>turn</mtext>', i('k')), eq, o('±'), P, gap, i('k'), eq, sup(n(2), i('j')), o('('), n(4), i('m'), o('±'), n(1), o(')')),
  },
};

// one with no equation of its own is drawn from its date
function fromDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  const yy = y % 100;
  const f = (num, den) => frac(num, den);
  return {
    title: 'Drawn from its date',
    fact: `The date on the certificate, ${m}/${d}/${yy}, goes into this sum and this comes out. A day either side draws something else entirely.`,
    p: d, lo: 1, hi: 31, step: 1, life: 'trace',
    make: (day) => C.dateSum(m, day, yy),
    tex: row('<munder><mo largeop="true" movablelimits="false">∑</mo><mi>n</mi></munder>', sup(i('e'), row(n(2), i('π'), i('i'), o('('), f(i('n'), n(m)), plus, f(sup(i('n'), n(2)), P), plus, f(sup(i('n'), n(3)), n(yy)), o(')')))),
  };
}

for (const e of Object.values(EQUATIONS)) if (e.arms) e.make = (p) => C.circles(e.arms(p), e.n);

export const equationOf = (c) => EQUATIONS[c.curve] || fromDate(c.date);
export const write = (e, v) => (e.step ? String(Math.round(v)) : e.show(v));
/** The nearest value the number is allowed to take. */
export const settle = (e, v) => {
  if (!e.step) return v;
  const r = Math.round(v);
  return r === e.skip ? r + 1 : r; // (two equal notes cancel out: no pattern at all)
};
