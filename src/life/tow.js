/**
 * The plane that brings the posts in to Writing: a little line-drawn prop plane (the same hand
 * as the car and the van, src/life/car.js) with a rope from its tail to the string the clippings
 * hang on. Blog.jsx flies it, and moves the row from the same numbers; this only draws.
 *
 * It's a small SVG that's moved about by its transform; inside, only the rope, the propeller and
 * the plane's pitch are written. The rope is as long as it is: with the two ends close together
 * it hangs, and pulled straight it twangs. Let go of, it's a rope being dragged through the air:
 * each bit of it goes where the bit in front of it was, so it follows the plane round a loop.
 *
 *   const tow = createTow(host)
 *   tow.draw({ x, y, reach, drop, tied, pitch, rev, t }, dt)
 *     // x, y: the plane's tail, in the host; reach, drop: from there to where it's tied on;
 *     // pitch: which way it's pointing, degrees up from level, all the way round; rev: 0 to 1
 *   tow.rope       // how long the rope is, px
 *   tow.destroy()
 */
import { Spring } from './spring';

const NS = 'http://www.w3.org/2000/svg';

// facing right in its own units (nose at x 86, tail hook at x 2, y 23); drawn mirrored
const PLANE = `
  <path class="tow-wing" d="M30 8H62Q65 8 65 10Q65 12 62 12H30Q27 12 27 10Q27 8 30 8Z"/>
  <path class="tow-strut" d="M37 12V20M56 12V20"/>
  <path class="tow-shell" d="M8 22L3.5 7.6Q3.4 5.6 5.6 6.2L19 15.6H62Q75 15.6 82.5 20Q86 22.5 82.5 25Q75 28.6 62 28.6H18Q9 28.6 6.4 25Z"/>
  <path class="tow-glass" d="M47 15.6Q49 10.4 55 10.4L58.6 15.6Z"/>
  <path class="tow-stripe" d="M15 22.4H74"/>
  <path class="tow-wing" d="M33 20.4H60Q63 20.4 63 23Q63 25.6 60 25.6H33Q30 25.6 30 23Q30 20.4 33 20.4Z"/>
  <path class="tow-strut" d="M47 28.6L44.6 34"/>
  <circle class="tow-wheel" cx="44" cy="35.4" r="2.8"/>
  <circle class="tow-hub" cx="86.2" cy="22.4" r="2.2"/>
  <ellipse class="tow-prop" cx="87.6" cy="22.4" rx="1.3" ry="10"/>`;
const K = 1.8; // the plane's scale
const ROPE = 150;
const BITS = 7; // of a loose one
// the tail hook, in the drawing
const [HX, HY] = [180, 90];

export function createTow(host) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'tow');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', HX + ROPE + 20);
  svg.setAttribute('height', 180);
  svg.innerHTML = `
    <path class="tow-rope"/>
    <circle class="tow-ring" r="3.2"/>
    <g class="tow-plane"><g transform="translate(${HX + 2 * K} ${HY - 23 * K}) scale(${-K} ${K})">${PLANE}</g></g>`;
  host.appendChild(svg);
  const rope = svg.querySelector('.tow-rope');
  const ring = svg.querySelector('.tow-ring');
  const plane = svg.querySelector('.tow-plane');
  const prop = svg.querySelector('.tow-prop');

  const f = (n) => n.toFixed(1);
  // how far it hangs: quick to follow, and springy when it's pulled straight
  const sag = new Spring(0, 0.26, 0.32);
  let first = true;
  let loose = null; // let go of: where each bit of it is, in the host

  /** Tied at both ends: a rope this long between two points this far apart hangs about so much. */
  const hung = (reach, drop, dt) => {
    const chord = Math.min(ROPE, Math.hypot(reach, drop));
    sag.target = Math.sqrt(0.375 * chord * (ROPE * 1.004 - chord));
    if (first) sag.snap(sag.target);
    else sag.step(dt);
    first = false;
    const hang = sag.value * 1.33;
    const at = (u) => [reach * u, drop * u + 3 * hang * u * (1 - u)];
    return Array.from({ length: BITS }, (_, i) => at(i / (BITS - 1)));
  };
  /** Dragged: a little weight, and never further from the bit in front than it is long. */
  const dragged = (x, y, dt) => {
    loose[0] = [x, y];
    const each = ROPE / (BITS - 1);
    for (let i = 1; i < BITS; i++) {
      const [a, b] = [loose[i - 1], loose[i]];
      const [dx, dy] = [b[0] - a[0], b[1] + 46 * dt - a[1]];
      const k = Math.min(1, each / (Math.hypot(dx, dy) || 1));
      loose[i] = [a[0] + dx * k, a[1] + dy * k];
    }
    return loose.map(([px, py]) => [px - x, py - y]);
  };

  function draw({ x, y, reach, drop, tied, pitch, rev, t }, dt) {
    svg.style.transform = `translate3d(${f(x - HX)}px,${f(y - HY)}px,0)`;
    plane.setAttribute('transform', `rotate(${pitch.toFixed(2)} ${HX} ${HY})`);
    prop.setAttribute('ry', (10 * Math.abs(Math.cos(t * (9 + 32 * rev)))).toFixed(2));
    let bits;
    if (tied) bits = hung(reach, drop, dt);
    else {
      loose ||= hung(reach, drop, dt).map(([px, py]) => [px + x, py + y]);
      bits = dragged(x, y, dt);
    }
    // one smooth line, through halfway between each bit and the next
    const p = bits.map(([px, py]) => [HX + px, HY + py]);
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 1; i < BITS - 1; i++) d += `Q${f(p[i][0])} ${f(p[i][1])} ${f((p[i][0] + p[i + 1][0]) / 2)} ${f((p[i][1] + p[i + 1][1]) / 2)}`;
    const end = p[BITS - 1];
    rope.setAttribute('d', `${d}L${f(end[0])} ${f(end[1])}`);
    ring.setAttribute('cx', f(end[0]));
    ring.setAttribute('cy', f(end[1]));
    svg.classList.add('is-on');
  }

  return { draw, rope: ROPE, destroy: () => svg.remove() };
}
