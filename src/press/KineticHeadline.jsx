import { Fragment, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { looseType, sweep } from '../life/looseType';

/**
 * A headline that sets like movable type — each glyph drops, rotates a touch,
 * and slams into the stick on a back-ease. This is THE motion signature of the
 * site. On the last letter landing a faint red ink-spread blooms behind it; an
 * optional red ghost rides 3px off register and snaps into alignment (the riso
 * tell). Reduced-motion → plain appearance.
 *
 *   as: tag name   font: 'name' (Fraunces) | 'impact' (Anton)   misregister: bool
 *   showLoose: once set, the letters lift once as if a cursor had passed (so people find they're loose);
 *     'zigzag' waits for the nameplate to finish inking, then runs it line by line, back and forth
 *   still: once set it stays set (the front page's, which has a loupe over it: src/press/Loupe)
 *   a line break in the text is a line break in the headline
 *   inview: play on an IntersectionObserver instead of a ScrollTrigger — use it
 *   on terminal/edge sections where ScrollTrigger's computed start can fail to
 *   fire under Lenis, which would otherwise strand the glyphs at opacity 0.
 *
 * Once set, the glyphs come loose (src/life/looseType): they lift near the
 * cursor and drop back into place.
 */
export default function KineticHeadline({
  children,
  as: Tag = 'h2',
  font = 'name',
  misregister = false,
  className = '',
  spread = true,
  intro = false,
  inview = false,
  showLoose = false,
  still = false,
}) {
  const rootRef = useRef(null);
  const text = String(children);
  const lines = text.split('\n').map((l) => l.split(' '));

  useEffect(() => {
    const root = rootRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let detach;
    let loosen;

    const ctx = gsap.context(() => {
      const chars = gsap.utils.toArray('.kh-char');
      if (reduced) {
        gsap.set(chars, { opacity: 1, yPercent: 0, rotateZ: 0 });
        return;
      }
      // intro waits for the loader; inview plays off an IntersectionObserver;
      // everything else rides a one-shot ScrollTrigger.
      const useIO = inview && !intro;
      const tl = gsap.timeline({
        paused: intro || useIO,
        scrollTrigger:
          intro || useIO ? undefined : { trigger: root, start: 'top 82%', once: true },
      });
      tl.fromTo(
        chars,
        { yPercent: 115, opacity: 0, rotateZ: () => gsap.utils.random(-7, 7) },
        {
          yPercent: 0,
          opacity: 1,
          rotateZ: 0,
          ease: 'back.out(1.7)',
          stagger: 0.025,
          duration: 0.5,
        }
      );
      // the type has set — now it can come loose
      tl.eventCallback('onComplete', () => {
        loosen?.();
        if (still) return;
        loosen = looseType(root);
        // and, where asked, show it once: the letters lift as if a cursor had passed
        if (showLoose === 'zigzag') {
          // after the nameplate's ink pass: line by line, back and forth
          const go = () => setTimeout(() => sweep(root, true), 150);
          if (window.__pressInked) go();
          else {
            window.addEventListener('press:inked', go, { once: true });
            const was = detach;
            detach = () => {
              was?.();
              window.removeEventListener('press:inked', go);
            };
          }
        } else if (showLoose) setTimeout(() => sweep(root), 250);
      });
      if (misregister) {
        tl.fromTo(
          '.kh-ghost',
          { x: 3, y: 3, opacity: 0.8 },
          { x: 0, y: 0, opacity: 0, duration: 0.5, ease: 'power2.out' },
          0.12
        );
      }
      if (spread) {
        tl.fromTo(
          '.kh-spread',
          { scale: 0.5, opacity: 0 },
          { scale: 1.5, opacity: 0.42, duration: 0.45, ease: 'power2.out' },
          '>-0.15'
        ).to('.kh-spread', { opacity: 0, scale: 1.7, duration: 0.5, ease: 'power1.out' });
      }

      // intro headlines wait for the loader to lift (press:loaded), or play at
      // once if the loader already ran this session.
      if (intro) {
        const play = () => tl.play(0);
        if (sessionStorage.getItem('press-loaded')) play();
        else {
          window.addEventListener('press:loaded', play, { once: true });
          detach = () => window.removeEventListener('press:loaded', play);
        }
      } else if (useIO) {
        const io = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              tl.play(0);
              io.disconnect();
            }
          },
          { threshold: 0.25 }
        );
        io.observe(root);
        detach = () => io.disconnect();
      }
    }, root);

    return () => {
      detach?.();
      loosen?.();
      ctx.revert();
    };
  }, [text, misregister, spread, intro, inview, showLoose, still]);

  return (
    <Tag ref={rootRef} className={`kinetic kinetic--${font} ${className}`} aria-label={text.replace('\n', ' ')}>
      {spread && <span className="kh-spread" aria-hidden="true" />}
      {misregister && (
        <span className="kh-ghost" aria-hidden="true">
          {text}
        </span>
      )}
      <span className="kh-set" aria-hidden="true">
        {lines.map((words, li) => (
          <Fragment key={li}>
            {li > 0 && <br />}
            {words.map((word, wi) => (
              <span className="kh-word" key={wi}>
                {[...word].map((ch, ci) => (
                  <span className="kh-char" key={ci}>
                    {ch}
                  </span>
                ))}
                {wi < words.length - 1 && <span className="kh-space">{' '}</span>}
              </span>
            ))}
          </Fragment>
        ))}
      </span>
    </Tag>
  );
}
