# For any agent working in this repo

The source of [tgoyal.me](https://tgoyal.me), Tejal Goyal's (he/him) site. React 19 and Vite, hosted on Cloudflare Pages, which builds and publishes `main` by itself a minute or two after a push.

- **Adding a certificate, or moving them about:** follow [.claude/skills/certificates/SKILL.md](.claude/skills/certificates/SKILL.md). It's one command, and you don't need to read anything else.
- **Anything else on the page:** find the piece in [docs/HOW-IT-FITS.md](docs/HOW-IT-FITS.md) first (what it listens to, what listens to it, what else to check), and update that file with your change. Most source files start with a note for whoever works on them next.
- **Words, projects, jobs, skills:** `src/data/*`. The plain page, `resume.json`, `llms.txt` and the MCP server are all built from the same files, so change them there and nowhere else.
- **Blog posts** come from the blog's feed (`scripts/sync-blog.mjs`, run by GitHub every few hours). Don't edit `src/data/blog.js`.

Before you push: `npm run lint`, `npm test`, `npm run build`, and `npm run test:e2e` if you changed how the page behaves (it needs Chrome). Commit messages are a few plain words, with no trailers. Never stamp the live gratitude sheet from a test.
