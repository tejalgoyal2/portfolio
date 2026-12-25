import { useEffect, useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import EngravedHeadline from '../press/EngravedHeadline';
import Nameplate from '../press/Nameplate';
import Thinking from '../press/Thinking';
import { DECK, HEADLINE } from '../data/lines';
import { prefs } from '../life/prefs';
import { SETTING, cue } from '../life/setting';
import { perform } from '../opening';

/**
 * The opening — a clean editorial nameplate over a two-column lead: the story
 * on the left, and on the right an empty slot the cube lives in (the WebGL
 * stage reads its box via data-cube-home).
 *
 * It also runs the clock the front page sets itself by (src/life/setting.js):
 * the name first, then its rules and the running head, the headline, the
 * paragraph, the cube, and last the line at the foot. On a first visit the
 * loader says when the name will be home (`press:open`); after that the name is
 * inked in where it stands, and the rest follows a little quicker.
 */
export default function Hero() {
  const rootRef = useRef(null);
  const again = useRef(null); // the opening act, while it's back for another go

  // click the name for the opening again (a click, a key or a scroll ends it)
  const encore = async (e) => {
    if (prefs.reduced || again.current) return;
    const plate = e.currentTarget;
    const from = window.scrollY;
    const enough = () => again.current?.skip?.();
    const away = () => Math.abs(window.scrollY - from) > 6 && enough();
    const over = () => {
      window.removeEventListener('scroll', away);
      window.removeEventListener('keydown', enough);
      window.removeEventListener('pointerdown', enough);
      plate.classList.remove('is-cutting');
      again.current = null;
    };
    plate.classList.add('is-cutting');
    again.current = {}; // taken, until there's somebody to stop
    const act = await perform({ home: [...plate.querySelectorAll('.np-sort')], headroom: 48, patience: 6000, onEnd: over });
    if (!act) return over();
    again.current = act;
    window.addEventListener('scroll', away, { passive: true });
    window.addEventListener('keydown', enough);
    window.addEventListener('pointerdown', enough);
  };
  useEffect(() => () => again.current?.stop?.(), []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const seen = sessionStorage.getItem('press-loaded') === '1';
    const all = Object.keys(SETTING);
    let tl = null;

    const ctx = gsap.context(() => {});
    const [plate, rules, kick, deck, foot] = ['.mast-plate', '.mast-rule', '.mast-kickrow', '.mast-deck', '.mast-cue'].map((s) => [...root.querySelectorAll(s)]);
    const head = [document.querySelector('.running-head')].filter(Boolean);

    /** Everything where it belongs, at once. */
    const show = () => {
      gsap.set(foot, { opacity: 1 });
      all.forEach(cue);
      window.dispatchEvent(new Event('press:loaded'));
    };
    /** Off the paper until its turn. (Under the loader's sheet they've been there since the first paint.) */
    const clear = () => {
      gsap.set([...head, ...kick, ...deck], { opacity: 0 });
      gsap.set(rules, { scaleX: 0 });
    };
    const set = ({ home = 0, pace = 1, now = false }) => {
      if (now || prefs.reduced) return ctx.add(show);
      ctx.add(() => {
        clear();
        const at = (name) => Math.max(0, home + SETTING[name]);
        const soft = { duration: 0.8, ease: 'power2.out' };
        tl = gsap
          .timeline({ onComplete: () => window.dispatchEvent(new Event('press:loaded')) })
          .to(rules, { scaleX: 1, duration: 1, ease: 'expo.out', stagger: 0.09, clearProps: 'transform' }, at('rules'))
          .fromTo([...head, ...kick], { opacity: 0, y: -8 }, { opacity: 1, y: 0, ...soft, clearProps: 'opacity,transform' }, at('head'))
          .fromTo(deck, { opacity: 0, y: 14 }, { opacity: 1, y: 0, ...soft, clearProps: 'opacity,transform' }, at('deck'))
          .to(foot, { opacity: 1, ...soft }, at('foot'));
        for (const name of all) tl.call(cue, [name], at(name));
        tl.timeScale(pace);
      });
    };
    // somebody's already on their way down the page: don't make them wait for it
    const hurry = () => tl?.timeScale(3);
    window.addEventListener('wheel', hurry, { passive: true });
    window.addEventListener('keydown', hurry);
    const open = (e) => set(e.detail);
    if (seen) {
      // inked in from the left (and then the mask comes off: nothing may clip the
      // letters when they lift out of the line on the way down the page)
      if (!prefs.reduced)
        ctx.add(() =>
          gsap.fromTo(
            plate,
            { clipPath: 'inset(-20% 100% -20% -2%)' },
            { clipPath: 'inset(-20% -2% -20% -2%)', duration: 0.8, ease: 'power2.inOut', delay: 0.1, clearProps: 'clipPath' }
          )
        );
      set({ home: 1, pace: 1.2 });
    } else window.addEventListener('press:open', open, { once: true });

    return () => {
      window.removeEventListener('press:open', open);
      window.removeEventListener('wheel', hurry);
      window.removeEventListener('keydown', hurry);
      ctx.revert();
    };
  }, []);

  return (
    <section ref={rootRef} className="hero" aria-label="Intro" data-ground="paper" data-section="hero">
      <div className="press-container">
        {/* nameplate */}
        <div className="mast-band">
          <div className="mast-rule mast-rule--thick" aria-hidden="true" />
          <div className="mast-kickrow">
            <span className="mast-kicker">Software and AI Engineer</span>
            <span className="mast-kicker mast-meta">
              <Thinking />
            </span>
          </div>
          <div className="mast-rule" aria-hidden="true" />

          <h1 className="mast-plate" aria-label="Tejal Goyal" onClick={encore}>
            <Nameplate text="TEJAL GOYAL" />
          </h1>

          <div className="mast-rule mast-rule--thick" aria-hidden="true" />
        </div>

        {/* lead */}
        <div className="mast-lead">
          <div className="mast-copy">
            <EngravedHeadline lines={HEADLINE} className="mast-headline" />
            <p className="mast-deck">{DECK}</p>
          </div>

          {/* the cube's home on the front page — the stage draws into this box */}
          <div className="mast-cube" data-cube-home="hero" aria-hidden="true" />
        </div>

        <div className="mast-cue" aria-hidden="true">
          ↓ SCROLL ON
        </div>
      </div>
    </section>
  );
}
