import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { CERTIFICATES, ISSUERS, when } from '../data/certificates';
import { onLayout } from '../life/layout';
import { afterPrint } from '../life/idle';
import { prefs } from '../life/prefs';
import { clamp, damp } from '../life/spring';

/**
 * Certificates as seals: the engraved rosettes printed on banknotes and
 * diplomas, each drawn in one unbroken line. An issuer has its own family of
 * curves and ink, and each certificate its own member of it. A finished one
 * comes back round to where it began; an unfinished one stops partway, pen
 * still on the paper. Move over a seal and its line winds with your cursor.
 */
// lobes / turns share no factor, so the line only closes after every turn
const FAMILY = {
  google: { lobes: [47], turns: 12, mid: 0.6, deep: 0.36, wave: [5, 0.05] },
  crowdstrike: { lobes: [31, 43, 67, 79], turns: 14, mid: 0.64, deep: 0.33, wave: [3, 0.045] },
  bci: { lobes: [59], turns: 16, mid: 0.56, deep: 0.4, wave: [4, 0.06] },
  github: { lobes: [53], turns: 11, mid: 0.67, deep: 0.29, wave: [8, 0.05] },
};
const STOPS_AT = 0.37; // where an unfinished line leaves off: a look, not a score

const SEALS = CERTIFICATES.map((c, i) => {
  const f = FAMILY[c.issuer];
  const nth = CERTIFICATES.slice(0, i).filter((o) => o.issuer === c.issuer).length;
  return { ...f, lobes: f.lobes[nth % f.lobes.length], far: c.date ? 1 : STOPS_AT };
});

function draw(cv, s, part, wind) {
  const g = cv.getContext('2d');
  const W = cv.width;
  const k = W / cv.clientWidth;
  g.clearRect(0, 0, W, W);
  if (part <= 0) return;
  const R = W / 2 - 3 * k;
  const end = Math.PI * 2 * s.turns * part * s.far;
  const step = (Math.PI * 2) / Math.max(180, s.lobes * 2.2);
  let x = 0;
  let y = 0;
  g.beginPath();
  for (let a = 0; ; a = Math.min(end, a + step)) {
    const r = R * (s.mid + s.deep * (1 - s.wave[1] * 2) * Math.cos((a * s.lobes) / s.turns + wind * 3) + s.wave[1] * Math.cos(a * s.wave[0] - wind * 2));
    x = W / 2 + r * Math.sin(a + wind * 0.4);
    y = W / 2 - r * Math.cos(a + wind * 0.4);
    if (a === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
    if (a >= end) break;
  }
  g.strokeStyle = g.fillStyle = getComputedStyle(cv).color;
  g.lineWidth = (cv.clientWidth < 180 ? 0.7 : 0.85) * k;
  g.lineJoin = 'round';
  g.stroke();
  // the pen, while there's still line to draw
  if (part < 1 || s.far < 1) {
    g.beginPath();
    g.arc(x, y, 3 * k, 0, 7);
    g.fill();
  }
}

export default function Seals() {
  const root = useRef(null);
  useEffect(() => {
    const cvs = [...root.current.querySelectorAll('canvas')];
    const st = cvs.map(() => ({ part: prefs.reduced ? 1 : 0, wind: 0, aim: 0, over: false }));
    let started = prefs.reduced;
    let clock = 0;
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cvs.forEach((cv, i) => {
        const w = Math.round(cv.clientWidth * dpr);
        if (cv.width !== w) cv.width = cv.height = w;
        draw(cv, SEALS[i], st[i].part, st[i].wind);
      });
    };
    size();
    const off = onLayout(size);
    if (prefs.reduced) return off;

    const tick = (_, ms) => {
      if (!started || document.hidden) return;
      const dt = Math.min(0.05, ms / 1000);
      clock += dt;
      st.forEach((s, i) => {
        const p = clamp((clock - i * 0.16) / 2.4);
        const part = p * p * (3 - 2 * p);
        const wind = damp(s.wind, s.over ? s.aim : 0, s.over ? 7 : 2.2, dt);
        if (part === s.part && Math.abs(wind - s.wind) < 1e-4) return;
        s.part = part;
        s.wind = wind;
        draw(cvs[i], SEALS[i], part, wind);
      });
    };
    gsap.ticker.add(tick);
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        started = true;
      },
      { rootMargin: '0px 0px -25% 0px' }
    );
    const stop = afterPrint(() => io.observe(root.current));
    const undo = cvs.map((cv, i) => {
      const move = (e) => {
        const r = cv.getBoundingClientRect();
        st[i].over = true;
        st[i].aim = ((e.clientX - r.left) / r.width - 0.5) * 2.4 + ((e.clientY - r.top) / r.height - 0.5) * 1.2;
      };
      const leave = () => (st[i].over = false);
      cv.addEventListener('pointermove', move);
      cv.addEventListener('pointerleave', leave);
      return () => {
        cv.removeEventListener('pointermove', move);
        cv.removeEventListener('pointerleave', leave);
      };
    });
    return () => {
      off();
      stop();
      io.disconnect();
      gsap.ticker.remove(tick);
      undo.forEach((f) => f());
    };
  }, []);

  return (
    <ul ref={root} className="seals">
      {CERTIFICATES.map((c) => (
        <li key={c.name} className="seal" data-content>
          <canvas className={`ink-${ISSUERS[c.issuer].ink}`} aria-hidden="true" />
          <h3>{c.url ? <a href={c.url} target="_blank" rel="noopener noreferrer">{c.name}</a> : c.name}</h3>
          <p>
            {ISSUERS[c.issuer].name}, {when(c)}
          </p>
        </li>
      ))}
    </ul>
  );
}
