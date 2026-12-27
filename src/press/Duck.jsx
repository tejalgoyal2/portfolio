import { useEffect, useRef, useState } from 'react';
import { found, isFound } from '../life/discover';
import { prefs } from '../life/prefs';
import { onCue } from '../life/setting';
import { ABOUT, ASIDES, CURSOR, HELLO, REPLIES } from './duckLines';
import '../styles/duck.css';

/**
 * FOR WHOEVER WORKS ON THE DUCK NEXT
 *
 * What it is: a duck that lives in the bottom-left corner. It potters about there: a few steps,
 * a peck at something, a stretch, a nap. Click it and it's a support chat with a duck on the
 * other end, who says whatever's next in duckLines.js. Nothing anybody types goes anywhere.
 * To add a line: src/press/duckLines.js. To add something it does: a function in ACTS that
 * returns how long it takes, ms.
 * Rules: it keeps to its corner, it doesn't stand on anything there's to read or click (it steps
 * back to the edge, or right off it on a phone, with only its head round the side), it's quiet (it says something by itself four times in a
 * visit, at most, and never again once it's been talked to), and it costs next to nothing.
 * There's no loop: it's a drawing that's told to do something every few seconds, and the
 * browser moves it. It comes in a file of its own, last of all. Page settings can send it away.
 */
const DUCK = `<svg viewBox="0 0 66 58" aria-hidden="true">
  <g class="dk-legs"><path class="dk-leg" d="M25 46.500v7.500h5.500"/><path class="dk-leg dk-leg--b" d="M32.500 46v8h5.500"/></g>
  <g class="dk-all">
    <path class="dk-body" d="M10.500 34.500 4.500 26.200l8.700 1.200c4.400 3.700 12.500 4.200 19.300.1 2.900-1.700 3.300-3.300 2.300-6.200-2.400-7.200 2.500-13.700 9.300-13.800 6.200-.1 10.400 4.300 10.100 9.700-.3 5.300-3.900 8.500-4.700 13.100C47.600 41 39.300 48 28.500 48c-10 0-17.200-5.300-18-13.500Z"/>
    <path class="dk-tuft" d="M42.500 7.600c-1.200-2.300-.4-4.400 1.500-4.800M45.200 7.400c-.1-2.400 1.300-4 3.300-3.700"/>
    <path class="dk-wing" d="M18.500 33.800c2.800 6.800 13.200 8.400 18.800 1.400-1.500-3.200-5.600-4.600-8.600-3.100-3 1.600-6.400 2.300-10.200 1.700Z"/>
    <g class="dk-eye"><circle cx="46.300" cy="15.300" r="1.900"/></g>
    <path class="dk-beak dk-beak--low" d="M52.300 20.200c3.200 1.500 5.800 1.700 8.300 1-1.500 3.200-6 3.700-9.200 1.500Z"/>
    <path class="dk-beak" d="M53.900 14.600c4.500-.8 9.300 1.200 9.600 3.700.2 2-1.700 3-4.600 2.900-2.600-.1-5-.6-7-1.600Z"/>
  </g>
</svg>`;
const any = (list) => list[(Math.random() * list.length) | 0];
const rnd = (a, b) => a + Math.random() * (b - a);
/** One after another, in no particular order, and round again. */
const dealer = (list) => {
  let left = [];
  let last = null;
  return () => {
    if (!left.length) left = [...list].sort(() => Math.random() - 0.5);
    if (left[0] === last) left.push(left.shift());
    return (last = left.shift());
  };
};
const reply = dealer(REPLIES);
const READ = 'a, button, input, p, li, dl, h1, h2, h3, h4, figure, .opdesk-card, .tile, .skill'; // not to be stood on
const SPEED = 24; // px/s, at a waddle
const MOST = 4; // things said unasked, in a visit

export default function Duck() {
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState([]); // [{ me, text }]
  const [typing, setTyping] = useState(false);
  const rootRef = useRef(null);
  const duckRef = useRef(null);
  const sayRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const talking = useRef(false); // the chat's open, or has been
  const quack = useRef(() => {}); // it opens its beak

  // ---- what it gets up to
  useEffect(() => {
    const root = rootRef.current;
    const duck = duckRef.current;
    const art = duck.firstElementChild;
    const parts = { all: art.querySelector('.dk-all'), wing: art.querySelector('.dk-wing'), eye: art.querySelector('.dk-eye'), low: art.querySelector('.dk-beak--low') };
    const move = (el, frames, o) => el.animate(frames, { easing: 'ease-in-out', ...o });
    let at = -70; // where it is, px from the edge of the screen
    let way = 1; // facing right
    let next = 0;
    let hush = 0;
    let asides = 0;
    let quiet = performance.now() + 11000; // it doesn't say anything before then
    const aside = dealer(ASIDES);

    const wide = () => {
      // the page's own margin, and a little of the page where there isn't much of one
      const margin = (document.body.clientWidth - Math.min(1280, document.body.clientWidth * 0.92)) / 2;
      return Math.max(64, Math.min(190, margin + 34));
    };
    const over = (x) => {
      const size = duck.offsetWidth;
      const y = window.innerHeight - 8 - size * 0.45;
      return [0.12, 0.5, 0.9].some((k) => {
        const el = document.elementsFromPoint(Math.max(1, x + size * k), y).find((e) => !root.contains(e) && !e.closest('[aria-hidden]'));
        return !!el?.closest(READ);
      });
    };
    // where it can be: out of the way if it has to
    const HOME = 5;
    const outOfTheWay = () => (over(HOME) ? -duck.offsetWidth * 0.56 : HOME);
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
      const go = duck.animate([{ transform: `translateX(${at}px)` }, { transform: `translateX(${to}px)` }], { duration: ms, easing: 'linear', fill: 'both' });
      go.finished.then(() => {
        duck.style.transform = `translateX(${to}px)`;
        go.cancel();
        duck.classList.remove('is-walking');
      }).catch(() => {});
      at = to;
      return ms;
    };
    const blink = () => move(parts.eye, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.1)' }, { transform: 'scaleY(1)' }], { duration: 170 });
    quack.current = (n = 2) => !prefs.reduced && move(parts.low, [{ transform: 'rotate(0)' }, { transform: 'rotate(17deg) translateY(1px)' }, { transform: 'rotate(0)' }], { duration: 170, iterations: n });

    const ACTS = {
      stroll: () => {
        const to = rnd(8, wide());
        return over(to) ? 0 : walk(to);
      },
      // something on the ground: down, twice, and up
      peck: () => {
        move(parts.all, [{ transform: 'rotate(0)' }, { transform: 'rotate(38deg) translate(3px, 2px)', offset: 0.2 }, { transform: 'rotate(26deg) translate(2px, 1px)', offset: 0.36 }, { transform: 'rotate(38deg) translate(3px, 2px)', offset: 0.5 }, { transform: 'rotate(38deg) translate(3px, 2px)', offset: 0.66 }, { transform: 'rotate(0)' }], { duration: 1500 });
        return 1500;
      },
      stretch: () => {
        move(parts.wing, [{ transform: 'rotate(0)' }, { transform: 'rotate(-34deg) scale(1.12)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-34deg) scale(1.12)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-26deg)' }, { transform: 'rotate(0)' }], { duration: 850 });
        move(parts.all, [{ transform: 'translateY(0)' }, { transform: 'translateY(-3px) rotate(-5deg)', offset: 0.4 }, { transform: 'translateY(0)' }], { duration: 850 });
        return 850;
      },
      look: () => {
        const was = way;
        face(-was);
        setTimeout(() => duck.isConnected && !duck.classList.contains('is-walking') && face(was), 1300);
        return 1500;
      },
      wag: () => (move(parts.all, [{ transform: 'rotate(0)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(0)' }], { duration: 260, iterations: 3 }), 800),
      nap: () => {
        duck.classList.add('is-asleep');
        const ms = rnd(6000, 9000);
        setTimeout(() => duck.classList.remove('is-asleep'), ms);
        return ms + 400;
      },
    };
    const OFTEN = ['stroll', 'stroll', 'stroll', 'peck', 'peck', 'stretch', 'look', 'wag', 'nap'];

    const say = (text) => {
      const box = sayRef.current;
      box.textContent = text;
      face(1); // (towards what it's saying)
      box.style.left = `${at + 66}px`;
      box.classList.add('is-on');
      quack.current(2);
      clearTimeout(hush);
      hush = setTimeout(() => box.classList.remove('is-on'), 4200);
    };
    const here = () => [...document.querySelectorAll('[data-section]')].filter((s) => s.getBoundingClientRect().top < window.innerHeight * 0.5).pop()?.dataset.section;
    const speak = () => {
      if (talking.current || asides >= MOST || performance.now() < quiet || document.body.clientWidth < 720 || over(at + 74)) return false;
      // the cursor's worth knowing about; otherwise something about where they are, or nothing much
      say(asides === 1 && prefs.fine && !isFound('pen') ? CURSOR : Math.random() < 0.6 && ABOUT[here()] ? any(ABOUT[here()]) : aside());
      asides++;
      quiet = performance.now() + 40000 + asides * 15000;
      return true;
    };

    const live = () => {
      next = setTimeout(() => {
        if (document.hidden || root.classList.contains('is-away')) return live();
        blink();
        // somebody's reading that
        const open = root.classList.contains('is-open');
        if (!open && over(at)) {
          const to = outOfTheWay();
          if (to !== at) {
            duck.classList.remove('is-asleep');
            return void (next = setTimeout(live, walk(to) + 200));
          }
        }
        if (at < 0 && !open) return void (over(HOME) ? live() : (next = setTimeout(live, walk(HOME) + 200)));
        const busy = speak() ? 4400 : open ? 0 : ACTS[any(OFTEN)]();
        next = setTimeout(live, busy);
      }, rnd(1600, 4200));
    };
    if (prefs.reduced) {
      at = 14;
      duck.style.transform = `translateX(${at}px)`;
    } else {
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
  const answer = (text, ms) => {
    setTyping(true);
    clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      setTyping(false);
      setSaid((all) => [...all, { text }].slice(-40));
      quack.current(1 + ((Math.random() * 3) | 0));
    }, prefs.reduced ? 0 : ms);
  };
  useEffect(() => () => clearTimeout(wait.current), []);
  const toggle = () => {
    talking.current = true;
    sayRef.current.classList.remove('is-on');
    duckRef.current.classList.remove('is-asleep');
    found('duck');
    setOpen(!open);
    if (!open && !said.length) answer(any(HELLO), 650);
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
  }, [said, typing, open]);
  const send = (e) => {
    e.preventDefault();
    const text = inputRef.current.value.trim();
    if (!text) return;
    inputRef.current.value = '';
    setSaid((all) => [...all, { me: true, text }].slice(-40));
    answer(reply(), rnd(550, 1500));
  };

  return (
    <div ref={rootRef} className={`duck${open ? ' is-open' : ''}`} data-ui>
      <span ref={sayRef} className="dk-say" aria-hidden="true" />
      {open && (
        <section className="dk-chat" role="dialog" aria-label="Chat with the duck" data-lenis-prevent data-busy>
          <header>
            <p>
              <b>The duck</b> <span>on call, no clue</span>
            </p>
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
            {typing && (
              <li className="is-typing" aria-label="The duck is typing">
                <i />
                <i />
                <i />
              </li>
            )}
          </ul>
          <form onSubmit={send}>
            <input ref={inputRef} type="text" maxLength={200} placeholder="Ask it anything" aria-label="Message to the duck" autoComplete="off" enterKeyHint="send" />
            <button type="submit">Send</button>
          </form>
          <p className="dk-note">It’s a duck. Nothing you type leaves this page.</p>
        </section>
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
