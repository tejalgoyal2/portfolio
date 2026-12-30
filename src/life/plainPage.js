/** Where everything is on one plain page, and how it's fetched (src/press/PlainEdition.jsx shows it). */
export const HREF = '/agents';

let page = null;
/** Fetched once, when somebody looks like they're going for it. (.html: where there are no functions to serve it.) */
export const getPage = () =>
  (page ||= (async () => {
    for (const url of [HREF, `${HREF}.html`]) {
      const r = await fetch(url, { headers: { accept: 'text/html' } });
      if (!r.ok) continue;
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      const [style, main] = [doc.querySelector('style[data-plain]'), doc.querySelector('main[data-plain]')];
      if (style && main) return { style: style.textContent, main: main.outerHTML };
    }
    throw new Error('no plain page here');
  })().catch((e) => {
    page = null; // (it can be tried again)
    throw e;
  }));

/** A plain click, not one that's asking for a new tab. */
export const plainly = (e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);
