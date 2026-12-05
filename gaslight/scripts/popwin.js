/* A piece of the table moved into its own browser window (the Rules tab).

   The same way the character sheet pops out (S14 phase 2, scripts/sheet.js and
   setWinPopped in dock.js): the live element is moved into another window's
   document and the table keeps all the state and does all the drawing. The
   window opens inside the click that asked for it (that is what lets a popup
   blocker through) on a real page, sheet-pop.html, and is filled once that page
   has loaded: filling about:blank is wiped in Firefox. Closing it, or the table
   reloading, brings the piece home.

   This file is only the second window: opening it, copying the table's
   stylesheets, theme and text size across, and routing toasts and hover tips
   there. What goes in it, and where it comes home to, belongs to the caller. */

import { toast, toastDocs } from './dom.js';
import { attachGlossaryTips } from './glossary.js';

const POP_URL = new URL('../sheet-pop.html', import.meta.url).href;
const ROOT_ATTRS = ['class', 'data-theme', 'style', 'lang'];

/* The theme, the text size and the rest ride on the page's root element. */
function copyRoot(doc) {
  const from = document.documentElement, to = doc.documentElement;
  for (const a of ROOT_ATTRS) {
    const v = from.getAttribute(a);
    if (v === null) to.removeAttribute(a); else to.setAttribute(a, v);
  }
}

/* The table's stylesheets and fonts, copied in. */
function prepareDoc(doc, title, bodyClass) {
  doc.title = title;
  const meta = doc.createElement('meta');
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=1';
  doc.head.appendChild(meta);
  for (const n of document.head.querySelectorAll('link[rel="stylesheet"], style')) {
    if (n.tagName === 'LINK') {
      const l = doc.createElement('link');
      l.rel = 'stylesheet';
      l.href = n.href;   // the resolved address: the new window has the same origin
      doc.head.appendChild(l);
    } else doc.head.appendChild(doc.importNode(n, true));
  }
  copyRoot(doc);
  doc.body.className = (bodyClass + ' ' + document.body.className.replace(/\b(map-busy|target-picking)\b/g, '')).trim();
}

/**
 * Open a second window. Call it from a click.
 *
 * @param {object} o
 * @param {string} o.name        window name: a second click finds the same one
 * @param {string} o.title       the window's title
 * @param {string} o.bodyClass   class for its body, for the page-level styling
 * @param {string} [o.features]  window.open features
 * @param {Function} o.onReady   (doc, win) the page is loaded: move the piece in
 * @param {Function} o.onClosed  () it is gone, for any reason: bring the piece home
 * @returns {{close: Function, win: Window, doc: Document|null}|null} null when blocked
 */
export function openPopWindow({ name, title, bodyClass, features = 'popup=yes,width=520,height=820', onReady, onClosed }) {
  const win = window.open(POP_URL, name, features);
  if (!win) {
    toast('The browser blocked the new window. Allow pop-ups for this page, then try again.');
    return null;
  }
  const pop = { win, doc: null, ready: false, done: false, timer: 0, obs: null };
  const t0 = Date.now();

  const close = () => {
    if (pop.done) return;
    pop.done = true;
    clearInterval(pop.timer);
    pop.obs?.disconnect();
    window.removeEventListener('pagehide', close);
    if (pop.doc) toastDocs.delete(pop.doc);
    try { if (!win.closed) win.close(); } catch { /* already gone */ }
    onClosed();
  };
  pop.close = close;

  pop.timer = setInterval(() => {
    if (win.closed) return close();
    if (pop.ready) return;
    let loaded = false;
    try { loaded = win.document.readyState === 'complete' && win.location.href !== 'about:blank'; } catch { /* still opening */ }
    if (!loaded) {
      if (Date.now() - t0 < 4000) return;
      toast('The window did not open.');
      return close();
    }
    const doc = win.document;
    pop.doc = doc;
    pop.ready = true;
    prepareDoc(doc, title, bodyClass);
    pop.obs = new MutationObserver(() => copyRoot(doc));
    pop.obs.observe(document.documentElement, { attributes: true, attributeFilter: ROOT_ATTRS });
    toastDocs.add(doc);
    attachGlossaryTips(doc);
    win.addEventListener('pagehide', close);
    window.addEventListener('pagehide', close);   // the table reloading takes the window with it
    onReady(doc, win);
    try { win.focus(); } catch { /* the browser decides */ }
  }, 60);
  return pop;
}
