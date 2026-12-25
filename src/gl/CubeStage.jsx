import { useEffect, useRef } from 'react';
import { bus } from '../life/bus';
import { onCue } from '../life/setting';

/**
 * Mounts the shared WebGL stage. three.js is not in the first paint: the stage
 * module (and three with it) is imported only once the name is nearly home and
 * the browser is idle, and what it draws stays unseen until the cube's turn
 * comes (src/life/setting.js). The canvas never takes
 * pointer events; clicks reach it through the paper-press listener. The button
 * is the keyboard handle — it rides over the cube, and U D F B R L (or Enter)
 * twist a face.
 */
export default function CubeStage() {
  const canvasRef = useRef(null);
  const hitRef = useRef(null);
  const notesRef = useRef(null);

  useEffect(() => {
    let stopped = false;
    let stage = null;

    const shown = new Promise((yes) => onCue('cube', yes));
    const start = async () => {
      if (stopped) return;
      const { startStage } = await import('./stage');
      if (stopped) return;
      stage = await startStage(canvasRef.current, hitRef.current, notesRef.current, shown);
      if (stopped) stage?.stop();
    };
    const boot = () => {
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 150));
      idle(start, { timeout: 700 });
    };

    const offs = [
      onCue('lead', boot),
      // when the opening's played again it gets out of the way, and watches
      onCue('gust', () => bus.duck?.(true), true),
      onCue('cut', () => bus.jolt?.(), true),
      onCue('cube', () => bus.duck?.(false), true),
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
      <div ref={notesRef} className="cube-notes" aria-hidden="true" />
      <button
        ref={hitRef}
        type="button"
        className="cube-handle"
        aria-label="Rubik's cube. Press U, D, F, B, R or L to twist a face; it solves itself as you scroll."
      />
    </>
  );
}
