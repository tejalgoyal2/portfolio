import { useEffect, useRef } from 'react';
import KineticHeadline from '../press/KineticHeadline';
import OffTheClock from '../press/OffTheClock';
import Asked from '../press/Asked';
import { startCar } from '../life/car';
import { afterPrint } from '../life/idle';
import { scroll } from '../life/scroll';
import { onLayout } from '../life/layout';
import { STORY } from '../data/lines';
import { EDUCATION } from '../data/education';

/**
 * FOR WHOEVER WORKS ON THE PROFILE NEXT
 *
 * What it is: who I am in two sentences, where I studied, a few questions with a figure of how
 * each was answered (src/press/Asked.jsx), and what I do off the clock.
 * To change the words: src/data/lines.js (the paragraph, the questions) and
 * src/data/education.js. The machines read the same ones.
 * Rules: first person, plain, true, and sincere. No adjectives about myself, no city, no
 * jokes at my own expense.
 * It had a list of question-and-link lines and a box of big numbers once. Neither looked good
 * (Tejal, 2026-12-30): show how a thing works, don't list it.
 * Not used yet: a photo, printed in dots.
 *
 * The Profile, set as a feature. A little car drives the rule under the headline as you scroll.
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
          <KineticHeadline as="h2" font="name" className="about-headline" play="inspect">
            I like knowing how things work
          </KineticHeadline>
        </header>

        <div className="about-grid">
          <div className="about-col about-col--story">
            <p className="about-standfirst">{STORY}</p>
            {/* a note in the margin, in pen */}
            <p className="about-aside">
              <span className="about-aside-label">Favourite subjects</span>
              <span className="about-aside-pen">math &amp; quantum physics (and computers, obviously)</span>
            </p>
          </div>

          <aside className="about-col about-col--rail" aria-labelledby="about-school-title">
            <h3 className="about-rail-kicker" id="about-school-title">Education</h3>
            {EDUCATION.map(({ school, degree, period, mark: [figure, of], url }) => {
              const [title, field] = degree.split(', ');
              return (
                <div className="about-degree" key={school}>
                  <p className="about-degree-when">{period}</p>
                  <p className="about-degree-what">
                    <span>{title} in</span> {field}
                  </p>
                  <p className="about-degree-where">
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      {school}
                    </a>
                  </p>
                  <p className="about-degree-mark">
                    <b>{figure}</b> {of}
                  </p>
                </div>
              );
            })}
          </aside>
        </div>

        <Asked />

        <OffTheClock />
      </div>
    </section>
  );
}
