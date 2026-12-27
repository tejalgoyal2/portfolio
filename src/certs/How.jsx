import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { prefs } from '../life/prefs';
import { onSeen } from '../life/seen';

/**
 * What the pictures are, for anyone who wonders: a line to click, with an eye by it, and a
 * note that starts from the one graph everybody has seen. The eye blinks when it's clicked,
 * and by itself every few seconds, the way they do; the first time it's seen it glances at the
 * drawing under it, and back. In the note the number in the equation
 * goes up and down by itself, and the wave with it, which is all there is to know about how
 * the big drawings work: a number, and a picture that depends on it.
 */
const WIDE = 480; // the graph's own units
const TALL = 60;
/** y = sin(kx), three times round when k is 1. */
const wave = (k) => {
  let d = '';
  for (let x = 0; x <= WIDE; x += 3) d += `${x ? 'L' : 'M'}${x} ${(TALL / 2 - 21 * Math.sin((k * x * Math.PI * 6) / WIDE)).toFixed(1)}`;
  return d;
};
// what the number does: where it goes next, and how long it stays there
const TURN = 1.5; // s, from one to the next
const STAY = 1.1;
const STOPS = [1, 2, 0.5, 1.5];

export default function How() {
  const ref = useRef(null);
  const eye = useRef(null);
  const line = useRef(null);
  const num = useRef(null);

  useEffect(() => {
    const el = ref.current;
    // a click anywhere else, or Escape, puts it away
    const shut = (e) => {
      if (!el.open || (e.type === 'keydown' ? e.key !== 'Escape' : el.contains(e.target))) return;
      el.open = false;
      if (e.type === 'keydown') el.querySelector('summary').focus();
    };
    window.addEventListener('pointerdown', shut);
    window.addEventListener('keydown', shut);

    // the eye: shut and open again, now and then twice
    const blink = (twice = false) => {
      if (prefs.reduced) return;
      const once = [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.06)', offset: 0.4 }, { transform: 'scaleY(0.06)', offset: 0.52 }, { transform: 'scaleY(1)' }];
      eye.current.animate(once, { duration: 210, iterations: twice ? 2 : 1, easing: 'ease-in-out' });
    };
    let next = 0;
    const later = () => {
      next = setTimeout(() => {
        blink(Math.random() < 0.25);
        later();
      }, 2600 + Math.random() * 4600);
    };
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(next);
      if (e.isIntersecting) later();
    });
    io.observe(eye.current);
    // the first time: a look at the drawing, down there on the left, and back at whoever's reading
    const offSeen = onSeen(el, () => {
      if (prefs.reduced) return;
      eye.current.querySelector('circle').animate(
        [{ transform: 'none' }, { transform: 'translate(-4px, 1.6px)', offset: 0.16 }, { transform: 'translate(-4px, 1.6px)', offset: 0.62 }, { transform: 'none', offset: 0.78 }, { transform: 'none' }],
        { duration: 1700, delay: 900, easing: 'ease-in-out' }
      );
    }, { part: 1, calm: 120 });
    const ask = () => blink();
    const summary = el.querySelector('summary');
    summary.addEventListener('click', ask);

    // the wave: only while the note's open
    let t = 0;
    const tick = (_, ms) => {
      t += Math.min(50, ms) / 1000;
      const i = Math.floor(t / (STAY + TURN));
      const u = Math.max(0, (t % (STAY + TURN)) - STAY) / TURN;
      const [a, b] = [STOPS[i % STOPS.length], STOPS[(i + 1) % STOPS.length]];
      const k = a + (b - a) * u * u * (3 - 2 * u);
      const said = k.toFixed(1);
      if (num.current.textContent !== said) num.current.textContent = said;
      if (u > 0 || t < 0.1) line.current.setAttribute('d', wave(k));
    };
    const toggled = () => {
      gsap.ticker.remove(tick);
      if (!el.open || prefs.reduced) return;
      t = 0;
      gsap.ticker.add(tick);
    };
    el.addEventListener('toggle', toggled);

    return () => {
      window.removeEventListener('pointerdown', shut);
      window.removeEventListener('keydown', shut);
      summary.removeEventListener('click', ask);
      el.removeEventListener('toggle', toggled);
      gsap.ticker.remove(tick);
      clearTimeout(next);
      offSeen();
      io.disconnect();
    };
  }, []);

  return (
    <details className="how" ref={ref} data-ui>
      <summary>
        <svg className="how-eye" viewBox="0 0 24 24" aria-hidden="true">
          <g ref={eye}>
            <path className="how-lid" d="M2.5 12.3C5.4 7.9 8.6 5.8 12 5.8s6.6 2.1 9.5 6.5C18.6 16.3 15.4 18.2 12 18.2S5.4 16.3 2.5 12.3Z" />
            <circle cx="12" cy="12" r="3.1" />
          </g>
        </svg>
        <span>What am I looking at?</span>
      </summary>
      <div className="how-note">
        <svg className="how-wave" viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
          <path className="axis" d={`M0 ${TALL / 2}H${WIDE}`} />
          <path className="wave" ref={line} d={wave(1)} />
        </svg>
        <p className="how-label">
          <span>You’ve met this one:</span>
          <math aria-label="y equals sine of x">
            <mi>y</mi>
            <mo>=</mo>
            <mi>sin</mi>
            <mo stretchy="false">(</mo>
            <mn ref={num}>1.0</mn>
            <mi>x</mi>
            <mo stretchy="false">)</mo>
          </math>
        </p>
        <p>
          Change the number and the wave changes with it. Every picture here is that same idea with another equation, worked
          out point by point as you watch. Nothing is a stored image.
        </p>
        <p>On the big drawing the red number is yours: move across it and the whole curve follows.</p>
        <p>
          The idea comes from{' '}
          <a href="https://www.3blue1brown.com" target="_blank" rel="noopener noreferrer">
            3Blue1Brown
          </a>
          , whose videos turn equations into pictures with{' '}
          <a href="https://github.com/3b1b/manim" target="_blank" rel="noopener noreferrer">
            Manim
          </a>
          . These are drawn from scratch for this page, with a lot of thanks.
        </p>
      </div>
    </details>
  );
}
