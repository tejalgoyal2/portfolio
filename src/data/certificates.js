// The certificates, oldest first; the unfinished ones (date: null) last. To add
// one, add an entry: everything in src/sections/Certificates.jsx is built from this.
//
//   name     what it's called on the certificate
//   short    the same, as short as it can be said
//   learned  what it taught me, worded to follow "I've learned …" (or, while it's
//            unfinished, "Now I'm on …")
//   issuer   a key of ISSUERS
//   date     'YYYY-MM', or null while it's still in progress
//   url      a public page that verifies it, if there is one
export const ISSUERS = {
  google: { name: 'Google Cloud', ink: 'blue' },
  crowdstrike: { name: 'CrowdStrike', ink: 'red' },
  bci: { name: 'BCI', ink: 'black' },
  github: { name: 'GitHub', ink: 'black' },
};

export const CERTIFICATES = [
  {
    name: 'Google Cloud Ready Facilitator Program',
    short: 'Cloud Ready Facilitator',
    learned: 'how to get people started on Google Cloud',
    issuer: 'google',
    date: '2025-11',
  },
  {
    name: 'Falcon 100: Platform Architecture Overview',
    short: 'Falcon 100',
    learned: 'how CrowdStrike Falcon is put together',
    issuer: 'crowdstrike',
    date: '2026-01',
  },
  {
    name: 'Falcon 101: Platform Essentials',
    short: 'Falcon 101',
    learned: 'which parts of it you can’t skip',
    issuer: 'crowdstrike',
    date: '2026-02',
  },
  {
    name: 'Falcon 102: Platform Onboarding Configuration',
    short: 'Falcon 102',
    learned: 'how to set it up on day one',
    issuer: 'crowdstrike',
    date: '2026-03',
  },
  {
    name: 'Power Platform DevSecOps Training',
    short: 'Power Platform DevSecOps',
    learned: 'how to build on Power Platform without leaving a door open',
    issuer: 'bci',
    date: '2026-05',
  },
  {
    name: 'GitHub Advanced Skills',
    short: 'Advanced Skills',
    learned: 'the advanced side of GitHub',
    issuer: 'github',
    date: null,
  },
  {
    name: 'CrowdStrike certification exam',
    short: 'The actual exam',
    learned: 'the actual CrowdStrike exam',
    issuer: 'crowdstrike',
    date: null,
  },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const when = (c) => (c.date ? `${MONTHS[+c.date.slice(5) - 1]} ${c.date.slice(0, 4)}` : 'in progress');
