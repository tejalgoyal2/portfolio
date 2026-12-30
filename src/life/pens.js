// The icons a cursor can be (NIBS and LOANERS in ./nib.js), on their own: a few kilobytes that
// come with the page, so the pen is there while the opening's still on. The rest of the drawings
// (./icons.js) are a big file, and can wait.
const files = import.meta.glob(
  './icons/{pencil,pen-nib,rocket,zap,set-square,drafting-compass,mouse-pointer,send,brush,navigation,crosshair,rotate-cw}.svg',
  { query: '?raw', import: 'default', eager: true }
);

/** name (file name without .svg) → SVG string */
export const PENS = Object.fromEntries(Object.entries(files).map(([path, svg]) => [path.split('/').pop().replace('.svg', ''), svg]));
