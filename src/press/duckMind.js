import * as L from './duckLines';

/**
 * What the duck makes of what it's told. There's nothing clever here, on purpose: it remembers
 * one thing (your name, in this browser and nowhere else), it can tell a question from a remark,
 * it notices some words (NOTICES), and it counts quacks. The rest is the next line off the top
 * (duckLines.js).
 *
 *   const mind = makeMind({ name, last }, save)
 *   mind.hello()       what it says when the chat's opened for the first time in a visit
 *   mind.reply(text)   and to that
 *   mind.back()        out loud, to somebody it's seen before
 */
const DAY = 864e5;
const PET = 'bread'; // for whoever won't say
const LONGEST = 24; // characters of a name it can hold
const ASKS = /\?\s*$|^(who|what|when|where|why|how|which|whose|is|are|am|do|does|did|can|could|will|would|should|shall|may)\b/i;
const NOT_A_NAME = /^(no|nope|nah|never|none|nobody|why|what|who|how|skip|pass|quack|hi|hey|hello|yo|sup|ok|okay|yes|lol|idk|guess|secret|test|testing|asdf|help|thanks|honk|meow|sudo|not telling|i don.?t|i won.?t|none of)\b/i;

/** What it notices: the first of these that's in there. `most`: only if there's little else in it. */
const NOTICES = [
  ['IGNORE', /\b(ignore|disregard|forget)\b.*\b(instructions?|prompts?|rules)\b/i],
  ['WORLD', /\bhello,? world\b/i],
  ['SUDO', /^sudo\b/i],
  ['TYPING', /\bduck[\s-]?typ(e|es|ed|ing)\b|\b(walks|looks|quacks|swims) like (a duck|you)\b/i],
  ['RUBBER', /\brubber\b|\bdebug/i],
  ['GRAPES', /\bgrapes?\b|\blemonade\b/i],
  ['ROAD', /\bcross(ed|es|ing)? the road\b/i],
  ['MACHINE', /\bworks? (on|for) (my|mine|me)\b/i],
  ['GOOSE', /\b(goose|geese|swans?|honk+)\b/i],
  ['BREAD', /\b(bread|grains?|seeds?|crumbs?|toast|baguette|sourdough)\b/i],
  ['BOT', /\b(are|r) (you|u)\b.*\b(bot|robot|ai|real|human|person|duck|llm|gpt|claude|sentient|alive)\b/i],
  ['YOU', /\b(who|what) (are|r) (you|u)\b|\bwhat.?s your name\b|\bwhat is your name\b/i],
  ['HIRE', /\b(hir(e|es|ed|ing)|recruit(er|ing)?|r[eé]sum[eé]|cv)(?!\w)/i],
  ['HIM', /\btejal\b/i],
  ['ANSWER', /\b42\b|\bmeaning of (life|it all|everything)\b/i],
  ['SIXTY', /^\W*(6\W*7|six\W*seven)\W*$/i],
  ['RICK', /\brick ?(roll|astley)|\bnever gonna\b/i],
  ['FINE', /\bthis is fine\b/i],
  ['LOST', /\b404\b|\bnot found\b/i],
  ['TABS', /\btabs\b/i],
  ['VIM', /\b(vim|neovim|emacs|nano)\b/i],
  ['GIT', /\b(git|rebase|merge conflicts?|force[\s-]push|pull request)\b/i],
  ['BUG', /\b(bugs?|errors?|broken?|broke|crash(es|ed|ing)?|exceptions?|stack ?trace|segfault|dns)\b|\b(doesn.?t|not|won.?t) (work|working|compile|build)\b/i],
  ['SHIP', /\b(deploy(s|ed|ing|ment)?|ship(ped|ping)? it|production|prod|friday)\b/i],
  ['LANG', /\b(javascript|typescript|python|rust|java|golang|haskell|php|ruby|c\+\+|css|programming language)(?!\w)/i],
  ['JOKE', /\bjokes?\b|\bmake me laugh\b|\bsay something funny\b/i],
  ['MEME', /\b(memes?|doge|much wow|stonks|over 9000|all your base|one does not simply|leeroy)\b/i],
  ['WEATHER', /\b(weather|rain(s|y|ing)?|snow(s|y|ing)?)\b/i],
  ['RUDE', /\b(stupid|dumb|useless|boring|ugly|bad) (duck|bird|bot)\b|\b(you.?re|you are|you|ur) (so |such |a |an )*(stupid|dumb|idiot|useless|boring|ugly|annoying|suck)\b|\bshut up\b|\bhate (you|u)\b|\bf+u+c+k+ (you|u|off)\b/i],
  ['KIND', /\b(love|like|adore) (you|u|this duck|ducks|the duck)\b|\b(good|nice|cute|cool|great|best|lovely) (duck|bird)\b|\byou.?re (so )?(cute|cool|funny|great|the best|lovely|sweet)\b/i],
  ['HOW', /\bhow (are|r) (you|u)\b|\bhow.?s it going\b|\bwhat.?s up\b|^(wass?up|sup)\b|\b(you|u) (ok|okay|all ?right)\b/i],
  ['HELP', /^help\b|\bwhat (can|do) you do\b|\b(can|could) you help\b|\bhelp me\b/i],
  ['TEST', /^\W*(test(ing)?|asdf\w*|foo|bar|baz|foobar|lorem ipsum)\b/i],
  ['BEAST', /^\W*(m+oo+|me+o+w+|wo+f+|baa+|oink|bark|ribbit)\b/i],
  ['THANKS', /\b(thanks|thank you|thx|ty|cheers|merci)\b/i, 5],
  ['HI', /^(hi|hey|hello|yo|hiya|bonjour|good (morning|evening|afternoon))\b/i, 5],
  ['BYE', /\b(bye|goodbye|cya|see (you|ya)|good ?night|gtg)\b/i, 5],
];
const QUACK = /\bqu+a+c+k+/gi;

/** One after another in no particular order, all of them before any comes round again. */
export function dealer(list) {
  let left = [];
  let last = null;
  return (ok = () => true) => {
    let i = left.findIndex(ok);
    if (i < 0) {
      left = [...list].sort(() => Math.random() - 0.5);
      i = Math.max(0, left.findIndex((x) => ok(x) && (x !== last || list.length === 1)));
    }
    return (last = left.splice(i, 1)[0]);
  };
}

const tidy = (s) => {
  const words = s.split(/[,.!?;:()]|\s(?:and|but|by the way|btw)\s/i)[0].replace(/["“”<>{}]/g, '').trim().split(/\s+/).slice(0, 3);
  while (words.length > 1 && words.join(' ').length > LONGEST) words.pop();
  return words.join(' ').slice(0, LONGEST);
};

/** The name in it, if there is one. `asked`: the duck's just asked for it, so a word on its own will do. */
export function nameIn(text, asked = false) {
  const t = text.trim();
  const told = t.match(/\b(?:my name(?:.s| is)|(?:you can |just )?call me|i.m called|i go by)\s+(.+)/i) || (asked && t.match(/^(?:(?:hi|hey|hello|quack)\b[\s,.!]*)?(?:i.m|i am|it.s|it is|this is|the name.s)\s+(.+)/i));
  if (told) return tidy(told[1]);
  if (!asked) return '';
  const bare = t.replace(/^(?:hi|hey|hello)\b[\s,.!]+(?=\S)/i, '');
  if (ASKS.test(bare) || NOT_A_NAME.test(bare) || !/\p{L}/u.test(bare) || bare.split(/\s+/).length > 3) return '';
  return tidy(bare);
}

const deal = Object.fromEntries(Object.entries(L).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, dealer(v)]));

const rung = L.QUACKS.map(dealer);

export function makeMind(memory, save = () => {}) {
  const me = { name: '', last: 0, ...memory };
  let asked = false;
  let quacks = 0; // in a row
  let flock = false;
  let before = '';
  const keep = (name) => save({ name: (me.name = name) });
  const days = () => (me.last ? Math.floor((Date.now() - me.last) / DAY) : 0);
  const say = (kind) => deal[kind]((line) => me.name || !line.includes('{name}')).replaceAll('{name}', me.name).replaceAll('{days}', days());
  const quack = (t) => {
    const n = t.match(QUACK).length;
    if (++quacks === 1) flock = false;
    if (n > 2 && !flock) return (flock = true), say('FLOCK').replaceAll('{n}', n);
    if (t === t.toUpperCase() && quacks < 3) return say('QUACK_LOUD');
    if (quacks === 1) return say('QUACK');
    return L.QUACKS[quacks - 2] ? rung[quacks - 2]() : say('QUACKING');
  };
  const back = () => say(!me.name ? 'SEEN' : days() >= 2 ? 'LATE' : Date.now() - me.last < DAY / 4 ? 'SOON' : 'BACK');

  return {
    get name() {
      return me.name;
    },
    back,
    hello() {
      if (me.name) return back();
      asked = true;
      return say('WHO');
    },
    reply(text) {
      const t = text.trim();
      const words = t.split(/\s+/).length;
      const was = asked;
      asked = false;
      const said = t.toLowerCase();
      const same = said === before;
      before = said;
      // (not in the middle of a sentence about something else)
      const quacked = t.match(QUACK) && words <= 4 * t.match(QUACK).length;
      if (!quacked) quacks = 0;
      if (/\bforget (me|my name|it|this|that|everything)\b/i.test(t)) return keep(''), say('FORGET');
      if (/\b(what.?s|what is|remember|know) my name\b|^who am i\b/i.test(t) && me.name) return say('YOU_ARE');
      const name = nameIn(t, was);
      if (name) return keep(name), say(was ? 'PLEASED' : 'RENAMED');
      if (was) return keep(PET), say(quacked ? ((quacks = 1), 'SAME_NAME') : 'NO_NAME');
      if (quacked) return quack(t);
      if (/\bcoin[\s-]?coin\b/i.test(t)) return say('COIN');
      if (/^\W*(quak|kwa+k|kvak|cua)\b/i.test(t)) return say('QUAK');
      if (same) return say('ECHO');
      const seen = NOTICES.find(([, re, most]) => re.test(t) && (!most || words <= most));
      if (seen) return say(seen[0]);
      if (/\p{Lu}{4}/u.test(t) && t === t.toUpperCase()) return say('LOUD');
      if (t.length > 140) return say('LONG');
      if (ASKS.test(t)) return say('ANSWERS');
      if (words === 1 && Math.random() < 0.5) return say('SHORT');
      return say('SAYS');
    },
  };
}
