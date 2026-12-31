import githubIcon from '../life/brands/github.svg?url';
import { useEffect, useId, useRef, useState } from 'react';
import { NIBS, SYSTEM, nib, setNib, onNib } from '../life/nib';
import { DRIFT_LEVELS, settings, setSetting, onSettings } from '../life/settings';
import { prefs } from '../life/prefs';
import { findsHere, forget, isFound, onFound } from '../life/discover';
import { penSet } from '../life/iconSet';
import { clack, warmSound } from '../life/sound';

/**
 * Page settings — a small card that drops from the running head with the
 * things on this page you can play with: your pen, how many icons float on the
 * paper, whether a click ripples, whether there's any sound (this is the only switch for it
 * once the page is up), whether the cube and the duck are about. Nothing here is needed to read the page.
 * Escape, a click elsewhere or the button again closes it. It fits on any screen without scrolling,
 * a small phone's with the browser's own bars up included (Tejal could only see half of it on his,
 * 2026-12-30): add to the shorter column, and then look at it 375 px by 550.
 */
export default function PageSettings() {
  const [open, setOpen] = useState(false);
  const [pen, setPen] = useState(nib());
  const [s, setS] = useState({ ...settings });
  const [icons, setIcons] = useState(null);
  const [, setFinds] = useState(0);
  const [undone, setUndone] = useState(false); // just reset: its last line fades where it is, and the card stays the size it was
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const id = useId();
  // worked out each render, so it follows the window and the motion setting
  const finds = findsHere();
  const all = finds.every((f) => isFound(f.key));

  useEffect(() => {
    const c = onFound(() => setFinds((n) => n + 1));
    const a = onNib(setPen);
    const b = onSettings((next) => setS({ ...next }));
    return () => {
      a();
      b();
      c();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    if (!icons) penSet().then(setIcons);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onDown = (e) => {
      if (!wrapRef.current.contains(e.target)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open, icons]);

  // all of it, from the start. (The word that was clicked goes with it: whoever's on the keyboard stays here)
  const again = () => {
    btnRef.current?.focus({ preventScroll: true });
    setUndone(true);
    forget();
  };
  // turned on, it says so, with a click of the cube
  const sound = (on) => {
    setSetting('sound', on);
    if (!on) return;
    warmSound();
    clack(0.12);
  };

  return (
    <div ref={wrapRef} className={`rh-settings${open ? ' is-open' : ''}`}>
      <button
        ref={btnRef}
        type="button"
        className="rh-settings-btn"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setUndone(false);
          setOpen((o) => !o);
        }}
      >
        <span className="rh-settings-word">Page settings</span>
        <svg className="rh-settings-glyph" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 6h9M15 6h2M3 14h2M8 14h9" />
          <circle cx="13.5" cy="6" r="1.8" />
          <circle cx="6.5" cy="14" r="1.8" />
        </svg>
      </button>

      <div id={id} className="rh-panel" role="group" aria-label="Page settings" hidden={!open} data-lenis-prevent>
        <p className="rh-panel-title">Page settings</p>

        <div className="rh-cols">
        <div>
        {prefs.fine && (
          <fieldset className="rh-opt">
            <legend>Your pen</legend>
            <div className="rh-pens">
              {NIBS.map((n) => (
                <button
                  key={n.name}
                  type="button"
                  className="rh-pen-pick"
                  aria-pressed={pen.name === n.name}
                  aria-label={n.label}
                  title={n.label}
                  onClick={() => setNib(n.name)}
                >
                  <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: icons?.[n.name] || '' }} />
                </button>
              ))}
            </div>
            <label className="rh-switch">
              <input
                type="checkbox"
                checked={pen.name === SYSTEM.name}
                onChange={(e) => setNib(e.target.checked ? SYSTEM.name : NIBS[0].name)}
              />
              <span>Use my own cursor</span>
            </label>
          </fieldset>
        )}

        <fieldset className="rh-opt">
          <legend>Floating icons</legend>
          <div className="rh-seg">
            {DRIFT_LEVELS.map((l) => (
              <button
                key={l.label}
                type="button"
                aria-pressed={s.drift === l.v}
                onClick={() => setSetting('drift', l.v)}
              >
                {l.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="rh-opt">
          <legend>Play</legend>
          <div className="rh-switches">
          <label className="rh-switch">
            <input type="checkbox" checked={s.ripples} onChange={(e) => setSetting('ripples', e.target.checked)} />
            <span>Ripples</span>
          </label>
          <label className="rh-switch">
            <input type="checkbox" checked={s.cube} onChange={(e) => setSetting('cube', e.target.checked)} />
            <span>The cube</span>
          </label>
          <label className="rh-switch">
            <input type="checkbox" checked={s.sound} onChange={(e) => sound(e.target.checked)} />
            <span>Sounds</span>
          </label>
          <label className="rh-switch">
            <input type="checkbox" checked={s.duck} onChange={(e) => setSetting('duck', e.target.checked)} />
            <span>The duck</span>
          </label>
          </div>
        </fieldset>

        </div>
        {/* the little things that do something — ticked off as you come across them */}
        <fieldset className="rh-opt rh-finds">
          <legend>
            Things to find · {finds.filter((f) => isFound(f.key)).length} / {finds.length}
          </legend>
          <ul>
            {finds.map((f, i) => (
              <li key={f.key} className={isFound(f.key) ? 'is-found' : undefined} style={{ '--i': i }}>
                <span className="rh-find-box" aria-hidden="true" />
                {f.label}
                <span className="sr-only">{isFound(f.key) ? ' (found)' : ' (not yet)'}</span>
              </li>
            ))}
          </ul>
          {(all || undone) && (
            <p className={`rh-finds-all${all ? '' : ' is-over'}`} aria-hidden={!all}>
              You found everything. Thanks for playing.{' '}
              <button type="button" onClick={again} disabled={!all}>Reset</button>
            </p>
          )}
        </fieldset>
        </div>
        <p className="rh-credit">
          <a href="https://github.com/tejalgoyal2/portfolio" target="_blank" rel="noopener noreferrer" aria-label="Source code, on GitHub">
            <i style={{ '--mark': `url("${githubIcon}")` }} />
            Source code
          </a>
          {prefs.fine && (
            <a href="https://github.com/matita-dev/icons" target="_blank" rel="noopener noreferrer" aria-label="Matita icons, on GitHub">
              <i style={{ '--mark': `url("${githubIcon}")` }} />
              Matita icons
            </a>
          )}
        </p>
      </div>
    </div>
  );
}
