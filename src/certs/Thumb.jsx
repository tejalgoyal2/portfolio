import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { equationOf } from './equations';
import { fit, paint, shades } from './paint';
import { onLayout } from '../life/layout';
import { afterPrint } from '../life/idle';
import { prefs } from '../life/prefs';
import { clamp } from '../life/spring';

/** A certificate's pattern, small. It draws itself once, when you reach it, then holds still. */
export default function Thumb({ cert, nth }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    const g = cv.getContext('2d');
    const e = equationOf(cert);
    const colours = shades(cert.hue);
    let pts = null;
    let done = prefs.reduced ? 1 : 0;
    let clock = -nth * 0.09;
    const opts = () => ({ k: cv.width / cv.clientWidth, width: 0.55 });
    const size = () => {
      if (!fit(cv) || !pts) return;
      paint(g, pts, colours, { ...opts(), to: done });
    };
    const tick = (_, ms) => {
      clock += Math.min(0.05, ms / 1000);
      const was = done;
      const u = clamp(clock / 1.3);
      done = u * u * (3 - 2 * u);
      paint(g, pts, colours, { ...opts(), from: was, to: done });
      if (u === 1) gsap.ticker.remove(tick);
    };
    const start = () => {
      pts = e.make(e.p);
      pts.dots = pts.brk[1] === 1 && pts.n > 200;
      fit(cv);
      if (prefs.reduced) paint(g, pts, colours, opts());
      else gsap.ticker.add(tick);
    };
    const io = new IntersectionObserver(
      ([x]) => {
        if (!x.isIntersecting) return;
        io.disconnect();
        start();
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    const stop = afterPrint(() => io.observe(cv));
    const off = onLayout(size);
    return () => {
      stop();
      off();
      io.disconnect();
      gsap.ticker.remove(tick);
    };
  }, [cert, nth]);
  return <canvas ref={ref} aria-hidden="true" />;
}
