import { useEffect, useLayoutEffect } from 'react';
import { usePressScroll } from './press/usePressScroll';
import { startInkLines } from './life/inkLines';
import { startArrivals } from './life/arrive';
import { startBanners } from './life/banners';
import { startFar } from './life/far';
import { afterPrint } from './life/idle';
import { takeBack } from './life/place';
import { startFonts } from './life/fonts';
import { useRest, whole } from './life/whole';
import { watchPace } from './life/pace';
import Loader from './press/Loader';
import PaperBackdrop from './press/PaperBackdrop';
import PressCursor from './press/PressCursor';
import PressImpacts from './press/PressImpacts';
import PressTicker from './press/PressTicker';
import Life from './life/Life';
import CubeStage from './gl/CubeStage';
import Safe from './press/Safe';
import Contents from './press/Contents';
import DuckSoon from './press/DuckSoon';
import Hero from './sections/Hero';

/**
 * App root. usePressScroll wires the single Lenis↔GSAP loop that every section
 * animates off. Persistent layers mount once: PaperBackdrop (the warm paper
 * ground), PressCursor and PressImpacts (portaled). Sections mount inside <main>
 * in reading order. One warm system runs the whole page (cream, then ink-black,
 * then press red): the ink rises out of the cream as a mountain range (Ridge,
 * with a little car driving over it), and the red is a torn deckle seam.
 *
 * Life (src/life) is the layer that answers the visitor — drifting icons and
 * their ripples, registration marks, press-and-hold printing, the ink roller —
 * CubeStage lazy-loads the one WebGL canvas the cube lives on, and Contents is
 * the running head: every section, where you are, one click to anywhere.
 *
 * Each of them is on its own (Safe): if one breaks, it's left out and the page goes on.
 * Every section's file starts with a note for whoever works on it next.
 *
 * The front page is here; everything after it is in src/rest.jsx, and joins it a section at a
 * time while the opening's on (src/life/whole.js).
 */
// (the running head before the cube, so the first Tab is the page's contents)
const EXTRAS = [PressCursor, PressImpacts, Life, Contents, CubeStage, DuckSoon];

export default function App({ rest = null }) {
  usePressScroll();
  const sections = useRest(rest);
  // a refresh: back to where they were, before any of it's seen
  useLayoutEffect(() => {
    if (rest) takeBack();
    else whole.then(takeBack);
  }, [rest]);
  // the first frame is set in the fonts' stand-ins; the faces come after it
  useEffect(startFonts, []);
  // after every section has mounted and the loader has lifted: paragraphs
  // marked data-ink ink in by line, and blocks arrive and leave as you scroll
  useEffect(() => afterPrint(watchPace), []);
  useEffect(
    () =>
      afterPrint(() => {
        const stopInk = startInkLines();
        const stopArrivals = startArrivals();
        const stopBanners = startBanners();
        const stopFar = startFar();
        return () => {
          stopInk();
          stopArrivals();
          stopBanners();
          stopFar();
        };
      }, whole),
    []
  );

  return (
    <>
      <Safe>
        <Loader />
      </Safe>
      <PaperBackdrop />
      {EXTRAS.map((Part, i) => (
        <Safe key={i}>
          <Part />
        </Safe>
      ))}

      <main id="top">
        <Safe>
          <Hero />
        </Safe>
        <Safe>
          <PressTicker />
        </Safe>
        {sections.map((part) => (
          <Safe key={part.key}>{part}</Safe>
        ))}
      </main>
    </>
  );
}
