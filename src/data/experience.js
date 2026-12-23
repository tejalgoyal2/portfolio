// Each role as a short dispatch in my own words, and a few figures from it
// (counted up as they arrive). "shadow AI" in a story stays redacted until it's
// scrolled into the clear (Experience.jsx).
export const EXPERIENCE = [
  {
    role: "Software Engineer Co-op", org: "British Columbia Investment Management Corporation (BCI)",
    period: "May 2026 – Present", active: true,
    story: "When $9.6 billion in trades vanished from an executive report without a single error, I followed them back, system by system, to a feed that had quietly dropped one ID, and rebuilt the report so it can’t lose trades that way again. I also built a test platform where one AI agent fixes broken tests and a second one throws out any fix that cheats, and an AI service that sorts vendors across 400,000 fee records and hands the ones it isn’t sure about to a person.",
    figures: [
      ["18 min", "to test a release that used to take 40+ hours of clicking"],
      ["72%", "fewer fees with no known owner"],
      ["1 of 17", "teams won Best Secure Build at the company hackathon. Mine."],
    ],
  },
  {
    role: "Cybersecurity & Risk Co-op", org: "British Columbia Investment Management Corporation (BCI)",
    period: "Jan – Apr 2026",
    story: "Four months on the security team, watching the alerts and automating the dull ones. I went looking for shadow AI in the DNS traffic of 1,200+ machines and found tools security couldn’t see, which helped decide what got approved and what got blocked. I also moved apps onto one sign-in, and taught PowerShell to do the copying and pasting.",
    figures: [
      ["47", "AI tools nobody had on a list"],
      ["1 min", "or less to triage an alert, down from 5"],
      ["10 min", "for an export that took 3 hours by hand"],
    ],
  },
  {
    role: "Teaching Assistant", org: "University of Victoria",
    period: "Jan – Dec 2025",
    story: "Weekly labs for first-year engineers on the Raspberry Pi Pico W: sensors, circuits, and the first time their own code made something blink. Then a term-long sensor project, with a dozen teams to get across the line.",
    figures: [
      ["30", "students in weekly labs"],
      ["12", "teams mentored through the term"],
    ],
  },
  {
    role: "Federated Learning Research Intern", org: "Indian Institute of Technology Ropar",
    period: "Jan – Jul 2024",
    story: "Teaching one model from many devices, without the data ever leaving them. I rebuilt 8+ algorithms from research papers in PyTorch and ran them on up to a million simulated clients. Real data is never split evenly, so I wrote a tool that splits it unevenly on purpose. Somebody also had to run the GPU server. That was me too.",
    figures: [
      ["1M", "simulated clients at the largest run"],
      ["4", "PhD researchers using my data-splitting tool"],
      ["11%", "better on the classes models usually get wrong"],
    ],
  },
];
