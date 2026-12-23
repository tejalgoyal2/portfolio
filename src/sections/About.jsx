import { useEffect, useRef } from 'react';
import KineticHeadline from '../press/KineticHeadline';
import OffTheClock from '../press/OffTheClock';
import CountUp from '../press/CountUp';
import { startCar } from '../life/car';
import { afterPrint } from '../life/idle';
import { scroll } from '../life/scroll';
import { onLayout } from '../life/layout';
import { NUMBERS } from '../data/lines';

/**
 * The Profile, set as a feature: one paragraph in the standfirst's voice
 * (pitwall, bide, type, dime and the Sudoku linked from it), a box of numbers beside it that count
 * up once as they arrive (the paragraph, and a pen note of favourite subjects
 * under it, run as long as the box does), and under both the Weekend Edition — what I do off
 * the clock, filed under the paper's own sections. Nothing else moves here:
 * the headline sets itself like type, and a little car drives the rule under
 * it as you scroll.
 */
export default function About() {
  const rootRef = useRef(null);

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
          <KineticHeadline as="h2" font="name" className="about-headline">
            The first version never does
          </KineticHeadline>
        </header>

        <div className="about-grid">
          <div className="about-col about-col--story">
            <p className="about-standfirst">
              It works once, on my laptop, and then it meets people. <strong>The part I like is what
              comes next</strong>: finding out why it broke, and fixing it until nobody has to think
              about it again. One program of mine passed every test I had while quietly sending
              23&nbsp;GB to a computer that needed 43&nbsp;MB. I caught it by <strong>counting the
              bytes</strong>, then fixed it. Weekends go to things nobody asked for (well, I did):{' '}
              <a className="about-link" href="https://pitwall.tgoyal.me" target="_blank" rel="noopener noreferrer">
                pitwall<span className="about-link-arrow" aria-hidden="true">↗</span>
              </a>,{' '}
              <a className="about-link" href="https://bide.tgoyal.me" target="_blank" rel="noopener noreferrer">
                bide<span className="about-link-arrow" aria-hidden="true">↗</span>
              </a>,{' '}
              <a className="about-link" href="https://type.tgoyal.me" target="_blank" rel="noopener noreferrer">
                type<span className="about-link-arrow" aria-hidden="true">↗</span>
              </a>,{' '}
              <a className="about-link" href="https://dime.tgoyal.me" target="_blank" rel="noopener noreferrer">
                dime<span className="about-link-arrow" aria-hidden="true">↗</span>
              </a> and{' '}
              <a className="about-link" href="https://sudoku.tgoyal.me" target="_blank" rel="noopener noreferrer">
                a Sudoku with no ads<span className="about-link-arrow" aria-hidden="true">↗</span>
              </a>, because an ad once cost me a winning streak. I&rsquo;m still&nbsp;not&nbsp;over&nbsp;it.
            </p>
            {/* a note in the margin, in pen */}
            <p className="about-aside">
              <span className="about-aside-label">Favourite subjects</span>
              <span className="about-aside-pen">math &amp; quantum physics (and computers, obviously)</span>
            </p>
            <p className="about-aside">
              <span className="about-aside-label">Studied</span>
              <span className="about-studied">
                M.Eng. in applied data science, 4.0/4.0. Before that, electronics and computers, top 1% of the class all four years.
              </span>
            </p>
          </div>

          <aside className="about-col about-col--rail" aria-labelledby="about-numbers-title">
            <p className="about-rail-kicker" id="about-numbers-title">By the numbers</p>
            <dl className="about-numbers">
              {NUMBERS.map(([fig, label]) => (
                <div className="about-num" key={fig}>
                  <dt className="about-num-label">{label}</dt>
                  <dd className="about-num-fig">
                    <CountUp value={fig} />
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
