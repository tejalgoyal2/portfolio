import { useEffect, useRef, useState } from 'react';
import { found, isFound } from '../life/discover';
import { onPrefsChange, prefs } from '../life/prefs';
import { onCue } from '../life/setting';
import { local, parsed, session } from '../life/store';
import { DUCK, ENTER, STILL, dip, hm, hop, hops, rig, settle, sit, wag, walk, wear } from './duckArt';
import { ABOUT, ASIDES, CURSOR, MOONWALK } from './duckLines';
import { dealer, makeMind } from './duckMind';
import '../styles/duck.css';

/**
 * FOR WHOEVER WORKS ON THE DUCK NEXT
 *
 * What it is: a duck that lives in the bottom-left corner, and gets on with things. Every few
 * seconds it does one of them: a few hops, a short walk, a shake of its tail, a look at something on
 * the ground, a nap; and quite often it puts a hat on and does the moonwalk. (It mostly stood there
 * at first, and every scroll started its wait again, so whoever was reading never saw it move.
 * Tejal, 2026-12-30.) Click it and you're in its head: a thought you can type into. It
 * asks your name, and remembers it when you're back.
 * To add a line: src/press/duckLines.js. How it picks one: duckMind.js. The drawing, and how each
 * thing it does goes: duckArt.js. To add something it does: a function in ACTS that starts it, and
 * returns false if it can't be done here.
 * Rules: it's a small, plain, funny thing, so no small print, no boxes in boxes, and the drawing
 * stays as few lines as will do. It keeps to its corner, and doesn't stand on or walk over anything
 * there's to read or click: it goes back to the edge, or on a phone right off it, with only its
 * head round the side. It stands still while it's pointed at or talked to, while the page is
 * moving, and with reduced motion. What it's told isn't sent anywhere; your name's kept in your
 * own browser. And it costs next to nothing: it's either waiting on one timer or doing one thing
 * (`frame`, which stops when that's done), never both. It comes in a file of its own, last of all.
 * Page settings can send it away.
 */
const any = (list) => list[(Math.random() * list.length) | 0];
const rnd = (a, b) => a + Math.random() * (b - a);
const READ = 'a, button, input, p, li, dl, h1, h2, h3, h4, figure, .opdesk-card, .tile, .skill'; // not to be stood on
const CLICKS = 'a, button, input, h1, h2, h3'; // nor to be sung over: a paragraph can spare two seconds
const HOME = 5; // px from the edge
const FAR = 84; // px, the longest walk
const TAP = 10; // px a press can wander and still be a click
const ENCORES = 5; // how many times, in a visit, it has something to say about its own dancing
const LULL = [2200, 4800]; // ms it stands about for, between one thing and the next

// who it's talking to, and when they were last here
const KEY = 'press-duck';
const kept = { name: '', last: 0, ...parsed(local, KEY, {}) };
if (typeof kept.name !== 'string') kept.name = '';
const save = (more) => local.set(KEY, JSON.stringify({ ...parsed(local, KEY, {}), last: Date.now(), ...more }));
const again = !!kept.last && !session.get(KEY); // back for another visit
const mind = makeMind(kept, save);
if (!session.get(KEY)) (session.set(KEY, '1'), save());

// things it says unasked, in a visit: a word or two for whoever hasn't tried it, hello to whoever has
const UNASKED = isFound('duck') ? +again : 2;

export default function Duck() {
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState([]); // [{ me, text }]
  const [thinking, setThinking] = useState(false);
  const [head, setHead] = useState(0); // where its head is, px: that's where the thought comes from
  const rootRef = useRef(null);
  const duckRef = useRef(null);
  const sayRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const talking = useRef(false); // the chat's open, or has been
  const does = useRef({ quack() {}, listen: () => 0, carryOn() {} }); // what the chat can have it do

  // ---- what it gets up to
  useEffect(() => {
    const root = rootRef.current;
    const duck = duckRef.current;
    const [eye, low] = ['.dk-eye', '.dk-beak--low'].map((c) => duck.querySelector(c));
    const draw = rig(duck);
    const move = (el, frames, o) => !prefs.reduced && el.animate(frames, { easing: 'ease-in-out', duration: 170, ...o });
    const blink = () => move(eye, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.1)' }, { transform: 'scaleY(1)' }]);
    const size = () => duck.offsetWidth;
    const margin = () => (document.body.clientWidth - Math.min(1280, document.body.clientWidth * 0.92)) / 2;
    const pose = { ...STILL, x: -size() - 6 };

    // ---- where it can be
    /** How far it goes: the page's own margin, and a little of the page where there isn't much of one. */
    const wide = () => Math.max(72, Math.min(200, margin() + 34));
    /** Is there something to read there? */
    const reads = (x, y, what = READ) => {
      const el = document.elementsFromPoint(Math.max(1, x), y).find((e) => !root.contains(e) && !e.closest('[aria-hidden]'));
      return !!el?.closest(what);
    };
    const over = (x) => {
      const w = size();
      return [0.12, 0.5, 0.9].some((k) => [0.4, 0.95].some((up) => reads(x + w * k, window.innerHeight - 8 - w * up)));
    };
    const clear = (from, to) => {
      const n = Math.ceil(Math.abs(to - from) / (size() * 0.6));
      return !Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / n).some(over);
    };
    /** Out of the way of what's there, if it has to be. */
    const spot = () => (over(HOME) ? -size() * 0.5 : HOME);

    // ---- one thing at a time, and then a rest
    let todo = []; // moves to come, each made from the pose it'll start in
    let doing = null;
    let after = null;
    let raf = 0;
    let t = 0; // ms into it
    let last = 0;
    let next = 0; // the one timer
    let pointed = false;
    let asleep = false;
    let carrying = null; // where it was when it started on a line it's saying as it goes
    let shifted = false; // the page has moved since it last looked where it's standing
    const held = () => prefs.reduced || pointed || document.hidden || 'away' in root.dataset || root.classList.contains('is-open') || duck.matches(':focus-visible');

    const frame = (now) => {
      t += last ? Math.min(48, now - last) : 16;
      last = now;
      for (;;) {
        while (!doing && todo.length) doing = todo.shift()(pose);
        if (!doing) break;
        Object.assign(pose, doing.at(Math.min(t, doing.ms)));
        if (t < doing.ms) break;
        t -= doing.ms;
        doing = null;
      }
      draw(pose);
      if (carrying !== null) sayRef.current.style.translate = `${(pose.x - carrying).toFixed(1)}px 0`;
      raf = doing ? requestAnimationFrame(frame) : 0;
      if (!raf) after();
    };
    const rest = (ms = rnd(...LULL)) => {
      if (raf) return; // (it'll get to that)
      clearTimeout(next);
      if (!held()) next = setTimeout(live, shifted ? 700 : ms);
    };
    const go = (moves, then = () => rest()) => {
      if (prefs.reduced) return;
      clearTimeout(next);
      todo = moves;
      after = then;
      if (raf) return;
      doing = null;
      t = last = 0;
      raf = requestAnimationFrame(frame);
    };
    /** Whatever it's doing, it leaves it as soon as its feet are on the ground. Returns where that'll be. */
    const stop = () => {
      clearTimeout(next);
      if (asleep) duck.classList.remove('is-asleep');
      if (raf && doing?.cut) doing.cut(t);
      else (doing = null), (t = 0);
      if (raf || asleep) go([settle]);
      asleep = false;
      return doing ? doing.end : pose.x;
    };
    const place = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      Object.assign(pose, STILL, { x: Math.max(-size() * 0.5, Math.min(14, margin() - size() + 14)) });
      draw(pose);
    };

    // ---- the things it does
    const turn = (to) => (p) => (Math.sign(p.way) === to ? null : hop(p, { size: size(), turn: true }));
    const on = (by, slide) => (p) => walk(p, { to: p.x + by, size: size(), slide });
    const makeFor = (to) => go([turn(to > pose.x ? 1 : -1), on(to - pose.x), to < 0 && turn(1)].filter(Boolean)); // (its head's what's left to see)

    const ACTS = {
      stroll() {
        const by = Math.max(-FAR, Math.min(FAR, rnd(HOME, wide()) - pose.x));
        const way = Math.sign(by);
        if (Math.abs(by) < size() * 0.4 || !clear(pose.x, pose.x + by)) return false;
        const some = by * rnd(0.3, 0.6);
        const skip = size() * 0.18 * way;
        const skips = Math.abs(by) > size() * 0.8 ? any([0, 1, 1, 2]) : 0;
        go([turn(way), ...(skips ? [on(some), ...Array(skips).fill((p) => hop(p, { by: skip, size: size() })), on(by - some - skip * skips)] : [on(by)])]);
      },
      // backwards, in a hat, for no reason it's ever given
      moonwalk() {
        // (as far as there's room for: it'll do a short one sooner than not do it)
        const by = [1.35, 1, 0.7].flatMap((k) => [-k * size(), k * size()]).find((d) => pose.x + d >= HOME - 2 && pose.x + d <= wide() + 12 && clear(pose.x, pose.x + d));
        if (!by) return false;
        go([turn(-Math.sign(by)), wear, () => sing(by), on(by, true), settle]);
      },
      hops: () => go([(p) => hops(p, { n: any([2, 3, 3, 4]), size: size() })]),
      wag: () => go([wag, settle]),
      // round once, in two goes
      spin: () => go([turn(-Math.sign(pose.way)), turn(Math.sign(pose.way))]),
      dip: () => go([dip]),
      hm: () => go([hm]),
      look: () => go([turn(-Math.sign(pose.way))], () => (next = setTimeout(() => go([turn(-Math.sign(pose.way))]), 1400))),
      // only where there's nothing it could be in the way of
      nap() {
        if (pose.x + size() > margin()) return false;
        go([turn(1), sit], () => {
          asleep = true;
          duck.classList.add('is-asleep');
          next = setTimeout(stop, rnd(7000, 10000));
        });
      },
    };
    const deal = dealer(['hops', 'hops', 'hops', 'moonwalk', 'moonwalk', 'moonwalk', 'stroll', 'stroll', 'stroll', 'wag', 'wag', 'spin', 'dip', 'look', 'hm', 'nap']);

    /** Out loud, if there's room for it where it's standing. */
    let asides = 0;
    let hush = 0;
    let quiet = performance.now() + (again ? 4500 : 11000); // it doesn't say anything before then
    const aside = dealer(ASIDES);
    const say = (text, over = 0, by = 0) => {
      const box = sayRef.current;
      const at = pose.x + (over || size());
      box.lastChild.textContent = text;
      box.classList.toggle('is-high', !!over);
      box.style.translate = 'none';
      carrying = over ? pose.x : null;
      box.style.left = `${at}px`;
      const [x, y] = [at + 18, window.innerHeight - parseFloat(getComputedStyle(box).bottom)];
      const [w, h] = [box.lastChild.offsetWidth, box.offsetHeight];
      if ([0, by].some((d) => [0, 0.25, 0.5, 0.75, 1].some((k) => reads(x + d + w * k, y - 16, over ? CLICKS : READ) || reads(x + d + w * k, y - h, over ? CLICKS : READ)))) return false;
      box.classList.add('is-on');
      does.current.quack(2);
      clearTimeout(hush);
      hush = setTimeout(() => box.classList.remove('is-on'), over ? 1500 + text.length * 45 : 2600 + text.length * 55);
      return true;
    };
    // the first time it dances, and every other time after that: over its hat, and it goes along with it
    const encore = dealer(MOONWALK);
    let dances = 0;
    const sing = (by) => {
      if (talking.current || dances >= ENCORES * 2 || dances++ % 2 || document.body.clientWidth < 720) return;
      if (say(encore(), size() * (pose.way > 0 ? 0.8 : 0.42), by)) quiet = Math.max(quiet, performance.now() + 20000); // (one thing at a time)
      else dances--; // (no room for it there: next time)
    };
    const here = () => [...document.querySelectorAll('[data-section]')].filter((s) => s.getBoundingClientRect().top < window.innerHeight * 0.5).pop()?.dataset.section;
    const speak = () => {
      if (talking.current || asides >= UNASKED || performance.now() < quiet || document.body.clientWidth < 720) return false;
      // somebody it knows comes first; then the cursor's worth knowing about, or something about where they are
      const text = again && !asides ? mind.back() : asides === 1 && prefs.fine && !isFound('pen') ? CURSOR : ABOUT[here()] ? any(ABOUT[here()]) : aside();
      if (!say(text)) return false; // (another time)
      asides++;
      quiet = performance.now() + 60000;
      go([turn(1)], () => rest(9000 + text.length * 55)); // (towards what it's saying)
      return true;
    };

    const live = () => {
      if (held()) return;
      shifted = false;
      const to = spot();
      const inTheWay = over(pose.x) || pose.x > wide() + size() * 0.3;
      if ((inTheWay && pose.x > to + size() * 0.2) || (pose.x < 0 && to > 0)) return makeFor(to);
      blink();
      if (speak()) return;
      for (let i = 0; i < 5; i++) if (ACTS[deal()]() !== false) return;
      ACTS.hops(); // (there's always room for that)
    };

    // ---- and what it stops for
    const moved = () => {
      if (prefs.reduced) return place();
      shifted = true;
      if (raf) stop();
      else if (!asleep) rest();
    };
    const seen = () => (document.hidden ? stop() : rest());
    const point = (e) => {
      if (e.pointerType === 'touch') return;
      pointed = true;
      stop();
      blink();
    };
    const unpoint = () => ((pointed = false), rest());
    const listen = [
      [window, 'scroll', moved, { passive: true }],
      [window, 'resize', moved],
      [document, 'visibilitychange', seen],
      [duck, 'pointerenter', point],
      [duck, 'pointerleave', unpoint],
      [duck, 'focus', () => held() && stop()],
      [duck, 'blur', () => rest()],
    ];
    listen.forEach(([el, ...a]) => el.addEventListener(...a));
    const offs = [
      onPrefsChange(() => (prefs.reduced ? (stop(), place()) : rest())),
      // the opening's on again: out of the way
      onCue('gust', () => ((root.dataset.away = ''), setOpen(false), stop()), true),
      onCue('foot', () => (delete root.dataset.away, rest()), true),
    ];
    does.current = {
      quack: (n = 2) => move(low, [{ transform: 'rotate(0)' }, { transform: 'rotate(20deg)' }, { transform: 'rotate(0)' }], { iterations: n }),
      /** Stands still and faces you, out where you can see it. Returns where its head is. */
      listen() {
        const x = stop();
        const out = x < 0 && !prefs.reduced && walk({ x, way: 1 }, { to: HOME, size: size() });
        go([...(raf ? todo : []), turn(1), out && (() => out)].filter(Boolean));
        return (out ? out.end : x) + size() * 0.62;
      },
      carryOn: () => ((shifted = true), rest()),
    };
    if (prefs.reduced) place();
    else {
      draw(pose);
      makeFor(over(HOME) ? spot() : rnd(14, 34)); // in it comes
    }
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(next);
      clearTimeout(hush);
      listen.forEach(([el, ...a]) => el.removeEventListener(...a));
      offs.forEach((off) => off());
    };
  }, []);

  // ---- the chat
  const wait = useRef(0);
  const answer = (text) => {
    setThinking(true);
    clearTimeout(wait.current);
    wait.current = setTimeout(
      () => {
        setThinking(false);
        setSaid((all) => [...all, { text }].slice(-40));
        does.current.quack(1 + ((Math.random() * 3) | 0));
      },
      prefs.reduced ? 0 : rnd(600, 1000) + text.length * 9
    );
  };
  useEffect(() => () => clearTimeout(wait.current), []);
  /** Shut by hand, so the keyboard goes back to the duck. A click somewhere else takes it there instead. */
  const shut = () => {
    setOpen(false);
    duckRef.current.focus({ preventScroll: true });
  };
  const toggle = () => {
    if (open) return shut();
    talking.current = true;
    sayRef.current.classList.remove('is-on');
    found('duck');
    setHead(does.current.listen());
    setOpen(true);
    if (!said.length) answer(mind.hello());
  };
  useEffect(() => {
    if (!open) return does.current.carryOn();
    if (prefs.fine) inputRef.current?.focus({ preventScroll: true }); // (a phone would throw its keyboard up)
    const mine = (el) => rootRef.current.contains(el);
    const key = (e) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      if (mine(document.activeElement) || document.activeElement === document.body) shut();
      else setOpen(false);
    };
    // A click or a tap anywhere else, and it's only watched, so it still does what it was going to.
    // Not a scroll (the browser takes those over, and says so), a drag, or the scrollbar.
    let at = null;
    const down = (e) => (at = e.button === 0 && !mine(e.target) && e.clientX < document.documentElement.clientWidth ? e : null);
    const up = (e) => {
      if (at?.pointerId === e.pointerId && Math.hypot(e.clientX - at.clientX, e.clientY - at.clientY) < TAP) setOpen(false);
      at = null;
    };
    const lost = () => (at = null);
    const listen = [
      ['keydown', key],
      ['pointerdown', down, true],
      ['pointerup', up, true],
      ['pointercancel', lost, true],
    ];
    listen.forEach((a) => window.addEventListener(...a));
    return () => listen.forEach((a) => window.removeEventListener(...a));
  }, [open]);
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [said, thinking, open]);
  const send = (e) => {
    e.preventDefault();
    const text = inputRef.current.value.trim();
    if (!text) return;
    inputRef.current.value = '';
    setSaid((all) => [...all, { me: true, text }].slice(-40));
    answer(mind.reply(text));
  };

  return (
    <div ref={rootRef} className={`duck${open ? ' is-open' : ''}${thinking ? ' is-thinking' : ''}`} data-ui>
      <span ref={sayRef} className="dk-say" aria-hidden="true">
        <i />
        <i />
        <span />
      </span>
      {open && (
        <>
          <span className="dk-puffs" style={{ left: `${head}px` }} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <section className="dk-chat" role="dialog" aria-labelledby="dk-title" data-lenis-prevent data-busy>
            <header>
              <span id="dk-title">the duck’s brain</span>
              <button type="button" onClick={shut} aria-label="Close the chat">
                ×
              </button>
            </header>
            <ul ref={listRef} aria-live="polite">
              {said.map((m, i) => (
                <li key={i} className={m.me ? 'is-me' : undefined}>
                  {m.text}
                </li>
              ))}
            </ul>
            <form onSubmit={send}>
              <input ref={inputRef} type="text" maxLength={200} placeholder="Ask it anything" aria-label="Message to the duck" autoComplete="off" enterKeyHint="send" />
              <button type="submit" aria-label="Send" dangerouslySetInnerHTML={{ __html: ENTER }} />
            </form>
          </section>
        </>
      )}
      <button ref={duckRef} type="button" className="dk" onClick={toggle} aria-expanded={open} aria-label="Talk to the duck">
        <span dangerouslySetInnerHTML={{ __html: DUCK }} style={{ display: 'contents' }} />
        <span className="dk-z" aria-hidden="true">
          z
        </span>
      </button>
    </div>
  );
}
