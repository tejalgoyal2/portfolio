import { useLayoutEffect, useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PROJECTS, LEADS } from '../data/projects';
import KineticHeadline from '../press/KineticHeadline';
import Bug from '../press/Bug';
import Story from '../press/Story';
import { useBideDays } from '../life/bide';
import { primaryLink } from '../../lib/agent-content';

/**
 * FOR WHOEVER WORKS ON PROJECTS NEXT
 *
 * What it is: four lead projects as case files on tiles that turn over (src/press/Story.jsx),
 * then "More projects", a contents list, a line each. The first SHOWN are always there and
 * the rest open and close.
 * To add one: an entry in src/data/projects.js (that file says what each field is). It shows
 * up in the list; to make it a lead, put its name in LEADS there, and give it a `why`, a few
 * `facts` and a `wave`. Its icon, tags, the machine pages and the /mcp server follow by themselves.
 * Rules: say what it is and why it was made, in words anyone would use. A number only if it's
 * worth one, and true. The three smaller tiles are as tall as their longest side, so keep
 * `why` to about 45 words and `long` to about 100: anything past that goes in `more`, which
 * only the machine pages print.
 * A bug lives by the heading (src/press/Bug.jsx). It dares you to click it, till you have.
 * What the heading does is `sling` in src/life/headPlay.js.
 * Not used yet: a picture or a few seconds of video on the back of a tile.
 */
const STORIES = LEADS.map((n) => PROJECTS.find((p) => p.name === n)).filter(Boolean);
const REST = PROJECTS.filter((p) => !LEADS.includes(p.name));
const SHOWN = 4;
const WHERE = (p) => (p.links?.live ? 'live' : p.links?.github ? 'code' : p.links?.youtube ? 'demo' : null);

function Entry({ project, i }) {
  const { name, eli5 } = project;
  const href = primaryLink(project);
  const where = WHERE(project);
  const head = (
    <>
      <span className="ed-name">{name}</span>
      <span className="ed-leader" aria-hidden="true" />
      {where ? (
        <span className="ed-where">
          {where} <span aria-hidden="true">↗</span>
        </span>
      ) : (
        <span className="ed-where ed-where--none">in the archive</span>
      )}
    </>
  );
  return (
    <li className="ed-entry" data-name={name} style={i === undefined ? undefined : { '--i': i }}>
      {href ? (
        <a className="ed-row" href={href} target="_blank" rel="noopener noreferrer">
          {head}
        </a>
      ) : (
        <span className="ed-row">{head}</span>
      )}
      <p className="ed-line">{eli5}</p>
    </li>
  );
}

export default function Projects() {
  const days = useBideDays();
  const [open, setOpen] = useState(false);
  const title = useRef(null);
  const moved = useRef(false);
  // the page under it moves, so everything that's timed to the scroll is worked out again
  useLayoutEffect(() => {
    if (!moved.current) return;
    ScrollTrigger.refresh();
    // closed from its far end: back to where the list starts, or you'd be somewhere else entirely
    const top = title.current.getBoundingClientRect().top;
    if (!open && top < 60) window.__lenis?.scrollTo(window.scrollY + top - 120, { immediate: true, force: true });
  }, [open]);
  const toggle = () => {
    moved.current = true;
    setOpen((o) => !o);
  };
  const more = (where) => (
    <button type="button" className="cf-also-more" aria-expanded={open} aria-controls="more-projects" onClick={toggle}>
      {open ? 'Show fewer' : where === 'top' ? `Show all ${REST.length}` : `${REST.length - SHOWN} more`} <span aria-hidden="true">↓</span>
    </button>
  );
  return (
    <section className="projects" id="projects" aria-label="Projects" data-ground="paper" data-section="projects">
      <div className="press-container cf-stage">
        {/* the bug keeps to the paper beside the headline, never over the stories */}
        <div className="cf-headrow">
          <Bug />
          <header className="cf-head" data-depart="lift">
            <span className="kicker">Projects</span>
            <KineticHeadline as="h2" font="impact" className="cf-headline" play="sling">
              {'What I’ve built,\nand why'}
            </KineticHeadline>
          </header>
        </div>

        <div className="cf-front">
          {STORIES.map((p, i) => (
            <Story key={p.name} project={p.name === 'bide' ? { ...p, facts: [[String(days), p.facts[0][1]], ...p.facts.slice(1)] } : p} index={i + 1} lead={i === 0} />
          ))}
        </div>

        <div className="cf-also" ref={title}>
          <p className="cf-also-title">More projects</p>
          {more('top')}
        </div>
        <ul className="edition" data-arrive-items="paste">
          {REST.slice(0, SHOWN).map((p) => (
            <Entry key={p.name} project={p} />
          ))}
        </ul>
        <ul className="edition edition--rest" id="more-projects" hidden={!open}>
          {REST.slice(SHOWN).map((p, i) => (
            <Entry key={p.name} project={p} i={i} />
          ))}
        </ul>
        <div className="cf-also-foot">{more('foot')}</div>
      </div>
    </section>
  );
}
