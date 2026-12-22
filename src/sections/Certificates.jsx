import { useEffect, useRef, useState } from 'react';
import { CERTIFICATES, ISSUERS } from '../data/certificates';
import KineticHeadline from '../press/KineticHeadline';

/**
 * Certificates — a crossword in three dimensions. Every certificate is a word
 * in solid blocks, built onto the ones before it, so the thing grows each time
 * one is finished; the see-through words are still in progress. The sculpture
 * (src/certs/stage.js, fetched as you get near) builds itself as you scroll
 * to it, turns when you drag it, and hands you a word when you pick one.
 *
 * Beside it is the same thing as a plain list, for anyone who only wants to
 * know what and when. It's also how a keyboard picks a word, and all there is
 * if the browser can't draw the blocks.
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (d) => (d ? `${MONTHS[+d.slice(5) - 1]} ${d.slice(0, 4)}` : 'In progress');

export default function Certificates() {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const api = useRef(null);
  const [picked, setPicked] = useState(null);
  const [pointed, setPointed] = useState(null);
  const [ready, setReady] = useState(false);
  const [calm] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    let gone = false;
    const near = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        const { startCertStage } = await import('../certs/stage');
        if (gone) return;
        const made = await startCertStage({
          canvas: canvasRef.current,
          stage: stageRef.current,
          certs: CERTIFICATES.map((c) => ({ word: c.word, solid: !!c.date, ...ISSUERS[c.issuer] })),
          onSelect: setPicked,
          onHover: setPointed,
        });
        if (gone) return made?.stop();
        api.current = made;
        setReady(!!made);
      },
      { rootMargin: '700px 0px' }
    );
    near.observe(stageRef.current);
    return () => {
      gone = true;
      near.disconnect();
      api.current?.stop();
      api.current = null;
    };
  }, []);

  const pick = (i) => (api.current ? api.current.select(i) : setPicked((p) => (p === i ? null : i)));
  const shown = picked === null ? null : CERTIFICATES[picked];

  return (
    <section className="certs" aria-label="Certificates" data-ground="paper" data-section="certificates">
      <div className="press-container certs-grid">
        <div className="certs-side">
          <header className="certs-head" data-depart="lift">
            <span className="kicker">Certificates</span>
            <KineticHeadline as="h2" font="impact" className="certs-headline">
              One word at a time
            </KineticHeadline>
            <p className="certs-deck">
              Every word is a certificate. When I finish one, it gets built onto the rest. The see-through ones I&rsquo;m
              still working on.
            </p>
          </header>

          <ol className="certs-list">
            {CERTIFICATES.map((c, i) => (
              <li key={c.word}>
                <button
                  type="button"
                  className={`cert${pointed === i ? ' is-pointed' : ''}${c.date ? '' : ' is-open'}`}
                  style={{ '--cert': ISSUERS[c.issuer].color }}
                  aria-pressed={picked === i}
                  onClick={() => pick(i)}
                  onPointerEnter={(e) => e.pointerType !== 'touch' && api.current?.point(i)}
                  onPointerLeave={() => api.current?.point(null)}
                >
                  <span className="cert-chip" aria-hidden="true" />
                  <span className="cert-name">{c.name}</span>
                  <span className="cert-meta">
                    {ISSUERS[c.issuer].name}, {when(c.date)}
                  </span>
                </button>
                {c.url && (
                  <a className="cert-proof" href={c.url} target="_blank" rel="noopener noreferrer">
                    Verify
                  </a>
                )}
              </li>
            ))}
          </ol>
        </div>

        <div ref={stageRef} className={`certs-stage${picked === null ? '' : ' is-picked'}`} data-content data-mask>
          <canvas ref={canvasRef} className="certs-canvas" aria-hidden="true" />
          <div className="certs-foot">
            <p className="certs-clue" aria-live="polite" key={picked ?? 'none'}>
              {shown ? (
                <>
                  {shown.clue} <span className="certs-count">({shown.word.length})</span>
                </>
              ) : (
                ready && <span className="certs-hint">Drag to look around it. Pick a word to pull it out.</span>
              )}
            </p>
            {ready && !calm && (
              <button type="button" className="certs-knock" onClick={() => api.current?.knock()}>
                Knock it over
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
