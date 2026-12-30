/**
 * The plane that brings the posts in to Writing: a little line-drawn prop plane (the same hand
 * as the car and the van, src/life/car.js) with a rope from its tail to the string the clippings
 * hang on. Blog.jsx flies it, and moves the row from the same numbers; this only draws.
 *
 * It's a small SVG that's moved about by its transform; inside, only the rope, the propeller and
 * the plane's pitch are written. The rope is as long as it is: with the two ends close together
 * it hangs, pulled straight it twangs, and let go of it trails out behind the plane.
 *
 *   const tow = createTow(host)
 *   tow.draw({ x, y, reach, drop, tied, pitch, t }, dt)
 *     // x, y: the plane's tail, in the host; reach, drop: from there to where it's tied on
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
const K = 1.35; // the plane's scale
const ROPE = 150;
// the tail hook, in the drawing: room for the plane before it and the rope after
const [HX, HY] = [136, 64];

export function createTow(host) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'tow');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', HX + ROPE + 20);
  svg.setAttribute('height', 150);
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
  let loose = 0; // 0 tied on, 1 trailing out behind
  let first = true;

  function draw({ x, y, reach, drop, tied, pitch, t }, dt) {
    svg.style.transform = `translate3d(${f(x - HX)}px,${f(y - HY)}px,0)`;
    plane.setAttribute('transform', `rotate(${pitch.toFixed(2)} ${HX} ${HY})`);
    prop.setAttribute('ry', (10 * Math.abs(Math.cos(t * 41))).toFixed(2));

    if (!tied) loose += (1 - loose) * (1 - Math.exp(-7 * dt));
    // where the far end is: on the string, or wherever the wind has it
    const ex = reach + (ROPE * 0.95 - reach) * loose;
    const ey = drop + (12 + Math.sin(t * 13) * 7 - drop) * loose;
    // a rope this long between two points this far apart hangs about so much
    const chord = Math.min(ROPE, Math.hypot(ex, ey));
    sag.target = tied ? Math.sqrt(0.375 * chord * (ROPE * 1.004 - chord)) : 0;
    if (first) sag.snap(sag.target);
    else sag.step(dt);
    first = false;
    const wave = Math.sin(t * 13 + 2.1) * 9 * loose;
    const hang = sag.value * 1.33;
    rope.setAttribute(
      'd',
      `M${HX} ${HY}C${f(HX + ex * 0.33)} ${f(HY + ey * 0.33 + hang - wave)} ${f(HX + ex * 0.67)} ${f(HY + ey * 0.67 + hang + wave)} ${f(HX + ex)} ${f(HY + ey)}`
    );
    ring.setAttribute('cx', f(HX + ex));
    ring.setAttribute('cy', f(HY + ey));
    svg.classList.add('is-on');
  }

  return { draw, rope: ROPE, destroy: () => svg.remove() };
}
