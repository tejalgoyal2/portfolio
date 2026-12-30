import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { scroll } from '../life/scroll';
import { prefs, onPrefsChange } from '../life/prefs';
import { onLayout } from '../life/layout';
import { BLOG_POSTS } from '../data/blog';
import { createTow } from '../life/tow';
import { Spring } from '../life/spring';
import KineticHeadline from '../press/KineticHeadline';
import { session } from '../life/store';

/**
 * FOR WHOEVER WORKS ON WRITING NEXT
 *
 * What it is: the latest posts from the blog, as clippings on a string a little plane tows in.
 * To add a post: write it on the blog. .github/workflows/sync-blog.yml runs
 * scripts/sync-blog.mjs, which writes src/data/blog.js; don't edit that file by hand.
 * Rules: ten at most, newest first. The strip can always be dragged, whatever else is going on.
 *
 * Writing — a horizontal filmstrip of cream clippings on the dark spread. The
 * marquee auto-scrolls via the shared GSAP ticker (no own rAF). Each card tilts
 * in real CSS 3D toward the cursor — pointer-tracked rotateX/Y + a lift on Z,
 * composed with the static sine scatter — so the strip feels tactile, not flat.
 * Drag or horizontal-scroll to browse. Reduced motion → a flat static grid, no marquee, no tilt.
 *
 * The strip feels the page move: scroll speed quickens the crawl (smoothly), which
 * settles back to its idle pace as the page stops.
 *
 * The clippings hang from the string, each on its own: whatever the row does (it's towed, thrown,
 * stopped), they swing, and settle.
 *
 * Arriving, once a visit: before anybody's got here the row waits over to the right, its first
 * clipping already on the spread, tied to a plane (src/life/tow.js draws it). Once you're there
 * and looking, it opens up and sets off: the rope runs out, goes tight, and the row comes along
 * behind it, at a pace you can watch. There's one position, the row's (offsetRef); the plane's
 * is that and the length of rope between them, so neither can be anywhere without the other. It
 * lets go with a way to go still, goes round once in a loop, now that there's nothing holding it
 * back, and flies off; the row glides the rest of the way and into its crawl.
 * (It used to be over in under a second, and nobody saw it. Tejal, 2026-12-30.)
 *   - gone past too fast to see, or left in the middle: it waits, tied on, for the next time;
 *   - picked up, wheeled or tabbed to: the plane lets go there and then and leaves on its own;
 *   - phones, touch, reduced motion, seen already this visit, or on the screen when the page
 *     opens: the posts are simply there, which is also how the page is without any of this.
 *
 * It has a beginning until the first clipping's gone off the left; from then on it loops, one
 * set of posts after the other. Let go of a drag and it glides on at the speed you threw it,
 * then settles.
 */
const CRAWL = 27; // px/s at rest
const HOMING = 1.35; // not home yet: this many times the distance left, per second
const CRUISE = 0.34; // how fast it's towed, of the spread's width per second
const OPENS = 0.6; // s the engine takes to open up, before it goes anywhere
const LOOP = 80; // px, the loop's radius
const CLIMB = 0.24; // rad: how it leaves
const SWING = 0.12; // degrees a second, for every px/s the row's speed changes by
const SLACK = 0.66; // how much of the rope there is between them before it sets off
const WAITS = 0.74; // where the first clipping waits, across the spread
const TOWED_KEY = 'press-towed';

const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

function formatDate(d) {
  if (!d) return '';
  return new Date(`${d}T00:00:00`).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function Blog() {
  const containerRef = useRef(null);
  const stripRef = useRef(null);
  const offsetRef = useRef(0);
  const hoverRef = useRef(false);
  const visibleRef = useRef(false);
  const dragRef = useRef({ active: false, startX: 0, base: 0, moved: false });
  const wheelRef = useRef(false); // true briefly after a horizontal wheel — pauses auto
  const tiltFrame = useRef(0);
  const tiltData = useRef(null);
  const letGoRef = useRef(null); // the plane drops the rope, if it has it
  const loopRef = useRef({ period: 0, from: 0, back: 0, on: false }); // one set's length; where it starts looping; and whether it has
  const flingRef = useRef(null); // px/s a drag was let go at, for the ticker to pick up

  // where the strip is. Until the first clipping's been off the edge there's nothing before it,
  // only room to pull it back into; after that it's kept within one set, starting from there,
  // so the join is never on the screen
  const wrap = (o) => {
    const { period: P, from, back } = loopRef.current;
    if (P <= 0) return o;
    if (o >= from) loopRef.current.on = true;
    return loopRef.current.on ? ((((o - from) % P) + P) % P) + from : Math.max(-back, o);
  };

  const [reduced, setReduced] = useState(prefs.reduced);
  useEffect(() => onPrefsChange((p) => setReduced(p.reduced)), []);

  // Duplicate for seamless infinite loop; reduced-motion uses single set (static grid).
  // The copies are hidden from keyboards and screen readers, so each post is there once.
  const displayPosts = reduced ? BLOG_POSTS : [...BLOG_POSTS, ...BLOG_POSTS];

  useEffect(() => {
    if (reduced) return;
    const container = containerRef.current;
    const strip = stripRef.current;
    if (!strip || !container) return;

    // Sine-wave stagger via CSS custom properties so :hover can compose cleanly
    // (no JS-driven hover needed — CSS picks up the props)
    const cards = Array.from(strip.querySelectorAll('.opdesk-card'));
    cards.forEach((card, i) => {
      card.style.setProperty('--sine-y', `${Math.sin(i * 0.65) * 8}px`);
      card.style.setProperty('--sine-r', `${(i % 2 === 0 ? 1 : -1) * 1}deg`);
    });

    // Where things are, measured when the layout changes (never per frame). `line` is how far
    // down the strip the string is: the CSS says, once
    const section = container.parentElement;
    const loop = loopRef.current;
    let geo = null;
    let half = 0;
    const measure = () => {
      const [sr, cr] = [section.getBoundingClientRect(), container.getBoundingClientRect()];
      const [W, n] = [section.clientWidth, cards.length / 2];
      const lefts = cards.map((c) => c.offsetLeft);
      const line = parseFloat(getComputedStyle(strip, '::before').top) || 72;
      const [wide, tall, high] = cards[0] ? [cards[0].offsetWidth, cards[0].offsetHeight, cards[0].offsetTop] : [0, 0, 0];
      geo = { W, lefts, line, wide, hang: tall / 2 - (line - high), top: cr.top + window.scrollY, h: cr.height, inSection: cr.top - sr.top };
      // one set of posts, card to card (not half the strip: its padding isn't repeated)
      loop.period = half = n >= 1 && lefts[n] ? lefts[n] - lefts[0] : strip.scrollWidth / 2;
      loop.from = lefts[0] || 0;
      loop.back = Math.max(0, W * WAITS - loop.from);
    };
    measure();

    let wrote = '';
    const paint = () => {
      const next = `translateX(${(-offsetRef.current).toFixed(2)}px)`;
      if (next !== wrote) strip.style.transform = wrote = next;
    };
    // the crawl's speed rides a soft spring: it eases to a stop when you hover,
    // pulls away when you leave (and glides down from a throw), and a scroll of the
    // page quickens it smoothly instead of kicking it
    let v = CRAWL;
    let a = 0;
    let boost = 0;
    let want = null; // where it has to be for the clipping the keyboard's on

    // ---- the clippings, swinging on the string: a pendulum each, no two quite the same length
    const hung = cards.map((_, i) => new Spring(0, 0.92 + ((i * 7) % 5) * 0.045, 0.24));
    let rowV = CRAWL; // px/s
    let rowAt = null;
    const swing = (dt) => {
      if (!prefs.fine || dt <= 0) return;
      const at = offsetRef.current;
      const went = rowAt === null ? 0 : at - rowAt;
      rowAt = at;
      if (Math.abs(went) > geo.W * 0.6) return; // (round the join: it hasn't moved)
      const now = went / dt;
      const kick = Math.max(-30, Math.min(30, -(now - rowV) * SWING));
      rowV = now;
      cards.forEach((card, i) => {
        const s = hung[i];
        s.velocity = Math.max(-60, Math.min(60, s.velocity + kick));
        s.target = -now * 0.0035; // and it leans back a little, in the wind
        s.step(dt);
        const x = geo.lefts[i] - at;
        const still = Math.abs(s.value) < 0.12 && Math.abs(s.velocity) < 0.6;
        if (still || x > geo.W + 60 || x < -geo.wide - 60) {
          if (card.style.rotate) card.style.rotate = card.style.translate = card.style.willChange = '';
          return;
        }
        const deg = Math.max(-9, Math.min(9, s.value));
        // (turned about its middle, and moved so it's the string it turned about)
        card.style.willChange = 'transform';
        card.style.rotate = `${deg.toFixed(2)}deg`;
        card.style.translate = `${(-Math.sin((deg * Math.PI) / 180) * geo.hang).toFixed(1)}px`;
      });
    };

    // ---- the plane
    let tow = null;
    let plane = null; // { tied, off (it's set off), gap (tail to row), v, x, lift, up (rad it's pointing, all the way round), turn, rev, open, t }
    const flies = () => prefs.fine && geo.W >= 720;
    const knot = () => loop.from + 9 - offsetRef.current; // where the rope's tied on, in the section
    const drawPlane = (dt) => {
      const p = plane;
      const bob = Math.sin(p.t * 2.6) * 2.5 * (p.tied ? 1 : 0);
      const y = geo.inSection + geo.line - 5 + bob - p.lift;
      tow.draw({ x: p.x, y, reach: p.gap, drop: geo.inSection + geo.line - y, tied: p.tied, pitch: (p.up * 180) / Math.PI, rev: p.rev, t: p.t }, dt);
    };
    /** Tied on and waiting, off to the right. */
    const hitch = () => {
      tow ||= createTow(section);
      offsetRef.current = -loop.back;
      v = a = 0;
      plane = { tied: true, off: false, gap: tow.rope * SLACK, v: 0, x: 0, lift: 0, up: 0, turn: 0, rev: 0, open: 0, t: 0 };
      plane.x = knot() - plane.gap;
      drawPlane(0);
      paint();
    };
    const letGo = () => {
      if (!plane?.tied) return;
      plane.tied = false;
      plane.off = true;
      session.set(TOWED_KEY, '1');
    };
    const gone = () => {
      tow?.destroy();
      tow = plane = null;
    };
    letGoRef.current = letGo;

    const fly = (dt) => {
      const p = plane;
      p.t += dt;
      if (!p.off) {
        // it sets off when the string's come onto the screen, unless the page is flying past;
        // or for whoever's stopped with any of the clippings showing
        const top = geo.top - scroll.y;
        const line = top + geo.line;
        const speed = Math.abs(scroll.v);
        const inView = line > 90 && line < scroll.vh * 0.78 && speed < 500;
        const stopped = speed < 40 && line < scroll.vh - 20 && top + geo.h > 90;
        // the engine opens up first, and dies down again if they've gone on by
        p.open = inView || stopped ? p.open + dt : Math.max(0, p.open - dt);
        p.off = p.open > OPENS;
      }
      p.rev += ((p.off || p.open ? 1 : 0) - p.rev) * ease(4, dt);
      if (p.off) p.v += (geo.W * (p.tied ? CRUISE : 0.6) - p.v) * ease(p.tied ? 2.6 : 1.6, dt);
      let load = 0;
      if (p.tied) {
        // as the rope runs out, more and more of the plane's speed gets to the row, until
        // there's none left to run out and they're going at the same speed
        const u = Math.min(1, (p.gap / tow.rope - SLACK) / (1 - SLACK));
        const row = p.v * u ** 1.5;
        load = u;
        p.gap = Math.min(tow.rope, p.gap + (p.v - row) * dt);
        offsetRef.current += row * dt;
        p.x = knot() - p.gap;
        v = row;
        a = 0;
        // its nose comes up as it takes the weight
        p.up += (load * 0.07 - p.up) * ease(7, dt);
        // from here it gets home on its own at exactly this speed
        if (p.off && -offsetRef.current * HOMING + CRAWL <= row) letGo();
      } else {
        // round once, going into it and coming out of it gently, and off; slower over the top
        const left = 2 * Math.PI + CLIMB - p.up;
        p.turn += (Math.min(p.v / LOOP, left * 5) - p.turn) * ease(9, dt);
        p.up += p.turn * dt;
        const go = p.v * (1 - 0.14 * (1 - Math.cos(p.up))) * dt;
        p.x -= Math.cos(p.up) * go;
        p.lift += Math.sin(p.up) * go;
      }
      drawPlane(dt);
      if (p.x + tow.rope + 20 < 0) gone();
    };

    // Runs on GSAP's shared rAF — one loop to rule them all
    const tick = (time, deltaMs) => {
      if (!visibleRef.current || half <= 0) return;
      const dt = Math.min(0.05, deltaMs / 1000);
      if (plane) fly(dt);
      swing(dt);
      if (plane?.tied) return paint();
      const o = offsetRef.current;
      const hands = dragRef.current.active || wheelRef.current;
      // let go of a drag: it carries on at the speed it was thrown, either way
      if (flingRef.current !== null) {
        v = flingRef.current;
        a = 0;
        flingRef.current = null;
      }
      if (want !== null) {
        offsetRef.current = wrap(o + (want - o) * ease(10, dt));
        v = a = 0;
        return paint();
      }
      if (!hands && !loop.on && o < 0) {
        // on its way home, from wherever it was let go of
        v += (CRAWL - o * HOMING - v) * ease(20, dt);
        a = 0;
      } else {
        const held = hoverRef.current || hands;
        boost += (Math.min(Math.abs(scroll.v) * 0.22, 320) - boost) * ease(2.5, dt);
        const [k, c] = held ? [10, 6.4] : [2.6, 3.4];
        a += (k * ((held ? 0 : CRAWL + boost) - v) - c * a) * dt;
        v += a * dt;
        if (held && Math.abs(v) < 0.4) v = a = 0;
      }
      if (!hands) offsetRef.current = wrap(o + v * dt);
      paint();
    };

    // Pause when section leaves viewport (battery / CPU relief). Left before the plane had
    // let go, it's to come; after that the row's home and the plane's away
    const io = new IntersectionObserver((entries) => {
      visibleRef.current = entries[entries.length - 1].isIntersecting;
      if (visibleRef.current || !plane) return;
      if (plane.tied) return hitch();
      gone();
      if (!loop.on && offsetRef.current < 0 && !dragRef.current.active) offsetRef.current = 0;
      paint();
    });
    io.observe(container);

    // (not if it's on the screen already: what somebody's looking at doesn't go away and come back)
    const seenAt = container.getBoundingClientRect();
    if (flies() && !session.get(TOWED_KEY) && offsetRef.current <= 0 && (seenAt.top > window.innerHeight || seenAt.bottom < 0)) hitch();
    const offLayout = onLayout(() => {
      measure();
      if (!plane?.tied || plane.off) return;
      if (flies()) return hitch();
      gone();
      offsetRef.current = 0;
      paint();
    });

    // the keyboard: whichever clipping it's on comes to the front of the row and stays put
    const onFocus = (e) => {
      const i = e.target.matches?.('.opdesk-card:focus-visible') ? cards.indexOf(e.target) : -1;
      if (i < 0) return;
      letGo();
      want = geo.lefts[i] - loop.from;
      if (loop.on) want = wrap(want);
    };
    const offFocus = () => (want = null);
    container.addEventListener('focusin', onFocus);
    container.addEventListener('focusout', offFocus);
    container.addEventListener('pointerdown', offFocus);

    // Horizontal wheel / trackpad scrubs the strip without hijacking the page's
    // vertical scroll. React's onWheel is passive (can't preventDefault), so we
    // bind a non-passive native listener. Only horizontal intent is captured;
    // vertical deltas fall straight through to the page.
    let wheelIdle;
    const onWheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical → let the page scroll
      if (half <= 0) return;
      e.preventDefault();
      letGo();
      want = null;
      offsetRef.current = wrap(offsetRef.current + e.deltaX);
      paint();
      wheelRef.current = true; // pause the marquee so it doesn't fight the user
      clearTimeout(wheelIdle);
      wheelIdle = setTimeout(() => (wheelRef.current = false), 1200);
    };
    container.addEventListener('wheel', onWheel, { passive: false });

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      io.disconnect();
      offLayout();
      gone();
      letGoRef.current = null;
      container.removeEventListener('wheel', onWheel);
      container.removeEventListener('focusin', onFocus);
      container.removeEventListener('focusout', offFocus);
      container.removeEventListener('pointerdown', offFocus);
      strip.style.transform = '';
      cards.forEach((c) => (c.style.rotate = c.style.translate = c.style.willChange = ''));
      clearTimeout(wheelIdle);
      if (tiltFrame.current) cancelAnimationFrame(tiltFrame.current);
    };
  }, [reduced]);

  // ── Drag-to-scrub handlers ──────────────────────────────────────────────────
  // Pointer capture is acquired LAZILY — only once real drag movement is
  // detected, not on every pointerdown. Capturing immediately on pointerdown
  // re-targets the eventual pointerup/click synthesis to this wrapper instead
  // of whatever <a> was under the cursor (a WebKit quirk), which silently
  // killed navigation on the card links. A plain click never captures, so the
  // browser's normal click-through to the anchor is left alone.
  const onPointerDown = (e) => {
    // grabbing the strip while it's being pulled: the plane lets go of it there and then
    letGoRef.current?.();
    dragRef.current = {
      active: true,
      startX: e.clientX,
      base: offsetRef.current,
      moved: false,
      pointerId: e.pointerId,
      captured: false,
      trail: [{ t: performance.now(), x: e.clientX }],
    };
  };
  const onPointerMove = (e) => {
    // the crawl holds only for a mouse actually moving over a clipping (to read it),
    // never for a cursor that just happens to be resting where the strip runs
    if (e.pointerType === 'mouse') hoverRef.current = !!e.target.closest?.('.opdesk-card');
    if (!dragRef.current.active) return;
    const delta = dragRef.current.startX - e.clientX;
    if (Math.abs(delta) > 5) {
      dragRef.current.moved = true;
      if (!dragRef.current.captured) {
        e.currentTarget.setPointerCapture(dragRef.current.pointerId);
        dragRef.current.captured = true;
      }
    }
    const strip = stripRef.current;
    if (!strip) return;
    const trail = dragRef.current.trail;
    trail.push({ t: performance.now(), x: e.clientX });
    if (trail.length > 6) trail.shift();
    // the strip follows the pointer exactly, from wherever it was picked up
    offsetRef.current = wrap(dragRef.current.base + delta);
    dragRef.current.base = offsetRef.current - delta;
    strip.style.transform = `translateX(${-offsetRef.current}px)`;
  };
  const onPointerUp = (e) => {
    const d = dragRef.current;
    if (!d.active) return;
    if (d.captured) e.currentTarget.releasePointerCapture(d.pointerId);
    d.active = false;
    // how fast it was moving over the last few moves (none if it was held still)
    const trail = d.trail || [];
    const last = trail[trail.length - 1];
    const firstAt = trail.find((p) => last && last.t - p.t < 100) || last;
    if (d.moved && last && firstAt && last !== firstAt && performance.now() - last.t < 80) {
      const vx = (firstAt.x - last.x) / ((last.t - firstAt.t) / 1000);
      flingRef.current = Math.max(-2400, Math.min(2400, vx));
    }
  };
  // Block link navigation if the pointer moved (drag, not click)
  const onClickCapture = (e) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.moved = false;
    }
  };

  // ── Per-card real-3D tilt — pointer-tracked rotate + Z lift, rAF-throttled ──
  // While tracking, the card carries .is-tilt (a short linear transition) so the
  // tilt follows the cursor in real time. On leave we drop the class and zero the
  // props, letting the default eased transition glide the card back to rest — a
  // gentle settle rather than a rigid snap, and no 0.3s-delayed chase (the jerk).
  const onCardMove = (e) => {
    if (dragRef.current.active) return; // don't fight a drag
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    tiltData.current = { el, x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
    if (tiltFrame.current) return;
    tiltFrame.current = requestAnimationFrame(() => {
      tiltFrame.current = 0;
      const d = tiltData.current;
      if (!d) return;
      const px = d.x / d.w - 0.5;
      const py = d.y / d.h - 0.5;
      d.el.classList.add('is-tilt');
      d.el.style.setProperty('--cy', `${(px * 7).toFixed(2)}deg`);
      d.el.style.setProperty('--cx', `${(-py * 7).toFixed(2)}deg`);
      d.el.style.setProperty('--cz', '12px');
    });
  };
  const onCardLeave = (e) => {
    const el = e.currentTarget;
    el.classList.remove('is-tilt');
    el.style.setProperty('--cx', '0deg');
    el.style.setProperty('--cy', '0deg');
    el.style.setProperty('--cz', '0px');
  };

  return (
    <section className="opdesk" id="blog" data-ground="ink" data-section="writing">
      <header className="opdesk-header" data-depart="lift">
        <p className="opdesk-kicker">Writing</p>
        <KineticHeadline as="h2" font="impact" className="opdesk-title" play="duck">
          THE STORIES BEHIND THE WORK
        </KineticHeadline>
        {/* the dateline: how much there is, and how fresh */}
        <p className="opdesk-hint">
          {BLOG_POSTS.length} pieces &middot; latest {formatDate(BLOG_POSTS[0]?.date)}
          {!reduced && <span aria-hidden="true"> &middot; {prefs.fine ? 'drag or scroll' : 'drag'} to browse</span>}
        </p>
      </header>

      <div
        ref={containerRef}
        className={`opdesk-strip-wrap${reduced ? ' opdesk-strip-wrap--static' : ''}`}
        onMouseLeave={() => (hoverRef.current = false)}
        onPointerDown={reduced ? undefined : onPointerDown}
        onPointerMove={reduced ? undefined : onPointerMove}
        onPointerUp={reduced ? undefined : onPointerUp}
        onPointerLeave={reduced ? undefined : onPointerUp}
        onClickCapture={reduced ? undefined : onClickCapture}
      >
        <div ref={stripRef} className="opdesk-strip">
          {displayPosts.map((post, i) => (
            <a
              key={`${post.title}-${i}`}
              href={post.url}
              target="_blank"
              rel="noopener noreferrer"
              className="opdesk-card"
              aria-hidden={i >= BLOG_POSTS.length || undefined}
              tabIndex={i >= BLOG_POSTS.length ? -1 : undefined}
              data-pen="pencil"
              draggable={false}
              onPointerMove={reduced ? undefined : onCardMove}
              onPointerLeave={reduced ? undefined : onCardLeave}
            >
              <p className="opdesk-card-date">{formatDate(post.date)}</p>
              <h3 className="opdesk-card-title">
                {post.title}
              </h3>
              <p className="opdesk-card-preview">{post.preview}</p>
              {post.tags?.length > 0 && (
                <div className="opdesk-card-tags">
                  <span className="opdesk-card-filed">TAGGED</span>
                  {post.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="opdesk-card-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              <span className="opdesk-card-cta" aria-hidden="true">
                READ →
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
