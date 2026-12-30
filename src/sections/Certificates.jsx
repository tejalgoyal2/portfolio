import { useEffect, useRef, useState } from 'react';
import KineticHeadline from '../press/KineticHeadline';
import Board from '../certs/Board';
import Row from '../certs/Row';
import Thumb from '../certs/Thumb';
import { equationOf, write } from '../certs/equations';
import { CERTIFICATES, GROUPS, when } from '../data/certificates';
import { prefs } from '../life/prefs';
import How from '../certs/How';

/**
 * FOR WHOEVER WORKS ON CERTIFICATES NEXT
 *
 * What it is: every certificate and award, each drawn by an equation of its own, live, from
 * nothing but the equation. The idea is 3Blue1Brown's; the drawing is ours (no Manim in here).
 * To add one: an entry in src/data/certificates.js, under its subject. It has a picture from
 * that moment. For a better one, read the top of src/certs/equations.js, which says what
 * makes a good one, and look in src/certs/spare.js, where there are some waiting.
 * Where things are: Board.jsx is the big drawing, Thumb.jsx a small one, Row.jsx a subject,
 * curves.js the math, paint.js puts it on a canvas.
 * Rules: every curve is worked out here, never a stored picture. It has to be plain to anybody
 * that these are graphs, so keep a few that everybody knows, and leave the question
 * about them (How.jsx) right after the sentence: on the far side of the page nobody ever saw
 * it, and as a red button it shouted. A line of red text with an eye by it. The facts are short, checked and
 * linked. All of it fits one screen on a desktop.
 *
 * Certificates and awards, each drawn by an equation of its own. Each subject
 * is a row that scrolls sideways, so the section stays about a screen tall
 * however many there are. Rest on a pattern (or click it, or tab to it) and the
 * big drawing turns into it, with its equation. Its name opens the certificate:
 * the issuer's own page if there is one, a picture of it over the page if not.
 */
const HOLD = 420; // how long to rest on one before it counts (certificates.css fills a line for as long)
const src = (c) => `/certificates/${c.image}.webp`;

/** What was won, and a way to see it. */
const Award = ({ cert, onOpen }) => (
  <button type="button" className="cert-mark" onClick={() => onOpen(cert)} aria-haspopup="dialog" aria-label={`Award: ${cert.short}. See the certificate`}>
    Award
  </button>
);

function Card({ cert, holder, going, onOpen }) {
  const e = equationOf(cert);
  // the red number is written by the board as it changes; this is where it starts
  const html = e.tex.replaceAll('<mn class="live"></mn>', `<mn class="live">${write(e, e.p)}</mn>`);
  return (
    <div className={`cert-card${going ? ' is-going' : ''}`} aria-hidden={going || undefined} inert={going}>
      <h3>{cert.name}</h3>
      <p className="cert-by">
        {cert.award && <Award cert={cert} onOpen={onOpen} />}
        {cert.issuer}, {when(cert)}
        {cert.url && (
          <a href={cert.url} target="_blank" rel="noopener noreferrer">
            See the certificate <span aria-hidden="true">↗</span>
          </a>
        )}
        {cert.image && (
          <button type="button" onClick={() => onOpen(cert)} aria-haspopup="dialog">
            See the certificate
          </button>
        )}
      </p>
      <div
        ref={holder}
        className="cert-eq"
        dangerouslySetInnerHTML={{ __html: `<math display="block" xmlns="http://www.w3.org/1998/Math/MathML">${html}</math>` }}
      />
      <p className="cert-fact">
        <strong>{e.title}.</strong> {e.fact}
        {e.more && (
          <>
            {' '}
            <a href={e.more[1]} target="_blank" rel="noopener noreferrer">
              More at {e.more[0]} <span aria-hidden="true">↗</span>
            </a>
          </>
        )}
      </p>
    </div>
  );
}

function Name({ cert, onOpen }) {
  if (cert.url)
    return (
      <a className="cert-name" href={cert.url} target="_blank" rel="noopener noreferrer">
        {cert.short}
      </a>
    );
  if (cert.image)
    return (
      <button type="button" className="cert-name" onClick={() => onOpen(cert)} aria-haspopup="dialog">
        {cert.short}
      </button>
    );
  return <span className="cert-name">{cert.short}</span>;
}

export default function Certificates() {
  const [[on, was], setBoth] = useState([CERTIFICATES[0], null]); // the one up, and the one fading out
  const [held, setHeld] = useState(null); // the one the cursor's resting on
  const [open, setOpen] = useState(null); // the one whose picture is up
  const eqRef = useRef(null);
  const dialog = useRef(null);
  const root = useRef(null);
  const wait = useRef(0);

  useEffect(() => () => clearTimeout(wait.current), []);
  // two dozen drawings, each a layer the browser sorts in every frame: only while they could be seen
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => root.current?.classList.toggle('is-away', !e.isIntersecting), { rootMargin: '25% 0px' });
    io.observe(root.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!open) return;
    dialog.current.showModal();
    window.__lenis?.stop();
    return () => window.__lenis?.start();
  }, [open]);

  const drop = () => {
    clearTimeout(wait.current);
    setHeld(null);
  };
  const pick = (c) => {
    drop();
    setBoth(([now, before]) => (c === now ? [now, before] : [c, now]));
  };
  // passing over one on the way to another doesn't count: rest on it
  const rest = (c) => {
    drop();
    if (c === on) return;
    setHeld(c);
    wait.current = setTimeout(() => pick(c), HOLD);
  };

  return (
    <section ref={root} className="certs" aria-label="Certificates and awards" data-ground="paper" data-section="certificates">
      <div className="press-container">
        <header className="certs-head" data-depart="lift">
          <span className="kicker">Certificates and awards</span>
          <KineticHeadline as="h2" font="impact" className="skills-headline" play="check">
            Proof I did the homework
          </KineticHeadline>
          <div className="certs-sub">
            <p className="certs-deck">
              Every certificate gets an equation of its own, and the page draws it while you watch. Rest on one to see
              the math.
            </p>
            <How />
          </div>
        </header>

        <div className="certs-body" data-mask>
          <div className="certs-stage">
            <Board cert={on} eqRef={eqRef} />
            <div className="cert-cards">
              {was && <Card key={was.name} cert={was} going />}
              <Card key={on.name} cert={on} holder={eqRef} onOpen={setOpen} />
            </div>
          </div>

          <div className="certs-rows">
            {GROUPS.map((group) => (
              <Row key={group.key} name={group.name} maths={group.maths}>
                {CERTIFICATES.filter((c) => c.group === group.key).map((c, i) => (
                  <li key={c.name} className={`cert${c === on ? ' is-on' : ''}${c === held ? ' is-held' : ''}`}>
                    <button
                      type="button"
                      className="cert-pattern"
                      aria-label={`Show the equation for ${c.short}`}
                      aria-pressed={c === on}
                      onPointerEnter={(ev) => ev.pointerType === 'mouse' && !ev.buttons && rest(c)}
                      onPointerLeave={drop}
                      onPointerDown={drop}
                      onFocus={(ev) => ev.target.matches(':focus-visible') && pick(c)}
                      onClick={() => pick(c)}
                    >
                      <Thumb cert={c} nth={i} />
                    </button>
                    <Name cert={c} onOpen={setOpen} />
                    {c.award && <Award cert={c} onOpen={setOpen} />}
                  </li>
                ))}
              </Row>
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
