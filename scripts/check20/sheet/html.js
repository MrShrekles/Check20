/* Small string helpers every sheet section uses (one-sheet S4).

   Moved from gaslight/scripts/dom.js, which re-exports them, so the table's
   importers did not change. The Companion reaches them as
   window.Check20Sheet.esc and so on, through scripts/check20/bridge.js.

   Pure: strings in, strings out. No DOM. */

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** A colour safe to drop into a style attribute. A saved table is just a file,
    and a file can be hand-edited, so anything that is not a plain colour is
    replaced rather than written into the page. */
export function safeColor(v, fallback = '#d9b382') {
  const s = String(v ?? '').trim();
  const ok = /^#[0-9a-f]{3,8}$/i.test(s) || /^(?:rgb|hsl)a?\([0-9.,%\s/-]+\)$/i.test(s);
  return ok ? s : fallback;
}

/** Game text marks dice and formulas as [[2d6]] or [[1+PL]] for the website's
    roll buttons. On a sheet they read as plain text. */
export const detemplate = text => String(text ?? '').replace(/\[\[(.*?)\]\]/g, (_, f) => f.trim());
