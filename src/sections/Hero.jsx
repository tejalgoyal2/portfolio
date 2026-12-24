import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import EngravedHeadline from '../press/EngravedHeadline';
import Nameplate from '../press/Nameplate';
import Thinking from '../press/Thinking';
import { DECK, HEADLINE } from '../data/lines';
import { prefs } from '../life/prefs';
import { perform } from '../opening';

/**
 * The opening — a clean editorial nameplate over a two-column lead: the story
 * on the left, and on the right an empty slot the cube lives in (the WebGL
 * stage reads its box via data-cube-home). The name sets on mount (behind the
 * loader sheet, so it's seated when the sheet feeds up); the lead line and
 * deck wait for `press:loaded` so the page sets itself the instant the
 * press finishes printing.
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

  useEffect(() => {
    const root = rootRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let detach;

    const ctx = gsap.context(() => {
      // nameplate: when the press runs, the loader's own plate flies in to
      // become it (src/press/Loader.jsx); otherwise it's inked in on mount
      // (and once it's inked the mask comes off: nothing may clip the letters
      // when they lift out of the line on the way down the page)
      if (!reduced && sessionStorage.getItem('press-loaded')) {
        gsap.fromTo(
          '.mast-plate',
          { clipPath: 'inset(-20% 100% -20% -2%)' },
          { clipPath: 'inset(-20% -2% -20% -2%)', duration: 1.1, ease: 'power2.inOut', delay: 0.15, clearProps: 'clipPath' }
        );
      }

      // intro choreography — paused until the press finishes printing
      const intro = gsap.timeline({ paused: true });
      if (!reduced) {
        intro
          .fromTo('.mast-meta', { opacity: 0 }, { opacity: 1, duration: 0.4 })
          // the deck is printed from the start (under the loader's sheet, it's the
          // page's first real paint); it only settles into place as the sheet lifts
          .fromTo('.mast-deck', { y: 14 }, { y: 0, duration: 0.6, ease: 'power2.out' }, 0.1)
          .fromTo(
            '.mast-cue',
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.6, stagger: 0.12, ease: 'power2.out' },
            0.22
          );
      } else {
        intro.set('.mast-meta, .mast-deck, .mast-cue', { opacity: 1, y: 0 });
      }

      if (sessionStorage.getItem('press-loaded')) intro.play(0);
      else {
        const play = () => intro.play(0);
        window.addEventListener('press:loaded', play, { once: true });
        detach = () => window.removeEventListener('press:loaded', play);
      }
    }, root);

    return () => {
      detach?.();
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
