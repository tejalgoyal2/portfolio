---
name: certificates
description: Add a certificate or award to tgoyal.me, or reorganise them - move some into a section of their own, rename a section, take one down. Use when the user says they finished a course, passed something or won something, pastes a credential link, hands over a certificate as a PDF or picture, or asks for a new certificates section or category.
model: haiku
---

# Certificates on tgoyal.me

One script does the work: `npm run cert`. It writes the entry, makes the picture, gives the certificate an equation nobody else has, makes a section if there isn't one, and runs the checks. If they fail it puts everything back. Don't edit the files by hand, and don't read the rest of the repo: you don't need it.

If `node_modules` isn't there, run `npm ci --ignore-scripts` first. Start from the newest `main` (`git pull --ff-only`).

## Adding one

1. **Get the facts** from what the user gave you: the exact name on it, who issued it, the date, and a link or a file.
   - A link: open it. Check it works without signing in and that it says Tejal Goyal. Read the name and date off it.
   - A PDF or a picture: look at it. Read the name and date off it. If it shows anything private (an email address, a phone number, a street address, a government or student number), stop and ask the user for a clean copy: whatever goes up is public.
   - Both: use the link.
   - Never guess a date or a name. If one's missing, ask, once.
2. **Choose the section.** `npm run cert -- list` shows them. Sections are subjects (Security, Cloud, Data, DevOps, Claude and AI), not companies, unless the user asked for one. Docker, Kubernetes and the like go in DevOps. If the user named a section that doesn't exist, use that name: it's made for you.
3. **Add it:**

   ```bash
   npm run cert -- add --name "Falcon 200: Detections" --short "Falcon 200" --issuer "CrowdStrike" --date 2027-01-14 --section "Security" --link "https://…"
   ```

   - `--file path/to/it.pdf` instead of `--link` for a PDF, PNG, JPG or WebP.
   - `--short` is the name under its drawing, 24 letters at most.
   - `--award` if it was won rather than finished.
   - `--date 2027-01` if there's no day on it.
   - If you used `--file`, look at the picture it made in `public/certificates/`.

## Reorganising

```bash
npm run cert -- move semgrep --to "Semgrep"            # all that match, by name or issuer; the section is made if it's new
npm run cert -- rename "Claude and AI" --to "AI"
npm run cert -- rename "Security" --maths "springs and spirals"   # the few words beside the name: what its drawings are about
npm run cert -- remove "Falcon 200"
```

## Publishing

Show the user what changed in one line. They've asked for it to be on the site, so unless they said to hold it:

```bash
npm run build
git add -A src/data/certificates.js src/certs public/certificates
git commit -m "new certificate: Falcon 200"
git push origin main
```

Short, plain commit message, nothing after it. The site rebuilds itself from `main` in a minute or two; the plain page, `resume.json` and the agents' pages follow by themselves. Check `https://tgoyal.me/agents.md` has the new name in it, then say so.

If the push is refused because `main` moved (the blog sync commits too): `git pull --rebase` and push again.

The PDF resume (`public/resume.pdf`) isn't made from this list. If the certificate belongs there too, say so; don't touch the file.
