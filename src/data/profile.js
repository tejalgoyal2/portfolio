import { DECK, EMAIL, HEADLINE, QUESTIONS, STORY } from './lines.js';
import { EDUCATION } from './education.js';

// The facts the page says in its own JSX (Hero, About, OffTheClock, Contact) that no
// other data file holds. Nothing on the visible page reads this file: it feeds the
// plain page at /agents and the layer made for machines (llms.txt, the markdown copy, the
// structured data, the text a crawler reads before any script runs, and the /mcp endpoint).
// tests/unit/agent.test.js checks the lines below still appear in those components,
// so if you change a number or a sentence on the page, that test says where to change it here.
export const PROFILE = {
  name: "Tejal Goyal",
  url: "https://tgoyal.me/",
  role: "Software and AI Engineer",
  headline: HEADLINE.join(" "),
  deck: DECK,
  // who I am in one plain line, for whatever only shows one (the structured data, resume.json, llms.txt)
  summary: "I’m Tejal, a software and AI engineer. Building software that feels obvious.",
  // About's headline, its paragraph and its questions, as plain text
  about: `I like knowing how things work. ${STORY} Some questions, and what they turned into: ${QUESTIONS.map(([q, name]) => `“${q.replace('*', '')}” became ${name}`).join(', ')}.`,
  favouriteSubjects: "math & quantum physics (and computers, obviously)",
  education: EDUCATION,
  offTheClock: [
    ["Sports", "I played badminton at state level.", "I’ve also run the TC10K, slowly."],
    ["Puzzles", "I solve Rubik’s cubes for speed.", "The one on this page solves itself as you scroll down."],
    ["Kitchen", "I bake a banana bread I’m proud of.", "Brownies, too. Cookies, too."],
    ["Community", "My brother and I started an NGO.", "It has planted 1,000+ trees and taught 200+ underprivileged kids."],
  ],
  // The short version, in numbers that are already on the page (Experience, Projects, Education). Each `proof` is a
  // string that must still appear there: tests/unit/agent.test.js fails if one stops being true.
  // `check` is where anybody can see it for themselves, if it's public. `project` is the project it's
  // about: /agents puts the numbers and the `check` link beside that one.
  highlights: [
    { text: "Built a test platform where one AI agent repairs broken tests and another rejects any fix that weakens them; a release that took 40+ hours to test by hand now takes 18 minutes.", proof: ["18 min", "40+"] },
    { text: "Shipped an AI service that sorts vendors across 400,000 fee records and leaves the ones it isn't sure about to a person, cutting fees with no known owner by 72%.", proof: ["400,000", "72%"] },
    { text: "Wrote a replicated log in Go with Raft from scratch; it lost none of 6.3 million acknowledged writes while its servers were killed 592 times.", proof: ["6.3 million", "592"], project: "chainlog", check: ["Code", "https://github.com/tejalgoyal2/chainlog"] },
    { text: "Built bide, whose bus arrival predictions beat the transit agency's own 56 days in a row (4 November to 29 December 2026), over 147 million predictions.", proof: ["days in a row", "147M"], project: "bide", check: ["See the scores", "https://bide.tgoyal.me/api/scores"] },
    { text: "Built pitwall, whose AI calls Formula 1 pit stops 2.7 times better than a tuned rule, on a season it had never seen.", proof: ["2.7x", "a season it had never seen"], project: "pitwall", check: ["Open it", "https://pitwall.tgoyal.me"] },
    { text: "Wrote a federated-learning framework in PyTorch that ran up to 1M simulated clients; its data-splitting tool became the lab's standard.", proof: ["1M", "PyTorch"] },
    { text: "Led a team of five to build glasses that recognise objects and read text aloud, for people who are blind or have low vision.", proof: ["I led a team of five"], project: "AI Smart Glasses", check: ["Video", "https://youtu.be/N-yQPtAVEQw"] },
    { text: "M.Eng. in Applied Data Science at the University of Victoria, GPA 8.82/9.0.", proof: ["8.82"] },
  ],
  contact: {
    email: EMAIL,
    github: "https://github.com/tejalgoyal2",
    linkedin: "https://www.linkedin.com/in/tejalgoyal",
    blog: "https://tejalgoyal2.github.io",
    resume: "https://tgoyal.me/resume.pdf",
  },
};
