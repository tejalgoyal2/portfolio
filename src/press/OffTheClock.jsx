/**
 * FOR WHOEVER WORKS ON THIS NEXT: to add a hobby, add a desk to DESKS (four fit a row), and
 * the same lines to `offTheClock` in src/data/profile.js, which tells the machines. A desk
 * is a true thing said plainly, and one more line. The masthead's right corner is for a
 * small joke a newspaper might make there (it was the date, now it's the price).
 *
 * Off the clock, as the Weekend Edition: a small boxed insert under the
 * Profile with its own little masthead, the things I do away from a keyboard
 * filed under the paper's sections the way a weekend supplement would run
 * them. Plain type, set with care; nothing to click.
 */
const DESKS = [
  { desk: 'Sports', lead: 'I played badminton at state level.', more: 'I’ve also run the TC10K, slowly.' },
  { desk: 'Puzzles', lead: 'I solve Rubik’s cubes for speed.', more: 'The one on this page solves itself as you scroll down.' },
  { desk: 'Kitchen', lead: 'I bake a banana bread I’m proud of.', more: 'Brownies, too. Cookies, too.' },
  { desk: 'Community', lead: 'My brother and I started an NGO.', more: 'It has planted 1,000+ trees and taught 200+ underprivileged kids.' },
];

export default function OffTheClock() {
  return (
    <section className="weekend" aria-labelledby="weekend-title">
      <header className="weekend-mast">
        <span className="weekend-meta">Off the clock</span>
        <h3 className="weekend-title" id="weekend-title">
          The Weekend Edition
        </h3>
        <span className="weekend-meta weekend-meta--end">Back on Monday</span>
      </header>
      <div className="weekend-desks">
        {DESKS.map(({ desk, lead, more }) => (
          <article className="weekend-desk" key={desk}>
            <p className="weekend-flag">{desk}</p>
            <p className="weekend-lead">{lead}</p>
            <p className="weekend-more">{more}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
