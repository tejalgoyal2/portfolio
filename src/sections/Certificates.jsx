import { useState } from 'react';
import KineticHeadline from '../press/KineticHeadline';
import Sentence from '../certs/Sentence';
import Seals from '../certs/Seals';
import Ticks from '../certs/Ticks';

/**
 * Certificates. DRAFT: three ways of showing them, to choose between on the
 * preview (?certs=sentence | seals | ticks). Once one is picked, the other two
 * and the switch go.
 */
const DRAFTS = {
  sentence: { label: 'Sentence', Body: Sentence },
  seals: {
    label: 'Seals',
    Body: Seals,
    title: 'One line each',
    deck: 'Every seal is a single unbroken line. The ones I’m still working on aren’t closed yet.',
  },
  ticks: { label: 'Ticks', Body: Ticks, title: 'Done, and doing', deck: 'Courses and training I’ve finished, and what I’m on now.' },
};

export default function Certificates() {
  const [draft, setDraft] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get('certs');
    return DRAFTS[asked] ? asked : 'sentence';
  });
  const { Body, title, deck } = DRAFTS[draft];
  return (
    <section className="certs" aria-label="Certificates" data-ground="paper" data-section="certificates">
      <div className="press-container">
        <div className="certs-draft" role="group" aria-label="Draft to look at" data-ui>
          {Object.entries(DRAFTS).map(([k, d], i) => (
            <button key={k} type="button" aria-pressed={k === draft} onClick={() => setDraft(k)}>
              {i + 1}. {d.label}
            </button>
          ))}
        </div>
        <header className="certs-head" data-depart="lift">
          <span className="kicker">Certificates</span>
          {title && (
            <KineticHeadline key={draft} as="h2" font="impact" className="skills-headline">
              {title}
            </KineticHeadline>
          )}
          {deck && <p className="certs-deck">{deck}</p>}
        </header>
        <Body key={draft} />
      </div>
    </section>
  );
}
