/* Redrawing a section without dropping the keyboard (one-sheet S4).

   A section redraws by emptying its element and filling it again. On a phone
   that throws away the field being typed in: the keyboard closes, the caret
   goes, the list jumps. redrawKeepingFocus(root, render) records the focused
   field first, redraws, then finds the same field in the new markup and puts
   the player back where they were, with their own text (the player's typing
   wins over what the redraw wrote).

   "The same field" is found by a key: its id when it has one; otherwise a
   selector from its tag, `name` and data-* attributes, plus its position
   among root's fields that match that selector. The key and the matching are
   pure and tested in Node (gaslight/tests/s4-seam.test.mjs); reading and
   restoring the DOM is the rest, checked by hand.

   The table does not use this yet: its rail already waits while a field is
   being typed in (renderRailWhenFree in gaslight/scripts/main.js). */

const FIELD_TAGS = ['input', 'textarea', 'select'];

/* "dragIdx" -> "drag-idx", as dataset keys map to data-* attributes. */
const kebab = k => String(k).replace(/[A-Z]/g, c => '-' + c.toLowerCase());

/* An attribute value inside a CSS selector's double quotes. */
const quoteAttr = v => '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\a ') + '"';

/**
 * The selector a field without an id is found by: `tag[name="..."][data-x="..."]`,
 * data attributes in name order so the same field always gives the same text.
 * `data` is keyed as `el.dataset` is (camelCase).
 */
export function focusSelector({ tag = '', name = '', data = {} } = {}) {
  let sel = String(tag || '').toLowerCase() || '*';
  if (name) sel += `[name=${quoteAttr(name)}]`;
  for (const k of Object.keys(data || {}).sort()) sel += `[data-${kebab(k)}=${quoteAttr(data[k])}]`;
  return sel;
}

/**
 * The key of a focused field. `d` is { id, tag, name, data, index }: index is
 * the field's position among root's fields that have no id and match
 * focusSelector(d). A field with an id is known by the id alone.
 */
export function focusKey(d = {}) {
  if (d.id) return '#' + d.id;
  return focusSelector(d) + '@' + (Number(d.index) || 0);
}

/**
 * Which of `descs` (field descriptors in document order, without `index`) the
 * key names, or -1. Each one's index is counted the same way focusKey's was.
 */
export function matchFocus(descs, key) {
  if (!key) return -1;
  const seen = new Map();
  for (let i = 0; i < descs.length; i++) {
    const d = descs[i] || {};
    if (d.id) {
      if ('#' + d.id === key) return i;
      continue;
    }
    const sel = focusSelector(d);
    const n = seen.get(sel) || 0;
    seen.set(sel, n + 1);
    if (sel + '@' + n === key) return i;
  }
  return -1;
}

/* ---- the DOM part ---- */

const isField = el => !!el && FIELD_TAGS.includes(String(el.tagName || '').toLowerCase());

/* The descriptor of a field, without its index. */
const describe = el => ({
  id: el.id || '',
  tag: el.tagName.toLowerCase(),
  name: el.getAttribute('name') || '',
  data: { ...el.dataset },
});

const fieldsIn = root => [...root.querySelectorAll(FIELD_TAGS.join(','))];

/* Fields whose value is not what the player typed. */
const NO_VALUE = ['checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'image', 'range', 'color'];

/**
 * Calls render() and keeps keyboard focus, caret and scroll on the field that
 * had them, if one inside `root` did. Returns whatever render() returned.
 */
export function redrawKeepingFocus(root, render) {
  if (typeof document === 'undefined' || !root || typeof root.querySelectorAll !== 'function') return render();
  /* The document the sheet is mounted in: the table's, or a popped-out
     window's (S14 phase 2). */
  const doc = root.ownerDocument || document;
  const active = doc.activeElement;
  if (!isField(active) || !root.contains(active)) return render();

  const all = fieldsIn(root);
  const descs = all.map(describe);
  const at = all.indexOf(active);
  const mine = descs[at];
  const sel = focusSelector(mine);
  const index = descs.slice(0, at).filter(d => !d.id && focusSelector(d) === sel).length;
  const key = focusKey({ ...mine, index });

  const typeOf = String(active.type || '').toLowerCase();
  const keepValue = !NO_VALUE.includes(typeOf);
  const value = active.value;
  let start = null, end = null;
  try { start = active.selectionStart; end = active.selectionEnd; } catch { /* not a text field */ }
  const scroll = root.scrollTop;

  const out = render();

  const after = fieldsIn(root);
  const i = matchFocus(after.map(describe), key);
  const el = i >= 0 ? after[i] : null;
  if (el) {
    if (keepValue && el.value !== value) el.value = value;
    if (doc.activeElement !== el) {
      try { el.focus({ preventScroll: true }); } catch { el.focus(); }
    }
    if (start !== null && end !== null) {
      try { el.setSelectionRange(start, end); } catch { /* not a text field */ }
    }
  }
  root.scrollTop = scroll;
  return out;
}
