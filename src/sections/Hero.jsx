import { useEffect, useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import EngravedHeadline from '../press/EngravedHeadline';
import Nameplate from '../press/Nameplate';
import Thinking from '../press/Thinking';
import { DECK, HEADLINE } from '../data/lines';
import { prefs } from '../life/prefs';
import { session } from '../life/store';
import { SETTING, cue, onCue } from '../life/setting';
import { hush, sheathe, slash, warmSound, warmSword } from '../life/sound';
import { expectIt, perform } from '../opening';
import { goTo } from '../life/goTo';

/**
 * FOR WHOEVER WORKS ON THE FRONT PAGE NEXT
 *
 * What it is: the name, one line that says what I do, one paragraph, and the cube. Before it,
 * on a first visit, the opening: Zenitsu cuts the name in two (src/opening; film.js says how
 * it's staged and AT there is every beat of it, in frames).
 * To change the words: src/data/lines.js. The machines get the same ones.
 * Rules: the slash is the moment everything else in the opening is there for. One clock
 * (src/life/setting.js), and nothing shows before its turn. A first visit is silent unless
 * somebody asks for sound. The link's picture is made by scripts/og/make.mjs.
 *
 * The opening — a clean editorial nameplate over a two-column lead: the story
 * on the left, and on the right an empty slot the cube lives in (the WebGL
 * stage reads its box via data-cube-home).
 *
 * It also runs the clock the front page sets itself by (src/life/setting.js):
 * the name first, then its rules and the running head, the headline, the
 * paragraph, the cube, and last the line at the foot. On a first visit the
 * loader says when the name will be home (`press:open`); after that the name is
 * inked in where it stands, and the rest follows a little quicker. When the
 * opening's played again (the button under the name's rule, or the name itself)
 * all of it gets out of the way first, and then sets itself just the same.
 */
export default function Hero() {
  const rootRef = useRef(null);
  const page = useRef(null); // { set, sweep }: how the page arrives, and how it gets out of the way
  const again = useRef(null); // the opening act, while it's back for another go
  const ended = useRef(-1e4); // when it last left

  // the opening again, from the button or a click on the name. It's played on the
  // page as it stands: the name comes down for it, and everything else on the
  // front page makes room and comes back (a click, a key or a scroll ends it)
  const encore = async () => {
    // (the click that ends it can land on the name as that comes home: that's not another)
    if (prefs.reduced || again.current || performance.now() - ended.current < 500) return;
    again.current = {}; // taken, until there's somebody to stop
    try {
      warmSound();
      warmSword();
    } catch {
      /* no sound, then */
    }
    const plate = rootRef.current.querySelector('.mast-plate');
    if (window.scrollY > 2) {
      window.__lenis?.scrollTo(0, { duration: 0.6 });
      await new Promise((r) => setTimeout(r, 680));
    }
    const from = window.scrollY;
    const enough = () => again.current?.skip?.();
    const away = () => Math.abs(window.scrollY - from) > 6 && enough();
    const over = () => {
      window.removeEventListener('scroll', away);
      window.removeEventListener('keydown', enough);
      window.removeEventListener('pointerdown', enough);
      plate.classList.remove('is-cutting');
      again.current = null;
      ended.current = performance.now();
    };
    plate.classList.add('is-cutting');
    let cleared = false;
    const act = await perform({
      home: [...plate.querySelectorAll('.np-sort')],
      headroom: 48,
      patience: 6000,
      onStage: () => {
        cleared = true;
        page.current?.sweep();
      },
      onOpen: (home) => cleared && page.current?.set({ home, pace: home ? 1 : 1.6 }),
      onEnd: over,
    });
    if (!act) return over();
    again.current = act;
    window.addEventListener('scroll', away, { passive: true });
    window.addEventListener('keydown', enough);
    window.addEventListener('pointerdown', enough);
  };
  useEffect(() => {
    // heard only if it's been asked for: by playing it again, or by the button that's up the
    // first time (src/press/OpeningSound.jsx). Page settings has a switch, too
    const offs = [onCue('cut', slash, true), onCue('sheathe', sheathe, true), onCue('hush', hush, true)];
    return () => {
      offs.forEach((off) => off());
      again.current?.stop?.();
    };
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const seen = session.get('press-loaded') === '1';
    const all = Object.keys(SETTING);
    let tl = null;

    const ctx = gsap.context(() => {});
    const [plate, rules, kick, deck, foot, replay] = ['.mast-plate', '.mast-rule', '.mast-kickrow', '.mast-deck', '.mast-cue', '.replay'].map((q) => [...root.querySelectorAll(q)]);
    const head = [document.querySelector('.running-head')].filter(Boolean);

    /** Everything where it belongs, at once. */
    const show = () => {
      gsap.set(foot, { opacity: 1 });
      all.forEach(cue);
      window.dispatchEvent(new Event('press:loaded'));
    };
    /** Off the paper until its turn. (Under the loader's sheet they've been there since the first paint.) */
    const clear = () => {
      tl?.kill();
      gsap.set([...head, ...kick, ...deck, ...replay, ...foot], { opacity: 0, x: 0, y: 0, skewX: 0 });
      gsap.set(rules, { scaleX: 0, transformOrigin: '50% 50%' });
    };
    const set = ({ home = 0, pace = 1, now = false }) => {
      if (now || prefs.reduced) return ctx.add(show);
      ctx.add(() => {
        clear();
        const at = (name) => Math.max(0, home + SETTING[name]);
        const soft = { duration: 0.8, ease: 'power2.out' };
        tl = gsap
          .timeline({ onComplete: () => window.dispatchEvent(new Event('press:loaded')) })
          .to(rules, { scaleX: 1, duration: 1, ease: 'expo.out', stagger: 0.09, clearProps: 'transform,transformOrigin' }, at('rules'))
          .fromTo([...head, ...kick], { opacity: 0, y: -8 }, { opacity: 1, y: 0, ...soft, clearProps: 'opacity,transform' }, at('head'))
          .fromTo(deck, { opacity: 0, y: 14 }, { opacity: 1, y: 0, ...soft, clearProps: 'opacity,transform' }, at('deck'))
          .to([...replay, ...foot], { opacity: 1, ...soft }, at('foot'));
        for (const name of all) tl.call(cue, [name], at(name));
        tl.timeScale(pace);
      });
    };
    /** He's coming, and the wind's ahead of him: everything goes the way it blows, right to left. */
    const sweep = () =>
      ctx.add(() => {
        tl?.kill();
        cue('gust'); // (the headline's ink, the cube and the icons see to themselves)
        tl = gsap
          .timeline({ defaults: { duration: 0.5, ease: 'power2.in' } })
          .to([...replay, ...foot], { opacity: 0, duration: 0.25 }, 0)
          .to(deck, { x: -90, skewX: 9, opacity: 0 }, 0.12)
          .to(kick, { x: -60, opacity: 0 }, 0.05)
          .to(head, { y: -14, opacity: 0 }, 0)
          .to(rules, { scaleX: 0, transformOrigin: '0% 50%', duration: 0.6, stagger: 0.06 }, 0.05);
      });
    page.current = { set, sweep };

    // somebody's already on their way down the page: don't make them wait for it
    const hurry = () => !again.current && tl?.timeScale(3);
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
      page.current = null;
      ctx.revert();
    };
  }, []);

  // resting on the button, or on the name, is halfway to asking for it again: it's got out ready
  const mind = useRef(0);
  const near = {
    onPointerEnter: () => {
      clearTimeout(mind.current);
      if (!prefs.reduced && !again.current) mind.current = setTimeout(expectIt, 160);
    },
    onPointerLeave: () => clearTimeout(mind.current),
  };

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

          <h1 className="mast-plate" aria-label="Tejal Goyal" onClick={encore} {...near}>
            <Nameplate text="TEJAL GOYAL" />
          </h1>

          <div className="mast-rule mast-rule--thick" aria-hidden="true" />
        </div>

        {/* lead */}
        <div className="mast-lead">
          {!prefs.reduced && (
            <button type="button" className="replay" onClick={encore} onFocus={near.onPointerEnter} onBlur={near.onPointerLeave} {...near} aria-label="Replay the opening">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path pathLength="1" d="M20.6 12.4a8.6 8.6 0 1 1-2.5-6.5L20.4 8" />
                <path pathLength="1" d="M20.7 3.2 20.4 8l-4.8-.3" />
              </svg>
              <span className="replay-word" data-word="Replay">
                Replay
              </span>
            </button>
          )}
          <div className="mast-copy">
            <EngravedHeadline lines={HEADLINE} className="mast-headline" />
            <p className="mast-deck">{DECK}</p>
          </div>

          {/* the cube's home on the front page — the stage draws into this box */}
          <div className="mast-cube" data-cube-home="hero" aria-hidden="true" />
        </div>

        <button type="button" className="mast-cue" onClick={() => goTo('about')}>
          <span aria-hidden="true">↓</span> Scroll on
        </button>
      </div>
    </section>
  );
}
