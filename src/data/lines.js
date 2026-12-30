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

/** The front page's paragraph. Said to whoever's reading, like everything here: write it the way you'd say it to them. */
export const DECK =
  'Hi, I’m Tejal. The nicest thing you can say about something I made is “oh, that was easy.” It never was, but that’s my problem, not yours. I build AI and software at BCI, one of Canada’s largest investors, for people making decisions with very real money.';

/** The Profile's paragraph. It carries straight on from the headline over it, "I like knowing how things work". */
export const STORY =
  'The quickest way to find out is to break them. So I built the heart of a database from scratch, then crashed it 592 times to see what it would lose. (Nothing.) At work I built an AI that fixes broken tests, then a second one to make sure the first isn’t cheating. I’m much nicer to people.';

/**
 * Three questions, and what each one turned into: [the question, its name, where it is,
 * the answer]. An answer has the name in it, once: that's the link. `{days}` is bide's streak.
 * Each has a figure of its own in src/press/Asked.jsx. One hook and two short sentences, for somebody
 * who's never heard of it: enough to want to click, and no word they'd have to look up.
 */
export const QUESTIONS = [
  ['Your bus is two minutes away. Is it, though?', 'bide', 'https://bide.tgoyal.me',
    'bide puts every bus in Victoria on a live map and makes its own guess. It’s beaten the official one {days} days in a row.'],
  ['Can you out-think an AI at 300 km/h?', 'pitwall', 'https://pitwall.tgoyal.me',
    'Stop for new tyres at the wrong moment and you’ve lost the race. pitwall puts you up against an AI that’s very good at picking the right one.'],
  ['What if your budget talked back?', 'dime', 'https://dime.tgoyal.me',
    'Text dime what you spent, the way you’d text a friend. It keeps the books, and it has opinions about your $16 sandwich.'],
];
