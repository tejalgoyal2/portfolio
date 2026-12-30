import { useSound } from './useSound';
import { clack, warmSound } from '../life/sound';

export const Speaker = ({ on }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 9.5v5h3.6L13 19V5L7.6 9.5Z" />
    {on ? (
      <>
        <path pathLength="1" className="spk-wave" d="M16.4 9.2a4 4 0 0 1 0 5.6" />
        <path pathLength="1" className="spk-wave spk-wave--far" d="M18.9 6.8a7.4 7.4 0 0 1 0 10.4" />
      </>
    ) : (
      <path pathLength="1" className="spk-wave" d="m16.6 9.6 4.8 4.8m0-4.8-4.8 4.8" />
    )}
  </svg>
);

/** The one in the running head. Turning it on says so, with a click of the cube. */
export default function SoundSwitch() {
  const [on, setOn] = useSound();
  const flip = () => {
    setOn(!on);
    if (on) return;
    warmSound();
    clack(0.12);
  };
  return (
    <button type="button" className="rh-sound" aria-pressed={on} aria-label="Sound" title={on ? 'Sound on' : 'Sound off'} onClick={flip}>
      <Speaker on={on} key={String(on)} />
    </button>
  );
}
