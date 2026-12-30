import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { groundBands } from '../life/ground';
import { onLayout } from '../life/layout';
import { NIBS, nib, nextNib, onNib } from '../life/nib';
import { isFound, onFound } from '../life/discover';
import { prefs } from '../life/prefs';
import { MENU } from '../data/sections';
import PageSettings from './PageSettings';
import SoundSwitch from './SoundSwitch';
import { usePlainEdition } from './usePlainEdition';
import { scroll } from '../life/scroll';
import { goTo } from '../life/goTo';
import { penSet } from '../life/iconSet';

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
 * One click (or Enter) flies you to any section with Lenis. The front page and the profile are
 * one place up here, Home, which is what makes room for the way to everything on one plain
 * page (PlainEdition.jsx). At its end sit your cursor (click for the next one), the sound
 * and Page settings. As you get to each new section the
 * word Cursor turns into another one you could have, for a moment, while you're looking up
 * there anyway; once you've changed yours it never does it again.
 *
 * The glass re-inks for what's under it, but only for a real change of stock
 * (it checks well below itself too, so a thin band sliding under it doesn't
 * flick it), and fades when it does.
 *
 * Narrow screens: where you are, the rule, Contents (a small list), settings.
 */
export default function Contents() {
  const [current, setCurrent] = useState(0);
  const [open, setOpen] = useState(false);
  const [pen, setPen] = useState(nib());
  const [icons, setIcons] = useState(null);
  const plain = usePlainEdition();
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
    penSet().then(setIcons);
    return onNib(setPen);
  }, []);
  // a glimpse of another cursor, at each new section, until they've tried it
  const [peek, setPeek] = useState(null);
  const nth = useRef(0);
  useEffect(() => {
    if (!current || prefs.reduced || !prefs.fine || isFound('pen')) return;
    let back = 0;
    const t = setTimeout(() => {
      const others = NIBS.filter((n) => n.name !== nib().name);
      setPeek(others[(nth.current++ * 2 + 1) % others.length]);
      back = setTimeout(() => setPeek(null), 1500);
    }, 650); // (not for one that's only gone past)
    const off = onFound((key) => key === 'pen' && setPeek(null));
    return () => (clearTimeout(t), clearTimeout(back), off(), setPeek(null));
  }, [current]);
  const shownPen = peek || pen;
  // every stroke counted as 1 long, so they can all be drawn at the same rate
  const penSvg = (icons?.[shownPen.tip ? shownPen.icon || shownPen.name : 'mouse-pointer'] || '').replace(/<(path|line|circle|rect|polyline|polygon|ellipse)\b/g, '<$1 pathLength="1"');

  // where each label sits along the rule
  const place = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const narrow = window.matchMedia('(max-width: 1060px)').matches;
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
      const boxes = MENU.map(({ key }) => document.querySelector(`[data-section="${key}"]`)?.getBoundingClientRect());
      // (each lasts until the next one starts: Home is the front page and the profile)
      bounds = boxes.map((r, i) => r && { top: r.top + sy, bottom: (boxes[i + 1]?.top ?? r.bottom) + sy });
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
      // the section it's over, or the one that's all but there: the torn strips between two of
      // them are already the colour of the next. (A thin band sliding by under it isn't one)
      let g = 'paper';
      for (const b of groundBands()) if (b.bottom - b.top > 150 && b.top <= scroll.y + 86) g = b.ground;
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
    currentRef.current = current;
    slugRef.current?._move?.();
  }, [current]);

  const go = useCallback((i) => {
    setOpen(false);
    goTo(MENU[i].key);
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
            {MENU[current].label}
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
            {MENU.map(({ key, label }, i) => (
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
            {/* (on a wide screen it has a cell of its own, below) */}
            <li className="rh-list-plain">
              <a {...plain.link}>Recruiter / Agent</a>
            </li>
          </ol>
          <span ref={lineRef} className="rh-line" aria-hidden="true">
            <span ref={fillRef} className="rh-line-fill" />
            <span ref={tipRef} className="rh-line-tip">
              <span className="rh-line-bead" />
            </span>
          </span>
        </div>
        <div className="rh-cells">
          <div className="rh-plain-wrap">
            <a className="rh-plain" {...plain.link}>
              Recruiter / Agent
            </a>
          </div>
          <div className="rh-pen-wrap">
            <button
              type="button"
              className={`rh-pen${peek ? ' is-peek' : ''}`}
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
              <span key={shownPen.name} className="rh-pen-icon" style={{ '--rot': `${shownPen.rot || 0}deg`, '--flip': shownPen.flip ? -1 : 1 }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: penSvg }} />
            </button>
          </div>
          <div className="rh-sound-wrap">
            <SoundSwitch />
          </div>
          <PageSettings />
        </div>
      </div>
      {plain.sheet}
    </nav>
  );
}
