import * as L from './duckLines';

/**
 * What the duck makes of what it's told. There's nothing clever here, on purpose: it remembers
 * one thing (your name, in this browser and nowhere else), it can tell a question from a remark,
 * and it notices a few words. The rest is the next line off the top (duckLines.js).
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
const NOT_A_NAME = /^(no|nope|nah|never|none|nobody|why|what|who|how|skip|pass|quack|hi|hey|hello|yo|sup|ok|okay|yes|lol|idk|guess|secret|not telling|i don.?t|i won.?t|none of)\b/i;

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

export function makeMind(memory, save = () => {}) {
  const me = { name: '', last: 0, ...memory };
  let asked = false;
  const keep = (name) => save({ name: (me.name = name) });
  const days = () => (me.last ? Math.floor((Date.now() - me.last) / DAY) : 0);
  const say = (kind) => deal[kind]((line) => me.name || !line.includes('{name}')).replaceAll('{name}', me.name).replaceAll('{days}', days());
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
      if (/\bforget (me|my name|it|this|that|everything)\b/i.test(t)) return keep(''), say('FORGET');
      if (/\b(what.?s|what is|remember|know) my name\b|^who am i\b/i.test(t) && me.name) return say('YOU_ARE');
      const name = nameIn(t, was);
      if (name) return keep(name), say(was ? 'PLEASED' : 'RENAMED');
      if (was) return keep(PET), say('NO_NAME');
      if (/\p{Lu}{4}/u.test(t) && t === t.toUpperCase()) return say('LOUD');
      if (/\bquack/i.test(t)) return say('QUACK');
      if (/\b(bread|grains?|seeds?|crumbs?|toast|baguette)\b/i.test(t)) return say('BREAD');
      if (/\b(are|r) (you|u)\b.*\b(bot|robot|ai|real|human|person|duck|llm|gpt|claude)\b/i.test(t)) return say('BOT');
      if (/\b(tejal|hir(e|ing))\b/i.test(t)) return say('HIM');
      if (words <= 5 && /\b(thanks|thank you|thx|ty|cheers|merci)\b/i.test(t)) return say('THANKS');
      if (words <= 5 && /^(hi|hey|hello|yo|hiya|good (morning|evening|afternoon))\b/i.test(t)) return say('HI');
      if (words <= 5 && /\b(bye|goodbye|cya|see (you|ya)|good ?night|gtg)\b/i.test(t)) return say('BYE');
      if (t.length > 140) return say('LONG');
      if (ASKS.test(t)) return say('ANSWERS');
      if (words === 1 && Math.random() < 0.5) return say('SHORT');
      return say('SAYS');
    },
  };
}
