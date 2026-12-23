// The bus streak on the page: what counts as "in a row", and that a broken feed never makes a number up.
import { describe, it, expect } from 'vitest';
import { bestRun } from '../../lib/bide.js';

const day = (date, ours, theirs, n = 2e6) => ({ date, overall: { bidePlus: { mae: ours, n }, officialFixed: { mae: theirs, n }, official: { mae: 1, n } } });

describe('bestRun', () => {
  it('counts the longest run of days bide was closer, in any order', () => {
    const r = bestRun([day('2026-11-03', 90, 80), day('2026-11-06', 70, 80), day('2026-11-04', 70, 80), day('2026-11-05', 70, 80)]);
    expect(r).toEqual({ days: 3, since: '2026-11-04', through: '2026-11-06', predictions: 6 });
  });
  it('a lost day, a tie or a missing day ends a run', () => {
    expect(bestRun([day('2026-11-04', 1, 2), day('2026-11-05', 1, 2), day('2026-11-06', 3, 2), day('2026-11-07', 1, 2)]).days).toBe(2);
    expect(bestRun([day('2026-11-04', 1, 2), day('2026-11-05', 2, 2)]).days).toBe(1);
    expect(bestRun([day('2026-11-04', 1, 2), day('2026-11-06', 1, 2)]).days).toBe(1);
  });
  it('runs across a month end and a clock change', () => {
    expect(bestRun([day('2027-02-28', 1, 2), day('2027-03-01', 1, 2), day('2026-10-31', 1, 2), day('2026-11-01', 1, 2), day('2026-11-02', 1, 2)]).days).toBe(3);
  });
  it('says nothing rather than guess when the feed is odd', () => {
    for (const junk of [null, {}, 'x', [], [null], [{ date: 'soon' }], [{ date: '2026-11-04', overall: {} }]]) expect(bestRun(junk)).toBeNull();
  });
});
