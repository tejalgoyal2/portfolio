import { Suspense, lazy, useEffect, useState } from 'react';
import { afterPrint } from '../life/idle';
import { onSettings, settings } from '../life/settings';
import { whole } from '../life/whole';

const Duck = lazy(() => import('./Duck').catch(() => ({ default: () => null })));

/** The duck (Duck.jsx), once there's nothing else to do: the page is set, and a couple of seconds have gone by. */
export default function DuckSoon() {
  const [now, setNow] = useState(false);
  const [wanted, setWanted] = useState(settings.duck);
  useEffect(() => {
    let t = 0;
    const stop = afterPrint(() => {
      t = setTimeout(() => setNow(true), 2200);
    }, whole);
    const off = onSettings((s) => setWanted(s.duck));
    return () => (clearTimeout(t), stop(), off());
  }, []);
  return now && wanted ? (
    <Suspense fallback={null}>
      <Duck />
    </Suspense>
  ) : null;
}
