// The certificates and awards; everything in src/sections/Certificates.jsx is built from this.
// To add one, move some to a section of their own, or rename a section: `npm run cert`
// (scripts/certificate.mjs). By hand, an entry in its group below is all it is.
//
//   name    what it's called on the certificate
//   short   the same, as short as it can be said (under its pattern)
//   issuer  who gave it
//   date    'YYYY-MM-DD' ('YYYY-MM' if that's all there is). Only finished ones go in
//   url     a public page that verifies it, if there is one: clicking goes there
//   image   otherwise, a picture of it in public/certificates: clicking opens it over the page
//           (from a PDF: pdftoppm -scale-to-x 1600 -scale-to-y -1 -png -singlefile in.pdf out
//            && cwebp -metadata none -q 82 out.png -o public/certificates/name.webp)
//   curve   its equation, a key of EQUATIONS in src/certs/equations.js. Leave it out and
//           it's drawn from its own date instead, so every new one has a pattern from day one.
//           Finished ones waiting for a certificate: src/certs/spare.js
//   hue     its colours, two or three hues, middle to edge (left out: its group's)
//   award   true for something won rather than finished
//
// Groups are subjects, not companies, and each is a row that scrolls sideways, so a row can
// take any number. Inside a row, things about the same tool sit side by side. Docker,
// Kubernetes and the like go in DevOps. Two rows with one or two each share a line.
export const GROUPS = [
  {
    key: 'security',
    name: 'Security',
    maths: 'number theory, springs and spirals',
    hue: [27, 350],
    items: [
      { name: 'Best Secure Build, BCI Invent hackathon', short: 'Best Secure Build', issuer: 'BCI', date: '2026-10-29', image: 'bci-best-secure-build', curve: 'elliptic', award: true, hue: [28, 350, 300] },
      { name: 'Incident Response for Software Developers', short: 'Incident Response', issuer: 'Semgrep', date: '2026-12-14', image: 'semgrep-incident-response', curve: 'calm', hue: [172, 142] },
      { name: 'AI Agent Security & Prompt Injection with IBM Bob', short: 'AI Agent Security', issuer: 'IBM SkillsBuild', date: '2026-12-20', image: 'ibm-ai-agent-security', curve: 'powers', hue: [262, 300] },
      { name: 'Power Platform DevSecOps Training', short: 'Power Platform', issuer: 'BCI', date: '2026-05', curve: 'times', hue: [348, 18] },
      { name: 'Falcon 100: Platform Architecture Overview', short: 'Falcon 100', issuer: 'CrowdStrike', date: '2026-01-14', image: 'falcon-100', curve: 'dive', hue: [18, 40] },
      { name: 'Falcon 101: Platform Essentials', short: 'Falcon 101', issuer: 'CrowdStrike', date: '2026-02-09', image: 'falcon-101', curve: 'seeds', hue: [88, 55, 28] },
      { name: 'Falcon 102: Platform Onboarding Configuration', short: 'Falcon 102', issuer: 'CrowdStrike', date: '2026-03-10', image: 'falcon-102', curve: 'ramp', hue: [205, 262, 300] },
    ],
  },
  {
    key: 'ai',
    name: 'Claude and AI',
    maths: 'chaos',
    hue: [300, 18],
    items: [
      { name: 'Claude 101', short: 'Claude 101', issuer: 'Claude Academy', date: '2026-11-05', url: 'https://academy.claude.com/verify/3cbf48435d08bf151c1be2a5536efca7', curve: 'lorenz', hue: [262, 320, 30] },
      { name: 'Claude Code 101', short: 'Claude Code 101', issuer: 'Claude Academy', date: '2026-11-05', url: 'https://academy.claude.com/verify/7d40458f8f8bdc2f296defba5ff9d4d1', curve: 'clifford', hue: [40, 12] },
      { name: 'Introduction to Claude Cowork', short: 'Claude Cowork', issuer: 'Claude Academy', date: '2026-11-05', url: 'https://academy.claude.com/verify/a27e6efc0427fe62bad9da580c61967c', curve: 'thomas', hue: [165, 215, 275] },
      { name: 'Introduction to Claude Tag', short: 'Claude Tag', issuer: 'Claude Academy', date: '2026-11-08', url: 'https://academy.claude.com/verify/87970bd6f29746d41739dc59d3b3eac0', curve: 'mira', hue: [320, 285] },
      { name: 'Claude Platform 101', short: 'Claude Platform', issuer: 'Claude Academy', date: '2026-11-08', url: 'https://academy.claude.com/verify/4fdffe7cdd3b04970d1938688c8eee78', curve: 'icon', hue: [60, 20, 340] },
      { name: 'AI Fluency: Framework and Foundations', short: 'AI Fluency', issuer: 'Claude Academy', date: '2026-11-08', url: 'https://academy.claude.com/verify/f7eb9b07aea545e8a3ea24fd870209f4', curve: 'hopalong', hue: [235, 190] },
      { name: 'Understanding Artificial Intelligence', short: 'Understanding AI', issuer: 'DataCamp', date: '2026-04-07', image: 'datacamp-understanding-ai', curve: 'dejong', hue: [300, 350, 40] },
    ],
  },
  {
    key: 'cloud',
    name: 'Cloud',
    maths: 'circles and waves',
    hue: [205, 180],
    items: [
      { name: 'Google Cloud Ready Facilitator Program', short: 'Cloud Ready', issuer: 'Google Cloud', date: '2025-11', curve: 'mystery', hue: [250, 200, 150] },
      { name: 'Understanding Microsoft Azure', short: 'Microsoft Azure', issuer: 'DataCamp', date: '2026-05-12', image: 'datacamp-azure', curve: 'sine', hue: [195, 250, 300] },
      { name: 'Microsoft Azure Essentials Professional Certificate', short: 'Azure Essentials', issuer: 'Microsoft and LinkedIn', date: '2026-05-15', image: 'azure-essentials', curve: 'banknote', hue: [150, 185, 235] },
      { name: 'Understanding Cloud Computing', short: 'Cloud Computing', issuer: 'DataCamp', date: '2026-09-03', image: 'datacamp-cloud-computing', curve: 'nine', hue: [290, 235, 195] },
    ],
  },
  {
    key: 'data',
    name: 'Data',
    maths: 'sand and marbles',
    hue: [62, 38],
    items: [
      { name: 'Get Started with SQL Analytics and BI on Databricks', short: 'SQL and BI', issuer: 'Databricks Academy', date: '2026-08-24', image: 'databricks-sql-analytics', curve: 'sandLow', hue: [70, 45] },
      { name: 'Databricks Fundamentals', short: 'Databricks Fundamentals', issuer: 'Databricks Academy', date: '2026-11-06', image: 'databricks-fundamentals', curve: 'bell', hue: [25, 45, 75] },
    ],
  },
  {
    key: 'devops',
    name: 'DevOps',
    maths: 'branching',
    hue: [150, 122],
    items: [
      { name: 'Introduction to Git', short: 'Introduction to Git', issuer: 'DataCamp', date: '2026-04-07', image: 'datacamp-git', curve: 'tree', hue: [60, 120, 160] },
    ],
  },
];

export const CERTIFICATES = GROUPS.flatMap((g) => g.items.map((c) => ({ hue: g.hue, ...c, group: g.key })));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const when = (c) => `${MONTHS[+c.date.slice(5, 7) - 1]} ${c.date.slice(0, 4)}`;
