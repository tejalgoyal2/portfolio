import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { groundAt } from '../life/ground';
import { onLayout } from '../life/layout';
import { nib, nextNib, onNib } from '../life/nib';
import { afterPrint } from '../life/idle';
import { prefs } from '../life/prefs';
import { SECTIONS } from '../data/sections';
import PageSettings from './PageSettings';
import { scroll } from '../life/scroll';

/**
 * The running head — a band of glass across the top of the page, ruled off
 * like a newspaper's folio line, with every section in it so the whole
 * structure is always in view.
 *
 * It sits on the page's own measure, lined up with the columns below it.
 * Along its foot runs one long rule that fills with red ink as you read, a
 * bead of wet ink at its head, reaching each label just as its section
 * begins. The section you're in is set on a slug of red ink, inside the bar
 * (it never hangs over the page): when you move on the slug slides along to
 * the next label like a drop of ink — its leading edge pulled ahead, the
 * trailing edge catching up, so it stretches on the way and gathers itself
 * as it lands.
 *
 * One click (or Enter) flies you to any section with Lenis. At its end sit
 * your cursor (click for the next one) and Page settings. Neither speaks up on
 * its own.
 *
 * The glass re-inks for what's under it, but only for a real change of stock
 * (it checks well below itself too, so a thin band sliding under it doesn't
 * flick it), and fades when it does.
 *
 * Narrow screens: where you are, the rule, Contents (a small list), settings.
 */
const BAND = 64; // px of page under the bar, which a jump clears
export default function Contents() {
  const [current, setCurrent] = useState(0);
  const [open, setOpen] = useState(false);
  const [pen, setPen] = useState(nib());
  const [icons, setIcons] = useState(null);
  const barRef = useRef(null);
  const toggleRef = useRef(null);
  const listRef = useRef(null);
  const trackRef = useRef(null);
  const lineRef = useRef(null);
  const fillRef = useRef(null);
  const tipRef = useRef(null);
  const itemRefs = useRef([]);
  const geo = useRef({ starts: [], w: 1, narrow: false });

  // the cursor button shows your cursor's icon
  useEffect(() => {
    // the icon set is a big file: fetched once the page has printed, not with it
    const stopIcons = afterPrint(() => {
      import('../life/icons').then(({ ICON }) => setIcons(ICON));
    });
    const offNib = onNib(setPen);
    return () => {
      stopIcons();
      offNib();
    };
  }, []);
  // every stroke counted as 1 long, so they can all be drawn at the same rate
  const penSvg = (icons?.[pen.tip ? pen.icon || pen.name : 'mouse-pointer'] || '').replace(/<(path|line|circle|rect|polyline|polygon|ellipse)\b/g, '<$1 pathLength="1"');

  // where each label sits along the rule
  const place = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const narrow = window.matchMedia('(max-width: 900px)').matches;
    const w = narrow ? barRef.current.clientWidth : track.clientWidth;
    geo.current = {
      narrow,
      w: Math.max(1, w),
      // where the rule reaches each label: the first from the very left edge
      starts: itemRefs.current.map((el, i) => (i === 0 || !el ? 0 : el.offsetLeft + 4)),
    };
  }, []);

  // which section you're reading, and how far through it
  useEffect(() => {
    const bar = barRef.current;
    let bounds = [];
    const measure = () => {
      const sy = window.scrollY;
      bounds = SECTIONS.map(({ key }) => {
        const el = document.querySelector(`[data-section="${key}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: r.top + sy, bottom: r.bottom + sy };
      });
      place();
    };
    measure();
    document.fonts?.ready.then(measure);
    const offLayout = onLayout(measure);
    window.addEventListener('resize', measure);

    let last = -1;
    let lastGround = '';
    let lastTip = -1;
    const tick = () => {
      const probe = scroll.y + scroll.vh * 0.38;
      let i = 0;
      bounds.forEach((b, k) => {
        if (b && probe >= b.top) i = k;
      });
      if (i !== last) {
        last = i;
        setCurrent(i);
      }
      const b = bounds[i];
      const f = b ? Math.min(1, Math.max(0, (probe - b.top) / Math.max(1, b.bottom - b.top))) : 0;
      // the pen runs from this label towards the next; on a phone, along the whole page
      const { starts, w, narrow } = geo.current;
      let tip;
      if (narrow) {
        tip = (scroll.y / Math.max(1, scroll.max)) * w;
      } else {
        const a = starts[i] ?? 0;
        const z = i < starts.length - 1 ? starts[i + 1] : w;
        tip = a + (z - a) * f;
      }
      if (Math.abs(tip - lastTip) > 0.25) {
        lastTip = tip;
        if (fillRef.current) fillRef.current.style.transform = `scaleX(${(tip / w).toFixed(4)})`;
        if (tipRef.current) tipRef.current.style.transform = `translate3d(${tip.toFixed(1)}px,0,0)`;
      }
      // a real change of stock, not a thin band sliding under the glass
      const near = groundAt(30);
      const g = near === groundAt(150) ? near : lastGround || near;
      if (g !== lastGround) {
        lastGround = g;
        bar.dataset.ground = g;
      }
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      offLayout();
      window.removeEventListener('resize', measure);
    };
  }, [place]);

  // the ink slug: two edges on springs, the leading one quicker, so it stretches as it goes
  const slugRef = useRef(null);
  const currentRef = useRef(current);
  currentRef.current = current;
  useEffect(() => {
    const el = slugRef.current;
    if (!el) return;
    const BASE = 100; // the element's own width; the edges scale it
    const e = { l: 0, r: 0, vl: 0, vr: 0, gl: 0, gr: 0, placed: false, awake: false };
    const aim = () => {
      const item = itemRefs.current[currentRef.current];
      if (!item || !item.offsetParent) return false;
      e.gl = item.offsetLeft + 4;
      e.gr = item.offsetLeft + item.offsetWidth - 4;
      return true;
    };
    const write = () => {
      el.style.transform = `translate3d(${e.l.toFixed(1)}px,0,0) scaleX(${(Math.max(4, e.r - e.l) / BASE).toFixed(4)})`;
    };
    const snap = () => {
      if (!aim()) return;
      e.l = e.gl;
      e.r = e.gr;
      e.vl = e.vr = 0;
      e.placed = true;
      write();
    };
    const tick = (time, deltaMs) => {
      if (!e.awake) return;
      const dt = Math.min(0.033, deltaMs / 1000);
      const right = e.gl > e.l;
      // the leading edge sets off sharply; the trailing one follows softer
      const [kl, kr] = right ? [34, 110] : [110, 34];
      e.vl += (kl * (e.gl - e.l) - 2 * 0.9 * Math.sqrt(kl) * e.vl) * dt;
      e.vr += (kr * (e.gr - e.r) - 2 * 0.9 * Math.sqrt(kr) * e.vr) * dt;
      e.l += e.vl * dt;
      e.r += e.vr * dt;
      write();
      if (Math.abs(e.gl - e.l) + Math.abs(e.gr - e.r) < 0.4 && Math.abs(e.vl) + Math.abs(e.vr) < 3) {
        e.l = e.gl;
        e.r = e.gr;
        e.awake = false;
        write();
      }
    };
    gsap.ticker.add(tick);
    el._move = () => {
      if (!e.placed || prefs.reduced) return snap();
      if (aim()) e.awake = true;
    };
    document.fonts?.ready.then(snap);
    window.addEventListener('resize', snap);
    snap();
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', snap);
    };
  }, []);
  useEffect(() => {
    slugRef.current?._move?.();
  }, [current]);

  const go = useCallback((i) => {
    const el = document.querySelector(`[data-section="${SECTIONS[i].key}"]`);
    if (!el) return;
    setOpen(false);
    const top = i === 0 ? 0 : el.getBoundingClientRect().top + window.scrollY - BAND;
    if (window.__lenis) window.__lenis.scrollTo(top, { duration: 1.3 });
    else window.scrollTo({ top, behavior: 'smooth' });
    // keyboard readers land on the section they chose
    el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }, []);

  // the narrow-screen list: Escape or a click elsewhere closes it
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onDown = (e) => {
      if (!barRef.current.contains(e.target)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    requestAnimationFrame(() => listRef.current?.querySelector('[aria-current="true"]')?.focus());
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  return (
    <nav ref={barRef} className={`running-head${open ? ' is-open' : ''}`} data-ground="paper" aria-label="Sections">
      <div className="rh-bar">
        <p className="rh-here" aria-hidden="true">
          <span className="rh-label" key={current}>
            {SECTIONS[current].label}
          </span>
        </p>
        <button
          ref={toggleRef}
          type="button"
          className="rh-toggle"
          aria-expanded={open}
          aria-controls="rh-list"
          onClick={() => setOpen((o) => !o)}
        >
          Contents <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
        <div ref={trackRef} className="rh-track">
          {/* the ink slug the current section is set on */}
          <span ref={slugRef} className="rh-slug" aria-hidden="true" />
          <ol ref={listRef} id="rh-list" className="rh-list">
            {SECTIONS.map(({ key, label }, i) => (
              <li key={key} className={i === current ? 'is-current' : undefined}>
                <button
                  ref={(el) => (itemRefs.current[i] = el)}
                  type="button"
                  onClick={() => go(i)}
                  aria-current={i === current ? 'true' : undefined}
                >
                  {label}
                </button>
              </li>
            ))}
          </ol>
          <span ref={lineRef} className="rh-line" aria-hidden="true">
            <span ref={fillRef} className="rh-line-fill" />
            <span ref={tipRef} className="rh-line-tip">
              <span className="rh-line-bead" />
            </span>
          </span>
        </div>
        <div className="rh-cells">
          <div className="rh-pen-wrap">
            <button
              type="button"
              className="rh-pen"
              onClick={() => nextNib()}
              aria-label={`Change the cursor (now: ${pen.label})`}
            >
              {/* the word; point at it and its letters gather into the cursor you have, drawn stroke by stroke (your loose one steps aside meanwhile: see .rh-pen in press.css) */}
              <span className="rh-pen-word" aria-hidden="true">
                {[...'Cursor'].map((c, i) => (
                  <span key={i} style={{ '--i': i }}>
                    {c}
                  </span>
                ))}
              </span>
              <span key={pen.name} className="rh-pen-icon" style={{ '--rot': `${pen.rot || 0}deg`, '--flip': pen.flip ? -1 : 1 }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: penSvg }} />
            </button>
          </div>
          <PageSettings />
        </div>
      </div>
    </nav>
  );
}
