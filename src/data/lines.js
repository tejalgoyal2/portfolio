// The page's own sentences that more than one place says: the page renders them, and
// src/data/profile.js hands the same ones to the machine layer, so they can't drift apart.
// The bus streak in them is live (src/life/bide.js); `days` is the number to say.

/**
 * How bide's predictions have done against BC Transit's. The page asks /api/bide for tonight's
 * number; this is what it says until that answers (and to anything that never asks).
 */
export const BIDE = { days: 49, predictions: 129, through: '2026-12-22' }; // predictions in millions

/** The front page's headline, in its two lines, and what the loupe finds under it: the draft (src/press/Loupe.jsx). */
export const HEADLINE = 'I build the version\nthat just works';
export const DRAFT = [['I', ['broke'], 'the', 'version'], ['that', 'just', ['worked']]];

/** The front page's paragraph. */
export const deck = (days = BIDE.days) =>
  `I’m Tejal. At work, I’ve built AI for one of Canada’s biggest investment managers, where mostly right is still wrong. For fun, I built something that guesses when the bus will come. It beat the bus company’s own guess ${days} days in a row.`;

/** The four numbers beside the Profile: [figure, what it is]. */
export const NUMBERS = [
  ['$9.6B', 'in trades had gone missing from a report. I found them.'],
  ['200+', 'new co-op students have sat through my advice.'],
  ['1.4M', 'job postings read by a bot, so I don’t have to.'],
  ['100%', 'of this year’s F1 races watched, whatever the time zone.'],
];
