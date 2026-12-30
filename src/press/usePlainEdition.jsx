import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { HREF, getPage, plainly } from '../life/plainPage';
import PlainEdition from './PlainEdition';

/** Props for a link to it, and the sheet itself, to be put somewhere once. */
export function usePlainEdition() {
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState(null);

  const show = useCallback(async (e) => {
    if (!plainly(e) || typeof HTMLDialogElement === 'undefined') return;
    e.preventDefault();
    try {
      setContent(await getPage());
      setOpen(true);
    } catch {
      window.location.href = HREF;
    }
  }, []);
  const warm = useCallback(() => void getPage().catch(() => {}), []);

  return {
    link: { href: HREF, onClick: show, onPointerEnter: warm, onFocus: warm, 'aria-haspopup': 'dialog' },
    sheet: open && content ? createPortal(<PlainEdition content={content} onGone={() => setOpen(false)} />, document.body) : null,
  };
}
