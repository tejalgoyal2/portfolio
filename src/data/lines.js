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

/** The Profile's paragraph, under "I like knowing how things work". */
export const STORY =
  'I started out in electronics, spent time in a machine learning research lab, and ended up building software. One habit never changed: when a question won’t leave me alone, I build something that answers it.';

/**
 * A few of those questions, and what each one turned into: [the question, its name, where it is,
 * the answer]. An answer has the name in it, once: that's the link. `{days}` is bide's streak.
 * Each has a figure of its own in src/press/Asked.jsx.
 */
export const QUESTIONS = [
  ['How late is the bus, really?', 'bide', 'https://bide.tgoyal.me',
    'About three minutes, when it’s still half an hour out. That’s how early the official times lean. bide makes its own, and they’ve been closer {days} days in a row.'],
  ['Could an AI call a pit stop?', 'pitwall', 'https://pitwall.tgoyal.me',
    'It can. The one in pitwall was 2.3 times better at it than a tuned rule, on a season it had never seen. You can take the same car and try to beat it.'],
  ['Can tracking money feel like texting a friend?', 'dime', 'https://dime.tgoyal.me',
    'It can when texting is all you do. dime works out what you meant, files it, and tells you what a friend would.'],
];

/** The numbers, for the pages made for machines and recruiters: [figure, what it is]. */
export const numbers = (days = BIDE.days) => [
  [String(days), 'days in a row bide has predicted the city’s buses better than the official feed'],
  ['200+', 'new co-op students I’ve spoken to about finding a placement'],
  ['90+', 'countries this site gets visitors from each month'],
];
