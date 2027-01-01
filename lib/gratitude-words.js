// Words that never go up on the gratitude sheet without a person looking first (lib/gratitude.js).
// Nothing's refused: a word that's caught waits at /letters-admin. The AI that reads each stamp
// knows far more slang than this, so this only has to hold the plain cases, for when the AI
// can't be asked, and for what's already on the sheet.

/** Wherever they turn up, in the middle of a longer word too. */
export const ANYWHERE = [
  'fuck', 'shit', 'cunt', 'bitch', 'pussy', 'whore', 'slut', 'porn', 'asshole', 'arsehole', 'wank', 'bastard', 'twat', 'nigg', 'faggot',
  'retard', 'piss', 'bollock', 'hitler', 'suicide', 'nipple', 'boob', 'penis', 'vagina', 'dildo', 'orgasm', 'masturb', 'jizz', 'blowjob', 'handjob',
  'hentai', 'butthole', 'titties', 'dickhead', 'onlyfan', 'deeznut',
  // and the Hindi and Punjabi ones friends will try
  'chutiy', 'chootiy', 'bhosd', 'bhosad', 'madarch', 'maderch', 'behench', 'bhench', 'behnch', 'gaand', 'jhaat', 'jhant', 'bhadw', 'chodu', 'betichod',
];

/** Only as a word of its own, or with an s: they're inside too many good ones (peacock, skills, grapes, Essex, chutney). */
export const WHOLE = [
  'nazi', 'fuk', 'dick', 'cock', 'rape', 'rapist', 'kill', 'killer', 'killing', 'prick', 'fag', 'tit', 'sex', 'sexy', 'nude', 'kys', 'ass', 'arse', 'anal', 'anus',
  'cum', 'horny', 'milf', 'tranny', 'spic', 'chink', 'paki', 'hoe', 'thot', 'incel', 'semen', 'sperm', 'erection', 'boner',
  'lund', 'lauda', 'lawda', 'loda', 'lodu', 'randi', 'gandu', 'chut', 'choot', 'chod', 'harami', 'tatti', 'mc', 'bc', 'bkl', 'tharki',
];

/** Caught by the first list, and there's nothing wrong with them. */
export const FINE = ['shiitake', 'shitake', 'scunthorpe', 'niggle', 'pussycat', 'pussy willow'];
