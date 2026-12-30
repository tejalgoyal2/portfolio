import { useEffect, useRef } from 'react';
import KineticHeadline from '../press/KineticHeadline';
import OffTheClock from '../press/OffTheClock';
import CountUp from '../press/CountUp';
import { startCar } from '../life/car';
import { afterPrint } from '../life/idle';
import { scroll } from '../life/scroll';
import { onLayout } from '../life/layout';
import { QUESTIONS, STORY, numbers } from '../data/lines';
import { EDUCATION } from '../data/education';
import { useBideDays } from '../life/bide';

/**
 * FOR WHOEVER WORKS ON THE PROFILE NEXT
 *
 * What it is: who I am in two sentences, a few questions and what I built to answer them,
 * three numbers, where I studied, and what I do off the clock.
 * To change the words: src/data/lines.js (the paragraph, the questions, the numbers) and
 * src/data/education.js. The machines read the same ones.
 * Rules: first person, plain, true, and sincere. No adjectives about myself, no city, no
 * jokes at my own expense. A question has to fit on one line on a laptop.
 * Not used yet: a photo, printed in dots.
 *
 * The Profile, set as a feature. A question is a link to its answer, and gets marked in red
 * pencil when it's pointed at. The numbers count up once as they arrive. Nothing else moves
 * here: the headline sets itself like type, and a little car drives the rule under it as
 * you scroll.
 */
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
            <p className="about-standfirst">{STORY}</p>
            <ul className="about-asked" aria-label="Some of the questions, and what they turned into">
              {QUESTIONS.map(([question, name, href]) => (
                <li key={name}>
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    <span className="about-q">
                      <span className="about-q-mark">{question}</span>
                    </span>
                    <span className="about-a">
                      {name}
                      <span className="about-a-arrow" aria-hidden="true">↗</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <aside className="about-col about-col--rail" aria-labelledby="about-numbers-title">
            <p className="about-rail-kicker" id="about-numbers-title">By the numbers</p>
            <dl className="about-numbers">
              {numbers(days).map(([fig, label], i) => (
                <div className="about-num" key={i}>
                  <dt className="about-num-label">{label}</dt>
                  <dd className="about-num-fig">
                    <CountUp value={fig} />
                  </dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>

        <section className="about-school" aria-labelledby="about-school-title">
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
          {/* a note in the margin, in pen */}
          <p className="about-aside">
            <span className="about-aside-label">Favourite subjects</span>
            <span className="about-aside-pen">math &amp; quantum physics (and computers, obviously)</span>
          </p>
        </section>

        <OffTheClock />
      </div>
    </section>
  );
}
