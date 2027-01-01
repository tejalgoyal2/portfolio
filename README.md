<a href="https://tgoyal.me"><img src="docs/readme/opening.webp" width="100%" alt="The opening of tgoyal.me: Zenitsu from Demon Slayer draws his sword and cuts the name TEJAL GOYAL in two, and the halves fly up and land as the nameplate of a newspaper front page, over the headline BUILDING SOFTWARE THAT FEELS OBVIOUS and a Rubik's cube"></a>

# tgoyal.me

My personal site, set like a newspaper that notices you're there. Your cursor is a pen, a click sends a ripple through the paper, every heading has one small trick of its own, and a Rubik's cube in the margin solves itself as you scroll down.

**[Read it at tgoyal.me →](https://tgoyal.me)**

<p align="center">
<img src="docs/readme/projects.webp" width="49%" alt="A project tile halfway through turning over, strip by strip, from its front to its full story">
<img src="docs/readme/certificates.webp" width="49%" alt="The certificates section: a big two-winged shape drawn in red dots, and rows of smaller patterns, one for each certificate"><br>
<img src="docs/readme/hills.webp" width="49%" alt="Black hills with a little camper van honking on top of one, and the Experience section in the ground below">
<img src="docs/readme/gratitude.webp" width="49%" alt="The gratitude sheet: words like chai, rain and second chances stamped on paper, beside a solved cube throwing confetti and a rally car on a road">
</p>

## What's in it

- **An opening.** On a first visit, Zenitsu from Demon Slayer comes in, thumbs his sword loose and cuts my name in two. It's staged live on the page with the real letters, not played back as a video. Click my name to see it again.
- **A cube that solves itself.** Scrolling down solves it, one of four 17-turn solves, and scrolling up does nothing. Twist it all you like and it still gets solved by the end of the page. Then you can shuffle it.
- **Headings that play.** Point at one. The first O in HOMEWORK is jelly: it spreads into a checkbox, bumps the rest of the word along and gets ticked. The Y in WHY shrugs and turns out to be a slingshot. Click WHAT I BUILD WITH and it empties like a glass of ink and gets poured full again. Double-click a word of I LIKE KNOWING HOW THINGS WORK and ducks walk in along the top to tell you how long it is.
- **Project tiles that turn over.** Each lead project is a case file in real CSS 3D that flips to its full story in a wave of little scales, a different wave for each one.
- **Certificates drawn by equations.** Each certificate and award has an equation of its own, drawn live, with one number you can change.
- **A gratitude sheet.** Stamp a word you're grateful for anywhere on the sheet, anonymously, up to three a day. Every word goes past a list and a small AI before anybody sees it, and one they're not sure of waits for me. Turnstile, Workers AI and D1 run it on Cloudflare's free plan.
- **A duck.** It lives in the bottom-left corner, goes for short walks, and now and then moonwalks in a hat, singing the bits it knows. Click it and you can type into its head. It remembers your name, and that's about all it can hold. None of it leaves your browser.
- **Things to find.** A bug to catch, a van and a boulder, a car that isn't the little one. The small ones honk for as long as you lean on them. Page settings keeps score.
- **A plain page, for people in a hurry.** [/agents](https://tgoyal.me/agents) (or [/recruiter](https://tgoyal.me/recruiter)) is the whole site as a one-page resume that reads in a minute and prints clean. AI agents get it in markdown if they ask, and there's a [resume.json](https://tgoyal.me/resume.json). The MCP server at `https://tgoyal.me/mcp` has a `match_role` tool that holds a job description up against the site and names the gaps.

Every animation has a still version for reduced motion, and the touch version is designed rather than switched off.

## How it stays quick

- The front page loads first. The opening covers the wait while the rest is fetched and set, a section at a time.
- It watches its own frame rate. A machine that can't keep up gets a slightly less sharp cube and fewer floating icons, not a slow page.
- Nothing big is kept while it's off the screen.
- An old tab checks for a newer edition, and fetches only the files that changed.

## It runs itself

A push to `main` is all it takes: Cloudflare builds it and puts it up, and GitHub lints, tests and builds it too, to tell me if I shouldn't have. New posts on [my blog](https://tejalgoyal2.github.io) are fetched every six hours. None of it needs my laptop.

A new certificate is one command. It writes the entry, makes the picture, hands over an equation nobody else has, makes a section if there isn't one, and puts everything back if the checks don't pass:

```bash
npm run cert -- add --name "Falcon 200" --issuer "CrowdStrike" --date 2027-01-14 --section "Security" --link "https://…"
npm run cert -- move semgrep --to "Semgrep"     # a section of its own
npm run cert                                    # the rest of what it does
```

There's a form for it too (Actions → Add a certificate), and [AGENTS.md](AGENTS.md) for an agent that's been asked to. How every piece hangs together is in [docs/HOW-IT-FITS.md](docs/HOW-IT-FITS.md).

## Stack

React 19, Vite 7, GSAP and Lenis, Tailwind CSS v4. The cube and the car are drawn by a small WebGL2 renderer written for this page, so there's no three.js. Hosted on Cloudflare Pages, with Pages Functions, and D1 for the gratitude sheet.

```bash
npm install
npm run dev        # localhost:5173
npm run build      # into dist/
npm test           # unit tests (Vitest)
npm run test:e2e   # Playwright against a production build
npm run lint
```

The gratitude sheet needs a D1 binding `DB`, a Workers AI binding `AI`, and the secrets `TURNSTILE_SECRET`, `SALT` and `ADMIN_SECRET`. Locally it has no backend and says so.

## Credits

Type: Fraunces, Newsreader, Anton, JetBrains Mono and Caveat (SIL OFL). Hand-drawn icons by [matita-dev/icons](https://github.com/matita-dev/icons) and brand marks from [thesvg](https://github.com/glincker/thesvg), both MIT, with their licences beside them in `src/life`. The idea of drawing the certificates from equations comes from [3Blue1Brown](https://www.3blue1brown.com); the drawing code is my own.

Demon Slayer and Zenitsu belong to their owners.

The code is mine and isn't licensed for reuse, but if you'd like to borrow something, ask. I'll probably say yes.
