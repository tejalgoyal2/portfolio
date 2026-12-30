import { useEffect, useRef } from 'react';
import { bus } from '../life/bus';
import { onCue } from '../life/setting';
import { whole } from '../life/whole';

/**
 * FOR WHOEVER WORKS ON THE CUBE NEXT
 *
 * What it is: a Rubik's cube that keeps the reader company. It starts mixed up on the front
 * page, waits in the margin, and is solved, a turn at a time, by scrolling down. Up does
 * nothing. In Let's talk it's big again and stays put while the page goes by behind it.
 * Once it's solved, big and at rest in one of those two places, there's a button under it to
 * shuffle it again, gone as soon as the cube sets off. The last turn is never played where
 * nobody can see it, so there's always the hop and the stickers.
 *
 * Where things are:
 *   src/cube/solve.js      the solves (add one: node scripts/cube/starts.mjs finds them)
 *   src/cube/director.js   which turn is next. No drawing, no clock: easy to test
 *   src/cube/model.js      the cube itself, as whole numbers
 *   src/gl/presence.js     where it is on the page and how it behaves
 *   src/gl/cube-view.js    how it's drawn, with src/gl/solid.js (our own few kB, not three.js)
 *   src/gl/stage.js        ties those together, once a frame
 *
 * Rules: it says nothing and points at nothing. It's worth having only as long as it's
 * cheap: no 3D library, one small canvas, nothing drawn that nobody could see change.
 *
 * This component only mounts it, late: the stage is fetched once the name is nearly home and
 * the browser is idle, and what it draws stays unseen until its turn comes
 * (src/life/setting.js). The canvas never takes pointer events; clicks reach it through the
 * paper-press listener. The first button is the keyboard's handle on it.
 */
export default function CubeStage() {
  const canvasRef = useRef(null);
  const hitRef = useRef(null);
  const hostRef = useRef(null);
  const againRef = useRef(null);

  useEffect(() => {
    let stopped = false;
    let stage = null;

    const shown = new Promise((yes) => onCue('cube', yes));
    const start = async () => {
      if (stopped) return;
      try {
        const [{ startStage }] = await Promise.all([import('./stage'), whole]); // (it has to know where Let's talk is)
        if (stopped) return;
        stage = await startStage(canvasRef.current, hitRef.current, hostRef.current, againRef.current, shown);
      } catch (e) {
        console.warn('No cube this time:', e); // (the page is whole without it)
      }
      if (stopped) stage?.stop();
      else if (!stage) document.documentElement.classList.add('cube-off');
    };
    const boot = () => {
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 150));
      idle(start, { timeout: 700 });
    };

    const offs = [
      onCue('lead', boot),
      // when the opening's played again it isn't there, until its turn comes round
      onCue('gust', () => bus.hide?.(true), true),
      onCue('cube', () => bus.hide?.(false), true),
    ];

    return () => {
      stopped = true;
      offs.forEach((off) => off());
      stage?.stop();
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="stage-canvas" aria-hidden="true" />
      <div ref={hostRef} className="cube-notes" aria-hidden="true" />
      <button
        ref={hitRef}
        type="button"
        className="cube-handle"
        aria-label="Rubik's cube. It solves itself as you scroll down. Press U, D, F, B, R or L to turn a face, or S to shuffle it."
      />
      <button ref={againRef} type="button" className="cube-again" disabled data-ui>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3.5 7h3.2c5 0 5.6 10 10.6 10h3.2M3.5 17h3.2c1.7 0 2.9-1.2 3.8-2.7M13.6 9.6C14.500 8.1 15.700 7 17.300 7h3.200M18 4.300 20.700 7 18 9.700M18 14.300 20.700 17 18 19.700" />
        </svg>
        Shuffle
      </button>
    </>
  );
}
