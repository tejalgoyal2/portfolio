import { useEffect, useState } from 'react';
import { hush, swordLevel, warmSound, warmSword } from '../life/sound';
import { onCue } from '../life/setting';

/**
 * The opening starts without a sound: nobody asked for one yet, and no browser lets a page
 * make one before it's been clicked. This is the asking. A small button in the corner, up
 * until the name comes apart; press it and the sword can be heard, a good deal softer
 * than when the opening's played again. It never skips anything.
 */
const SOFT = 0.5;

export default function OpeningSound() {
  const [on, setOn] = useState(false);
  const [over, setOver] = useState(false);
  useEffect(() => onCue('head', () => setOver(true)), []); // the page is setting itself: he's done
  useEffect(() => () => swordLevel(1), []);

  const toggle = () => {
    if (on) {
      swordLevel(0);
      hush();
    } else {
      swordLevel(SOFT);
      try {
        warmSound();
        warmSword();
      } catch {
        /* no sound, then */
      }
    }
    setOn(!on);
  };
  // (anywhere else, a click or a key is "skip")
  const mine = (e) => e.stopPropagation();

  return (
    <button type="button" className={`opening-sound${over ? ' is-over' : ''}`} aria-pressed={on} onClick={toggle} onPointerDown={mine} onKeyDown={mine}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5v5h3.6L13 19V5L7.6 9.5Z" />
        {on ? <path d="M16.4 9.2a4 4 0 0 1 0 5.6M18.9 6.8a7.4 7.4 0 0 1 0 10.4" /> : <path d="m16.6 9.6 4.8 4.8m0-4.8-4.8 4.8" />}
      </svg>
      Sound {on ? 'on' : 'off'}
    </button>
  );
}
