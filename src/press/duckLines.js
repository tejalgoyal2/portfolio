/**
 * Everything the duck says. It has opinions, manners and no idea. When you add a line: short,
 * lower case, said with a straight face, and with a thought in it somewhere. A duck being a
 * duck about something real is funny; a random word isn't. {name} is whoever it's talking to,
 * and a line with one in it is only used once it knows.
 */

// ---- the first time: who are you?
export const WHO = ['oh. a visitor. quack. what do they call you?', 'quack. i’m the duck. and you are?'];
export const PLEASED = [
  '{name}. i’ll remember that. there’s plenty of room in here',
  '{name}. good name. i’ll keep it under my wing',
  '{name}. easy to quack. thank you for that',
];
/** They'd rather not, or that wasn't a name. */
export const NO_NAME = ['fair enough. i’ll call you bread. from me that’s a compliment', 'not a name, but i respect it. i’ll call you bread'];
export const RENAMED = ['{name}. updated. that took the whole brain'];
export const YOU_ARE = ['you’re {name}. i remember exactly one thing, and it’s that'];
export const FORGET = ['forget what?'];

// ---- and when they come back
export const BACK = [
  '{name}. you came back. i told everyone you would. it’s just me here',
  '{name}! i had a thought while you were gone. it left too',
  'oh, it’s {name}. act natural',
];
export const SOON = ['back already, {name}? i’ve only blinked one eye', '{name}. quick, pretend we were working'];
export const LATE = ['{name}. {days} days. i counted. then i lost count, then i guessed {days}', '{days} days, {name}. in duck years that’s also {days} days'];
/** They've been here, but never said who they were. */
export const SEEN = ['i know you. i never forget half a face', 'you again. good. i was about to look busy'];

// ---- somebody asks something
export const ANSWERS = [
  'i have two eyes and they disagree on this',
  'let me look at it with the other eye',
  'socrates kept asking that too. look how it went for him',
  'i think, therefore i am. actually i don’t, and here i am anyway',
  'a man with a cat in a box asked me the same thing. i said let the cat out',
  'if a tree falls in a forest, that’s a beaver. next question',
  'i’d say 60/40. don’t ask me of what',
  'good question. i wrote it down on the water',
  'i floated on that for a while. that’s all i did. i floated',
  'i looked it up. up is mostly sky',
  'yes. no. sorry, i was answering two other questions',
  'ask me again when i’m facing the other way',
  'give me a grain first. knowledge is free, i’m not',
  'newton got an apple for thinking this hard. i’d have taken a grain',
];

// ---- or just says something
export const SAYS = [
  'quack quack. it loses something in translation',
  'i’d nod, but the whole neck goes',
  'i’m very calm about this. you should see my feet',
  'i believe you. i also believed the decoy',
  'i see. out of both sides of my head',
  'that went in one ear. ducks have ears, by the way. nobody ever asks',
  'bold. i once walked into a glass door with the same confidence',
  'noted. by which i mean i blinked',
  'say it again but slower. no, i got it. i just like the company',
  'my grandmother used to say that. she was an egg at the time',
  'i came out of an egg with no instructions. i’m doing my best',
  'if it walks like a bug and crawls like a bug, it’s a feature',
  'one day we’ll look back on this. i can do it now, my neck turns',
  'everyone explains their code to the rubber one. not one of them has asked how i am',
  'you type like someone who’s never been chased by a goose',
  'sharp point. mine’s more rounded',
  'water off my back, honestly',
  'i had a point here. it flew south',
  'ah shit, my claude’s usage is full',
  'listen, {name}. nobody tells you this, but bread floats',
  '{name}, i’d trust you with my last grain. please don’t test that',
];

// ---- some things it does notice
export const LONG = ['that’s a lot of words. i lined them up behind me, like ducklings', 'i read all of it. twice. i can’t read'];
export const SHORT = ['a person of few words. i only have the one', 'say more. or don’t. i’m paid the same'];
export const LOUD = ['why are we shouting. is there a dog', 'i heard you. the pond heard you'];
export const HI = ['hello. you look tall from down here', 'hi. i was just pretending to be busy'];
export const THANKS = ['don’t thank me. really. i did nothing', 'you’re welcome. i also accept grain'];
export const BYE = ['leaving? i’ll be in the corner. i live here', 'bye. i’ll go back to looking thoughtful'];
export const BOT = ['no. i’m the one thing on this page that isn’t intelligent, artificially or otherwise', 'i’m a drawing of a duck. we both know that, and it’s going well'];
export const BREAD = ['you said bread. i heard nothing before it and nothing after', 'don’t say that word unless you’re holding some'];
export const QUACK = ['your accent’s terrible, but thank you for trying', 'my mother’s fine, thanks for asking'];
export const HIM = ['tejal? nice human. gave me a whole corner', 'he drew me in about five lines. i’ve never needed a sixth'];

// ---- what it says out loud, now and then, and about where you are
export const ASIDES = ['psst. i have opinions', 'stuck? explain it to me. i’ll stand here', 'i’m calm on top. don’t look at the feet'];
export const ABOUT = {
  hero: ['that cube solves itself. must be nice'],
  about: ['he likes knowing how things work. i like that they float'],
  skills: ['mine are swimming and standing. in that order'],
  certificates: ['he did his homework. i ate mine'],
  projects: ['there’s a bug up there. professionally, i should eat it'],
  experience: ['my last job was also in a corner'],
  writing: ['i can’t read, but i love the paper'],
  contact: ['say hi to him. he won’t bite. i might'],
};
export const CURSOR = 'you can swap your cursor, top right. i’d take the rocket';
