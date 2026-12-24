import * as C from './curves.js';

/**
 * Each pattern's equation, as it's set on the page (MathML, which browsers
 * typeset themselves), with the one number a visitor can change, and a line on
 * what it is. The numbers in `tex` and the numbers in `make` are the same ones:
 * change both together.
 *
 *   p, lo, hi, step   the red number: its own value, how far it goes, whole steps or not
 *   show              how to write it
 *   more              where the longer story is: [who tells it, the link]
 *   slide             each stroke moves to its new place when the number changes
 *   life              what moves on the big drawing while you look at it (src/certs/Board.jsx)
 *   wash              where its colours spread from: [x, y, how far], the middle if left out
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
    fact: 'Picture a pool table this shape. A line through two points on it always hits a third, so play that shot over and over. Knowing how many shots, the end is easy to find. Seeing only the end, nobody can work out how many. The padlock in your browser counts on that.',
    more: ['Cloudflare', 'https://blog.cloudflare.com/a-relatively-easy-to-understand-primer-on-elliptic-curve-cryptography/'],
    wash: [-0.9, 0, 1.9],
    p: -3, lo: -7, hi: 3, show: signed(1), life: 'trace',
    make: C.elliptic,
    tex: row(sup(i('y'), n(2)), eq, sup(i('x'), n(3)), plus, i('a'), i('x'), plus, i('b'), gap, i('a'), eq, P),
  },
  powers: {
    title: 'Easy one way',
    fact: 'Mixing two paints is easy. Getting them back out isn’t. Multiplying round a clock with 211 hours is the same, so two strangers can agree on a secret with everyone listening. British spies got there first, and had to keep it quiet until 1997.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Diffie%E2%80%93Hellman_key_exchange'],
    p: 2, lo: 2, hi: 30, step: 1, slide: true, life: 'trace', slow: 0.35,
    make: (g) => C.powers(g),
    tex: row(i('n'), to, sup(P, i('n')), mod(211)),
  },
  times: {
    title: 'The heart in the times table',
    fact: 'Put 240 numbers round a circle and join each to its double: 1 to 2, 2 to 4, 3 to 6. Nobody draws the heart. It’s only where the lines crowd together. Push the number to 3 for the bright curve sunlight leaves in a mug of coffee.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Cardioid'],
    wash: [0, 0.7, 1.7],
    p: 2, lo: 2, hi: 9, show: (v) => String(+v.toFixed(1)), life: 'trace', slow: 0.35,
    make: C.times,
    tex: row(i('n'), to, P, i('n'), mod(240)),
  },

  /* spirals */
  dive: {
    title: 'A falcon’s dive',
    fact: 'A falcon sees best out of the side of its eye, about 40° off. Turning its head in a dive would slow it down. So, one biologist worked out, it keeps its head straight and flies this curve instead. The long way round gets there first.',
    more: ['the Journal of Experimental Biology', 'https://doi.org/10.1242/jeb.203.24.3745'],
    p: 40, lo: 15, hi: 80, show: (v) => `${v.toFixed(0)}°`, life: 'trace',
    make: C.dive,
    tex: row(i('r'), eq, i('a'), sup(i('e'), row(i('θ'), fn('cot', i('ψ')))), gap, i('ψ'), eq, P),
  },
  seeds: {
    title: 'The golden angle',
    fact: 'How do you pack seeds without leaving gaps? Turn a third of a circle each time and they line up in three rows, with nothing in between. Turn 137.5° and they never line up at all, so every seed finds room. Sunflowers do this.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Golden_angle'],
    p: 137.508, lo: 137.1, hi: 137.9, show: (v) => `${v.toFixed(2)}°`, life: 'hop',
    make: C.seeds,
    tex: row(i('θ'), eq, i('n'), o('×'), P, gap, i('r'), eq, root(i('n'))),
  },
  ramp: {
    title: 'The on-ramp',
    fact: 'Drive along this and you turn the wheel a little more every second, with no jerk. The first looping roller coasters were plain circles: straight, then suddenly not, and it hurt people’s necks. Loops now borrow this shape.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Euler_spiral'],
    p: 2, lo: 1, hi: 3, show: signed(2), life: 'trace',
    make: C.ramp,
    tex: row(i('z'), o('('), i('t'), o(')'), eq, `<msubsup><mo largeop="true">∫</mo>${n(0)}${i('t')}</msubsup>`, sup(i('e'), row(i('i'), sup(i('s'), P))), '<mspace width="0.2em"></mspace>', i('d'), i('s')),
  },
  roots: {
    title: 'The spiral of Theodorus',
    fact: 'Each triangle is built on the long side of the last one. Plato wrote about the man who tried this. He stopped at 17, which is where the next triangle would land on the first.',
    wash: [0, 0, 1.1],
    p: 11, lo: 1, hi: 60, step: 1,
    make: C.roots,
    tex: row(sub(i('h'), i('n')), eq, root(row(i('n'), plus, n(1))), gap, i('n'), eq, n(1), o('…'), P),
  },

  /* chaos */
  lorenz: {
    title: 'The butterfly effect',
    fact: 'Edward Lorenz ran the same weather simulation twice, but the second time he typed 0.506 instead of 0.506127. That bit of rounding grew until the two had nothing in common. It’s why a forecast is good for days, not months.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Butterfly_effect'],
    wash: [-0.9, -0.2, 1.8],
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
    fact: 'Put a dot through these two lines and you get the next dot. Do that 14,000 times. There’s no known way to skip ahead: to find the last one, you have to work out every one before it. Your browser just did.',
    more: ['Paul Bourke', 'https://paulbourke.net/fractals/clifford/'],
    wash: [-0.6, -0.7, 1.8],
    p: -1.4, lo: -1.9, hi: -1.05, show: signed(2), life: 'hop',
    make: C.clifford,
    tex: lines(
      row(i('x'), to, fn('sin', row(P, i('y'))), plus, fn('cos', row(P, i('x')))),
      row(i('y'), to, fn('sin', row(n(1.6), i('x'))), plus, n(0.7), fn('cos', row(n(1.6), i('y'))))
    ),
  },
  thomas: {
    title: 'Three, chasing each other',
    fact: 'Follow the leader, played in a circle: x follows y, y follows z, z follows x. Nobody’s in front, so they never settle and never repeat. The biologist René Thomas came to it from genes that switch each other on and off.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Thomas%27_cyclically_symmetric_attractor'],
    p: 0.19, lo: 0.145, hi: 0.23, show: signed(3), life: 'trace',
    make: C.thomas,
    tex: lines(
      row(d('x'), eq, fn('sin', i('y')), minus, P, i('x')),
      row(d('y'), eq, fn('sin', i('z')), minus, P, i('y')),
      row(d('z'), eq, fn('sin', i('x')), minus, P, i('z'))
    ),
  },
  mira: {
    title: 'Found at CERN',
    fact: 'A particle at CERN goes round the ring again and again, and a tiny nudge each lap adds up. Two scientists boiled a lap down to these lines and ran it thousands of times. They wanted to know where particles stray. They got wings.',
    more: ['Wolfram', 'https://library.wolfram.com/infocenter/MathSource/6613/'],
    wash: [-1, 0, 2],
    p: -0.496, lo: -0.8, hi: -0.2, show: signed(3), life: 'hop',
    make: C.mira,
    tex: lines(
      row(i('x'), to, i('y'), plus, i('g'), o('('), i('x'), o(')'), gap, i('y'), to, i('g'), o('('), sub(i('x'), '<mtext>new</mtext>'), o(')'), minus, i('x')),
      row(i('g'), o('('), i('x'), o(')'), eq, i('a'), i('x'), plus, frac(row(n(2), o('('), n(1), minus, i('a'), o(')'), sup(i('x'), n(2))), row(n(1), plus, sup(i('x'), n(2)))), gap, i('a'), eq, P)
    ),
  },
  icon: {
    title: 'Chaos with manners',
    fact: 'You can’t guess where the next dot lands. But the rule treats six directions exactly the same, so after a few thousand dots the mess evens out and all six sides match. A snowflake, made by accident.',
    more: ['Paul Bourke', 'https://paulbourke.net/fractals/symmetryinchaos/'],
    p: -2.7, lo: -2.75, hi: -2.45, show: signed(2), life: 'hop',
    make: C.icon,
    tex: row(i('z'), to, o('('), P, plus, n(5), sup(row(o('|'), i('z'), o('|')), n(2)), plus, n(1.5), '<mi>Re</mi>', '<mspace width="0.17em"></mspace>', sup(i('z'), n(6)), o(')'), i('z'), plus, sup(`<mover accent="true">${i('z')}<mo>¯</mo></mover>`, n(5))),
  },
  hopalong: {
    title: 'Hopalong',
    fact: 'Each dot hops to the next, and the hops slowly fill in rings nobody planned. Barry Martin was studying a different pattern when it turned up. In 1986 Scientific American printed the recipe, so anyone with a home computer could try it.',
    more: ['Wolfram', 'https://demonstrations.wolfram.com/OrbitsOfTheHopalongMap/'],
    p: -11, lo: -20, hi: -4, show: signed(1), life: 'hop',
    make: C.hopalong,
    tex: lines(
      row(i('x'), to, i('y'), minus, fn('sgn', i('x')), root(row(o('|'), n(0.05), i('x'), minus, n(0.5), o('|')))),
      row(i('y'), to, P, minus, i('x'))
    ),
  },
  dejong: {
    title: 'Folded over and over',
    fact: 'It works like kneading dough: stretch, fold back over, repeat. Sines and cosines never go past 1, so no dot can leave a box four wide. With nowhere else to go, the pattern folds over itself, and the folds are what you see.',
    more: ['Paul Bourke', 'https://paulbourke.net/fractals/peterdejong/'],
    wash: [0.7, -0.7, 1.8],
    p: 1.4, lo: 0.9, hi: 1.9, show: signed(2), life: 'hop',
    make: C.dejong,
    tex: lines(
      row(i('x'), to, fn('sin', row(P, i('y'))), minus, fn('cos', row(n(2.3), i('x')))),
      row(i('y'), to, fn('sin', row(n(2.4), i('x'))), minus, fn('cos', row(n(2.1), i('y'))))
    ),
  },

  /* circles on circles */
  mystery: {
    title: 'The mystery curve',
    fact: 'A pen on a wheel, on a wheel, on a wheel. They spin 1, 6 and −14 times, and each of those is one more than a multiple of 5. That’s the whole reason it has five matching sides.',
    more: ['Wolfram', 'https://demonstrations.wolfram.com/SymmetryOfAMysteryCurve/'],
    p: 0.33, lo: 0, hi: 0.9, show: signed(2), life: 'arms',
    arms: (a) => [[1, 1], [0.5, 6], [a, -14, 0.25]],
    tex: row(i('z'), eq, turn(''), plus, n(0.5), turn(n(6)), plus, P, i('i'), turn(row(minus, n(14)))),
  },
  eight: {
    title: 'Eights apart',
    fact: 'A tide is a few rhythms added together: the moon’s, the sun’s, and some smaller ones. Before computers, brass machines did that adding with turning wheels, like the ones here. That’s how the tides for D-Day were worked out.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Tide-predicting_machine'],
    p: 0.6, lo: 0, hi: 1.2, show: signed(2), life: 'arms',
    arms: (a) => [[1, 1], [a, -7], [0.3, 17]],
    tex: row(i('z'), eq, turn(''), plus, P, turn(row(minus, n(7))), plus, n(0.3), turn(n(17))),
  },
  banknote: {
    title: 'The banknote line',
    fact: 'Two wheels, one line, and the pen never lifts. One wheel spins 11 times forwards while the other spins 26 back. That’s 37 apart, so the pattern repeats 37 times on its way round. Try copying that by hand: it’s why banknotes use it.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Guilloch%C3%A9'],
    p: 0.42, lo: 0.05, hi: 0.9, show: signed(2), life: 'arms',
    arms: (a) => [[0.6, 11], [a, -26]], n: 5000,
    tex: row(i('z'), eq, n(0.6), turn(n(11)), plus, P, turn(row(minus, n(26)))),
  },
  nine: {
    title: 'Add enough circles',
    fact: 'Fourier’s big idea: anything you can draw without lifting the pen is just circles riding on circles, if you use enough of them. This one uses three. I used to help teach it as a TA.',
    more: ['3Blue1Brown', 'https://www.3blue1brown.com/lessons/fourier-series'],
    p: 0.75, lo: 0, hi: 1.4, show: signed(2), life: 'arms',
    arms: (a) => [[1, 2], [a, -7], [0.35, 20]],
    tex: row(i('z'), eq, turn(n(2)), plus, P, turn(row(minus, n(7))), plus, n(0.35), turn(n(20))),
  },

  /* sand */
  sandLow: {
    title: 'Sand on a plate',
    fact: 'Scatter sand on a metal plate and make it hum. The sand gets shaken off the parts that move and gathers where the plate stays still, so this is a map of the quiet spots. Napoleon liked it so much he put up a prize for the math.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Ernst_Chladni'],
    wash: [-0.9, -0.9, 2.5],
    p: 5, lo: 1, hi: 12, step: 1, skip: 3,
    make: (m) => C.sand(3, m),
    tex: row(fn('cos', row(n(3), PI, i('x'))), fn('cos', row(P, PI, i('y'))), eq, fn('cos', row(P, PI, i('x'))), fn('cos', row(n(3), PI, i('y')))),
  },
  sandHigh: {
    title: 'A higher note',
    fact: 'The same plate, humming a higher note. It now shakes in smaller patches, so there are more quiet lines between them for the sand to settle on. Violin makers do this to a loose violin back, to check the wood before they glue it.',
    more: ['the University of New South Wales', 'https://newt.phys.unsw.edu.au/jw/chladni.html'],
    wash: [0, 0, 1.25],
    p: 8, lo: 1, hi: 14, step: 1, skip: 5,
    make: (m) => C.sand(5, m),
    tex: row(fn('cos', row(n(5), PI, i('x'))), fn('cos', row(P, PI, i('y'))), eq, fn('cos', row(P, PI, i('x'))), fn('cos', row(n(5), PI, i('y')))),
  },

  /* the same step, again (fold and roots are spare: nothing uses them yet) */
  tree: {
    title: 'Keep branching',
    fact: 'One rule: split in two, get a bit shorter, repeat. Leonardo da Vinci noticed that all of a tree’s branches, bundled together, would be about as thick as its trunk. In 2011 a physicist offered a reason: it’s how a tree stands up to wind.',
    more: ['arXiv', 'https://arxiv.org/abs/1105.2591'],
    wash: [0, 1, 2],
    p: 26, lo: 4, hi: 90, show: (v) => `${v.toFixed(0)}°`,
    make: C.tree,
    tex: row(i('θ'), to, i('θ'), o('±'), P, gap, i('ℓ'), to, n(0.74), i('ℓ')),
  },
  fold: {
    title: 'Folded paper',
    fact: 'Fold a strip of paper in half eight times, always the same way, then open every crease to 90°. It’s drawn between the chapters of Jurassic Park.',
    wash: [-0.8, 0, 1.8],
    p: 90, lo: 20, hi: 125, show: (v) => `${v.toFixed(0)}°`,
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
    fact: `Go for a walk where every step is the same length and the date, ${m}/${d}/${yy}, decides which way you turn. This is your trail. Leave a day later and you’d end up somewhere else entirely.`,
    more: ['John D. Cook', 'https://www.johndcook.com/expsum/'],
    p: d, lo: 1, hi: 31, step: 1, life: 'trace',
    make: (day) => C.dateSum(m, day, yy),
    tex: row('<munder><mo largeop="true" movablelimits="false">∑</mo><mi>n</mi></munder>', sup(i('e'), row(n(2), i('π'), i('i'), o('('), f(i('n'), n(m)), plus, f(sup(i('n'), n(2)), P), plus, f(sup(i('n'), n(3)), n(yy)), o(')')))),
  };
}

for (const e of Object.values(EQUATIONS)) if (e.arms) e.make = (p) => C.circles(e.arms(p), e.n);

export const equationOf = (c) => EQUATIONS[c.curve] || fromDate(c.date);
export const write = (e, v) => (e.step ? String(Math.round(v)) : e.show(v));
/** The nearest value the number is allowed to take. Whole steps hold on to `was` a little, so they don't flicker. */
export const settle = (e, v, was = NaN) => {
  if (!e.step) return v;
  if (Math.abs(v - was) < 0.65) return was;
  const r = Math.round(v);
  return r === e.skip ? r + 1 : r; // (two equal notes cancel out: no pattern at all)
};
