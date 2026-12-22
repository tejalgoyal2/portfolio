import { useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { CERTIFICATES, ISSUERS, when } from '../data/certificates';
import { onLayout } from '../life/layout';
import { afterPrint } from '../life/idle';
import { prefs } from '../life/prefs';

/**
 * Certificates as one sentence that's still being written. Each phrase says
 * what a certificate taught me, in plain words; each new certificate makes the
 * sentence longer, and it never gets a full stop, because I'm not done.
 *
 * It writes itself the first time you reach it. Point at a phrase (or tab to
 * it, or tap it) and the lines under it part, the way a printer slides lead
 * between lines of type, to show the certificate behind it. The lines only
 * ever move by transform, so the text never re-wraps under your cursor.
 */
const PACE = 0.045; // seconds a word

/** The sentence as words, each knowing which certificate (if any) it belongs to. */
function compose(certs) {
  const out = [];
  const say = (text, cert = null) => text.split(' ').forEach((w) => out.push({ w, cert, tail: '' }));
  const list = (some) =>
    some.forEach((c, i) => {
      if (i && i === some.length - 1) say('and');
      say(c.learned, certs.indexOf(c));
      if (i < some.length - 2) out[out.length - 1].tail = ',';
    });
  const done = certs.filter((c) => c.date);
  const doing = certs.filter((c) => !c.date);
  say('So far I’ve learned');
  list(done);
  if (doing.length) {
    out[out.length - 1].tail = ',';
    say('and right now I’m on');
    list(doing);
  }
  out[out.length - 1].tail = ',';
  return out;
}

export default function Sentence() {
  const words = useMemo(() => compose(CERTIFICATES), []);
  const root = useRef(null);
  const els = useRef([]);
  const caret = useRef(null);
  const fact = useRef(null);
  const lines = useRef({ of: [], at: [] });
  const closing = useRef(0);
  const written = useRef(prefs.reduced ? words.length : 0);
  const [open, setOpen] = useState(null);

  // which line each word sits on (offsets ignore transforms, so a parted line still measures true)
  useEffect(() => {
    const measure = () => {
      const tops = [];
      lines.current.of = els.current.map((el) => {
        if (!tops.length || el.offsetTop - tops[tops.length - 1] > 8) tops.push(el.offsetTop);
        return tops.length - 1;
      });
      lines.current.at = tops;
      // the underline runs on over the space to the next word, but never past the end of a line
      const gaps = els.current.map((el, i) => {
        const next = els.current[i + 1];
        return next && lines.current.of[i + 1] === lines.current.of[i] ? next.offsetLeft - el.offsetLeft - el.offsetWidth : 0;
      });
      els.current.forEach((el, i) => el.style.setProperty('--sp', `${gaps[i]}px`));
      putCaret();
    };
    const putCaret = () => {
      const el = els.current[Math.max(0, written.current - 1)];
      if (!el) return;
      const x = written.current ? el.offsetLeft + el.offsetWidth : el.offsetLeft;
      caret.current.style.left = `${x}px`;
      caret.current.style.top = `${el.offsetTop + el.offsetHeight * 0.13}px`;
      caret.current.style.height = `${el.offsetHeight * 0.74}px`;
    };
    measure();
    const off = onLayout(measure);
    if (prefs.reduced) return off;

    let t = 0;
    const write = (_, ms) => {
      t += Math.min(0.1, ms / 1000);
      const n = Math.min(words.length, Math.floor(t / PACE));
      if (n === written.current) return;
      for (let i = written.current; i < n; i++) els.current[i].classList.add('is-in');
      written.current = n;
      putCaret();
      if (n === words.length) {
        gsap.ticker.remove(write);
        root.current.classList.add('is-written');
      }
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        gsap.ticker.add(write);
      },
      { rootMargin: '0px 0px -30% 0px' }
    );
    const stop = afterPrint(() => io.observe(root.current));
    return () => {
      off();
      stop();
      io.disconnect();
      gsap.ticker.remove(write);
    };
  }, [words]);

  // part the lines below the phrase, and lay its certificate in the gap
  useEffect(() => {
    const { of, at } = lines.current;
    const mine = open === null ? [] : words.flatMap((w, i) => (w.cert === open ? [i] : []));
    const last = mine.length ? of[mine[mine.length - 1]] : Infinity;
    els.current.forEach((el, i) => el.classList.toggle('is-down', of[i] > last));
    caret.current.classList.toggle('is-down', at.length - 1 > last);
    if (!mine.length) return;
    const first = els.current[mine.find((i) => of[i] === last)];
    const f = fact.current;
    f.style.top = `${first.offsetTop + first.offsetHeight}px`;
    f.style.left = `${Math.max(0, Math.min(first.offsetLeft, root.current.clientWidth - f.offsetWidth))}px`;
  }, [open, words]);

  const show = (i) => {
    clearTimeout(closing.current);
    setOpen(i);
  };
  // a moment's grace, so crossing the gap between two lines doesn't snap it shut
  const hide = () => {
    clearTimeout(closing.current);
    closing.current = setTimeout(() => setOpen(null), 160);
  };
  useEffect(() => () => clearTimeout(closing.current), []);

  // words of one certificate are kept together as one thing to point at
  const runs = [];
  words.forEach((w, i) => {
    const run = runs[runs.length - 1];
    if (run && run.cert === w.cert) run.items.push([w, i]);
    else runs.push({ cert: w.cert, items: [[w, i]] });
  });
  const c = open === null ? null : CERTIFICATES[open];

  return (
    <div className={`cs${open === null ? '' : ' is-parted'}`}>
      <p ref={root} className={`cs-text${prefs.reduced ? ' is-written' : ''}`}>
        {runs.map((run, r) => {
          const inner = run.items.map(([w, i], k) => (
            <span key={i}>
              <span
                ref={(el) => (els.current[i] = el)}
                className={`cs-w${prefs.reduced ? ' is-in' : ''}${run.cert !== null && k < run.items.length - 1 ? ' is-joined' : ''}${w.tail ? ' has-tail' : ''}`}
              >
                {w.w}
                {w.tail && <span className="cs-tail">{w.tail}</span>}
              </span>{' '}
            </span>
          ));
          if (run.cert === null) return <span key={r}>{inner}</span>;
          const cert = CERTIFICATES[run.cert];
          return (
            <span
              key={r}
              role="button"
              tabIndex={0}
              data-content
              className={`cs-phrase${cert.date ? '' : ' is-doing'}${open === run.cert ? ' is-open' : ''}`}
              aria-expanded={open === run.cert}
              onPointerEnter={(e) => e.pointerType !== 'touch' && show(run.cert)}
              onPointerLeave={(e) => e.pointerType !== 'touch' && hide()}
              onFocus={(e) => e.target.matches(':focus-visible') && show(run.cert)}
              onBlur={hide}
              onClick={() => show(run.cert)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setOpen(null);
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                setOpen((o) => (o === run.cert ? null : run.cert));
              }}
            >
              {inner}
            </span>
          );
        })}
        <span ref={caret} className="cs-caret" aria-hidden="true" />
      </p>
      <p ref={fact} className="cs-fact" aria-live="polite" data-content onPointerEnter={() => clearTimeout(closing.current)} onPointerLeave={hide}>
        {c && (
          <span key={open} className="cs-fact-in">
            <strong>{c.name}</strong>{' '}
            <span>
              {ISSUERS[c.issuer].name}, {when(c)}
              {c.url && (
                <>
                  {' '}
                  <a href={c.url} target="_blank" rel="noopener noreferrer">
                    Verify
                  </a>
                </>
              )}
            </span>
          </span>
        )}
      </p>
      <p className="cs-foot">No full stop. I&rsquo;m not done.</p>
    </div>
  );
}
