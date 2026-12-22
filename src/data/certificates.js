// The certificates and awards. To add one, add an entry to its group below;
// everything in src/sections/Certificates.jsx is built from this.
//
//   name    what it's called on the certificate
//   short   the same, as short as it can be said (under its pattern)
//   issuer  who gave it
//   date    'YYYY-MM-DD' ('YYYY-MM' if that's all there is), or null while it's in progress
//   url     a public page that verifies it, if there is one: clicking goes there
//   image   otherwise, a picture of it in public/certificates: clicking opens it over the page
//           (from a PDF: pdftoppm -scale-to-x 1600 -scale-to-y -1 -png -singlefile in.pdf out
//            && cwebp -metadata none -q 82 out.png -o public/certificates/name.webp)
//   curve   its equation, a key of EQUATIONS in src/certs/equations.js. Leave it out and
//           it's drawn from its own date instead, so every new one has a pattern from day one
//   award   true for something won rather than finished
//
// Groups are subjects, not companies: things about the same tool sit side by side, and a
// subject gets one kind of maths. When a tool has enough to stand alone, give it a group.
export const GROUPS = [
  {
    key: 'secure',
    name: 'Building it safely',
    maths: 'number theory',
    hue: [27, 350],
    items: [
      { name: 'Best Secure Build, BCI Invent hackathon', short: 'Best Secure Build', issuer: 'BCI', date: '2026-10-29', image: 'bci-best-secure-build', curve: 'elliptic', award: true },
      { name: 'Incident Response for Software Developers', short: 'Incident Response', issuer: 'Semgrep', date: '2026-12-14', image: 'semgrep-incident-response' },
      { name: 'AI Agent Security & Prompt Injection with IBM Bob', short: 'AI Agent Security', issuer: 'IBM SkillsBuild', date: '2026-12-20', image: 'ibm-ai-agent-security', curve: 'powers' },
      { name: 'Power Platform DevSecOps Training', short: 'Power Platform DevSecOps', issuer: 'BCI', date: '2026-05', curve: 'times' },
    ],
  },
  {
    key: 'falcon',
    name: 'CrowdStrike Falcon',
    maths: 'spirals',
    hue: [262, 235],
    items: [
      { name: 'Falcon 100: Platform Architecture Overview', short: 'Falcon 100', issuer: 'CrowdStrike', date: '2026-01-14', image: 'falcon-100', curve: 'dive' },
      { name: 'Falcon 101: Platform Essentials', short: 'Falcon 101', issuer: 'CrowdStrike', date: '2026-02-09', image: 'falcon-101', curve: 'seeds' },
      { name: 'Falcon 102: Platform Onboarding Configuration', short: 'Falcon 102', issuer: 'CrowdStrike', date: '2026-03-10', image: 'falcon-102', curve: 'ramp' },
      { name: 'CrowdStrike certification exam', short: 'The actual exam', issuer: 'CrowdStrike', date: null, curve: 'roots' },
    ],
  },
  {
    key: 'ai',
    name: 'Claude and AI',
    maths: 'chaos',
    hue: [300, 18],
    items: [
      { name: 'Claude 101', short: 'Claude 101', issuer: 'Claude Academy', date: '2026-11-05', url: 'https://academy.claude.com/verify/3cbf48435d08bf151c1be2a5536efca7', curve: 'lorenz' },
      { name: 'Claude Code 101', short: 'Claude Code 101', issuer: 'Claude Academy', date: '2026-11-05', url: 'https://academy.claude.com/verify/7d40458f8f8bdc2f296defba5ff9d4d1', curve: 'clifford' },
      { name: 'Introduction to Claude Cowork', short: 'Claude Cowork', issuer: 'Claude Academy', date: '2026-11-05', url: 'https://academy.claude.com/verify/a27e6efc0427fe62bad9da580c61967c', curve: 'thomas' },
      { name: 'Introduction to Claude Tag', short: 'Claude Tag', issuer: 'Claude Academy', date: '2026-11-08', url: 'https://academy.claude.com/verify/87970bd6f29746d41739dc59d3b3eac0', curve: 'mira' },
      { name: 'Claude Platform 101', short: 'Claude Platform 101', issuer: 'Claude Academy', date: '2026-11-08', url: 'https://academy.claude.com/verify/4fdffe7cdd3b04970d1938688c8eee78', curve: 'icon' },
      { name: 'AI Fluency: Framework and Foundations', short: 'AI Fluency', issuer: 'Claude Academy', date: '2026-11-08', url: 'https://academy.claude.com/verify/f7eb9b07aea545e8a3ea24fd870209f4', curve: 'hopalong' },
      { name: 'Understanding Artificial Intelligence', short: 'Understanding AI', issuer: 'DataCamp', date: '2026-04-07', image: 'datacamp-understanding-ai', curve: 'dejong' },
    ],
  },
  {
    key: 'cloud',
    name: 'Cloud',
    maths: 'circles on circles',
    hue: [205, 180],
    items: [
      { name: 'Google Cloud Ready Facilitator Program', short: 'Cloud Ready Facilitator', issuer: 'Google Cloud', date: '2025-11', curve: 'mystery' },
      { name: 'Understanding Microsoft Azure', short: 'Understanding Azure', issuer: 'DataCamp', date: '2026-05-12', image: 'datacamp-azure', curve: 'eight' },
      { name: 'Microsoft Azure Essentials Professional Certificate', short: 'Azure Essentials', issuer: 'Microsoft and LinkedIn', date: '2026-05-15', image: 'azure-essentials', curve: 'banknote' },
      { name: 'Understanding Cloud Computing', short: 'Cloud Computing', issuer: 'DataCamp', date: '2026-09-03', image: 'datacamp-cloud-computing', curve: 'nine' },
    ],
  },
  {
    key: 'data',
    name: 'Data',
    maths: 'sand on a plate',
    hue: [62, 38],
    items: [
      { name: 'Get Started with SQL Analytics and BI on Databricks', short: 'SQL Analytics and BI', issuer: 'Databricks Academy', date: '2026-08-24', image: 'databricks-sql-analytics', curve: 'sandLow' },
      { name: 'Databricks Fundamentals', short: 'Databricks Fundamentals', issuer: 'Databricks Academy', date: '2026-11-06', image: 'databricks-fundamentals', curve: 'sandHigh' },
    ],
  },
  {
    key: 'git',
    name: 'Git and GitHub',
    maths: 'fractals',
    hue: [150, 122],
    items: [
      { name: 'Introduction to Git', short: 'Introduction to Git', issuer: 'DataCamp', date: '2026-04-07', image: 'datacamp-git', curve: 'tree' },
      { name: 'GitHub Advanced Skills', short: 'Advanced Skills', issuer: 'GitHub', date: null, curve: 'fold' },
    ],
  },
];

export const CERTIFICATES = GROUPS.flatMap((g) => g.items.map((c) => ({ ...c, group: g.key, hue: g.hue })));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const when = (c) => (c.date ? `${MONTHS[+c.date.slice(5, 7) - 1]} ${c.date.slice(0, 4)}` : 'in progress');
