// The page's sections in reading order: the [data-section] each one carries, and its name
// (hung over it as a banner, src/life/banners.js). src/rest.jsx sets them in the same order.
export const SECTIONS = [
  { key: 'hero', label: 'Front page' },
  { key: 'about', label: 'Profile' },
  { key: 'projects', label: 'Projects' },
  { key: 'skills', label: 'Skills' },
  { key: 'certificates', label: 'Certificates' },
  { key: 'experience', label: 'Experience' },
  { key: 'writing', label: 'Writing' },
  { key: 'contact', label: 'Contact' },
];

// The same, as the running head puts it: the front page and the profile are one place, Home.
// (Everything on one plain page, for whoever's in a hurry, has a door of its own up there:
// src/press/PlainEdition.jsx.)
export const MENU = [{ key: 'hero', label: 'Home' }, ...SECTIONS.slice(2)];
