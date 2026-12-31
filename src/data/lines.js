// The page's own sentences that more than one place says: the page renders them, and
// src/data/profile.js hands the same ones to the machine layer, so they can't drift apart.
// The bus streak in them is live (src/life/bide.js); `days` is the number to say.

/**
 * How bide's predictions have done against BC Transit's. The page asks /api/bide for tonight's
 * number; this is what it says until that answers (and to anything that never asks).
 */
export const BIDE = { days: 56, predictions: 147, through: '2026-12-29' }; // predictions in millions

/** The front page's headline, a string a line. */
export const HEADLINE = ['Building', 'software that', 'feels obvious'];

/** How to write to me. The page, the plain page and everything made for machines say it from here. */
export const EMAIL = 'itejalgoyal@gmail.com';

/**
 * The front page's paragraph, right under "Building software that feels obvious". What I do and how, said
 * straight: no comparisons with showers or anything else (it had one; he called it "not clever, not
 * interesting, not natural"), no employer (that's in Experience) and no numbers.
 */
export const DECK =
  'Hi, I’m Tejal. It takes a ridiculous amount of work to make software look like it took none, and that’s my favourite part. I’ll have two AIs argue over an answer until it holds up, then hide the whole fight behind one button. You press it, it works, and you never hear a thing.';

/**
 * The Profile's paragraph. It carries straight on from the headline over it, "I like knowing how things
 * work", and hands over to the three questions under it. It's about me, so nothing I've made is in it.
 */
export const STORY =
  'Which makes AI a funny thing to fall for: it works, and nobody on earth can fully tell you why. So I poke it, try to trick it, and go through its answers like a very suspicious customs officer. When it surprises me, that’s a good day. When I find out why, that’s a better one. (I’m like this about buses, race cars and sandwiches too. You’ll see.)';

/**
 * Three questions, and what each one turned into: [the question, its name, where it is, the answer,
 * and if there's more of it somewhere else: { name, href, says }]. An answer has the name in it, once.
 * `{days}` is bide's streak. Each has a figure of its own in src/press/Asked.jsx. One hook and two short
 * sentences, for somebody who's never heard of it: enough to want to click, and no word they'd have to
 * look up. (A * in a question is only a wink. It isn't explained anywhere on the page: his call.)
 */
export const QUESTIONS = [
  // (Vancouver runs on TransLink's timetable, not on live buses, so it isn't called live)
  ['Your bus is two minutes away. Is it, though?', 'bide', 'https://bide.tgoyal.me',
    'bide puts every bus in Victoria on a live map and makes its own guess. It’s beaten the official one {days} days in a row.',
    { name: 'Vancouver', href: 'https://bide-vancouver.tgoyal.me', says: 'Vancouver has a map of its own now, SkyTrains and all.' }],
  // 378 km/h: Bottas's Williams in qualifying at Baku, 2016, by the team's own telemetry (williamsf1.com; Pirelli says the
  // same). In a race it's 372.5, Mexico the same year. The AI: 0.6 ms for the whole grid, 9.4 s a call for a 70-billion
  // language model on the same decisions (pitwall's README), and 378 km/h for 9.4 s is 987 m
  ['Can you out-think an AI at 378 km/h*?', 'pitwall', 'https://pitwall.tgoyal.me',
    'It’s Formula 1, and you pick when to stop for tyres. pitwall’s AI weighs up every car in the race and decides in 0.0006 seconds. A chatbot took nine, and by then you’re a kilometre down the road.'],
  ['What if your budget talked back?', 'dime', 'https://dime.tgoyal.me',
    'Text dime what you spent, the way you’d text a friend. It keeps the books, and it has opinions about your $16 sandwich.'],
];
