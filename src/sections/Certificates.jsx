import { useEffect, useRef, useState } from 'react';
import KineticHeadline from '../press/KineticHeadline';
import Board from '../certs/Board';
import Thumb from '../certs/Thumb';
import { equationOf, write } from '../certs/equations';
import { CERTIFICATES, GROUPS, when } from '../data/certificates';
import { prefs } from '../life/prefs';

/**
 * Certificates and awards, each drawn by an equation of its own. Subjects sit
 * together, and a subject gets one kind of maths. Point at one (or tab to it,
 * or tap it) and the big drawing turns into it, with its equation; click it and
 * the certificate itself opens: the issuer's own page if there is one, a
 * picture of it over the page if not.
 */
const src = (c) => `/certificates/${c.image}.webp`;

function Equation({ cert, holder }) {
  const e = equationOf(cert);
  // the red number is written by the board as it changes; this is where it starts
  const html = e.tex.replaceAll('<mn class="live"></mn>', `<mn class="live">${write(e, e.p)}</mn>`);
  return (
    <div
      ref={holder}
      className="cert-eq"
      dangerouslySetInnerHTML={{ __html: `<math display="block" xmlns="http://www.w3.org/1998/Math/MathML">${html}</math>` }}
    />
  );
}

export default function Certificates() {
  const [on, setOn] = useState(CERTIFICATES[0]);
  const [open, setOpen] = useState(null); // the one whose picture is up
  const eqRef = useRef(null);
  const dialog = useRef(null);
  const wait = useRef(0);
  const finger = useRef(false);
  const e = equationOf(on);

  useEffect(() => () => clearTimeout(wait.current), []);
  useEffect(() => {
    if (!open) return;
    dialog.current.showModal();
    window.__lenis?.stop();
    return () => window.__lenis?.start();
  }, [open]);

  // passing over one on the way to somewhere else doesn't count as pointing at it
  const point = (c) => {
    clearTimeout(wait.current);
    wait.current = setTimeout(() => setOn(c), 90);
  };
  const pick = (ev, c) => {
    clearTimeout(wait.current);
    // the first tap shows it, the second opens it
    if (finger.current && c !== on) {
      ev.preventDefault();
      setOn(c);
      return;
    }
    setOn(c);
    if (c.image) {
      ev.preventDefault();
      setOpen(c);
    }
  };

  return (
    <section className="certs" aria-label="Certificates and awards" data-ground="paper" data-section="certificates">
      <div className="press-container">
        <header className="certs-head" data-depart="lift">
          <span className="kicker">Certificates and awards</span>
          <KineticHeadline as="h2" font="impact" className="skills-headline">
            Each one has an equation
          </KineticHeadline>
          <p className="certs-deck">
            Every pattern here is drawn live from the maths beside it. Same subject, same kind of maths. Point at one to see how it works, click it to see the certificate.
          </p>
        </header>

        <div className="certs-body" data-content data-mask>
          <div className="certs-stage">
            <Board cert={on} eqRef={eqRef} />
            <div className="cert-card" key={on.name}>
              <h3>{on.name}</h3>
              <p className="cert-by">
                {on.award && <b>Award</b>}
                {on.issuer}, {when(on)}
                {on.url && (
                  <a href={on.url} target="_blank" rel="noopener noreferrer">
                    See the certificate <span aria-hidden="true">↗</span>
                  </a>
                )}
                {on.image && (
                  <button type="button" onClick={() => setOpen(on)} aria-haspopup="dialog">
                    See the certificate
                  </button>
                )}
              </p>
              <Equation cert={on} holder={eqRef} />
              <p className="cert-fact">
                <strong>{e.title}.</strong> {e.fact}
              </p>
            </div>
          </div>

          <div className="certs-groups">
            {GROUPS.map((group) => (
              <section key={group.key} className="cert-group">
                <h3>
                  {group.name} <span>{group.maths}</span>
                </h3>
                <ul>
                  {CERTIFICATES.filter((c) => c.group === group.key).map((c, i) => {
                    const Tag = c.url ? 'a' : 'button';
                    const to = c.url ? { href: c.url, target: '_blank', rel: 'noopener noreferrer' } : { type: 'button', 'aria-haspopup': c.image ? 'dialog' : undefined };
                    return (
                      <li key={c.name}>
                        <Tag
                          {...to}
                          className={`cert${c === on ? ' is-on' : ''}`}
                          onPointerDown={(ev) => (finger.current = ev.pointerType === 'touch')}
                          onPointerEnter={(ev) => ev.pointerType === 'mouse' && point(c)}
                          onPointerLeave={() => clearTimeout(wait.current)}
                          onFocus={(ev) => ev.target.matches(':focus-visible') && setOn(c)}
                          onClick={(ev) => pick(ev, c)}
                        >
                          <Thumb cert={c} nth={i} />
                          <span className="cert-name">{c.short}</span>
                          {c.award && <span className="cert-mark">Award</span>}
                          {!c.date && <span className="cert-mark is-doing">In progress</span>}
                        </Tag>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>

      <dialog
        ref={dialog}
        className={`resume-window cert-window${prefs.reduced ? ' is-still' : ''}`}
        aria-label={open ? `${open.name}, the certificate` : undefined}
        onClose={() => setOpen(null)}
        onClick={(ev) => ev.target === dialog.current && dialog.current.close()}
      >
        {open && (
          <div className="resume-window-paper">
            <header className="resume-window-bar">
              <p className="cert-window-name">{open.name}</p>
              <div className="resume-window-actions">
                <button type="button" className="resume-window-close" onClick={() => dialog.current.close()} data-pen="rocket">
                  Close <span aria-hidden="true">×</span>
                </button>
              </div>
            </header>
            <div className="cert-window-page" data-lenis-prevent>
              <img src={src(open)} alt={`${open.name}, awarded to Tejal Goyal by ${open.issuer}, ${when(open)}`} width="1600" />
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
