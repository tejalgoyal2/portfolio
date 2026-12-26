<a href="https://tgoyal.me"><img src="docs/readme/front-page.webp" width="100%" alt="The front page of tgoyal.me: TEJAL GOYAL set as a newspaper nameplate over the headline BUILDING SOFTWARE THAT FEELS OBVIOUS, with a Rubik's cube in the right-hand column"></a>

# tgoyal.me

My personal site, set like a newspaper that notices you're there. Your cursor is a pen, a click sends a ripple through the paper, every heading has one small trick of its own, and a Rubik's cube in the margin solves itself as you scroll down.

**[Read it at tgoyal.me →](https://tgoyal.me)**

## What's in it

- **An opening.** On a first visit, Zenitsu from Demon Slayer comes in and cuts my name in two. It's staged live on the page with the real letters, not played back as a video.
- **A cube that solves itself.** Scrolling down solves it, one of four 17-turn solves, and scrolling up does nothing. Twist it or shuffle it, however it stands, and it still gets solved by the end of the page.
- **Headings that play.** Point at one. The O in HOMEWORK drops into a checkbox and gets ticked in red pen, and the Y in WHY is a slingshot.
- **Project tiles that turn over.** Each lead project is a case file in real CSS 3D that flips to its full story in a wave of little scales, a different wave for each one.
- **Certificates drawn by equations.** Each certificate and award has an equation of its own, drawn live, with one number you can change.
- **A gratitude sheet.** Stamp a word you're grateful for anywhere on the sheet, anonymously, up to three a day. Turnstile, Workers AI moderation and D1 run it on Cloudflare's free plan.
- **Things to find.** A bug to catch, a van and a boulder, a car that isn't the little one. Page settings keeps score.
- **A way in for AI agents.** [/agents](https://tgoyal.me/agents) is one plain page with everything and where to check it, the home page answers in markdown if asked, and there's a [resume.json](https://tgoyal.me/resume.json). The MCP server at `https://tgoyal.me/mcp` has a `match_role` tool that holds a job description up against the site and names the gaps.

Every animation has a still version for reduced motion, and the touch version is designed rather than switched off.

## Stack

React 19, Vite 7, GSAP and Lenis, Tailwind CSS v4. The cube and the car are drawn by a small WebGL2 renderer written for this page, so there's no three.js. Hosted on Cloudflare Pages, with Pages Functions, and D1 for the gratitude sheet.

```bash
npm install
npm run dev        # localhost:5173
npm run build      # into dist/
npm test           # unit tests (Vitest)
npm run test:e2e   # Playwright against a production build
```

The gratitude sheet needs a D1 binding `DB`, a Workers AI binding `AI`, and the secrets `TURNSTILE_SECRET`, `SALT` and `ADMIN_SECRET`. Locally it has no backend and says so.

## Credits

Type: Fraunces, Newsreader, Anton, JetBrains Mono and Caveat (SIL OFL). Hand-drawn icons by [matita-dev/icons](https://github.com/matita-dev/icons) and brand marks from [thesvg](https://github.com/glincker/thesvg), both MIT, with their licences beside them in `src/life`. The idea of drawing the certificates from equations comes from [3Blue1Brown](https://www.3blue1brown.com); the drawing code is my own.

Demon Slayer and Zenitsu belong to their owners.

The code is mine and isn't licensed for reuse, but if you'd like to borrow something, ask. I'll probably say yes.
