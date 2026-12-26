import { DECK, HEADLINE, numbers } from './lines.js';

// The facts the page says in its own JSX (Hero, About, OffTheClock, Contact) that no
// other data file holds. Nothing on the visible page reads this file: it feeds the
// layer made for machines (llms.txt, the markdown copy, the structured data, the
// text a crawler reads before any script runs, and the /mcp endpoint).
// tests/unit/agent.test.js checks the lines below still appear in those components,
// so if you change a number or a sentence on the page, that test says where to change it here.
export const PROFILE = {
  name: "Tejal Goyal",
  url: "https://tgoyal.me/",
  role: "Software and AI Engineer",
  headline: HEADLINE.join(" "),
  deck: DECK,
  // About's headline and paragraph, as plain text
  about:
    "I like knowing how things work. The best way I’ve found to find out is to build one myself. I ride the bus and wanted to know how far off the arrival times really are, so I built bide. I watch Formula 1 and wondered if an AI could call a pit stop, so I built pitwall. dime came from wanting to track my spending the way I’d text a friend, type from buying a good keyboard and having nowhere fun to use it, and a Sudoku from one ad too many. I started out in electronics, spent time in a machine learning research lab, and I still learn best by taking things apart.",
  favouriteSubjects: "math & quantum physics (and computers, obviously)",
  education: [
    { school: "University of Victoria", degree: "M.Eng., Applied Data Science", note: "GPA 8.82/9.0" },
    { school: "Thapar Institute of Engineering and Technology", degree: "B.Eng., Electronics & Computer Engineering", note: "top 1% of the class, all four years" },
  ],
  numbers: numbers().map(([fig, label, of = ""]) => [fig + of, label]),
  offTheClock: [
    ["Sports", "I played badminton at state level.", "I’ve also run the TC10K, slowly."],
    ["Puzzles", "I solve Rubik’s cubes for speed.", "The one on this page solves itself as you scroll down."],
    ["Kitchen", "I bake a banana bread I’m proud of.", "Brownies, too."],
    ["Community", "My brother and I started an NGO.", "It has planted 1,000+ trees so far."],
  ],
  // The short version, in numbers that are already on the page (Experience, Projects, About). Each `proof` is a
  // string that must still appear there: tests/unit/agent.test.js fails if one stops being true.
  // `check` is where somebody who doesn't take our word for it can look; without one it isn't public.
  highlights: [
    { text: "Built a test platform where one AI agent repairs broken tests and another rejects any fix that weakens them; a release that took 40+ hours to test by hand now takes 18 minutes.", proof: ["18 min", "40+"] },
    { text: "Shipped an AI service that sorts vendors across 400,000 fee records and leaves the ones it isn't sure about to a person, cutting fees with no known owner by 72%.", proof: ["400,000", "72%"] },
    { text: "Wrote a replicated log in Go with Raft from scratch; it lost none of 6.3 million acknowledged writes while its servers were killed 592 times.", proof: ["6.3 million", "592"], check: ["the code, the runs, and a list of what it doesn't do", "https://github.com/tejalgoyal2/chainlog"] },
    { text: "Runs bide, whose bus arrival predictions beat the transit agency's own 49 days in a row (4 November to 22 December 2026), over 129 million predictions.", proof: ["days in a row", "129M"], check: ["every night's score, as JSON", "https://bide.tgoyal.me/api/scores"] },
    { text: "Built pitwall, whose AI calls Formula 1 pit stops 2.3 times better than a tuned rule, on a season it had never seen.", proof: ["2.3x", "a season it had never seen"], check: ["the Lab page, wins and losses both", "https://pitwall.tgoyal.me"] },
    { text: "Wrote a federated-learning framework in PyTorch that ran up to 1M simulated clients; its data-splitting tool became the lab's standard.", proof: ["1M", "PyTorch"] },
    { text: "M.Eng. in Applied Data Science at the University of Victoria, GPA 8.82/9.0.", proof: ["8.82"] },
  ],
  // What can't be seen from here, said before anybody has to ask. True things only.
  limits: [
    "The code he wrote at BCI belongs to BCI. The numbers about it are his own account; he can talk them through.",
    "pitwall's code is private. The site, its Lab page and its MCP server are open to anyone.",
    "chainlog was tested as five processes on one Mac, not across data centres. Its README lists what it doesn't do.",
    "There's nothing here about salary, notice, work permits or references. Ask him.",
  ],
  // What he's like to work with, with receipts. Same rule as the highlights: every `proof` string
  // must still be on the page or in its data, and tests/unit/agent.test.js fails if one isn't.
  // These are things that happened, never adjectives about himself.
  character: [
    { text: "Writes down where his own work falls short. pitwall's Lab page shows where each strategist loses, and chainlog's README lists what it doesn't do.", proof: ["where each strategist wins and where it loses", "lists what it doesn’t do"] },
    { text: "Gets teams across the line: led a team of 5 across CS and Electronics on a funded capstone, then, as a teaching assistant, got a dozen first-year project teams through their term.", proof: ["Led team of 5", "dozen teams"] },
    { text: "Co-founded an NGO with his brother that has put 1,000+ trees in the ground.", proof: ["1,000+ trees"] },
    { text: "Makes small things that are kind to use: a Sudoku with no ads, a notepad that lives in the menu bar and keeps its promises about privacy.", proof: ["no ads", "no accounts"] },
  ],
  // For whoever's reading along: true, and small.
  funThings: [
    "He does card tricks.",
    "He speedcubes, which is why the page has a cube that solves itself as you scroll.",
    "He is proud of his banana bread.",
  ],
  contact: {
    github: "https://github.com/tejalgoyal2",
    linkedin: "https://www.linkedin.com/in/tejalgoyal",
    blog: "https://tejalgoyal2.github.io",
    resume: "https://tgoyal.me/resume.pdf",
  },
};
