import { Fragment, useEffect, useRef } from 'react';
import { headPlay } from '../life/headPlay';
import { prefs } from '../life/prefs';
import { rise, together } from '../life/rise';
import { onSeen } from '../life/seen';

/**
 * A section's headline. It arrives the way the front page's does: its letters come up from behind
 * their own baseline as one wave (src/life/rise.js), once, as soon as somebody's slowed down with
 * it on the screen, or once it's a good way up, whichever's first (src/life/seen.js): a headline
 * that isn't there yet is a hole in the page, wherever they've stopped.
 *
 *   as: tag name   font: 'name' (Fraunces) | 'impact' (Anton)
 *   play: the one small thing it does when it's pointed at or clicked (src/life/headPlay.js),
 *   different for each
 *   a line break in the text is a line break in the headline
 *
 * Reduced motion: it's there.
 */
export default function KineticHeadline({ children, as = 'h2', font = 'name', className = '', play = null }) {
  const Tag = as;
  const rootRef = useRef(null);
  const text = String(children);
  const lines = text.split('\n').map((l) => l.split(' '));

  useEffect(() => {
    const root = rootRef.current;
    // (the classes are the effect's: what React's given never changes, so it never writes them)
    root.classList.add('is-set');
    if (prefs.reduced) return () => root.classList.remove('is-set');
    root.classList.remove('is-set');
    let still;
    let up = null;
    const detach = onSeen(
      root,
      () => {
        root.classList.add('is-set', 'is-coming');
        const letters = [...root.querySelectorAll('.kh-char')];
        up = together(rise(letters, (i) => i * Math.min(22, 520 / letters.length)));
        up.finished.then(
          () => {
            root.classList.remove('is-coming');
            still = headPlay(root, play); // it's there: now it can be played with
          },
          () => {}
        );
      },
      { part: 0.6, by: 0.74, passed: true }
    );
    return () => {
      detach?.();
      up?.cancel();
      still?.();
      root.classList.remove('is-set', 'is-coming');
    };
  }, [text, play]);

  return (
    <Tag ref={rootRef} className={`kinetic kinetic--${font} ${className}`} aria-label={text.replace('\n', ' ')}>
      {/* (the gaps between its words are the headline's too: a click there's no mark on the paper) */}
      <span className="kh-set" aria-hidden="true" data-content="">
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
                {wi < words.length - 1 && <span className="kh-space">{' '}</span>}
              </span>
            ))}
          </Fragment>
        ))}
      </span>
    </Tag>
  );
}
