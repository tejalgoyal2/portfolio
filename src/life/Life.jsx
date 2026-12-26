import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { startPointer } from './pointer';
import { startScroll } from './scroll';
import { startGround } from './ground';
import { startPaperPress } from './paper';
import { startIconDrift } from './iconDrift';
import { prefs } from './prefs';
import { settings } from './settings';
import { afterPrint } from './idle';
import { onCue } from './setting';

/**
 * The life layer's persistent pieces, mounted once beside the press layers:
 * the pencil icons drifting on the paper and the ripples a click sends, the
 * registration marks a click leaves on bare paper. The shared pointer / scroll /
 * ground trackers and the one paper-press listener start here too.
 */
export default function Life() {
  useEffect(() => {
    startPointer();
    startScroll();
    startGround();
    startPaperPress();
  }, []);

  return (
    <>
      <DriftCanvas />
      <RegistrationMarks />
    </>
  );
}

function DriftCanvas() {
  const ref = useRef(null);
  const layer = useRef(null);
  useEffect(() => {
    let stop = null;
    const off = onCue('foot', () => (stop = afterPrint(() => startIconDrift(ref.current, layer.current))));
    return () => {
      off();
      stop?.();
    };
  }, []);
  return (
    <>
      <div ref={layer} className="drift-layer" aria-hidden="true" />
      <canvas ref={ref} className="ripples" width="1" height="1" aria-hidden="true" />
    </>
  );
}

/**
 * A click on bare paper prints a small registration mark where it landed. The
 * marks are printed on the sheet (document coordinates, so they scroll with
 * it), and are gone in under a second — at most six wet at once. Red on the cream, the
 * brighter spread red on the ink ground, paper on the red finale.
 */
const MAX_MARKS = 6;
const MARK_LIFE = 900;
let markId = 0;

// Reduced motion: no stamp-in, just a plain fade. The site-wide reduced-motion
// CSS collapses keyframes to nothing, so the fade runs through the Web
// Animations API instead.
const fadeIfStill = (el) => {
  if (!el || !prefs.reduced) return;
  el.style.animation = 'none';
  el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: MARK_LIFE, fill: 'forwards' });
};

function RegistrationMarks() {
  const [marks, setMarks] = useState([]);

  useEffect(() => {
    const timers = new Set();
    const onPress = (e) => {
      if (!settings.ripples) return;
      const { x, y, ground } = e.detail;
      const id = ++markId;
      const rot = Math.round(Math.random() * 30 - 15);
      setMarks((list) => [...list, { id, x, y: y + window.scrollY, ground, rot }].slice(-MAX_MARKS));
      const t = setTimeout(() => {
        timers.delete(t);
        setMarks((list) => list.filter((m) => m.id !== id));
      }, MARK_LIFE);
      timers.add(t);
    };
    window.addEventListener('life:press', onPress);
    return () => {
      window.removeEventListener('life:press', onPress);
      timers.forEach(clearTimeout);
    };
  }, []);

  return createPortal(
    <div className="reg-layer" aria-hidden="true">
      {marks.map((m) => (
        <svg
          key={m.id}
          ref={fadeIfStill}
          className={`reg-mark reg-mark--${m.ground}`}
          style={{ left: m.x, top: m.y, '--rot': `${m.rot}deg` }}
          viewBox="0 0 32 32"
          width="32"
          height="32"
        >
          <circle cx="16" cy="16" r="7.5" />
          <circle cx="16" cy="16" r="2.2" className="reg-dot" />
          <path d="M16 1.5v29M1.5 16h29" />
        </svg>
      ))}
    </div>,
    document.body
  );
}
