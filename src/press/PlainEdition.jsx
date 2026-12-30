import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { prefs } from '../life/prefs';
import { HREF, plainly } from '../life/plainPage';

/**
 * The plain page: everything here, set like a resume, for a recruiter with two minutes or an
 * agent with less. It's a real page at /agents (lib/agent-content.js makes it from the same
 * data as this one), so the way in is a real link. Followed from here it's laid over the site
 * instead, in a sheet, and closing it puts you back exactly where you were.
 *
 * The address changes with it: Back closes it, a copied link opens the page, and so does a
 * reload. The page underneath stops while it's open (it can't be seen, so it needn't be drawn),
 * and its scroll bar goes: there's one page to scroll, so there's one bar. It stays exactly as
 * wide as it was meanwhile, so nothing in it moves.
 * It has a shadow root to itself, so neither page's styles can reach the other's. In there
 * your own cursor stands in for the pen: it's for reading. If it can't be had, the link's
 * just a link.
 */
export default function PlainEdition({ content, onGone }) {
  const ref = useRef(null);
  const host = useRef(null);

  useEffect(() => {
    const d = ref.current;
    const root = host.current.shadowRoot || host.current.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${content.style}</style>${content.main}`;
    // its own #links: the browser only looks for those in the page outside
    const onJump = (e) => {
      const a = e.target.closest?.('a[href^="#"]');
      if (!a || !plainly(e)) return;
      e.preventDefault();
      root.getElementById(a.getAttribute('href').slice(1))?.scrollIntoView({ behavior: prefs.reduced ? 'auto' : 'smooth', block: 'start' });
    };
    root.addEventListener('click', onJump);

    const from = window.location.href;
    window.history.pushState({ plain: true }, '', HREF);
    const onBack = () => d.close();
    window.addEventListener('popstate', onBack);
    window.__lenis?.stop();
    const [html, { body }] = [document.documentElement, document];
    body.style.width = `${body.getBoundingClientRect().width}px`;
    html.classList.add('is-covered');
    d.showModal();
    host.current.focus();
    // (once the sheet's up; anything that animates again wakes it by itself)
    const rest = setTimeout(() => gsap.ticker.sleep(), 500);
    return () => {
      clearTimeout(rest);
      gsap.ticker.wake();
      window.removeEventListener('popstate', onBack);
      root.removeEventListener('click', onJump);
      html.classList.remove('is-covered');
      body.style.width = '';
      window.__lenis?.start();
      if (window.history.state?.plain) window.history.back();
      else if (window.location.pathname === HREF) window.history.replaceState(null, '', from);
    };
  }, [content]);

  // it goes the way it came, and then it's gone
  const [leaving, setLeaving] = useState(false);
  const close = () => {
    if (prefs.reduced) return ref.current.close();
    setLeaving(true);
    setTimeout(() => ref.current?.close(), 200);
  };

  return (
    <dialog
      ref={ref}
      className={`plain-sheet${prefs.reduced ? ' is-still' : ''}${leaving ? ' is-leaving' : ''}`}
      aria-label="Everything on one plain page"
      onClose={onGone}
      onCancel={(e) => (e.preventDefault(), close())}
      data-lenis-prevent
    >
      <div className="plain-bar">
        <a href={HREF} target="_blank" rel="noopener noreferrer">
          Open in a tab
        </a>
        <button type="button" onClick={close}>
          Back to the site <span aria-hidden="true">×</span>
        </button>
      </div>
      <div ref={host} className="plain-page" tabIndex={-1} />
    </dialog>
  );
}
