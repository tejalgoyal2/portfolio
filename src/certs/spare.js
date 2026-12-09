import * as C from './curves.js';
import { M, armed } from './equations.js';

/**
 * Equations with nothing to draw for yet: finished, tested, and not sent to anybody's browser
 * until one's moved into EQUATIONS (equations.js, which says how) and a certificate asks for it.
 *
 *   heart, fountain, notes       anybody would know them for graphs
 *   square, eight                waves out of other waves: networks, signals, audio
 *   ripples, magnet, sandHigh    things you can see happen on a table
 *   dance, rose, roots, fold     for the look of them
 */
const { i, n, o, row, sup, sub, frac, root, fn, P, eq, plus, minus, lines, gap, PI, turn, signed } = M;

export const SPARE = armed({
  heart: {
    title: 'A heart, by the numbers',
    fact: 'You can write a heart down. One wave says how far across to go and four more say how high, and that’s all there is to it. The red number is how tightly the ones inside are packed.',
    more: ['Wolfram', 'https://mathworld.wolfram.com/HeartCurve.html'],
    wash: [0, 0.6, 1.6],
    p: 1, lo: 0.4, hi: 2.4, show: signed(2), life: 'trace', slow: 0.8,
    make: C.heart,
    tex: lines(
      row(i('x'), eq, n(16), sup(i('sin'), n(3)), i('t')),
      row(i('y'), eq, n(13), i('cos'), i('t'), minus, n(5), i('cos'), n(2), i('t'), minus, n(2), i('cos'), n(3), i('t'), minus, i('cos'), n(4), i('t')),
      row(i('r'), eq, sup(i('k'), P))
    ),
  },
  square: {
    title: 'Corners out of curves',
    fact: 'Add up nothing but smooth waves and you can get a square. Each one you add makes the corners sharper, and it’s never quite there. Every digital signal in a wire is this, seen closely enough.',
    more: ['3Blue1Brown', 'https://www.3blue1brown.com/lessons/fourier-series'],
    wash: [-0.8, 0, 2],
    p: 7, lo: 1, hi: 24, step: 1, life: 'trace', slow: 2,
    make: C.square,
    tex: row(i('y'), eq, `<munderover><mo largeop="true" movablelimits="false">∑</mo>${row(i('k'), eq, n(1))}${P}</munderover>`, frac(fn('sin', row(o('('), n(2), i('k'), minus, n(1), o(')'), i('x'))), row(n(2), i('k'), minus, n(1)))),
  },
  fountain: {
    title: 'As far as you can throw',
    fact: 'Throw a ball as hard as you can at every angle there is, and these are the paths. The edge nobody can throw past is a curve too, and 45° touches it furthest out. The red number is gravity: the moon’s is about 1.6, ours is 9.8.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Projectile_motion'],
    wash: [0, 0.9, 1.8],
    p: 9.8, lo: 1.6, hi: 24.8, show: signed(1), life: 'trace', slow: 0.6,
    make: C.fountain,
    tex: row(i('y'), eq, i('x'), fn('tan', i('θ')), minus, frac(row(P, sup(i('x'), n(2))), row(n(2), sup(i('v'), n(2)), sup(i('cos'), n(2)), i('θ')))),
  },
  notes: {
    title: 'What two notes look like',
    fact: 'Let one note push a dot side to side and another push it up and down. If they sound good together the dot comes back to where it started and draws you a knot. If they don’t, it never does.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Lissajous_curve'],
    p: 4, lo: 1, hi: 9, step: 1, skip: 3, flows: true,
    make: C.notes,
    tex: lines(row(i('x'), eq, fn('sin', row(n(3), i('t')))), row(i('y'), eq, fn('sin', row(P, i('t'))))),
  },
  ripples: {
    title: 'Two stones in a pond',
    fact: 'Where two rings meet crest to crest the water jumps; crest to trough, it stays flat. Look for the calm lines running out between them. Noise-cancelling headphones work by standing on one.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Wave_interference'],
    wash: [0, 0, 1.2],
    p: 0.5, lo: 0.12, hi: 1.2, show: signed(2), flows: true,
    make: C.ripples,
    tex: row(i('h'), eq, fn('sin', row(sub(i('r'), n(1)), minus, i('t'))), plus, fn('sin', row(sub(i('r'), n(2)), minus, i('t'))), gap, i('d'), eq, P),
  },
  dance: {
    title: 'The dance of Venus and Earth',
    fact: 'Draw a line from us to Venus every few days for eight years. In that time Venus goes round the sun almost exactly 13 times to our 8, and this is what’s left on the page. Nudge the number and the flower comes apart.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Orbital_resonance'],
    p: 1.625, lo: 1.55, hi: 1.7, show: signed(3), life: 'trace', slow: 0.4,
    make: C.dance,
    tex: row(sub(i('θ'), '<mtext>Venus</mtext>'), eq, P, sub(i('θ'), '<mtext>Earth</mtext>')),
  },
  magnet: {
    title: 'Iron filings',
    fact: 'Shake iron filings round a magnet and every one of them turns to point along a line like these. The earth has them as well: a compass is one filing, and the northern lights slide down them.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Magnetic_dipole'],
    p: 2, lo: 1, hi: 4, show: signed(2), life: 'trace', slow: 0.7,
    make: C.magnet,
    tex: row(i('r'), eq, i('L'), sup(i('sin'), P), i('θ')),
  },
  rose: {
    title: 'Counting petals',
    fact: 'Swing out and back as you turn. Swing an odd number of times and you get that many petals; an even number, and you get twice as many. A monk called Guido Grandi noticed in the 1720s, and named them after roses.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Rose_(mathematics)'],
    p: 4, lo: 2, hi: 9, step: 1, life: 'trace', slow: 1.6,
    make: C.rose,
    tex: row(i('r'), eq, fn('cos', row(P, i('θ')))),
  },

  roots: {
    title: 'The spiral of Theodorus',
    fact: 'Each triangle is built on the long side of the last one. Plato wrote about the man who tried this. He stopped at 17, which is where the next triangle would land on the first.',
    wash: [0, 0, 1.1],
    p: 11, lo: 1, hi: 60, step: 1,
    make: C.roots,
    tex: row(sub(i('h'), i('n')), eq, root(row(i('n'), plus, n(1))), gap, i('n'), eq, n(1), o('…'), P),
  },
  eight: {
    title: 'Eights apart',
    fact: 'A tide is a few rhythms added together: the moon’s, the sun’s, and some smaller ones. Before computers, brass machines did that adding with turning wheels, like the ones here. That’s how the tides for D-Day were worked out.',
    more: ['Wikipedia', 'https://en.wikipedia.org/wiki/Tide-predicting_machine'],
    p: 0.6, lo: 0, hi: 1.2, show: signed(2), life: 'arms',
    arms: (a) => [[1, 1], [a, -7], [0.3, 17]],
    tex: row(i('z'), eq, turn(''), plus, P, turn(row(minus, n(7))), plus, n(0.3), turn(n(17))),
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
  fold: {
    title: 'Folded paper',
    fact: 'Fold a strip of paper in half eight times, always the same way, then open every crease to 90°. It’s drawn between the chapters of Jurassic Park.',
    wash: [-0.8, 0, 1.8],
    p: 90, lo: 20, hi: 125, show: (v) => `${v.toFixed(0)}°`,
    make: (d) => C.fold(d, 8),
    tex: row(sub('<mtext>turn</mtext>', i('k')), eq, o('±'), P, gap, i('k'), eq, sup(n(2), i('j')), o('('), n(4), i('m'), o('±'), n(1), o(')')),
  },
});
