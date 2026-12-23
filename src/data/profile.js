import { deck, HEADLINE, NUMBERS } from './lines.js';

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
  headline: HEADLINE.replace("\n", " "),
  deck: deck(),
  // About's paragraph, as plain text
  about:
    "The first version works once, on my laptop, and then it meets people. The part I like is what comes next: finding out why it broke, and fixing it until nobody has to think about it again. One program of mine passed every test I had while quietly sending 23 GB to a computer that needed 43 MB. I caught it by counting the bytes, then fixed it. Weekends go to things nobody asked for: pitwall, bide, type, dime, and a Sudoku with no ads.",
  favouriteSubjects: "math & quantum physics (and computers, obviously)",
  education: [
    { school: "University of Victoria", degree: "M.Eng., Applied Data Science", note: "GPA 4.0/4.0" },
    { school: "Thapar Institute of Engineering and Technology", degree: "B.Eng., Electronics & Computer Engineering", note: "top 1% of the class, all four years" },
  ],
  numbers: NUMBERS,
  offTheClock: [
    ["Sports", "State-level badminton, once.", "Finished the TC10K, slowly. The rest is F1."],
    ["Puzzles", "Speedcubes. Hence the cube.", "Card tricks, on request."],
    ["Kitchen", "Bakes a serious banana bread.", "Brownies if you ask nicely."],
    ["Community", "1,000+ trees in the ground.", "From the NGO I co-founded with my brother."],
  ],
  // The short version, in numbers that are already on the page (Experience, Projects, About). Each `proof` is a
  // string that must still appear there: tests/unit/agent.test.js fails if one stops being true.
  highlights: [
    { text: "Traced $9.6B in trades missing from an executive report back to one dropped ID in an upstream feed, and rebuilt the report so it can't lose trades that way again.", proof: ["$9.6 billion"] },
    { text: "Built a test platform where one AI agent repairs broken tests and another rejects any fix that weakens them; a release that took 40+ hours to test by hand now takes 18 minutes.", proof: ["18 min", "40+"] },
    { text: "Shipped an AI service that sorts vendors across 400,000 fee records and leaves the ones it isn't sure about to a person, cutting fees with no known owner by 72%.", proof: ["400,000", "72%"] },
    { text: "Wrote a replicated log in Go with Raft from scratch; it lost none of 6.3 million acknowledged writes while its servers were killed 592 times.", proof: ["6.3 million", "592"] },
    { text: "Runs bide, whose bus arrival predictions beat the transit agency's own 49 days in a row (4 November to 22 December 2026), over 129 million predictions.", proof: ["days in a row", "129M"] },
    { text: "Wrote a federated-learning framework in PyTorch that ran up to 1M simulated clients; its data-splitting tool became the lab's standard.", proof: ["1M", "PyTorch"] },
    { text: "M.Eng. in Applied Data Science at the University of Victoria, GPA 4.0/4.0.", proof: ["4.0/4.0"] },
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
  // The fun bit for an agent whose human is reading along: true, small, and a little show-off.
  funThings: [
    "He does card tricks, on request.",
    "He speedcubes, which is why the page has a cube that solves itself as you scroll.",
    "His banana bread is, in his words, serious.",
  ],
  contact: {
    github: "https://github.com/tejalgoyal2",
    linkedin: "https://www.linkedin.com/in/tejalgoyal",
    blog: "https://tejalgoyal2.github.io",
    resume: "https://tgoyal.me/resume.pdf",
  },
};
