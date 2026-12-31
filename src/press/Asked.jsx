import { useEffect, useRef } from 'react';
import { QUESTIONS } from '../data/lines';
import { useBideDays } from '../life/bide';
import { prefs } from '../life/prefs';
import { onSeen } from '../life/seen';

/**
 * A few of the questions that wouldn't leave me alone, and how each one was answered: the
 * question, a figure that shows how it works, and the answer in a sentence or two. The figure, the
 * question and the answer each go to the thing itself, and the space round them doesn't: that's
 * paper. (The words: QUESTIONS in src/data/lines.js.)
 *
 *   bide      a bus goes past the time they said, and stops at the one bide said. The marks on
 *             the road are minutes, and the red's how late it is
 *   pitwall   the tyres wear and the car slows, till somebody says stop: three sets, two stops
 *   dime      a text goes off, and the answer comes back
 *
 * A figure's finished drawing is what's there, always, and it makes sense standing still. Pointed
 * at, it runs, round and round, and it's never caught halfway: every moving part of it is one CSS
 * animation of the same length that starts and ends on the finished drawing (sections.css,
 * .fig), so when you leave it plays to the end and it's as it was. It also runs once by itself,
 * the first time it's seen. Reduced motion: the drawing.
 *
 * To add one: a line in QUESTIONS, a drawing in FIGS (360 by 150), and its keyframes.
 */
const TICKS = Array.from({ length: 11 }, (_, i) => 30 + i * 32); // minutes

const FIGS = {
  bide: (
    <>
      <path className="fig-line" d="M4 104H356" />
      <path className="fig-thin" d={TICKS.map((x) => `M${x} 104v5`).join('')} />
      {/* when each of them said it'd come */}
      <path className="fig-thin" d="M190 104V34M286 104V34" strokeDasharray="3 4" />
      <text x="190" y="25" textAnchor="middle">BC Transit said</text>
      <text x="292" y="25" textAnchor="middle" className="fig-red">bide said</text>
      {/* how late it is: drawn by the bus, from the moment it's late */}
      <clipPath id="fig-late"><path d="M190 110H286V130H190Z" /></clipPath>
      <g clipPath="url(#fig-late)"><path className="fig-drive fig-mark" d="M-200 119H286" /></g>
      <text x="238" y="140" textAnchor="middle" className="fig-red fig-told">3 minutes late</text>
      <g className="fig-drive">
        <g transform="translate(251 68)">
          <path className="fig-solid" d="M2 31V7Q2 2 7 2H58Q64 2 65 8L68 20V31Z" />
          <path className="fig-stripe" d="M3 23.5H68" />
          <path className="fig-thin" d="M8 7H18V16H8ZM22 7H32V16H22ZM36 7H46V16H36ZM51 7H59.5L62 16H51Z" />
          {[17, 53].map((x) => (
            <g key={x} transform={`translate(${x} 31)`}>
              <g className="fig-wheel"><circle className="fig-solid" r="5.2" /><path className="fig-thin" d="M-3 0H3M0 -3V3" /></g>
            </g>
          ))}
        </g>
      </g>
    </>
  ),
  pitwall: (
    <>
      <path className="fig-line" d="M22 8V108H356" />
      <text x="0" y="0" transform="translate(13 60) rotate(-90)" textAnchor="middle">speed</text>
      <text x="356" y="124" textAnchor="end">laps</text>
      <path className="fig-run fig-pace" pathLength="1" d="M28 20C72 22 108 40 128 72L133 98L139 20C184 22 216 40 236 72L241 98L247 20C284 22 318 34 346 58" />
      {[['a', 137], ['b', 245]].map(([k, x]) => (
        <text key={k} x={x + 9} y="92" className={`fig-pen fig-call-${k}`}>stop!</text>
      ))}
      {[['soft', 80], ['medium', 187], ['hard', 296]].map(([k, x]) => (
        <g key={k} className={`fig-set-${k}`}>
          <circle className="fig-solid" cx={x} cy="128" r="11" />
          <circle className={`fig-${k}`} cx={x} cy="128" r="7.4" />
          <circle className="fig-thin" cx={x} cy="128" r="3.6" />
        </g>
      ))}
    </>
  ),
  dime: (
    <>
      <g className="fig-sent">
        <path className="fig-ink" d="M216 12H336Q352 12 352 28V48H216Q200 48 200 32V28Q200 12 216 12Z" />
        <text x="276" y="36" textAnchor="middle" className="fig-say fig-paper">$16 sandwich</text>
      </g>
      <g className="fig-dots">
        <path className="fig-solid" d="M8 66H46Q62 66 62 82Q62 98 46 98H8Z" />
        {[22, 34, 46].map((x) => <circle key={x} className="fig-ink" cx={x} cy="82" r="2.6" />)}
      </g>
      <g className="fig-back">
        <path className="fig-solid" d="M8 66H196Q212 66 212 82V118Q212 134 196 134H24Q8 134 8 118Z" />
        <text x="24" y="94" className="fig-say">Filed it under food.</text>
        <text x="24" y="118" className="fig-say">$16, though? A crime.</text>
      </g>
    </>
  ),
};

export default function Asked() {
  const days = useBideDays();
  return (
    <section className="asked" aria-label="Some of the questions, and what they turned into">
      {QUESTIONS.map(([question, name, href, answer, more], i) => {
        const [before, after] = answer.replace('{days}', days).split(name);
        const [ask, on] = question.split('*');
        const go = { href, target: '_blank', rel: 'noopener noreferrer' };
        return (
          // (three ways to the same place: the question's the one a keyboard stops at)
          <Figure key={name} n={i} name={name} go={go}>
            <h3 className="asked-q">
              <a {...go}>
                {ask}
                {on && <><sup aria-hidden="true">*</sup>{on}</>}
              </a>
            </h3>
            <p className="asked-a">
              <a {...go} tabIndex={-1}>{before}<b>{name}</b>{after}</a>
              {more && <> <a {...go} href={more.href}><b>{more.name}</b>{more.says.replace(more.name, '')}</a></>}
            </p>
          </Figure>
        );
      })}
    </section>
  );
}

function Figure({ n, name, go, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (prefs.reduced) return;
    let here = false;
    let soon = 0;
    const run = () => el.classList.add('is-running');
    const on = (e) => {
      if (e.pointerType === 'touch') return;
      here = true;
      run();
    };
    const off = () => (here = false);
    // once round, and it's the finished drawing: the only place it's ever stopped
    const round = () => here || el.classList.remove('is-running');
    const HEARS = { pointerenter: on, pointerleave: off, focusin: run, animationiteration: round };
    for (const [type, fn] of Object.entries(HEARS)) el.addEventListener(type, fn);
    const unseen = onSeen(el, () => (soon = setTimeout(run, n * 320)), { part: 0.7 });
    return () => {
      for (const [type, fn] of Object.entries(HEARS)) el.removeEventListener(type, fn);
      unseen();
      clearTimeout(soon);
      el.classList.remove('is-running');
    };
  }, [n]);
  return (
    <article ref={ref} className="asked-one">
      <a {...go} className="asked-fig" tabIndex={-1} aria-hidden="true">
        <svg className={`fig fig--${name}`} viewBox="0 0 360 150">
          {FIGS[name]}
        </svg>
      </a>
      {children}
    </article>
  );
}
