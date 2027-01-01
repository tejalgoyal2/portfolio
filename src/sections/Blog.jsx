import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { scroll } from '../life/scroll';
import { prefs, onPrefsChange } from '../life/prefs';
import { onLayout } from '../life/layout';
import { BLOG_POSTS } from '../data/blog';
import { createTow } from '../life/tow';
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
 * in real CSS 3D toward the cursor, as much and as softly as a project's tile does
 * (src/press/Story.jsx), over the small static scatter.
 * Drag or horizontal-scroll to browse. Reduced motion → a flat static grid, no marquee, no tilt.
 *
 * The strip feels the page move: scroll speed quickens the crawl (smoothly), which
 * settles back to its idle pace as the page stops.
 *
 * The clippings don't swing, whatever the row does: they slide along as they are, and the one
 * thing that moves them is being pointed at. (They hung and swung for a week. Tejal, 2026-12-30:
 * "just the hover and tilt similar to the project cards is good enough".)
 *
 * Arriving, once a visit: a little plane (src/life/tow.js draws it) comes through with the row in
 * tow. It's already flying when the row's place comes up onto the screen. In fast, then slow across
 * the middle, long enough to see what it is, and then it opens up and it's gone. How fast is only a
 * matter of where it is (`PACE`), so it's one movement and there's nowhere it starts or stops. The
 * row's behind it on a rope that goes slack as it slows and tight as it pulls away; within reach of
 * home the rope's let go, the row runs on and slows down into its crawl by itself, and the plane,
 * lighter, lifts away off the left.
 * There's one position, the row's (offsetRef), and while they're tied the plane's is that and the
 * rope's reach, so neither can be anywhere without the other.
 * (It waited for you with its engine running once, and did a loop on the way out. It looked like a
 * thing starting up, and the loop looked cheap. Then it went by at one speed, and that was over
 * before you'd seen it. Tejal, 2026-12-30.)
 *   - gone by before it was over: it's been. The posts are home when you're back;
 *   - thrown past at full speed, on the way to somewhere else: it's still to come;
 *   - picked up, wheeled or tabbed to: the plane lets go there and then and leaves on its own;
 *   - phones, touch, reduced motion, seen already this visit, or on the screen when the page
 *     opens: the posts are simply there, which is also how the page is without any of this.
 *
 * It has a beginning until the first clipping's gone off the left; from then on it loops, one
 * set of posts after the other. Let go of a drag and it glides on at the speed you threw it,
 * then settles.
 */
const CRAWL = 27; // px/s at rest
const HOMING = 1.7; // not home yet: this many times the distance left, per second
// how fast the plane flies, in widths of the spread a second, for where it is across it (1 is the
// right-hand edge): in, across the middle, and away
const PACE = { in: 1.25, slow: 0.16, out: 0.95, from: 1.02, middle: 0.58, till: 0.16 };
const SLACK = 0.1; // of the rope, at its slowest
const RISES = 0.17; // rad: how it leaves, once there's nothing on the rope
const TOO_FAST = 3200; // px/s the page can be going by at, and it's still worth coming
const TILT = 5; // degrees, edge to edge
const TOWED_KEY = 'press-towed';

const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
/** The plane's speed at `u` of the way across. Level where it's slowest, so there's no moment it brakes. */
const paceAt = (u) => {
  const { slow, middle } = PACE;
  const [end, far] = u > middle ? [PACE.in, (u - middle) / (PACE.from - middle)] : [PACE.out, (middle - u) / (middle - PACE.till)];
  const k = Math.min(1, Math.max(0, far));
  return slow + (end - slow) * k * k * (3 - 2 * k);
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
      geo = { W, lefts, line, top: cr.top + window.scrollY, h: cr.height, inSection: cr.top - sr.top };
      // one set of posts, card to card (not half the strip: its padding isn't repeated)
      loop.period = half = n >= 1 && lefts[n] ? lefts[n] - lefts[0] : strip.scrollWidth / 2;
      loop.from = lefts[0] || 0;
      loop.back = Math.max(0, W - loop.from) + 40; // (all of it just off to the right)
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

    // ---- the plane
    let tow = null;
    let plane = null; // { tied, going (it's in the air), v, x (its tail), y (px up from the string), up (rad it's pointing), reach (of the rope), t }
    const flies = () => prefs.fine && geo.W >= 720;
    const knot = () => loop.from + 9 - offsetRef.current; // where the rope's tied on, in the section
    const drawPlane = (dt) => {
      const p = plane;
      const y = geo.inSection + geo.line - 5 - p.y;
      tow.draw({ x: p.x, y, reach: p.reach, drop: geo.inSection + geo.line - y, tied: p.tied, pitch: (p.up * 180) / Math.PI, t: p.t }, dt);
    };
    /** Tied on, and off to the right with the whole row behind it: there's nothing to be seen of either. */
    const hitch = () => {
      tow ||= createTow(section);
      v = a = 0;
      offsetRef.current = -(loop.back + tow.rope + tow.long);
      plane = { tied: true, going: false, v: geo.W * PACE.in, x: knot() - tow.rope, y: 0, up: 0, reach: tow.rope, t: 0 };
      paint();
    };
    const letGo = () => {
      if (!plane?.tied) return;
      plane.tied = false;
      session.set(TOWED_KEY, '1');
      if (!plane.going) (gone(), (offsetRef.current = 0));
    };
    const gone = () => {
      tow?.destroy();
      tow = plane = null;
    };
    letGoRef.current = letGo;

    const fly = (dt) => {
      const p = plane;
      if (!p.going) {
        // it's in the air the moment there's room to see all of it. (The top of the row is enough:
        // by the time you've scrolled the rest of it up, it's in the middle)
        const top = geo.top - scroll.y;
        if (top > scroll.vh - 110 || top + geo.h < 60 || Math.abs(scroll.v) > TOO_FAST) return;
        p.going = true;
      }
      p.t += dt;
      const was = p.x;
      if (p.tied) {
        // (its middle's where it is: that's what somebody's looking at)
        const pace = paceAt((p.x - tow.long / 2) / geo.W);
        p.v = geo.W * pace;
        offsetRef.current += p.v * dt;
        const easy = 1 - Math.min(1, (pace - PACE.slow) / 0.5); // 1 in the middle, taking its time
        p.reach = tow.rope * (1 - SLACK * easy);
        p.x = knot() - p.reach;
        [v, a] = [p.v, 0];
        // up and down a little on the air, with its nose following; and its nose up when it's slow
        p.y = Math.sin(p.t * 2.3) * 3 + 5 * easy;
        p.up = Math.cos(p.t * 2.3) * 0.02 + 0.055 * easy;
        // from here the row gets home on its own at exactly this speed
        if (-offsetRef.current * HOMING + CRAWL <= p.v) letGo();
      } else {
        // lighter: it picks up a bit, and climbs away in one long curve
        p.v += (geo.W * PACE.out * 1.2 - p.v) * ease(3, dt);
        p.up += (RISES - p.up) * ease(2.2, dt);
        p.x -= Math.cos(p.up) * p.v * dt;
        p.y += Math.sin(p.up) * p.v * dt;
      }
      if (was + tow.rope + 20 < 0) return gone();
      drawPlane(dt);
    };

    // Runs on GSAP's shared rAF — one loop to rule them all
    const tick = (time, deltaMs) => {
      if (!visibleRef.current || half <= 0) return;
      const dt = Math.min(0.05, deltaMs / 1000);
      if (plane) fly(dt);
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

    // Pause when section leaves viewport (battery / CPU relief). If the plane had set out, it's
    // been: the row's home and it's away
    const io = new IntersectionObserver((entries) => {
      visibleRef.current = entries[entries.length - 1].isIntersecting;
      if (visibleRef.current || !plane?.going) return;
      session.set(TOWED_KEY, '1');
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
      if (!plane || plane.going) return;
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

  // ── It leans toward the pointer, the way a project's tile does (src/press/Story.jsx): the same
  // few degrees, and the CSS eases after it. A drag, and it's flat again
  const onCardMove = (e) => {
    if (e.pointerType === 'touch') return;
    const el = e.currentTarget;
    if (dragRef.current.moved && dragRef.current.active) return onCardLeave(e);
    tiltData.current = { el, x: e.clientX, y: e.clientY };
    if (tiltFrame.current) return;
    tiltFrame.current = requestAnimationFrame(() => {
      tiltFrame.current = 0;
      const d = tiltData.current;
      if (!d) return;
      const r = d.el.getBoundingClientRect();
      d.el.classList.add('is-tilt');
      d.el.style.setProperty('--ry', `${(((d.x - r.left) / r.width - 0.5) * TILT).toFixed(2)}deg`);
      d.el.style.setProperty('--rx', `${((0.5 - (d.y - r.top) / r.height) * TILT).toFixed(2)}deg`);
    });
  };
  const onCardLeave = (e) => {
    const el = e.currentTarget;
    tiltData.current = null;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };
  // (a layer of its own only for as long as it's leaning)
  const onCardFlat = (e) => {
    if (e.target === e.currentTarget && e.propertyName === 'transform' && !tiltData.current) e.currentTarget.classList.remove('is-tilt');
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
          The last {BLOG_POSTS.length} &middot; newest {formatDate(BLOG_POSTS[0]?.date)}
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
              onTransitionEnd={reduced ? undefined : onCardFlat}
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
