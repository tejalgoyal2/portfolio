import { useEffect, useRef } from 'react';

/**
 * What the pictures are, for anyone who wonders: a line to click, with an eye by it, and a
 * note that starts from the one graph everybody has seen.
 */
// a sine wave, four periods of 120 and one over for it to move along by
const WAVE = Array.from({ length: 121 }, (_, i) => `${i ? 'L' : 'M'}${i * 5} ${(30 - 21 * Math.sin((i * 5 * Math.PI) / 60)).toFixed(1)}`).join('');

export default function How() {
  const ref = useRef(null);
  // a click anywhere else, or Escape, puts it away
  useEffect(() => {
    const el = ref.current;
    const shut = (e) => {
      if (!el.open || (e.type === 'keydown' ? e.key !== 'Escape' : el.contains(e.target))) return;
      el.open = false;
      if (e.type === 'keydown') el.querySelector('summary').focus();
    };
    window.addEventListener('pointerdown', shut);
    window.addEventListener('keydown', shut);
    return () => {
      window.removeEventListener('pointerdown', shut);
      window.removeEventListener('keydown', shut);
    };
  }, []);

  return (
    <details className="how" ref={ref} data-ui>
      <summary>
        <svg className="how-eye" viewBox="0 0 24 24" aria-hidden="true">
          <path className="how-lid" d="M2.5 12.3C5.4 7.9 8.6 5.8 12 5.8s6.6 2.1 9.5 6.5C18.6 16.3 15.4 18.2 12 18.2S5.4 16.3 2.5 12.3Z" />
          <circle cx="12" cy="12" r="3.1" />
        </svg>
        <span>What am I looking at?</span>
      </summary>
      <div className="how-note">
        <svg className="how-wave" viewBox="0 0 480 60" preserveAspectRatio="none" aria-hidden="true">
          <path className="axis" d="M0 30H480" />
          <path className="wave" d={WAVE} />
        </svg>
        <p className="how-label">
          <span>You’ve met this one:</span>
          <math>
            <mi>y</mi>
            <mo>=</mo>
            <mi>sin</mi>
            <mspace width="0.17em" />
            <mi>x</mi>
          </math>
        </p>
        <p>
          The rest are the same idea with other equations. Each picture is worked out point by point, right here, from the
          line of math beside it. Nothing is a stored image.
        </p>
        <p>
          The red number in an equation is yours to change: move across the big drawing and the whole curve follows.
        </p>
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
