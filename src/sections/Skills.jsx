import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SKILL_NODES, SKILL_USED } from '../data/skills';
import KineticHeadline from '../press/KineticHeadline';
import { startSkillArrive } from '../life/skillArrive';
import { afterPrint } from '../life/idle';
import { onLayout } from '../life/layout';
import { prefs } from '../life/prefs';

/**
 * FOR WHOEVER WORKS ON SKILLS NEXT
 *
 * What it is: the tools I've really used, in four groups, and what each was used for.
 * To add one: a line in src/data/skills.js (the skill, and where it did real work) and its
 * mark in src/data/skillIcons.js. Nothing here changes.
 * Rules: only what's done real work, and say what the work was. No levels, bars or stars.
 *
 * How it goes: when somebody slows down here the skills fly in as their icons and turn into
 * words (src/life/skillArrive.js); if they leave and come back, they do it again. Point at
 * one and it rolls over to its icon, and the line under the headline changes to it.
 * There's nothing of a skill on the page till its icon's landed, not even faintly, and they
 * come in early, so it never stands empty. Jump right past and they're simply there.
 * Left alone, one rolls over by itself now and then, until somebody's tried it.
 * Not used yet: a skill lighting up the projects it was used in.
 */
const ALL = SKILL_NODES.flatMap((g) => g.items);
const REEL = [[prefs.fine ? 'Point at one' : 'Tap one', 'to see where I’ve used it.'], ...ALL.map((s) => [s, SKILL_USED[s]])];

/**
 * Two windows, like a fruit machine's: the skill in one, what it did in the other. When
 * another's pointed at, the line that's up goes out over the top and the new one comes up
 * from below, straight after it, however far apart they are on the page. (It used to spin
 * past everything in between: too much. Tejal, 2026-12-25.)
 */
function Reels({ at, was }) {
  const ref = useRef(null);
  // the second window starts where the words in the first one end
  useLayoutEffect(() => {
    const fit = () => {
      const words = document.createRange();
      words.selectNodeContents(ref.current.querySelector('.reel-strip .is-now'));
      ref.current.style.setProperty('--wide', `${Math.ceil(words.getBoundingClientRect().width)}px`);
    };
    fit();
    return onLayout(fit); // (another size, or its face has come in)
  }, [at]);
  return (
    <div ref={ref} className={`reels${at ? ' is-on' : ''}`} aria-hidden="true">
      {[0, 1].map((side) => (
        <div className="reel-window" key={side}>
          <ul className="reel-strip">
            {REEL.map((line, i) => (
              <li key={i} className={i === at ? 'is-now' : i === was ? 'was' : undefined}>
                {line[side]}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function Skills() {
  const ref = useRef(null);
  // the skill being pointed at (it stays up until the next), and the one it took over from
  const [{ at, was }, turn] = useState({ at: 0, was: -1 });
  const point = (to) => turn((now) => (now.at === to ? now : { at: to, was: now.at }));
  // the slugs wait, unseen, for their icons from the very first paint (not
  // only once the arrival script has started), so the cells never show first
  useLayoutEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) ref.current?.classList.add('skills-await');
  }, []);
  useEffect(() => afterPrint(() => startSkillArrive(ref.current)), []);

  return (
    <section ref={ref} className="skills" aria-label="Skills" data-ground="paper" data-section="skills">
      <div className="press-container">
        <header className="skills-head" data-depart="lift">
          <span className="kicker">Skills</span>
          <KineticHeadline as="h2" font="impact" className="skills-headline" play="build">
            What I build with
          </KineticHeadline>
          <Reels at={at} was={was} />
        </header>

        <div className="skill-index">
          {SKILL_NODES.map((cat) => (
            <div className="skill-cat" key={cat.id}>
              <h3 className="skill-cat-label" data-arrive="paste">{cat.label}</h3>
              <ul className="skill-list">
                {cat.items.map((item) => (
                  <li
                    className="skill"
                    key={item}
                    data-skill={item}
                    onPointerEnter={() => point(ALL.indexOf(item) + 1)}
                  >
                    <span className="skill-word">{item}</span>
                    <span className="sr-only">: {SKILL_USED[item]}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
