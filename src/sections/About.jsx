import { useEffect, useRef } from 'react';
import KineticHeadline from '../press/KineticHeadline';
import OffTheClock from '../press/OffTheClock';
import CountUp from '../press/CountUp';
import { startCar } from '../life/car';
import { afterPrint } from '../life/idle';
import { scroll } from '../life/scroll';
import { onLayout } from '../life/layout';
import { numbers } from '../data/lines';
import { useBideDays } from '../life/bide';

/**
 * FOR WHOEVER WORKS ON THE PROFILE NEXT
 *
 * What it is: who I am in one paragraph (what I got curious about, and what I built to find
 * out), four numbers, and what I do off the clock.
 * To change the words: they're here, and once more in src/data/profile.js for the machines;
 * tests/unit/agent.test.js says so if the two drift apart. The numbers are in src/data/lines.js.
 * Rules: first person, plain, true, and sincere. No adjectives about myself, no city, no
 * jokes at my own expense. A project's name is a red link to the thing itself.
 * Not used yet: a photo, printed in dots.
 *
 * The Profile, set as a feature: one paragraph in the standfirst's voice
 * (pitwall, bide, type, dime and the Sudoku linked from it), a box of numbers beside it that count
 * up once as they arrive (the paragraph, and a pen note of favourite subjects
 * under it, run as long as the box does), and under both the Weekend Edition — what I do off
 * the clock, filed under the paper's own sections. Nothing else moves here:
 * the headline sets itself like type, and a little car drives the rule under
 * it as you scroll.
 */
/** A way out of here: it's red, underlined, and has an arrow, so nobody takes it for emphasis. */
const Out = ({ href, children }) => (
  <a className="about-link" href={href} target="_blank" rel="noopener noreferrer">
    {children}
    <span className="about-link-arrow" aria-hidden="true">↗</span>
  </a>
);

export default function About() {
  const rootRef = useRef(null);
  const days = useBideDays();

  // the pencil and the car, once fonts and layout have settled
  useEffect(
    () =>
      afterPrint(() => {
        const root = rootRef.current;
        if (!root) return;
        let stops = [];
        let cancelled = false;
        const go = async () => {
          await document.fonts?.ready;
          if (cancelled) return;
          const grid = root.querySelector('.about-grid');
          const road = { top: 0, w: 1 };
          const measureRoad = () => {
            road.top = grid.getBoundingClientRect().top + scroll.y;
            road.w = grid.clientWidth - 68;
          };
          measureRoad();
          stops = [
            // the car on the rule: across as the rule climbs the screen
            startCar(grid, {
              pathAt: (x) => ({ x: 34 + x, y: -3, angle: 0 }),
              length: () => road.w,
              play: true,
              target: () => {
                // from the rule's cached place on the page (no measuring per frame)
                const top = road.top - scroll.y;
                const vh = scroll.vh;
                const p = Math.min(1, Math.max(0, (vh * 0.95 - top) / (vh * 0.85)));
                return p * road.w;
              },
            }),
            onLayout(measureRoad),
          ];
        };
        go();
        return () => {
          cancelled = true;
          stops.forEach((f) => f());
        };
      }),
    []
  );

  return (
    <section ref={rootRef} className="about" aria-label="Profile" data-ground="paper" data-section="about">
      <div className="press-container">
        <header className="about-head">
          <span className="kicker">Profile</span>
          <KineticHeadline as="h2" font="name" className="about-headline" play="roll">
            I like knowing how things work
          </KineticHeadline>
        </header>

        <div className="about-grid">
          <div className="about-col about-col--story">
            <p className="about-standfirst">
              The best way I&rsquo;ve found to find out is to build one myself. I ride the bus and wanted to know how
              far off the arrival times really are, so I built{' '}
              <Out href="https://bide.tgoyal.me">bide</Out>. I watch Formula&nbsp;1 and wondered if an AI could call a pit stop, so I built{' '}
              <Out href="https://pitwall.tgoyal.me">pitwall</Out>.{' '}
              <Out href="https://dime.tgoyal.me">dime</Out>{' '}
              came from wanting to track my spending the way I&rsquo;d text a friend,{' '}
              <Out href="https://type.tgoyal.me">type</Out>{' '}
              from buying a good keyboard and having nowhere fun to use it, and{' '}
              <Out href="https://sudoku.tgoyal.me">a Sudoku</Out>{' '}
              from one ad too many. I started out in electronics, spent time in a machine learning research lab,
              and I still learn best by taking things&nbsp;apart.
            </p>
            {/* a note in the margin, in pen */}
            <p className="about-aside">
              <span className="about-aside-label">Favourite subjects</span>
              <span className="about-aside-pen">math &amp; quantum physics (and computers, obviously)</span>
            </p>
          </div>

          <aside className="about-col about-col--rail" aria-labelledby="about-numbers-title">
            <p className="about-rail-kicker" id="about-numbers-title">By the numbers</p>
            <dl className="about-numbers">
              {numbers(days).map(([fig, label, of], i) => (
                <div className="about-num" key={i}>
                  <dt className="about-num-label">{label}</dt>
                  <dd className="about-num-fig">
                    <CountUp value={fig} />
                    {of && <span className="about-num-of">{of}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>

        <OffTheClock />
      </div>
    </section>
  );
}
