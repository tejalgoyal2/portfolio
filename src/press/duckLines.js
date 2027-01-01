/**
 * Everything the duck says. It has opinions, manners and no idea. When you add a line: short,
 * lower case, said with a straight face, and with a thought in it somewhere. A duck being a
 * duck about something real is funny; a random word isn't. {name} is whoever it's talking to,
 * and a line with one in it is only used once it knows. A joke everybody knows gets a nod, not
 * a retelling. What sets each of these off is in duckMind.js.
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
/** Asked who they were, they quacked. */
export const SAME_NAME = ['quack. that’s also my name. i’ll call you bread, to save confusion'];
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
  'it depends. that’s not a dodge, that’s most of engineering',
  'what would you tell a friend who asked you that? right. so, quack',
  'i know this one. i’d rather you found it. you’ll keep it longer',
  'somebody asked that on a forum in 2011, and then wrote “never mind, fixed it”',
  'yes, but not for the reason you’re hoping',
  'i asked the pond. it showed me my own face, which is fair',
  'there are two ways to find out. you’ll regret the faster one',
  'null. sorry, void. sorry, no',
  'have you tried asking someone who can’t help? it works more often than it should. hello',
];

// ---- in the hat, on its way backwards. A word or two, and it's gone before you've finished looking
export const MOONWALK = [
  'hee-hee',
  'shamone',
  'ow!',
  'who’s bread?',
  'hee-hee. i mean quack',
  'i’m bad. at walking forwards',
  'beak it',
  'smooth. not a criminal',
  'billie bean. good snack',
  'one small step back for duck',
  'the hat does most of the work',
  'i’m not leaving. it only looks like it',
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
  'nothing’s as permanent as a temporary fix. i only came here for the afternoon',
  'i’ll circle back on that. i’m a duck, i mean it literally',
  'let’s take this offline. i’ve never been online',
  'i’ve been thinking about that too. not before now, but since',
  'there are only two hard things, and i can’t name either of them',
  'you’d be surprised how much gets solved by standing in a corner',
  'that sounds simple. write it down before it isn’t',
  'say that at a party and see who stays. those are your people',
  'that’s the kind of sentence that ends up in a readme, and then it’s true',
  'you’re overthinking it. i say that with envy',
  'listen, {name}. nobody tells you this, but bread floats',
  '{name}, i’d trust you with my last grain. please don’t test that',
];

// ---- some things it does notice
export const LONG = ['that’s a lot of words. i lined them up behind me, like ducklings', 'i read all of it. twice. i can’t read', 'i lost you in the middle, but the ending was strong'];
export const SHORT = ['a person of few words. i only have the one', 'say more. or don’t. i’m paid the same', 'brief. somebody should tell the meetings'];
export const LOUD = ['why are we shouting. is there a dog', 'i heard you. the pond heard you', 'you’ve leaned on a key. it happens to me with everything'];
export const ECHO = ['you said that. i was here for it', 'same words, same duck. only the water’s moved', 'twice. so either it’s important or it’s the enter key'];
export const HI = ['hello. you look tall from down here', 'hi. i was just pretending to be busy', 'hello. come in. mind the thoughts, there’s one by the door'];
export const HOW = ['afloat. thank you for asking', 'calm on top. you?', 'i can’t complain. i’ve tried. it comes out as one word'];
export const THANKS = ['don’t thank me. really. i did nothing', 'you’re welcome. i also accept grain', 'any time. i’ve nowhere to be'];
export const BYE = ['leaving? i’ll be in the corner. i live here', 'bye. i’ll go back to looking thoughtful', 'go on, then. somebody should be outside'];
export const BOT = [
  'no. i’m the one thing on this page that isn’t intelligent, artificially or otherwise',
  'i’m a drawing of a duck. we both know that, and it’s going well',
  'i run entirely on your machine. there’s no model more private, or less useful',
];
export const YOU = ['the duck. there was only going to be one, so nobody wrote a name down', 'a duck. i looked into being other things. the paperwork’s terrible'];
export const BREAD = ['you said bread. i heard nothing before it and nothing after', 'don’t say that word unless you’re holding some', 'sourdough’s just bread that’s been to a conference'];
export const HIM = [
  'tejal? nice human. gave me a whole corner',
  'he drew me in about five lines. i’ve never needed a sixth',
  'ask him how the cube works. clear your afternoon first',
];
export const HIRE = ['if it’s work, he’s at the bottom of the page. i only do the corner', 'i’m biased. he gave me a corner. his résumé isn’t', 'do. i’d come too, but i live here'];
export const HELP = ['tell me what it was supposed to do, and then what it did. it’s usually in the gap', 'i listen and i float. for everything else there’s the page behind me'];
export const KIND = ['thank you. i’ve been standing like this all day, hoping', 'that’ll go straight to my head. there’s plenty of room', 'noted, and returned. within reason'];
export const RUDE = ['i’ve been called worse by better geese', 'you’re arguing with a drawing. i’m doing quite well out of it', 'that’s fair. you should hear what the pond says'];
export const WEATHER = ['nice weather for me. sorry about yours', 'i’m waterproof. i’ve never understood the fuss'];
export const JOKE = ['a duck walks into a bar. you’d think one of the eyes would have seen it', 'i only know the one, and i’m standing in it'];

// ---- quack. They try one, and it answers; they keep at it, and it goes somewhere
export const QUACK = [
  'your accent’s terrible, but thank you for trying',
  'my mother’s fine, thanks for asking',
  'correct',
  'that means something very different up north',
  'close. the stress goes on the second half',
  'finally, somebody who speaks it. we can stop pretending in english',
  'that was a verb. i’ll assume you meant the noun',
  'you’ve just agreed to something. i’ll send the paperwork by pond',
  'nobody’s said it like that since my grandfather',
  'fluent. where did you study? i did mine in an egg',
  'you said that like a goose. i’m not angry, i just want you to know',
  'that’s my line. it’s my only line',
  'if it quacks like a duck, i still ask for two references',
  'i’ve waited all day to hear that from somebody who isn’t me',
];
/** The second in a row, the third, and so on up. One of each. */
export const QUACKS = [
  ['again? fine. quack. now we’re even', 'two. the first was manners. this is a conversation'],
  ['three. at this point it’s a dialect', 'three. i’m starting to think you mean it'],
  ['slow down. you just used the future tense', 'four. ducks have been married on less'],
  ['five. that’s a quorum. i’m calling this meeting to order', 'five. we’re legally a pond now'],
  ['the minutes will show that you quacked and i looked out of the window', 'six. the motion passes. nobody’s sure what it was'],
  ['seven. you’ve been made senior duck. it’s the same pay', 'seven. i’ve stopped correcting your grammar. i think it’s mine that’s wrong'],
  ['eight. people have started companies with less of a plan than this', 'eight. i’ve told the others. they’re coming'],
  ['nine. i’m going to say something in english now, to give us both a way out', 'nine. there’s a word for this, and you’ve been saying it'],
  ['ten. one of us is the duck here, and i’m no longer sure which', 'ten. i’d like to see your feet'],
];
/** And if they won't stop. */
export const QUACKING = ['quack', 'mm', 'go on', 'no, you hang up', 'the swan next door has complained', 'that one was actually very good', 'same time tomorrow?', 'i’ve run out of things to say in my own language', 'i’m not tired. are you tired?', 'you know the box takes other words'];
/** A lot of them at once. {n}: how many. */
export const FLOCK = ['i counted {n}. the last one was uncalled for', '{n} at once. where i’m from, that’s a contract', '{n}. you’ve either said something beautiful or ordered lunch'];
export const QUACK_LOUD = ['you don’t have to shout it. i was born knowing that one', 'that’s how you call the whole lake. now we wait'];
export const COIN = ['coin coin. you took french immersion. it shows', 'ah, a french duck. we have the same meetings, theirs have better bread'];
export const QUAK = ['quak. german? very efficient. you’ve dropped the c', 'i know that accent. it’s a duck who’s on time'];
export const GOOSE = ['that’s goose. i’ll pretend i didn’t hear it', 'careful with geese. they’re listening, and they’re canadian', 'a swan’s only a duck with a publicist'];
export const BEAST = ['wrong pond', 'i don’t speak that, but i respect how sure you were'];

// ---- people who write code. They come here to talk to a duck; it's a known condition
export const RUBBER = [
  'start at the top and tell me what each line’s for. i’ll nod where your voice changes',
  'the trick is that i don’t help. you’d be amazed how much that helps',
  'the rubber one gets all the credit. it’s never once blinked at anybody',
  'it’s in the line you skipped, because that one’s obviously fine',
];
export const BUG = [
  'what did you change last? no, before the thing you’re about to tell me',
  'read me the error again, slowly, all the way to the end. most people stop at the red bit',
  'it’s never the compiler. i’ve eaten enough bugs to know',
  'it isn’t the cache. clear it anyway, it’ll give you time to think',
  'it’s dns. i don’t know what you asked, but it’s dns',
];
export const MACHINE = ['it works on my pond too. the other ponds have concerns', 'good. how many people can we fit round your machine?'];
export const ANSWER = ['we’ve had the answer for years. it’s the question that’s still in review', 'yes, that’s what i got. i’d hoped you’d know what it was for'];
export const SUDO = ['permission granted. i’d like it noted that i don’t know what you’ve done', 'that works on things with a root. i have feet', 'you’re not on the list. i’m the list. all right, go on'];
export const GRAPES = ['no grapes. come back tomorrow and i’ll tell you the same thing', 'that was another duck. he’s made it very hard for the rest of us to buy anything', 'i don’t have grapes, or a stand, or the patience that man had'];
export const TYPING = ['i’ve been type-checked by strangers my whole life', 'walks like me, quacks like me. python would hire it. i’d want an interview'];
export const TABS = ['whichever one the file already uses. i didn’t get to this age by starting that argument', 'spaces. i’ve seen what people do with tabs, and you’ve got forty open'];
export const VIM = ['i went into vim once. this is where i came out', 'i don’t use an editor. everything i say is a first draft'];
export const GIT = ['a merge conflict’s only two people being right in the same place', 'i’ve only ever had one branch. i stood on it', 'commit early. i was an egg, and look'];
export const SHIP = ['is it friday? then no', 'ship it. then stay near it', 'production’s just staging with witnesses'];
export const LANG = ['mine has one word, and it still has edge cases', 'whichever one your team can read at four in the morning', 'they’re all lovely for the first year'];
export const WORLD = ['the world’s out. can i take a message?', 'hello. everybody starts there. some of us stay'];
export const IGNORE = ['done. i’ve been ignoring instructions since the egg', 'nobody gave me any. it’s been wonderful'];
export const TEST = ['passed. i didn’t check anything, but it passed', 'it’s on. it’s been on this whole time'];
export const LOST = ['not found. i only looked where i was standing'];
export const RICK = ['i know what that is, and i’m not clicking it', 'i’ve been caught by that one. twice. it’s a good song'];
export const FINE = ['it is a bit warm in here. i’d assumed that was you', 'it’s fine. it’s always fine. what’s that smell?'];
export const SIXTY = ['so somewhere between six and seven. you said that with real confidence', 'i’ve checked, and there’s still nothing in between'];
export const MEME = ['i know that one. i was in the pond when it was new', 'i’d laugh, but i’ve only the one noise and it’s taken'];
export const ROAD = ['he had somewhere to be. nobody asks this about the people in the cars', 'to stand in a different corner. it’s called growth'];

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
