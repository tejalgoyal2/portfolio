# How it fits together

What each part of the page listens to, what it tells the others, and what to check when you change it.
`REVAMP.md` is the history and the reasons; the note at the top of each section's file says how to work on that
section; this is the wiring between them. **If you change a piece, find it here first, and leave this true.**

## Three rules

1. **An element is one thing.** What moves is what you read. No canvas or copy laid over text and swapped in: it
   shifts, and it shows up when it shouldn't.
2. **One clock, one loop, one state.** The front page goes by `setting.js`. Everything per frame hangs off
   `gsap.ticker`. A thing is shown or hidden in one place only.
3. **Think of every way it can be interrupted**: a click, a key or a scroll halfway, a menu jump, a resize, a
   hidden tab, the opening played again, reduced motion, a finger instead of a mouse.

## Opening the page

```mermaid
sequenceDiagram
    participant L as Loader.jsx
    participant O as src/opening
    participant H as Hero.jsx (runs the clock)
    participant S as setting.js
    participant P as everything else
    L->>O: warmUp(), then perform() at 0.75 s
    Note over L: a click, a key or a scroll skips (finish)
    O-->>S: cue cut, sheathe, hush (sounds)
    O->>L: the name is cut and on its way home
    L->>H: event press:open { home, pace }
    H->>S: rules, head, then lead 0.02 s after the name is home
    S->>P: lead: headline comes up in one wave. deck. cube. foot: icons, duck
    H->>P: event press:loaded (afterPrint: the rest of the page wakes)
```

| Cue (`onCue`) | When (s, from the name being home) | Who's listening |
|---|---|---|
| `ready` | the type's in, nothing's moved | nobody now; for setting up ahead |
| `rules`, `head` | -0.85, -0.55 | Hero; OpeningSound goes |
| `lead` | 0.02, **never before the name** | FrontHeadline (in), CubeStage (loads) |
| `deck` | 0.36 | Hero |
| `cube` | 0.5 | CubeStage (shows) |
| `foot` | 0.8 | Life (icons), Duck |
| `done` | 1.1 | nobody yet; for whatever should wait for all of it |
| `gust` | the opening's played again | FrontHeadline, CubeStage, icons and Duck all get out of the way |
| `cut`, `sheathe`, `hush` | in the opening | Hero plays the sword (`sound.js`) |

Skipping runs the same clock faster (`pace`). `openPage({ now: true })` (scrolled already, or reduced motion) fires
every cue at once, in order, so a listener must cope with the next cue coming before it has finished.

The film's moments are frames of it (`AT` in `film.js`, 23.976 a second). The halves fly home on `T` in `flow.js`; how
long that takes is `HOME`, and every cue is counted from the end of it.

**He's 33 drawings**, always from the side, and he never turns round (it looked wrong when he did): 12 with the sword in its
sheath, 3 of it coming out by a fifth just before he goes, and 18 from there on, where it's nearly all out when he lands and
only ever goes in. (For a day it lay along the sheath when he landed and was whipped round from there, and everybody saw him
draw it after the cut.) They're one little film, `him.mp4`: colour in the top half, his outline in the bottom half. It's never
played. `drawings` in `film.js` goes to each frame in turn and puts it on a shelf on the graphics card, two at a time, before
anything starts; if it can't, Kern does the opening. It all goes when the opening does.
- `POSE` and `OUT` say where his hands, his sword and his feet are in the drawings: new drawings want new numbers.
- `DRAW` is which drawing's up in frames after `thumb`, and `HOME` in frames after `go`.
- From `thumb` the camera leans in on his hands, so it's seen. It never leans back: the white frame at `go` covers it.
- `there` to `hand` is the small gap between the slash and the sword going home.
- `scrape` starts the sound, which has its own click in it: it stays 4 frames before `click` (a unit test holds it).

**On a slow machine** (`weak.mjs` in docs/opening-tools/him times all of these):
| If | Then |
|---|---|
| the film won't be here in time, by how fast it's coming (`due` in `reel.js`) | Kern goes on at once, and what's left of the download is stopped |
| frames are slow to draw (`warm`), or come late | fewer dots to the inch, and `pace.js` tells the rest of the page |
| there's no graphics card, or 4 GB of memory or less | that from the start, and his drawings are half the size |
| there's under 1 GB of memory, or data saving's on | Kern |

Nothing in it may wait for the graphics card with the page standing still: `settled` in `webgl.js` says when it's done.

**Change the opening →** check first visit, skip by click, key and scroll, the replay, and a phone.
`the front page sets itself in order` (e2e) holds the order with the mouse moving.

## A refresh

You're put back where you were, by section and how far into it (`place.js`), not by the browser: it tries before the page is
tall enough, and used to leave most people at the top. Noted on `pagehide`, gone back to in `App.jsx` before the first paint,
and held for 2.5 s while things settle, or until you move. Only for a refresh or the back button. The opening's once a visit
(`press-loaded`), so a refresh at the top just sets the front page. A new section needs its `data-section`, and that's all.

## What's on top of what

| z-index | What |
|---|---|
| browser's top layer | dialogs: the plain page, the resume, a certificate |
| 10010 | the pen (`.press-pen`), over everything |
| 10002 | the opening's sound button |
| 10001 | the opening act (`.cut-stage`) |
| 10000 | the loader's sheet |
| 9998 | impacts |
| 9100 | the running head and its panels |
| 9050 | the duck |
| 9 | the cube's Shuffle button |
| 4 to 7 | icons, ripples, marks, the cube (`life.css`) |
| 1 to 3 | sections, the tow plane, the bug's ground |

The pen can't be over a dialog, so in one your own cursor stands in for it (`html.cursor-hidden .resume-window`,
`.plain-sheet`).

## The cursor

`PressCursor.jsx` hides your cursor (`html.cursor-hidden`) in the same step that puts the pen where it was, on the
first move once the pen's drawing is here (`pens.js`, a small file of its own). Nothing else may set that class.

- **Which pen:** the turning arrow while `bus.cursorHint` is `rotate`; else what the thing under the pointer hands out
  with `data-pen="name"` (a name from `nib.js`); else the visitor's own choice (`setNib`, `onNib`).
- **Its colour:** the first solid background up the tree, else the nearest `data-ground`.
- The bug's ground hands out `crosshair`. A pen that points with its middle doesn't lean.
- **A new pen →** add it to `nib.js` *and* to the list in `pens.js`.

## A press on the page

`paper.js` has the one listener and the one definition of bare paper (`isEmptyPaper`).

```mermaid
flowchart LR
    D[pointerdown] --> B{on the bug?}
    B -- yes, captured first --> K[Bug.jsx takes it]
    B -- no --> U{menu, panel, data-ui?}
    U -- yes --> X[it handles its own]
    U -- no --> C{on the cube?}
    C -- yes --> T[bus.twist / bus.orbit]
    C -- no --> E{bare paper?}
    E -- yes --> R["event life:press: ripples, a mark, icons bob, skills"]
    E -- no --> N[whatever's there: a tile, a heading, a link]
```

- **On a heading**: see Headlines, below. `.kh-set` is `data-content`, so the paper doesn't ripple under it, and the cube
  still comes first (`bus.cubeAt`).
- `OVER_UI` (`paper.js`): what's over the page and isn't the page. The running head, `[data-ui]`, and **any `<dialog>` or
  `role="dialog"`**. A press there never becomes a ripple, a mark or a turn of the cube, and `pointer.active` is false over
  a dialog. (The recruiter view's empty margins once counted as bare paper: its clicks were kept, since nothing's drawn
  while it's up, and all went off at once when it closed.) Something new that opens on top → make it a dialog, or give it
  `data-ui`.
- `[data-ui]`: floats over the cube and takes its own clicks. `[data-content]`: solid, never paper. `[data-busy]`: don't
  reload the page for a new edition while this is up (`fresh.js`).
- The duck's chat closes on a press anywhere outside it, and leaves the press alone.

## Headlines

All of them arrive the same way: letters up from behind their own baseline, one wave (`rise.js`), transforms only, run
by the browser. What hides them on the way is a clip that's only there with `.is-coming`.

- **The front page's** (`FrontHeadline.jsx`) waits for `lead`. After that BUILDING and OBVIOUS follow the pointer on
  springs, inside one `gsap.ticker` callback that's only there while there's something to move (`.is-live`). The
  effect owns the classes: what React is given for `className` never changes, or it would write over them.
- **A section's** (`KineticHeadline.jsx`) waits for `onSeen`, then `headPlay(root, play)` gives it its one trick:

| Section | `play` | Pointed at | Clicked |
|---|---|---|---|
| about | `inspect` | the lines a letter's drawn on, round the one you're over | selected, not clicked: see below |
| projects | `sling` | the Y fires pebbles for as long as you're there, a breath after you get there and one between each (`THINKS`, `BREATH`) | one more, at once |
| skills | `build` | the I swings over and knocks BUILD | it's one glass of ink: it empties and it's poured full again, level all the way across wherever it was clicked, with waves on it. Clicked while it's at it, it sloshes. (Only paint: the letters' own background, so nothing's laid over them. The I keeps still meanwhile) |
| certificates | `check` | the O's a box, and gets ticked | (nothing) |
| experience | `tally` | a tally, stroke by stroke | (nothing) |
| writing | `duck` | BEHIND ducks under the line | (nothing) |
| contact | `quote` | somebody opens and closes a quotation | one shove, and it's jelly |

**Selecting the Profile's headline** measures it, in ducks and nothing else. `selectionchange` works out which letters are
in it, gives them `.is-picked` (they open into outlines; the browser's own highlight is off under `.is-ruled`, and the
outline is shadows, because that's the only one `::selection` will draw), the lines go round what's selected, and
`src/life/ducks.js` (fetched the first time) walks ducks in from where the selecting began to where it's got to, whichever
way that is, facing the way they go. They're the corner duck's own drawing and walk (`duckArt.js`), painted on one small
canvas that only runs while they're walking.

| You | They |
|---|---|
| drag right, or left | walk that way, after your hand |
| give some of it back | back up |
| cross where you began | come in again, the other way |
| click twice, three times | walk in from the left: a word, all of it |
| hold the second click and drag | go on word by word |
| use shift and the arrows, or start in the paragraph | the same: it's all `selectionchange` |

- The lines are always round something while you're on it: the letter under the pointer, or what's selected. Letting go of
  a selection asks the page what's under the pointer (`under`), since it may not have moved.
- Every press on it is answered here (`press`, `pull`), not by the browser. Each letter's a box of its own, and Chrome
  gets those wrong: a drag from the right half of a letter selected nothing at all. Shift and a click is left to it.
- Two clicks is a word, three is all of it, four is none, and copying gives the words with their spaces (unless there's
  more selected than the headline: then the browser copies it).
- The duck off in Page settings: it says how many units instead.

Nothing is swapped for another character, and no letter turns over: both were tried, and looked bad.

## Scrolling

Lenis and ScrollTrigger share one loop (`usePressScroll.js`). Read `scroll.y`, `scroll.v`, `scroll.vh` (`scroll.js`),
never `window.scrollY` in a frame. Measure on `onLayout`, never per frame.

- Stop the page with `window.__lenis.stop()` and always start it again: Loader, the resume, certificates, the plain page.
- `goTo(key)` is the only way to a section: the menu, Scroll on.
- `onSeen(el, fn, …)`: once, when somebody's looking. Words can come late, but never be missing.
- What's more than a screen away isn't painted (`far.js`, `.is-far` on the children of `#top`, by `content-visibility`):
  half of what the page cost on a slow machine was sorting layers nobody could see. Its height is pinned, so positions
  can be measured as ever. Its animations are paused until it's near. A resize or new fonts let go of all of it at once.
  The certificates' small drawings go sooner (`.certs.is-away`).

**Add something that moves →** look at what it leaves behind: a canvas, `will-change` or a 3D transform is a layer for as
long as it's on the page. And ask an element for its size in `onLayout`, never in a frame.

| Section (`data-section`) | Ground | In the menu | What else lives there |
|---|---|---|---|
| hero, about | paper | **Home** (one entry, `MENU`) | the cube's first home, the car on the rule, the three figures (`Asked.jsx`: the drawing, the question and the answer are links, the space round them is paper) |
| projects | paper | Projects | the bug, the slingshot |
| skills | paper | Skills | the icons that turn into the words (`skillArrive.js`): nothing of a word shows before |
| certificates | paper | Certificates | |
| experience | ink | Experience | (the Ridge above it turns the paper to ink) |
| writing | ink | Writing | the plane |
| contact | red | Contact | the cube's last home, the gratitude sheet (type a word and it's shown on the sheet, "here?", in an empty spot or four: `.gstamp-hint`), the road |

**Change the order →** `src/data/sections.js` *and* `src/rest.jsx`, then look at each join. The menu, banners, arrivals,
Page settings and the duck's lines follow by `data-section`.

## The cube

`CubeStage.jsx` loads `gl/stage.js`, which works out where it is (`presence.js`), what it does (`cube/director.js`)
and draws it (`cube-view.js`, `solid.js`). The rest of the page only talks to it through `bus.js`.

- Homes are `[data-cube-home]`. `presence.state.home` is the one it's settled in, or `''` on the way.
- **Shuffle** is there only when it's solved, full size, settled in a home and the page is still. It goes the moment
  the cube leaves, and is `disabled` whenever it can't be seen.
- `html.cube-off`: there isn't one (settings, or no way to draw it).

## The menu and the plain page

- `Contents.jsx` has the sections, the way to the plain page, the cursor and Page settings. Under 1060 px it
  folds into Contents; that number is in the file and in `press.css`.
- **The plain page** is `/agents`, made at build time by `lib/agent-content.js` from `src/data/*`. `usePlainEdition`
  gives a real link that opens it in a sheet instead: it fetches the page, takes `style[data-plain]` and
  `main[data-plain]` out of it and puts them in a shadow root. The address becomes `/agents` (Back closes it), Lenis
  stops, and `gsap.ticker` sleeps while it's up. So does the page's scroll bar (`html.is-covered`), and the body is held
  at the width it had, so nothing under it moves. Any other dialog only hides the bar's colour (`base.css`).
- `DECK` and `STORY` (`lines.js`) are the page's and the plain page's. What only has room for one line (`llms.txt`, the
  structured data, `resume.json`) says `PROFILE.summary`. A `*` in a question is only a wink: it's explained nowhere, and
  the machines get it without.
- My email is `EMAIL` in `lines.js`, plain, everywhere. In HTML that Cloudflare serves it's between `email_off` comments,
  or Cloudflare would swap it for "[email protected]". A skill used at work says "at work" (`skills.js`): the MCP server
  counts that for more.
- **Page settings** has to fit a phone with the browser's bars up (375 by 550) without scrolling. There's a test.
- **Change `src/data/*` →** the page, the plain page, `agents.md`, `llms.txt`, `resume.json`, the structured data and
  the MCP server all change with it, and my GitHub profile reads the MCP server's project list. `npm test` says if a
  claim has lost its proof.

## Sound

One switch, `settings.sound`: in Page settings, and in the opening's corner while that's on. Everything that makes
a noise is in `sound.js`, checks it, and only ever plays after a click.

| Sound | Level |
|---|---|
| the sword | `SLASH.level`, `SHEATHE.level`; half of that on a first visit (`SOFT`) |
| the three cars | `HORN` |
| the cube | 0.42, in `clack` |

A horn sounds for as long as it's pressed: `meep` and `parp` start it and hand back what stops it, and `car.js` calls that
when the press ends, however it ends (let go, moved off, another tab). After `LEAN` the battery's flat.

## The duck

A file of its own (`Duck.jsx`), last to arrive. It's either waiting on one timer or doing one thing.
- Does something every 2 to 5 seconds (`LULL`), what it is dealt from `deal` in `Duck.jsx`. A scroll stops it for 0.7 s and
  then it carries on; it used to start the whole wait again, so it hardly ever moved for anybody reading.
- **Stands still** while the page scrolls, while it's pointed at, focused or talked to, in a hidden tab and with reduced
  motion. `gust` sends it away for the replay, `foot` brings it back.
- **Won't stand on** anything there's to read or click (`READ` in the file). A new kind of card that reaches the bottom
  left has to be in that list.
- What it says about where you are goes by `data-section`: a new section wants a line in `ABOUT` (`duckLines.js`).
- **Sings a word** over its hat on every other moonwalk (`MOONWALK`, `ENCORES`). That's the one thing it may say over a
  paragraph, since it's gone in two seconds; never over a heading or anything to click (`CLICKS`).

## The plane

`Blog.jsx` flies it and moves the row from one number, so they can't disagree; `tow.js` only draws. It's off to the right
with the whole row behind it till there's room on the screen for all of it, and by then it's flying: in fast, slow across
the middle so you can see what it is, then away. Its speed is only a matter of where it is (`PACE`, `paceAt`), so there's
no moment it starts, stops or brakes, and no loop. The rope hangs loose while it's slow (`SLACK`). It lets go when the row
can get home by itself (`HOMING`), and climbs a little on its way out. Once a visit (`press-towed`): scroll away in the
middle and it's been, and the cards are home when you're back. Taking hold of the row, or tabbing to a card, makes it let
go. On a phone, with reduced motion, or if the row's on the screen when the page loads, the cards are simply there.

The cards don't swing, whatever the row does. Pointed at, one leans and lifts exactly as a project's tile does
(`Story.jsx`): change one, look at the other.

## Remembered

| Where | Key | What |
|---|---|---|
| session | `press-loaded` | the opening's been seen this visit |
| session | `press-place` | where you were, for a refresh |
| session | `press-towed` | the plane has done its bit |
| session | `press-edition` | the newer edition it has reloaded for, and how many times (`fresh.js`: three at most) |
| session | `press-gone` | how many times the page has been loaded again because its script wasn't there yet (`index.html`) |
| local (and session) | `press-duck` | the name you gave the duck and when you last came (and that you have been greeted this visit) |
| local | `press-settings`, `press-nib` | Page settings, the cursor |
| local | `press-finds` | things to find (`found()`, and `forget()` for the Reset) |
| local | `press-pace` | how sharp this machine can take it, for a week |
| local | `press-stamp-mine`, `press-letter-day` | your stamps on the gratitude sheet, and today's count |

All through `store.js`, which copes with a browser that won't let a page remember anything.

## The gratitude sheet's filter

`lib/gratitude.js`, on Cloudflare. A stamp goes through, in this order: letters only, two words at most (`clean`); the word
list (`gratitude-words.js`); a small language model, asked for one word, OK or HOLD (`aiCheck`, and a second model if the
first doesn't answer: Cloudflare retires them). Anything but a plain OK waits at `/letters-admin`. What's already up is held
against the list every time the sheet's read, so adding a word takes it down too, unless a person had let it (`seen`).

## What runs by itself

| What | When | If it breaks |
|---|---|---|
| Cloudflare Pages builds and publishes `main` | every push | the last good one stays up |
| `check.yml`: lint, unit tests, build | every push and pull request | GitHub emails |
| `sync-blog.yml`: new posts into `src/data/blog.js` | every six hours, or Run workflow | the site keeps the posts it has; a post that breaks the build isn't added |
| `add-certificate.yml`: a form | when it's filled in | nothing's changed |
| Dependabot: security fixes, and the actions once a month | by itself | it's only ever a pull request |

None of it needs anybody's computer. **Certificates**: `npm run cert` (`scripts/certificate.mjs`) adds, moves, renames and
removes, and hands an equation over from `spare.js`; `.claude/skills/certificates` tells an agent how, and `AGENTS.md` tells
it where that is.
