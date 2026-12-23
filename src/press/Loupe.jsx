import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { prefs } from '../life/prefs';
import { Spring } from '../life/spring';

/**
 * A reading glass over a headline: a rounded bar that follows the cursor,
 * and under it, a little larger, the draft the line was made from. The words
 * the draft had different are the bright ones.
 *
 * It opens where you come in, trails you by a hair, and closes when you leave.
 * Once a visit, after the page has set itself, it passes over the changed
 * words on its own so people know it's there; a mouse on the line takes over
 * at once. A tap opens it for a moment. Reduced motion: no pass, and it just
 * sits where you point.
 *
 * Only transforms move: the glass goes one way and the sheet inside it goes
 * the other, so the draft stays put on the page while the glass slides over it.
 *
 *   draft: one array of words per line, a changed word written as ['word']
 */
const ZOOM = 1.05;
const PULL_Y = 0.8; // how far it's drawn to the middle of the line you're on, so it never shows two halves
const PULL_X = 0.55; // and to a changed word you're over, so it's read whole
const TAP_MS = 1600;
const SEEN = 'press-loupe';

export default function Loupe({ draft, children }) {
  const wrap = useRef(null);
  const glass = useRef(null);
  const sheet = useRef(null);

  useEffect(() => {
    const el = wrap.current;
    const html = document.documentElement;
    const x = new Spring(0, 0.16, 1);
    const y = new Spring(0, 0.16, 1);
    const open = new Spring(0, 0.34, 0.82);
    let rx = 0;
    let ry = 0;
    let running = false;
    let tap = 0;
    let show = null; // the pass it makes by itself

    const draw = () => {
      const s = Math.max(0, open.value);
      glass.current.style.transform = `translate3d(${(x.value - rx).toFixed(1)}px,${(y.value - ry).toFixed(1)}px,0) scale(${s.toFixed(3)})`;
      glass.current.style.visibility = s > 0.01 ? 'visible' : 'hidden';
      sheet.current.style.transform = `translate3d(${(rx - x.value * ZOOM).toFixed(1)}px,${(ry - y.value * ZOOM).toFixed(1)}px,0) scale(${ZOOM})`;
    };
    const tick = (time, ms) => {
      const dt = Math.min(0.05, ms / 1000);
      for (const s of [x, y, open]) s.step(dt);
      draw();
      if (open.target === 0 && open.value < 0.005 && !show) {
        open.snap(0);
        draw();
        gsap.ticker.remove(tick);
        running = false;
      }
    };
    const wake = () => {
      rx = glass.current.offsetWidth / 2;
      ry = glass.current.offsetHeight / 2;
      if (prefs.reduced) {
        for (const s of [x, y, open]) s.snap(s.target);
        draw();
      } else if (!running) {
        running = true;
        gsap.ticker.add(tick);
      }
    };
    const at = (px, py) => {
      // opening: it grows where you are, rather than sliding over from where it last was
      if (open.value < 0.02) {
        x.snap(px);
        y.snap(py);
      }
      x.target = px;
      y.target = py;
      open.target = 1;
      wake();
    };
    const middle = (n) => ({ x: n.offsetLeft + n.offsetWidth / 2, y: n.offsetTop + n.offsetHeight / 2, half: n.offsetWidth / 2 });
    const words = () => [...sheet.current.querySelectorAll('b')].map(middle);
    /** The cursor's place, drawn a little to the line and the changed word it's on. */
    const point = (e) => {
      const b = el.getBoundingClientRect();
      let px = e.clientX - b.left;
      let py = e.clientY - b.top;
      const near = (list) => list.reduce((a, c) => (Math.abs(c.y - py) < Math.abs(a.y - py) ? c : a));
      const line = near([...sheet.current.children].map(middle));
      const word = words().find((w) => Math.abs(w.y - line.y) < 4 && Math.abs(w.x - px) < w.half);
      if (word) px += (word.x - px) * PULL_X;
      py += (line.y - py) * PULL_Y;
      px = Math.max(glass.current.offsetWidth / 2 - 28, px); // not off the edge of the page
      at(px, py);
    };
    const close = () => {
      open.target = 0;
      html.classList.remove('loupe-on');
      wake();
    };
    const stopShow = () => {
      show?.kill();
      show = null;
    };

    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      stopShow();
      html.classList.add('loupe-on');
      point(e);
    };
    const onLeave = (e) => e.pointerType !== 'touch' && close();
    const onTap = (e) => {
      if (e.pointerType !== 'touch') return;
      stopShow();
      point(e);
      clearTimeout(tap);
      tap = setTimeout(close, TAP_MS);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerdown', onTap);

    // the pass by itself: over each changed word in turn, and gone
    const pass = () => {
      if (prefs.reduced || sessionStorage.getItem(SEEN) || open.target) return;
      if (el.getBoundingClientRect().bottom < 80) return;
      sessionStorage.setItem(SEEN, '1');
      const stops = words().map(({ x: sx, y: sy }) => ({ x: sx, y: sy }));
      if (!stops.length) return;
      const p = { ...stops[0] };
      at(p.x, p.y);
      show = gsap.timeline({ onUpdate: () => ((x.target = p.x), (y.target = p.y)), onComplete: () => ((show = null), close()) });
      show.to({}, { duration: 1.3 });
      for (const s of stops.slice(1)) show.to(p, { ...s, duration: 1.1, ease: 'power2.inOut' }).to({}, { duration: 1.3 });
    };
    const start = () => (tap = setTimeout(pass, 1900));
    if (sessionStorage.getItem('press-loaded')) start();
    else window.addEventListener('press:loaded', start, { once: true });

    return () => {
      stopShow();
      clearTimeout(tap);
      gsap.ticker.remove(tick);
      html.classList.remove('loupe-on');
      window.removeEventListener('press:loaded', start);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerdown', onTap);
    };
  }, []);

  return (
    <div ref={wrap} className="loupe-wrap">
      {children}
      <div ref={glass} className="loupe" aria-hidden="true">
        <div ref={sheet} className="loupe-sheet">
          {draft.map((line, i) => (
            <span className="loupe-line" key={i}>
              {line.map((w, k) => (
                <span key={k}>
                  {Array.isArray(w) ? <b>{w[0]}</b> : w}
                  {k < line.length - 1 && <span className="kh-space"> </span>}
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
