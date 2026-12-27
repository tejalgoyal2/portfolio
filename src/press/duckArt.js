/**
 * The duck, and what goes with it: drawn by hand, one pen, as few lines as will do. A duck with
 * a bit too much neck, a dot for an eye and a yellow beak, and that's all of it (Tejal: minimal,
 * a funny shape, nothing weird; it had big eyes and hair for an evening, and he was right).
 * It's in parts so it can move, and duck.css says where each one turns.
 */
export const DUCK = `<svg viewBox="0 0 90 108" aria-hidden="true">
  <path class="dk-leg dk-leg--b" d="M47 88.500C47.200 94 47 98 47.300 102.200C49.500 101.500 51.700 101.700 54 101.500"/>
  <path class="dk-leg" d="M33.500 88.500C33.300 94 33.700 98 33.300 102.500C35.600 101.800 37.800 102.100 40 101.900"/>
  <g class="dk-all">
    <path class="dk-line dk-body" d="M66 18C65.300 10 57.500 5.800 51 8.800C44.300 12.200 45 20 46.300 28C48 38.500 49.300 49 46 56C43.300 61.400 37 61.900 30.500 61C22.500 59.900 15.700 57.300 8 52.200C5.600 70 16.300 90.300 39 91.200C60.500 91.900 70.200 78 67.600 65C65.500 55 62.200 42 63.900 26.500"/>
    <path class="dk-line dk-wing" d="M25.500 71C30.500 79 42 79.600 48 71.500"/>
    <path class="dk-line dk-beak dk-beak--low" d="M64 24C69.500 26.300 76 26.500 81 24.800C79.500 29 70.500 30.200 64 27.300Z"/>
    <path class="dk-line dk-beak" d="M65.500 16.800C69.500 15.400 73.500 18.200 79 18.600C83.800 18.900 86.300 20.600 85 22.900C83.300 25.700 75.500 26.500 63.900 25.200C63.300 22 64 19 65.500 16.800Z"/>
    <circle class="dk-eye" cx="56" cy="17.300" r="2.500"/>
  </g>
</svg>`;

/** What it's doing it with. */
export const BRAIN = `<svg class="dk-brain" viewBox="0 0 34 28" aria-hidden="true"><path d="M16.800 5.200C14.800 1.600 9.200 1.900 8.300 5.800C4.300 5.900 2.400 10.200 4.700 13C1.900 15.800 3.500 20.600 7.500 20.700C8.700 24.900 14.700 25.600 16.900 21.800M16.800 5.200C18.700 1.600 24.400 1.700 25.500 5.600C29.600 5.700 31.700 9.900 29.400 12.900C32.200 15.700 30.500 20.500 26.500 20.700C25.200 24.800 19.200 25.500 16.900 21.800M16.800 5.200C17.300 10.500 16.500 16 16.900 21.800M8.900 11.300C10.700 10.300 12.600 11.200 12.800 13.100M25 11.300C23.200 10.400 21.400 11.200 21.100 13.100"/></svg>`;

/** The key everybody knows: down, and round to the left. */
export const ENTER = '<svg viewBox="0 0 26 22" aria-hidden="true"><path d="M21.500 3.500C22.300 7 22 10 21.300 12.800C15.500 13.600 10 13.300 4.300 13.600M9.800 7.500C7.600 9.200 5.800 11.300 4 13.600C6 15.300 8 17.200 9.600 19.300"/></svg>';
