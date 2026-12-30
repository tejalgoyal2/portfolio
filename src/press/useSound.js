import { useEffect, useState } from 'react';
import { onSettings, setSetting, settings } from '../life/settings';

/** Whether the page makes a sound, and a way to change that. One switch, wherever it's shown. */
export function useSound() {
  const [on, setOn] = useState(settings.sound);
  useEffect(() => onSettings((s) => setOn(s.sound)), []);
  return [on, (v) => setSetting('sound', v)];
}
