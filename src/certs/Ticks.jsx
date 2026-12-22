import { useEffect, useRef, useState } from 'react';
import { CERTIFICATES, ISSUERS, when } from '../data/certificates';
import { afterPrint } from '../life/idle';
import { prefs } from '../life/prefs';
import Hand from '../press/Hand';

/**
 * Certificates as a list being ticked off, set like Skills: a label per issuer
 * and a cell per certificate. A pen ticks the finished ones as you arrive.
 * Point at one and its cell rolls over to the date. Press an unfinished one
 * and the pen has a go at ticking it, then thinks better of it.
 */
const GROUPS = Object.entries(ISSUERS)
  .map(([key, { name }]) => ({ key, name, certs: CERTIFICATES.map((c, i) => ({ ...c, i })).filter((c) => c.issuer === key) }))
  .filter((g) => g.certs.length)
  .sort((a, b) => b.certs.length - a.certs.length);

export default function Ticks() {
  const root = useRef(null);
  const [on, setOn] = useState(prefs.reduced);
  const [tried, setTried] = useState(null);

  useEffect(() => {
    if (prefs.reduced) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setOn(true);
      },
      { rootMargin: '0px 0px -28% 0px' }
    );
    const stop = afterPrint(() => io.observe(root.current));
    return () => {
      stop();
      io.disconnect();
    };
  }, []);
  useEffect(() => {
    if (tried === null) return;
    const t = setTimeout(() => setTried(null), 2200);
    return () => clearTimeout(t);
  }, [tried]);

  let n = 0;
  return (
    <div ref={root} className={`ticks${on ? ' is-on' : ''}`}>
      {GROUPS.map((g) => (
        <div className="skill-cat" key={g.key}>
          <h3 className="skill-cat-label">{g.name}</h3>
          <ul className="ticks-list">
            {g.certs.map((c) => (
              <li key={c.name}>
                <button
                  type="button"
                  className={`tick${c.date ? ' is-done' : ''}${tried === c.i ? ' is-tried' : ''}`}
                  style={{ '--n': c.date ? n++ : 0, '--lean': `${((c.i * 37) % 13) - 6}deg` }}
                  title={c.name}
                  aria-label={`${c.name}, ${when(c)}`}
                  onClick={() => (c.date ? c.url && window.open(c.url, '_blank', 'noopener') : setTried(c.i))}
                >
                  <svg className="tick-box" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="3" y="6" width="15" height="15" rx="2" />
                    <path pathLength="1" d="M5.5 13.2c1.6 1.3 2.9 3 3.9 5C12 12.400 16 6.800 22.500 2.500" />
                  </svg>
                  <span className="tick-roll">
                    <span>{c.short}</span>
                    <span aria-hidden="true">{when(c)}</span>
                  </span>
                </button>
                {tried === c.i && (
                  <Hand className="tick-note" role="status">
                    not yet
                  </Hand>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
