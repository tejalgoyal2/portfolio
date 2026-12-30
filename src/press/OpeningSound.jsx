import { useEffect, useState } from 'react';
import { hush, swordLevel, warmSound, warmSword } from '../life/sound';
import { onCue } from '../life/setting';
import { Speaker } from './SoundSwitch';
import { useSound } from './useSound';

/**
 * The opening starts without a sound: nobody asked for one yet, and no browser lets a page
 * make one before it's been clicked. This is the asking. A small button in the corner, up
 * until the name comes apart; press it and the sword can be heard, a good deal softer
 * than when the opening's played again. It never skips anything, and it's the same switch
 * as the one in the running head: whatever's chosen here goes for the rest of the page.
 */
const SOFT = 0.5;

export default function OpeningSound() {
  const [, setSound] = useSound();
  const [on, setOn] = useState(false); // (whatever's been chosen before, there's nothing to hear until this is pressed)
  const [over, setOver] = useState(false);
  useEffect(() => onCue('head', () => setOver(true)), []); // the page is setting itself: he's done
  useEffect(() => () => swordLevel(1), []);

  const toggle = () => {
    setSound(!on);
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
    <button type="button" className={`opening-sound${over ? ' is-over' : ''}`} onClick={toggle} onPointerDown={mine} onKeyDown={mine}>
      <Speaker on={on} />
      {on ? 'Mute' : 'Play with sound'}
    </button>
  );
}
