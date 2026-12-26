// Each role as a short dispatch in my own words, and a few figures from it
// (counted up as they arrive). `from` and `to` say the period again for machines, and `url`
// is the employer's own site. "shadow AI" in a story rattles into place as it's reached
// (Experience.jsx).
export const EXPERIENCE = [
  {
    role: "Software and AI Engineer Co-op", org: "British Columbia Investment Management Corporation (BCI)", url: "https://www.bci.ca",
    period: "May 2026 – Present", from: "2026-05", active: true,
    story: "I sit with the capital markets and investment risk teams, some of the sharpest people I’ve worked with, and turn whatever slows them down into software. Some of that is automating work that used to take days by hand. Some is AI that has to earn its place, because people make real financial decisions with it. And some is working out why two numbers that should match don’t, which I enjoy more than I probably should.",
    figures: [
      ["18 min", "to test a release that took 40+ hours by hand"],
      ["5+ teams", "using the test platform I built, where AI agents repair broken tests"],
      ["72%", "fewer fees with no known owner, across 400,000+ records"],
    ],
  },
  {
    role: "Cybersecurity & Risk Co-op", org: "British Columbia Investment Management Corporation (BCI)", url: "https://www.bci.ca",
    period: "Jan – Apr 2026", from: "2026-01", to: "2026-04",
    story: "Four months on the security team, watching over alerts and automating the repetitive parts. I went looking for shadow AI, the tools nobody had approved, across 1,200+ machines, and what I found helped decide which tools were approved and which were blocked. I also moved vendor and in-house apps onto one secure sign-in.",
    figures: [
      ["47", "AI tools found that security couldn’t see before"],
      ["1 min", "or less to triage an alert, down from 5"],
      ["10 min", "for an export that took 3 hours by hand"],
    ],
  },
  {
    role: "Teaching Assistant", org: "University of Victoria", url: "https://www.uvic.ca",
    period: "Jan – Dec 2025", from: "2025-01", to: "2025-12",
    story: "Weekly labs for first-year engineers on the Raspberry Pi Pico W: sensors, circuits, and the first time their own code made something blink. Then a term-long design project, with a dozen teams to get across the line.",
    figures: [
      ["30", "students in weekly labs"],
      ["12", "teams mentored through the term"],
    ],
  },
  {
    role: "Federated Learning Research Intern", org: "Indian Institute of Technology Ropar", url: "https://www.iitrpr.ac.in/",
    period: "Jan – Jul 2024", from: "2024-01", to: "2024-07",
    story: "Federated learning trains one model across many devices without anyone’s data leaving theirs. I worked with PhD researchers to rebuild 8+ algorithms from research papers in PyTorch, set up the server we all trained on, and wrote a tool for splitting data that became the lab’s standard.",
    figures: [
      ["1M", "simulated clients at the largest run"],
      ["4", "PhD researchers using my data-splitting tool"],
      ["11%", "better accuracy on the rarest classes"],
    ],
  },
];
