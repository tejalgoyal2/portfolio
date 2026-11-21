import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SKILL_NODES, SKILL_USED } from '../data/skills';
import KineticHeadline from '../press/KineticHeadline';
import { startSkillArrive } from '../life/skillArrive';
import { afterPrint } from '../life/idle';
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
 * one and it rolls over to its icon, and the two reels under the headline spin round to it.
 * Left alone, one rolls over by itself now and then, until somebody's tried it.
 * Not used yet: a skill lighting up the projects it was used in.
 */
const ALL = SKILL_NODES.flatMap((g) => g.items);
const REEL = [[prefs.fine ? 'Point at one' : 'Tap one', 'to see where I’ve used it.'], ...ALL.map((s) => [s, SKILL_USED[s]])];

/**
 * Two reels, like a fruit machine's: every skill on one, what it did on the other, in the
 * page's order. They turn to whichever's asked for, past all the ones between, and the
 * second stops just after the first.
 */
function Reels({ at, far }) {
  return (
    <div className={`reels${at ? ' is-on' : ''}`} aria-hidden="true" style={{ '--at': at, '--spin': `${Math.min(0.85, 0.42 + far * 0.022).toFixed(2)}s` }}>
      {[0, 1].map((side) => (
        <div className="reel-window" key={side}>
          <ul className="reel-strip">
            {REEL.map((line, i) => (
              <li key={i}>{line[side]}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function Skills() {
  const ref = useRef(null);
  // the skill being pointed at (it stays up until the next), and how far round that is from the last
  const [{ at, far }, turn] = useState({ at: 0, far: 0 });
  const point = (to) => turn((was) => (was.at === to ? was : { at: to, far: Math.abs(to - was.at) }));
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
          <KineticHeadline as="h2" font="impact" className="skills-headline" play="hammer">
            What I build with
          </KineticHeadline>
          <Reels at={at} far={far} />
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
