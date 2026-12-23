import { useEffect, useState } from 'react';
import { BIDE } from '../data/lines';
import { afterPrint } from './idle';

/**
 * How many days in a row bide has beaten the bus company, as of last night
 * (functions/api/bide.js). Until that answers, or if it never does, the number
 * the page shipped with. It only ever counts up from there.
 */
let asked = null;
const ask = () =>
  (asked ||= fetch('/api/bide')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (Number.isInteger(d?.days) && d.days > BIDE.days && d.days < 10000 ? d.days : BIDE.days))
    .catch(() => BIDE.days));

export function useBideDays() {
  const [days, setDays] = useState(BIDE.days);
  useEffect(() => {
    let gone = false;
    const stop = afterPrint(() => {
      ask().then((d) => !gone && setDays(d));
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  return days;
}
