// The page's own sentences that more than one place says: the page renders them, and
// src/data/profile.js hands the same ones to the machine layer, so they can't drift apart.
// The bus streak in them is live (src/life/bide.js); `days` is the number to say.

/**
 * How bide's predictions have done against BC Transit's. The page asks /api/bide for tonight's
 * number; this is what it says until that answers (and to anything that never asks).
 */
export const BIDE = { days: 49, predictions: 129, through: '2026-12-22' }; // predictions in millions

/** The front page's headline, a string a line. */
export const HEADLINE = ['Building', 'software that', 'feels obvious'];

/** The front page's paragraph. */
export const DECK =
  'I’m Tejal. I like taking something slow or confusing and working on it until it feels simple. These days that’s at BCI, one of Canada’s largest institutional investors, where I build AI and data tools that people make real decisions with.';

/** The four numbers beside the Profile: [figure, what it is, what comes after the figure]. */
export const numbers = (days = BIDE.days) => [
  ['8.82', 'GPA in my master’s, in applied data science', '/9.0'],
  [String(days), 'days in a row bide has predicted the city’s buses better than the official feed'],
  ['200+', 'new co-op students I’ve spoken to about finding a placement'],
  ['90+', 'countries this site gets visitors from each month'],
];
