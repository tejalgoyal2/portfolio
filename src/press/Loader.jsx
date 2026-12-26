import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { gsap } from 'gsap';
import { fontsReady } from '../life/fonts';
import { cue, openPage } from '../life/setting';
import { forgetIt, perform, warmType, warmUp } from '../opening';
import { prefs } from '../life/prefs';
import { settings } from '../life/settings';
import { session } from '../life/store';
import OpeningSound from './OpeningSound';

/**
 * Press start — a blank cream sheet feeds in, an ink roller lays the nameplate
 * TEJAL GOYAL, a red plate rides off-register and settles home, the edition
 * line stamps. Then the opening act (src/opening): the name is cut in two, the
 * page is behind it, and the halves flow back together as they settle into the
 * masthead. Skippable at any point (a key, a click or a scroll), once per session.
 * As the name sets off for the masthead it opens the page (src/life/setting.js),
 * telling it when the name will be home, and everything else sets itself in turn
 * from there. If there's no act, or it's skipped, the printed plate itself glides
 * into the masthead's nameplate while the sheet around it dissolves into the same
 * paper: the loader becomes the front page rather than lifting off it.
 */
const SESSION_KEY = 'press-loaded';

export default function Loader() {
  const [done, setDone] = useState(
    () => session.get(SESSION_KEY) === '1'
  );
  const rootRef = useRef(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    // Already printed this session: the page sets itself (Hero.jsx).
    if (done) {
      return;
    }

    const root = rootRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Hold the page still while the press warms up.
    window.__lenis?.stop();
    document.documentElement.classList.add('press-booting');

    let detachSkip;
    let act = null;
    const unlock = () => {
      releaseHold();
      window.__lenis?.start();
      document.documentElement.classList.remove('press-booting');
      setDone(true);
    };

    // the act has cut the name: the page is behind it, and the pieces are on their way
    const reveal = (home) => {
      finishedRef.current = true;
      detachSkip?.();
      session.set(SESSION_KEY, '1');
      root.style.pointerEvents = 'none';
      root.querySelector('.loader-sheet').style.visibility = 'hidden'; // (its own copy of the name is done with)
      openPage({ home });
      gsap.to(root.querySelector('.loader-paper'), { opacity: 0, duration: 0.4, delay: 0.05, ease: 'power1.inOut' }); // (blank paper on blank paper)
    };
    // and they've landed: the masthead's own letters take over in the same frame
    const land = () => {
      act = null; // (Kern may still be on his way out)
      unlock();
    };

    // skipped, or no act to be had: the plate goes home whole
    const finish = (hurry = 1) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (act) act.stop();
      else forgetIt();
      detachSkip?.();
      session.set(SESSION_KEY, '1');

      const html = document.documentElement;
      const plate = root.querySelector('.loader-plate');
      const home = document.querySelector('.mast-plate .np');
      if (reduced) {
        openPage({ now: true });
        gsap.to(root, { opacity: 0, duration: 0.3, onComplete: unlock });
      } else if (!home || window.scrollY > 40) {
        openPage({ now: true });
        gsap.to(root, { yPercent: -100, duration: 0.7, ease: 'power4.inOut', onComplete: unlock });
      } else {
        // the hand-off: the plate travels up into the masthead while the page
        // develops round it, and the real nameplate takes over only once it's
        // in plain view under the copy — so there's never a bare frame
        html.classList.add('np-handoff');
        gsap.killTweensOf(plate);
        root.style.pointerEvents = 'none';
        const a = plate.getBoundingClientRect();
        const b = home.getBoundingClientRect();
        const s = b.width / Math.max(1, a.width);
        const dx = b.left + b.width / 2 - (a.left + a.width / 2);
        const dy = b.top + b.height / 2 - (a.top + a.height / 2);
        const FLY = 1.2;
        openPage({ home: FLY + 0.08, pace: hurry });
        gsap
          .timeline({ onComplete: unlock })
          .to(root.querySelectorAll('.loader-kicker, .loader-edition, .loader-ghost'), { opacity: 0, y: -8, duration: 0.4, ease: 'power1.in' }, 0)
          .to(plate, { x: dx, y: dy, scale: s, duration: FLY, ease: 'power3.inOut' }, 0.08)
          .to(root.querySelector('.loader-paper'), { opacity: 0, duration: 0.4, ease: 'power1.inOut' }, 0.05)
          // home: the real plate shows and the copy goes in the same frame
          .add(() => {
            html.classList.remove('np-handoff');
            plate.style.opacity = '0';
          }, FLY + 0.16)
          .to({}, { duration: 0.1 })
          .timeScale(hurry);
      }
    };

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set('.loader-plate, .loader-edition, .loader-kicker', { opacity: 1, clipPath: 'inset(0)' });
        gsap.delayedCall(0.6, finish);
        return;
      }

      // the press waits on a blank sheet until the type has arrived (a second at most)
      const tl = gsap.timeline({ paused: true });
      const letters = (where) => [...document.querySelectorAll(`${where} .np-sort`)];
      const enter = async () => {
        const home = letters('.mast-plate');
        if (finishedRef.current) return;
        if (!home.length || window.scrollY > 40) return finish();
        // the small print clears out of the way
        gsap.to(root.querySelectorAll('.loader-kicker, .loader-edition'), { autoAlpha: 0, duration: 0.25, overwrite: true });
        act = await perform({ home, from: letters('.loader-plate'), stillOn: () => !finishedRef.current, onOpen: reveal, onHome: land }).catch(() => null);
        if (finishedRef.current) act?.stop(); // skipped before it could start
        else if (!act) finish(); // nobody can go on: the name simply goes home
      };
      warmUp();
      fontsReady(1000).then(() => tl.play());
      tl.to('.loader-kicker', { opacity: 1, duration: 0.45, ease: 'power1.out' })
        // ink roller lays the nameplate left → right
        .fromTo(
          '.loader-plate',
          { clipPath: 'inset(0 100% 0 0)', opacity: 1 },
          { clipPath: 'inset(0 0% 0 0)', duration: 0.95, ease: 'power2.inOut' },
          0.15
        )
        // registration settle
        .fromTo('.loader-plate', { scale: 1.025 }, { scale: 1, duration: 0.7, ease: 'power3.out' }, '<')
        // red plate rides off-register then settles home (the riso tell)
        .fromTo(
          '.loader-ghost',
          { clipPath: 'inset(0 100% 0 0)', x: 5, y: 4, opacity: 0.85 },
          { clipPath: 'inset(0 0% 0 0)', x: 0, y: 0, opacity: 0, duration: 1, ease: 'power2.inOut' },
          0.24
        )
        // edition line stamps
        .fromTo(
          '.loader-edition',
          { scale: 1.3, opacity: 0, rotate: -4 },
          { scale: 1, opacity: 1, rotate: 0, duration: 0.5, ease: 'back.out(1.6)' },
          0.95
        )
        // (by now the page is set in its own faces: what depends on them can be got ready)
        .add(() => {
          const home = letters('.mast-plate');
          if (home.length) warmType(home);
          cue('ready');
        }, 0.2)
        .add(enter, 0.92);
    }, root);

    // and whatever goes wrong, nobody's kept waiting for the page behind it
    const enough = setTimeout(() => finish(1.8), 11000);

    // a click, a key or a scroll skips ahead to the hand-off; the scroll itself
    // goes nowhere until the name is home (the page is held until then)
    const skip = () => finish(1.8); // whoever skips is in a hurry
    const hold = (e) => {
      if (e.cancelable) e.preventDefault();
      finish();
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    window.addEventListener('wheel', hold, { passive: false });
    window.addEventListener('touchmove', hold, { passive: false });
    detachSkip = () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
    // the scroll stays held through the hand-off too, until unlock
    const releaseHold = () => {
      window.removeEventListener('wheel', hold);
      window.removeEventListener('touchmove', hold);
    };

    return () => {
      clearTimeout(enough);
      detachSkip?.();
      releaseHold();
      act?.stop();
      ctx.revert();
      // never strand the page locked
      window.__lenis?.start();
      document.documentElement.classList.remove('press-booting');
    };
  }, [done]);

  if (done) return null;

  return (
    <div ref={rootRef} className="press-loader" role="status" aria-label="Starting the press">
      {!prefs.reduced && settings.sound && createPortal(<OpeningSound />, document.body)}
      {/* the blank sheet, its own layer so it can thin away by opacity alone */}
      <span className="loader-paper" aria-hidden="true" />
      <div className="loader-sheet">
        <span className="loader-kicker">THE PERSONAL PRESS</span>
        <div className="loader-plate-wrap">
          <span className="loader-ghost" aria-hidden="true">TEJAL GOYAL</span>
          {/* set sort by sort exactly like the masthead's nameplate, so the hand-off lines up */}
          <h1 className="loader-plate" aria-label="Tejal Goyal">
            <span className="np" aria-hidden="true">
              {[...'TEJAL GOYAL'].map((ch, i) =>
                ch === ' ' ? (
                  <span className="np-space" key={i}>
                    {' '}
                  </span>
                ) : (
                  <span className="np-sort" key={i}>
                    {ch}
                  </span>
                )
              )}
            </span>
          </h1>
        </div>
        <span className="loader-edition">VOL.&nbsp;I · NO.&nbsp;1 · INK STILL WET</span>
      </div>
    </div>
  );
}
