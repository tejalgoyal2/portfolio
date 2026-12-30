import { useEffect, useRef } from 'react';
import KineticHeadline from '../press/KineticHeadline';
import Resume from '../press/Resume';
import { onSeen } from '../life/seen';
import RoadCar from '../press/RoadCar';
import GratefulFor from '../press/GratefulFor';
import { usePlainEdition } from '../press/usePlainEdition';
// the marks themselves (src/life/brands, from thesvg, MIT — see its LICENSE), as plain asset URLs
import gmailIcon from '../life/brands/gmail.svg?url';
import githubIcon from '../life/brands/github.svg?url';
import linkedinIcon from '../life/brands/linkedin.svg?url';

/**
 * FOR WHOEVER WORKS ON CONTACT NEXT
 *
 * What it is: how to reach me, my resume (public/resume.pdf: replace the file, nothing else),
 * the gratitude sheet, and the car.
 * Rules: the right-hand column belongs to the cube, which stays there on the screen while the
 * page goes by (src/gl/presence.js): keep it clear, or say in `measure` there that it isn't.
 * Everything's readable with nothing animated.
 * Not used yet: anything beside the gratitude sheet. Tejal's keeping that for something.
 *
 * Let's talk — the oxblood finale. The cube comes back out of the margin to
 * finish its solve beside the headline; under the gratitude sheet, the car
 * drives in along the road. Reveal is pure progressive enhancement with
 * zero ScrollTrigger dependency: the content is fully visible by default (no-JS
 * / reduced-motion). Only when JS runs with motion allowed do we add
 * `contact--anim` (which hides the blocks in CSS), and they come back as soon as
 * any of the heading shows (src/life/seen.js): never a blank red screen.
 */
// (the address is only ever put together when somebody goes for it, so it isn't lying about in
// the page for whatever collects them)
const ADDRESS = ['itejalgoyal', 'gmail', 'com'];
const LINKS = [
  { name: 'Email', mail: true, href: '#contact', text: `${ADDRESS[0]} [at] ${ADDRESS[1]} [dot] ${ADDRESS[2]}`, icon: gmailIcon },
  { name: 'GitHub', href: 'https://github.com/tejalgoyal2', text: 'github.com/tejalgoyal2', icon: githubIcon, external: true },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/in/tejalgoyal', text: 'linkedin.com/in/tejalgoyal', icon: linkedinIcon, external: true },
];

const mailTo = (e) => (e.currentTarget.href = `mailto:${ADDRESS[0]}@${ADDRESS[1]}.${ADDRESS[2]}`);
const going = ({ mail, external }) =>
  mail ? { onPointerDown: mailTo, onFocus: mailTo, onClick: mailTo } : external ? { target: '_blank', rel: 'noopener noreferrer' } : {};

export default function Contact() {
  const rootRef = useRef(null);
  const plain = usePlainEdition();

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    root.classList.add('contact--anim');

    return onSeen(root.querySelector('.contact-hd'), () => root.classList.add('is-in'), { part: 0.15, by: 0.85, passed: true });
  }, []);

  return (
    <section ref={rootRef} className="contact" id="contact" data-ground="red" data-section="contact">
      {/* Let's talk and the cube side by side: it finishes its solve here, beside the
          headline, not down at the foot of the page */}
      <div className="contact-lead">
        <div className="contact-inner">
          <header className="contact-hd">
            <p className="contact-kicker">What are you working on?</p>
            <KineticHeadline
              as="h2"
              font="impact"
              className="contact-title"
              spread={false}
              play="quote"
            >
              LET&rsquo;S TALK
            </KineticHeadline>
            <p className="contact-sub" data-ink>
              Whether it&rsquo;s a role, a project or half an idea, I&rsquo;d love to hear about it.
            </p>
          </header>

          <div className="contact-body">
            {/* where a letter's stamp would go: the resume (public/resume.pdf) */}
            <div className="contact-stamp-row">
              <Resume />
            </div>

            <ul className="contact-classified">
              {LINKS.map(({ name, href, text, icon, ...how }) => (
                <li className="contact-line" key={name}>
                  {/* the mark is a way in too (the text link carries the name for screen readers) */}
                  <a
                    href={href}
                    className="contact-line-label"
                    tabIndex={-1}
                    aria-hidden="true"
                    data-pen="rocket"
                    {...going(how)}
                  >
                    <img src={icon} alt="" width="22" height="22" loading="lazy" />
                  </a>
                  <a
                    href={href}
                    className="contact-line-link"
                    data-pen="rocket"
                    {...going(how)}
                  >
                    <span className="sr-only">{name}: </span>
                    {text}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="contact-cube" data-cube-home="contact" aria-hidden="true" />
      </div>

      <div className="contact-inner">
        <GratefulFor />

        <footer className="contact-colophon">
          <p className="contact-colophon-text">
            Written, set and occasionally broken by me (and Claude).{' '}
            <a {...plain.link}>Recruiter, or an AI agent? There’s a plain page for&nbsp;you.</a>
          </p>
        </footer>
      </div>
      <RoadCar />
      {plain.sheet}
    </section>
  );
}
