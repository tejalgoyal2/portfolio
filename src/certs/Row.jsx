import { useCallback, useEffect, useRef, useState } from 'react';
import { onLayout } from '../life/layout';
import { prefs } from '../life/prefs';

/**
 * One subject: a row of patterns that runs off to the right. It scrolls the way
 * a trackpad or a finger would, by its two arrows, or by dragging it. The heading
 * says how many are still out of sight, and the row fades where there's more.
 */
export default function Row({ name, maths, children }) {
  const ref = useRef(null);
  const [ends, setEnds] = useState({ left: 0, right: 0 }); // how many are out of sight each way
  const drag = useRef(null);

  const look = useCallback(() => {
    const box = ref.current;
    const l = box.scrollLeft;
    const r = l + box.clientWidth;
    let left = 0;
    let right = 0;
    for (const li of box.children) {
      const x = li.offsetLeft - box.offsetLeft;
      if (x < l - 8) left++;
      else if (x + li.offsetWidth > r + 8) right++;
    }
    setEnds((was) => (was.left === left && was.right === right ? was : { left, right }));
  }, []);
  useEffect(() => {
    look();
    return onLayout(look);
  }, [look]);

  const go = (way) => {
    const box = ref.current;
    const step = box.children[0].offsetWidth + parseFloat(getComputedStyle(box).columnGap || 0);
    const by = Math.max(1, Math.floor(box.clientWidth / step) - 1) * step;
    box.scrollTo({ left: (Math.round(box.scrollLeft / step) * step) + way * by, behavior: prefs.reduced ? 'auto' : 'smooth' });
  };

  // a mouse can pull it along
  const down = (ev) => {
    if (ev.pointerType !== 'mouse' || ev.button) return;
    drag.current = { x: ev.clientX, from: ref.current.scrollLeft, far: false };
    const move = (m) => {
      const d = drag.current;
      if (!d.far && Math.abs(m.clientX - d.x) < 6) return;
      d.far = true;
      ref.current.classList.add('is-dragged');
      ref.current.scrollLeft = d.from - (m.clientX - d.x);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      ref.current?.classList.remove('is-dragged');
      setTimeout(() => (drag.current = null)); // (after the click it would have been)
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const swallow = (ev) => {
    if (!drag.current?.far) return;
    ev.preventDefault();
    ev.stopPropagation();
  };

  const more = ends.left + ends.right > 0;
  return (
    <section className="cert-row">
      <header>
        <h3>
          {name} <span>({maths})</span>
        </h3>
        {more && (
          <div className="cert-row-nav">
            <span aria-hidden="true">{ends.right ? `${ends.right} more` : 'that’s all'}</span>
            <button type="button" onClick={() => go(-1)} disabled={!ends.left} aria-label={`${name}: back`}>
              ←
            </button>
            <button type="button" onClick={() => go(1)} disabled={!ends.right} aria-label={`${name}: more`}>
              →
            </button>
          </div>
        )}
      </header>
      <ul
        ref={ref}
        className={`${ends.left ? 'has-left' : ''} ${ends.right ? 'has-right' : ''}`}
        onScroll={look}
        onPointerDown={down}
        onClickCapture={swallow}
        onDragStart={(ev) => ev.preventDefault()}
        data-lenis-prevent-horizontal
      >
        {children}
      </ul>
    </section>
  );
}
