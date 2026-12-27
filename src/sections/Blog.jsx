import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { scroll } from '../life/scroll';
import { prefs } from '../life/prefs';
import { BLOG_POSTS } from '../data/blog';
import { createTow } from '../life/tow';
import { onSeen } from '../life/seen';
import KineticHeadline from '../press/KineticHeadline';
import { session } from '../life/store';

/**
 * FOR WHOEVER WORKS ON WRITING NEXT
 *
 * What it is: the latest posts from the blog, as clippings on a strip a little plane tows in.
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
 * Once a visit, when the whole strip's on the screen and the reader's stopped there, a
 * little plane comes over from the right with a banner behind it and a rope hanging off that.
 * The rope catches one of the clippings as it goes by, and the plane pulls the strip along
 * with it before it lets go and carries on off the left edge; the strip, still moving at the
 * plane's speed, eases down into its crawl (src/life/tow.js draws it). The clippings are there
 * all along: the plane's a bit of fun on top, so it doesn't matter who misses it. (It used to
 * bring them, and anybody who stopped early looked at an empty spread. Tejal, 2026-12-26.)
 *
 * The strip loops, one set of posts after the other. Let go of a drag and it glides on at
 * the speed you threw it, then settles.
 */
const CRAWL = 27; // px/s at rest
const TOWED_KEY = 'press-towed';
const towedYet = () => {
  return !!session.get(TOWED_KEY);
};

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
  const towRef = useRef(null); // the plane: { holding, letGo() }
  const loopRef = useRef({ period: 0 }); // one set's length
  const flingRef = useRef(null); // px/s a drag was let go at, for the ticker to pick up

  // where the strip is, kept within one set (but not while the plane has hold of a clipping:
  // there are two sets, so there's room, and it's the same clipping all the way)
  const wrap = (o) => {
    const P = loopRef.current.period;
    return P > 0 && !towRef.current?.holding ? ((o % P) + P) % P : o;
  };

  const [reduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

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

    // Ticker: runs on GSAP's shared rAF — one loop to rule them all
    let wrote = '';
    // the crawl's speed rides a soft spring: it eases to a stop when you hover,
    // pulls away when you leave (and glides down from a throw), and a scroll of the
    // page quickens it smoothly instead of kicking it
    // the strip's length, measured when it changes size (never per frame)
    // one set of posts, card to card (not half the strip: its padding isn't repeated)
    const loop = loopRef.current;
    const measure = () => {
      const n = cards.length / 2;
      loop.period = n >= 1 && cards[n] ? cards[n].offsetLeft - cards[0].offsetLeft : strip.scrollWidth / 2;
    };
    measure();
    let half = loop.period;
    const sized = new ResizeObserver(() => {
      measure();
      half = loop.period;
    });
    sized.observe(strip);
    let v = CRAWL;
    let a = 0;
    let boost = 0;

    // ---- the plane: over it comes, catches a clipping, pulls, lets go, and it's gone
    const section = container.parentElement;
    let tow = null;
    let flight = null; // { t, x, v, card, loose, phase: 'in' | 'tow' | 'away' }
    let geo = null;
    const measureTow = () => {
      const [sr, cr] = [section.getBoundingClientRect(), container.getBoundingClientRect()];
      geo = { W: section.clientWidth, left: cr.left - sr.left, top: cards[0].getBoundingClientRect().top - sr.top, small: section.clientWidth < 720, lefts: cards.map((c) => c.offsetLeft) };
    };
    const at = (k) => geo.left + geo.lefts[k] - offsetRef.current; // where a clipping is in the section
    const speed = () => (geo.small ? 300 : 460); // px/s: quick enough to feel flown, slow enough to watch
    const takeOff = () => {
      if (!cards.length || towedYet()) return;
      measureTow();
      tow ||= createTow(section, { small: geo.small });
      flight = { phase: 'in', t: 0, x: geo.W + 24, v: speed(), card: -1, loose: 1, end: 0 }; // (its nose shows at once)
    };
    const letGo = () => {
      if (flight?.phase !== 'tow') return;
      flight.phase = 'away';
      flight.end = at(flight.card) - flight.x; // (the rope goes with the plane now)
      a = 0; // the strip keeps its speed, and the crawl's spring brings it down
    };
    const gone = () => {
      tow?.hide();
      flight = null;
    };
    towRef.current = { letGo, get holding() { return flight?.phase === 'tow'; } };
    const offSeen = towedYet() ? () => {} : onSeen(container, takeOff, { part: 0.92, calm: 60 });

    const flyTick = (dt) => {
      const f = flight;
      f.t += dt;
      const tail = f.x + tow.size.len; // where the end of the rope is
      if (f.phase === 'in' && tail < geo.W * 0.7) {
        // it catches the clipping it's just gone over
        f.card = geo.lefts.findIndex((_, k) => at(k) > tail - 40);
        if (f.card >= 0) {
          f.phase = 'tow';
          session.set(TOWED_KEY, '1');
        }
      }
      // it feels the weight as the rope goes tight, and pulls through it
      f.v += ((f.phase === 'tow' ? speed() * 0.86 : speed()) - f.v) * (1 - Math.exp(-6 * dt));
      f.x -= f.v * dt;
      f.loose += ((f.phase === 'tow' ? 0 : 1) - f.loose) * (1 - Math.exp(-(f.phase === 'tow' ? 22 : 5) * dt));
      if (f.phase === 'tow' && f.x < geo.W * 0.16) letGo();
      const y = geo.top - (geo.small ? 34 : 48) + Math.sin(f.t * 2.3) * (geo.small ? 3 : 4);
      const cardX = f.phase === 'tow' ? at(f.card) : f.phase === 'away' ? f.x + f.end : tail;
      tow.draw({ x: f.x, y, cardX, cardY: geo.top + 2, unhook: f.loose, t: f.t });
      // off the left edge, banner and all
      if (f.x + tow.size.rope + tow.size.banner + 40 < 0) gone();
    };

    const tick = (time, deltaMs) => {
      if (!visibleRef.current) {
        if (flight) gone(); // (scrolled away: nobody's watching it any more)
        return;
      }
      const dt = Math.min(0.05, deltaMs / 1000);
      if (half <= 0) return;
      if (flight) flyTick(dt);
      const held = hoverRef.current || dragRef.current.active || wheelRef.current;
      boost += (Math.min(Math.abs(scroll.v) * 0.22, 320) - boost) * (1 - Math.exp(-2.5 * dt));
      const target = held ? 0 : CRAWL + boost;
      // let go of a drag: it carries on at the speed it was thrown, either way
      if (flingRef.current !== null) {
        v = flingRef.current;
        a = 0;
        flingRef.current = null;
      }
      const [k, c] = held ? [10, 6.4] : [2.6, 3.4];
      if (flight?.phase === 'tow') {
        // pulled along: it comes up to the plane's speed as the rope goes tight
        v += (flight.v - v) * (1 - Math.exp(-7 * dt));
        a = 0;
      } else {
        a += (k * (target - v) - c * a) * dt;
        v += a * dt;
      }
      if (held && Math.abs(v) < 0.4) v = a = 0;
      if (!dragRef.current.active && !wheelRef.current) offsetRef.current = wrap(offsetRef.current + v * dt);
      const next = `translateX(${(-offsetRef.current).toFixed(2)}px)`;
      if (next !== wrote) {
        wrote = next;
        strip.style.transform = next;
      }
    };

    // Pause when section leaves viewport (battery / CPU relief)
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => (visibleRef.current = e.isIntersecting)),
      { threshold: 0 }
    );
    io.observe(container);

    // Horizontal wheel / trackpad scrubs the strip without hijacking the page's
    // vertical scroll. React's onWheel is passive (can't preventDefault), so we
    // bind a non-passive native listener. Only horizontal intent is captured;
    // vertical deltas fall straight through to the page.
    let wheelIdle;
    const onWheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical → let the page scroll
      if (half <= 0) return;
      e.preventDefault();
      offsetRef.current = wrap(offsetRef.current + e.deltaX);
      strip.style.transform = `translateX(${-offsetRef.current}px)`;
      wheelRef.current = true; // pause the marquee so it doesn't fight the user
      clearTimeout(wheelIdle);
      wheelIdle = setTimeout(() => (wheelRef.current = false), 1200);
    };
    container.addEventListener('wheel', onWheel, { passive: false });

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      io.disconnect();
      offSeen();
      tow?.destroy();
      towRef.current = null;
      sized.disconnect();
      container.removeEventListener('wheel', onWheel);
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
    towRef.current?.letGo();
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
