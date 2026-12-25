import { useEffect, useRef } from 'react';
import { startEngrave } from '../life/engrave';
import { prefs } from '../life/prefs';
import { onCue } from '../life/setting';

/**
 * The front page's headline: plain text, one span a line, that opens into
 * engraved lines under the cursor (src/life/engrave.js). It waits, unseen, for
 * its turn (src/life/setting.js) and then draws itself in. Without WebGL2, or
 * with reduced motion, it's just the headline.
 */
export default function EngravedHeadline({ lines, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (prefs.reduced) return;
    let ink = null;
    let gone = false;
    el.classList.add('is-waiting');
    const go = async () => {
      await document.fonts.ready;
      if (gone) return;
      ink ||= startEngrave(el);
      if (ink) ink.enter();
      else el.classList.remove('is-waiting');
    };
    const early = () => {
      ink ||= startEngrave(el);
      ink?.ready();
    };
    const offs = [
      onCue('ready', early),
      onCue('lead', go, true),
      onCue('gust', () => (ink ? ink.leave() : el.classList.add('is-waiting')), true),
    ];
    return () => {
      gone = true;
      offs.forEach((off) => off());
      ink?.stop();
      el.classList.remove('is-waiting');
    };
  }, []);
  return (
    <h2 ref={ref} className={`engraved ${className}`} aria-label={lines.join(' ')}>
      <span className="eng-set" aria-hidden="true">
        {lines.map((l) => (
          <span className="eng-line" key={l}>
            {l}
          </span>
        ))}
      </span>
    </h2>
  );
}
