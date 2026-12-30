import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { prefs } from '../life/prefs';
import { onCue } from '../life/setting';

/**
 * The front page's headline, which shows what it says.
 *
 * It's text, and only ever text: the letters that move are the ones you read, each in a box of
 * its own from the first frame, so nothing swaps places with anything and nothing shifts. It
 * goes by one clock (src/life/setting.js), and until its turn it isn't on the paper, whatever
 * the cursor or a click is up to:
 *
 *   lead   the lines come up from behind their own baselines, reading "feels CLEVER"
 *   edit   a red pencil strikes CLEVER out, OBVIOUS takes its place and is underlined.
 *          (That's the point of the whole line. It's on the link's picture, too)
 *   gust   the opening's being played again: it blows away with everything else
 *
 * Once it's set, a word that's pointed at (or tapped) shows what it means, once a visit:
 *
 *   BUILDING   back to a pencil outline, and built up again from the ground
 *   SOFTWARE   back to code, and worked out letter by letter
 *   FEELS      gives a little, from wherever you touched it
 *   OBVIOUS    somebody tries another word there. No.
 *
 * To add one: a function in ACTS that starts a timeline and can undo itself. Reduced motion:
 * the line, underlined.
 */
const ACT_OF = { building: 'build', software: 'decode', feels: 'give', obvious: 'edit' };
/** What it might have felt like. (None may be wider than OBVIOUS: the box is OBVIOUS's.) */
const DRAFTS = ['clever', 'magic', 'fancy', 'smart', 'busy'];
const CODE = '{}[]<>/;=+*#&$01';

export default function FrontHeadline({ lines, className = '' }) {
  const ref = useRef(null);
  const [out, setOut] = useState(!prefs.reduced); // off the paper

  useEffect(() => {
    if (prefs.reduced) return;
    const el = ref.current;
    const one = (q) => el.querySelector(q);
    const words = Object.fromEntries([...el.querySelectorAll('[data-act]')].map((w) => [w.dataset.act, w]));
    const [rows, right, wrong, draft] = [[...el.querySelectorAll('.hl-row')], one('.hl-right'), one('.hl-wrong'), one('.hl-draft')];
    const [strike, line] = [one('.hl-strike path'), one('.hl-under path')];

    let state = 'waiting';
    let tl = null; // the way in, or out
    let nth = 0; // the draft that's being tried
    const busy = new Map(); // word → how to stop what it's doing

    /** Everything as it's printed, whatever was going on. */
    const settle = () => {
      tl?.kill();
      [...busy.values()].forEach((stop) => stop());
      el.classList.remove('is-coming');
      gsap.set([el, ...rows, right, wrong, strike, line], { clearProps: 'all' });
    };

    /** The red pencil. The draft's standing there: out with it, and in with the right one. */
    const correct = () =>
      gsap
        .timeline({ defaults: { immediateRender: false } })
        .fromTo(strike, { strokeDashoffset: 1.05 }, { strokeDashoffset: 0, duration: 0.32, ease: 'power2.inOut' })
        .to(wrong, { yPercent: 112, rotation: 4, duration: 0.4, ease: 'power2.in' }, '+=0.22')
        .fromTo(right, { yPercent: -112 }, { yPercent: 0, duration: 0.6, ease: 'back.out(1.2)' }, '-=0.1')
        .set([wrong, strike], { clearProps: 'all' })
        .fromTo(line, { strokeDashoffset: 1.05, opacity: 1 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.inOut' }, '-=0.3');

    const enter = () => {
      settle();
      state = 'coming';
      draft.textContent = DRAFTS[(nth = 0)];
      el.classList.add('is-coming');
      gsap.set(line, { opacity: 0 });
      gsap.set(right, { yPercent: -112 });
      gsap.set(wrong, { visibility: 'visible' });
      tl = gsap.timeline().fromTo(rows, { yPercent: 104 }, { yPercent: 0, duration: 0.95, ease: 'expo.out', stagger: 0.1, clearProps: 'transform' });
      setOut(false);
    };
    const edit = () => {
      if (state !== 'coming') return;
      state = 'editing';
      const go = () => {
        el.classList.remove('is-coming');
        tl = correct();
        tl.eventCallback('onComplete', () => (settle(), (state = 'set')));
      };
      // (somebody in a hurry can bring its turn up before the lines are home)
      if (tl.progress() < 1) tl.eventCallback('onComplete', go);
      else go();
    };
    const leave = () => {
      if (state === 'waiting') return;
      settle();
      state = 'waiting';
      tl = gsap.to(el, { x: -120, skewX: 9, opacity: 0, duration: 0.5, ease: 'power2.in', delay: 0.08, onComplete: () => setOut(true) });
    };

    // ── what the words do: → [a timeline, how to put it back] ────────────────
    const ACTS = {
      build(w) {
        const all = w.querySelectorAll('.hl-l');
        w.classList.add('is-drawn');
        const t = gsap
          .timeline()
          .fromTo(all, { '--up': '4%', '--line': 1 }, { '--up': '97%', duration: 0.66, ease: 'steps(8)', stagger: 0.08 }, 0.16)
          .to(all, { '--line': 0, duration: 0.3 }, '-=0.12');
        return [t, () => (w.classList.remove('is-drawn'), gsap.set(all, { clearProps: '--up,--line' }))];
      },
      decode(w) {
        const all = [...w.querySelectorAll('.hl-l')];
        const real = all.map((l) => l.textContent);
        const wide = all.map((l) => l.getBoundingClientRect().width);
        all.forEach((l, i) => (l.style.width = `${wide[i]}px`)); // (whatever's in it, the box stays)
        const at = { t: 0 };
        let beat = -1;
        const onUpdate = () => {
          const now = Math.floor(at.t * 22);
          if (now === beat) return;
          beat = now;
          const known = at.t * (all.length + 2.5) - 2.5; // it's all code for a moment first
          all.forEach((l, i) => (l.textContent = i < known ? real[i] : CODE[(beat * 7 + i * 5) % CODE.length]));
        };
        return [gsap.timeline().to(at, { t: 1, duration: 1, ease: 'none', onUpdate }), () => all.forEach((l, i) => ((l.textContent = real[i]), (l.style.width = '')))];
      },
      give(w, e) {
        const all = [...w.querySelectorAll('.hl-l')];
        const from = Math.max(0, all.indexOf(e.target.closest('.hl-l')));
        const t = gsap
          .timeline({ defaults: { stagger: { each: 0.05, from }, transformOrigin: '50% 92%' } })
          .to(all, { scaleY: 0.78, scaleX: 1.05, duration: 0.16, ease: 'power2.out' }, 0)
          .to(all, { scaleY: 1, scaleX: 1, duration: 0.8, ease: 'elastic.out(1, 0.42)' }, 0.16);
        return [t, () => gsap.set(all, { clearProps: 'all' })];
      },
      edit() {
        draft.textContent = DRAFTS[(nth = (nth + 1) % DRAFTS.length)];
        const t = gsap
          .timeline({ defaults: { immediateRender: false } })
          .to(line, { opacity: 0, duration: 0.15 })
          .to(right, { yPercent: -112, duration: 0.32, ease: 'power2.in' }, 0.05)
          .set(wrong, { visibility: 'visible' }, 0.05)
          .fromTo(wrong, { yPercent: 112 }, { yPercent: 0, duration: 0.45, ease: 'expo.out' }, 0.27)
          .add(correct(), '+=0.3');
        return [t, () => gsap.set([right, wrong, strike, line], { clearProps: 'all' })];
      },
    };
    const act = (w, e) => {
      const name = w.dataset.act;
      if (state !== 'set' || busy.has(name)) return;
      const [t, undo] = ACTS[name](w, e);
      const stop = () => (t.kill(), undo(), busy.delete(name));
      busy.set(name, stop);
      t.eventCallback('onComplete', stop);
    };
    // (a cursor on its way somewhere else isn't pointing at anything, and a finger's a tap, or it's scrolling)
    let rest = 0;
    const over = (e) => {
      clearTimeout(rest);
      const w = e.currentTarget;
      if (e.pointerType === 'mouse') rest = setTimeout(() => act(w, e), 90);
    };
    const off = () => clearTimeout(rest);
    const press = (e) => act(e.currentTarget, e);
    const HEARS = { pointerenter: over, pointerleave: off, click: press };
    for (const w of Object.values(words)) for (const [on, fn] of Object.entries(HEARS)) w.addEventListener(on, fn);
    const offs = [onCue('lead', enter, true), onCue('edit', edit, true), onCue('gust', leave, true)];
    return () => {
      off();
      offs.forEach((stop) => stop());
      for (const w of Object.values(words)) for (const [on, fn] of Object.entries(HEARS)) w.removeEventListener(on, fn);
      settle();
    };
  }, []);

  return (
    <h2 ref={ref} className={`headline ${className}${out ? ' is-waiting' : ''}`} aria-label={lines.join(' ')}>
      {lines.map((l) => (
        <span className="hl-line" key={l} aria-hidden="true">
          <span className="hl-row">
            {l.split(' ').map((w, i) => [i > 0 && ' ', <Word key={w} of={w} />])}
          </span>
        </span>
      ))}
    </h2>
  );
}

function Word({ of }) {
  const act = ACT_OF[of.toLowerCase()];
  const letters = [...of].map((c, i) => (
    <span className="hl-l" key={i}>
      {c}
    </span>
  ));
  if (act !== 'edit')
    return (
      <span className="hl-word" data-act={act}>
        {letters}
      </span>
    );
  return (
    <span className="hl-word" data-act={act}>
      <span className="hl-swap">
        <span className="hl-right">{letters}</span>
        <span className="hl-wrong">
          <span className="hl-draft">{DRAFTS[0]}</span>
          <svg className="hl-strike" viewBox="0 0 200 60" preserveAspectRatio="none">
            <path pathLength="1" d="M-3 35C52 27 138 29 203 15 150 33 84 37 18 49" />
          </svg>
        </span>
      </span>
      <svg className="hl-under" viewBox="0 0 200 16" preserveAspectRatio="none">
        <path pathLength="1" d="M2 7.5C58 3.6 138 2.6 198 5.2 150 6.6 96 8.4 58 12.6" />
      </svg>
    </span>
  );
}
