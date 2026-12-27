import { useEffect, useRef, useState } from 'react';
import { found, isFound } from '../life/discover';
import { prefs } from '../life/prefs';
import { onCue } from '../life/setting';
import { local, parsed, session } from '../life/store';
import { BRAIN, DUCK, ENTER } from './duckArt';
import { ABOUT, ASIDES, CURSOR } from './duckLines';
import { dealer, makeMind } from './duckMind';
import '../styles/duck.css';

/**
 * FOR WHOEVER WORKS ON THE DUCK NEXT
 *
 * What it is: a duck that lives in the bottom-left corner. It potters about there: a few steps,
 * a dip at something on the ground, a stretch, a nap. Click it and you're in its head: a thought
 * bubble you can type into. It asks your name, and remembers it when you're back.
 * To add a line: src/press/duckLines.js. How it picks one: duckMind.js. The drawing: duckArt.js.
 * To add something it does: a function in ACTS that returns how long it takes, ms.
 * Rules: it's a small, plain, funny thing, so no titles, no small print, no boxes in boxes, and
 * the drawing stays as few lines as will do. It keeps to its corner. It doesn't stand on
 * anything there's to read or click: it steps back to the edge, or on a phone right off it, with
 * only its head round the side. It's quiet: it says something by itself four times in a visit,
 * at most, and never again once it's been talked to. What it's told isn't sent anywhere; your
 * name's kept in your own browser. And it costs next to nothing: there's no loop, it's a drawing
 * that's told to do something every few seconds, and the browser moves it. It comes in a file of
 * its own, last of all. Page settings can send it away.
 */
const any = (list) => list[(Math.random() * list.length) | 0];
const rnd = (a, b) => a + Math.random() * (b - a);
const READ = 'a, button, input, p, li, dl, h1, h2, h3, h4, figure, .opdesk-card, .tile, .skill'; // not to be stood on
const SPEED = 24; // px/s, at a waddle
const MOST = 4; // things said unasked, in a visit
const HOME = 5; // px from the edge

// who it's talking to, and when they were last here
const KEY = 'press-duck';
const kept = { name: '', last: 0, ...parsed(local, KEY, {}) };
if (typeof kept.name !== 'string') kept.name = '';
const save = (more) => local.set(KEY, JSON.stringify({ ...parsed(local, KEY, {}), last: Date.now(), ...more }));
const again = !!kept.last && !session.get(KEY); // back for another visit
const mind = makeMind(kept, save);
if (!session.get(KEY)) (session.set(KEY, '1'), save());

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
  const does = useRef({ quack() {}, halt: () => 0 }); // what the chat can have it do

  // ---- what it gets up to
  useEffect(() => {
    const root = rootRef.current;
    const duck = duckRef.current;
    const art = duck.querySelector('svg');
    const part = (c) => art.querySelector(c);
    const [body, wing, eye, low] = ['.dk-all', '.dk-wing', '.dk-eye', '.dk-beak--low'].map(part);
    const move = (el, frames, o) => el.animate(frames, { easing: 'ease-in-out', ...o });
    let at = -80; // where it is, px from the edge of the screen
    let way = 1; // facing right
    let next = 0;
    let hush = 0;
    let steps = null; // the walk it's on
    let asides = 0;
    let quiet = performance.now() + (again ? 4500 : 11000); // it doesn't say anything before then
    const aside = dealer(ASIDES);

    const wide = () => {
      // the page's own margin, and a little of the page where there isn't much of one
      const margin = (document.body.clientWidth - Math.min(1280, document.body.clientWidth * 0.92)) / 2;
      return Math.max(64, Math.min(190, margin + 34));
    };
    /** Is there something to read there? */
    const reads = (x, y) => {
      const el = document.elementsFromPoint(Math.max(1, x), y).find((e) => !root.contains(e) && !e.closest('[aria-hidden]'));
      return !!el?.closest(READ);
    };
    const over = (x) => {
      const size = duck.offsetWidth;
      return [0.12, 0.5, 0.9].some((k) => reads(x + size * k, window.innerHeight - 8 - size * 0.45));
    };
    // where it can be: out of the way if it has to
    const outOfTheWay = () => (over(HOME) ? -duck.offsetWidth * 0.5 : HOME);
    const face = (to) => {
      if (to === way) return;
      way = to;
      art.style.transform = `scaleX(${way})`;
    };
    const walk = (to) => {
      const far = Math.abs(to - at);
      if (far < 6) return 0;
      face(to > at || to < 0 ? 1 : -1); // (it backs out: the head's what's left to see)
      const ms = (far / SPEED) * 1000;
      duck.classList.add('is-walking');
      const go = (steps = duck.animate([{ transform: `translateX(${at}px)` }, { transform: `translateX(${to}px)` }], { duration: ms, easing: 'linear', fill: 'both' }));
      go.finished.then(() => settle(to)).catch(() => {});
      at = to;
      return ms;
    };
    const settle = (x) => {
      at = x;
      duck.style.transform = `translateX(${x}px)`;
      steps?.cancel();
      steps = null;
      duck.classList.remove('is-walking');
    };
    const blink = () => move(eye, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.1)' }, { transform: 'scaleY(1)' }], { duration: 170 });
    does.current = {
      quack: (n = 2) => !prefs.reduced && move(low, [{ transform: 'rotate(0)' }, { transform: 'rotate(20deg)' }, { transform: 'rotate(0)' }], { duration: 170, iterations: n }),
      /** Stops where it is, and says where its head is. */
      halt() {
        if (steps) settle(new DOMMatrix(getComputedStyle(duck).transform).e);
        duck.classList.remove('is-asleep');
        face(1);
        return at + duck.offsetWidth * 0.62;
      },
    };

    const ACTS = {
      stroll: () => {
        const to = rnd(8, wide());
        return over(to) ? 0 : walk(to);
      },
      // something on the ground: all of it goes over, on legs that stay put, and up again
      dip: () => {
        const down = 'rotate(64deg)';
        move(body, [{ transform: 'rotate(0)' }, { transform: 'rotate(-7deg)', offset: 0.12 }, { transform: down, offset: 0.34 }, { transform: 'rotate(54deg)', offset: 0.44 }, { transform: down, offset: 0.54 }, { transform: down, offset: 0.68 }, { transform: 'rotate(-6deg)', offset: 0.9 }, { transform: 'rotate(0)' }], { duration: 2100 });
        return 2100;
      },
      stretch: () => {
        move(wing, [{ transform: 'scaleY(1)' }, { transform: 'translateY(-5px) scaleY(-1.2)' }, { transform: 'scaleY(1)' }], { duration: 230, iterations: 3 });
        move(body, [{ transform: 'none' }, { transform: 'translateY(-3px) rotate(-4deg)', offset: 0.4 }, { transform: 'none' }], { duration: 700 });
        return 750;
      },
      look: () => {
        const was = way;
        face(-was);
        setTimeout(() => duck.isConnected && !steps && face(was), 1300);
        return 1500;
      },
      // it's had a thought. It's gone
      hm: () => (move(body, [{ transform: 'rotate(0)' }, { transform: 'rotate(-10deg)', offset: 0.18 }, { transform: 'rotate(-10deg)', offset: 0.8 }, { transform: 'rotate(0)' }], { duration: 1700 }), 1700),
      nap: () => {
        duck.classList.add('is-asleep');
        const ms = rnd(6000, 9000);
        setTimeout(() => duck.classList.remove('is-asleep'), ms);
        return ms + 400;
      },
    };
    const OFTEN = ['stroll', 'stroll', 'stroll', 'dip', 'dip', 'stretch', 'look', 'hm', 'nap'];

    /** Out loud, if there's room for it where it's standing. */
    const say = (text) => {
      const box = sayRef.current;
      box.lastChild.textContent = text;
      box.style.left = `${at + duck.offsetWidth}px`;
      const [x, y] = [at + duck.offsetWidth + 18, window.innerHeight - parseFloat(getComputedStyle(box).bottom)];
      const [w, h] = [box.lastChild.offsetWidth, box.offsetHeight];
      if ([0, 0.25, 0.5, 0.75, 1].some((k) => reads(x + w * k, y - 16) || reads(x + w * k, y - h))) return false;
      face(1); // (towards what it's saying)
      box.classList.add('is-on');
      does.current.quack(2);
      clearTimeout(hush);
      hush = setTimeout(() => box.classList.remove('is-on'), 2600 + text.length * 55);
      return true;
    };
    const here = () => [...document.querySelectorAll('[data-section]')].filter((s) => s.getBoundingClientRect().top < window.innerHeight * 0.5).pop()?.dataset.section;
    const speak = () => {
      if (talking.current || asides >= MOST || performance.now() < quiet || document.body.clientWidth < 720) return 0;
      // somebody it knows comes first; then the cursor's worth knowing about, or something about where they are
      const text = again && !asides ? mind.back() : asides === 1 && prefs.fine && !isFound('pen') ? CURSOR : Math.random() < 0.7 && ABOUT[here()] ? any(ABOUT[here()]) : aside();
      if (!say(text)) return 0; // (another time)
      asides++;
      quiet = performance.now() + 40000 + asides * 15000;
      return 2800 + text.length * 55;
    };

    const live = () => {
      next = setTimeout(() => {
        if (document.hidden || root.classList.contains('is-away')) return live();
        blink();
        if (root.classList.contains('is-open')) return live();
        // somebody's reading that
        if (over(at)) {
          const to = outOfTheWay();
          if (to !== at) {
            duck.classList.remove('is-asleep');
            return void (next = setTimeout(live, walk(to) + 200));
          }
        }
        if (at < 0) return void (over(HOME) ? live() : (next = setTimeout(live, walk(HOME) + 200)));
        next = setTimeout(live, speak() || ACTS[any(OFTEN)]());
      }, rnd(1600, 4200));
    };
    if (prefs.reduced) settle(14);
    else {
      duck.style.transform = `translateX(${at}px)`;
      next = setTimeout(live, walk(rnd(16, 40)) + 400); // in it comes
    }
    // the opening's on again: out of the way
    const offs = [onCue('gust', () => root.classList.add('is-away'), true), onCue('foot', () => root.classList.remove('is-away'), true)];
    return () => {
      clearTimeout(next);
      clearTimeout(hush);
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
  const toggle = () => {
    talking.current = true;
    sayRef.current.classList.remove('is-on');
    found('duck');
    if (!open) setHead(does.current.halt());
    setOpen(!open);
    if (!open && !said.length) answer(mind.hello());
  };
  useEffect(() => {
    if (!open) return;
    if (prefs.fine) inputRef.current?.focus({ preventScroll: true }); // (a phone would throw its keyboard up)
    const key = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      duckRef.current.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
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
          <section className="dk-chat" role="dialog" aria-label="The duck’s brain" data-lenis-prevent data-busy>
            <header>
              <span title="the duck’s brain" dangerouslySetInnerHTML={{ __html: BRAIN }} />
              <button type="button" onClick={toggle} aria-label="Close the chat">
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
