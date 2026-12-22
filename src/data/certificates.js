// The certificates, oldest first. Each one is a word in the 3D crossword
// (src/sections/Certificates.jsx). To add one, add an entry at the end of the
// finished ones: the sculpture works out where it fits (src/certs/lattice.js)
// and the words already there never move.
//
//   word    what's spelled out in blocks: A–Z and 0–9, no spaces, 3 to 12 letters
//   clue    the crossword clue, one line
//   issuer  a key of ISSUERS, which gives the blocks their colour
//   date    'YYYY-MM', or null while it's still in progress (drawn see-through)
//   url     a public page that verifies it, if there is one
export const ISSUERS = {
  google: { name: 'Google Cloud', color: '#2456c9', ink: '#fff8ea' },
  crowdstrike: { name: 'CrowdStrike', color: '#d3281f', ink: '#fff8ea' },
  power: { name: 'BCI', color: '#f2b51d', ink: '#1d1611' },
  github: { name: 'GitHub', color: '#2a231d', ink: '#fff8ea' },
};

export const CERTIFICATES = [
  {
    word: 'CLOUD',
    name: 'Google Cloud Ready Facilitator Program',
    issuer: 'google',
    date: '2025-11',
    clue: 'Somebody else’s computer, but Google’s.',
  },
  {
    word: 'FALCON',
    name: 'Falcon 100: Platform Architecture Overview',
    issuer: 'crowdstrike',
    date: '2026-01',
    clue: 'Very fast bird. Also keeps an eye on laptops.',
  },
  {
    word: 'ESSENTIALS',
    name: 'Falcon 101: Platform Essentials',
    issuer: 'crowdstrike',
    date: '2026-02',
    clue: 'The parts of Falcon you can’t skip.',
  },
  {
    word: 'ONBOARDING',
    name: 'Falcon 102: Platform Onboarding Configuration',
    issuer: 'crowdstrike',
    date: '2026-03',
    clue: 'First day at work, but for Falcon.',
  },
  {
    word: 'DEVSECOPS',
    name: 'Power Platform DevSecOps Training',
    issuer: 'power',
    date: '2026-05',
    clue: 'Three jobs in one word, with security in the middle.',
  },
  {
    word: 'GITHUB',
    name: 'GitHub Advanced Skills',
    issuer: 'github',
    date: null,
    clue: 'Where all my code lives.',
  },
  {
    word: 'CROWDSTRIKE',
    name: 'CrowdStrike certification exam',
    issuer: 'crowdstrike',
    date: null,
    clue: 'The exam that comes after those three courses.',
  },
];
