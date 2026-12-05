/* Edit mode on the shared sheet: the lit Edit button and "an action leaves
 * edit mode" (scripts/check20/sheet/editmode.js).
 *
 *   node tests/editmode.test.mjs
 *
 * Node has no DOM, so a few fake nodes answer the three selectors the module
 * asks. The wiring in the two apps is checked by reading their source.
 */

import { EDIT_BTN, EDITOR, openEditButtons, syncEditLit, leaveEditMode, isActionTarget, watchEditMode } from '../../scripts/check20/sheet/editmode.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

let pass = 0, fail = 0;
const fails = [];
const ok = (c, what) => { if (c) pass++; else { fail++; fails.push(what); } };
const is = (a, e, what) => ok(JSON.stringify(a) === JSON.stringify(e), `${what}: expected ${JSON.stringify(e)}, got ${JSON.stringify(a)}`);

/* A row: an Edit button, an optional editor, an action button. */
function row(open) {
  const cls = new Set();
  const attrs = {};
  const r = { editor: open ? {} : null, clicks: 0 };
  r.edit = {
    attrs, cls, row: r,
    setAttribute(k, v) { attrs[k] = v; },
    classList: { toggle(c, on) { if (on) cls.add(c); else cls.delete(c); } },
    click() { r.clicks++; r.editor = r.editor ? null : {}; },
  };
  r.editorEl = { closest: () => ({ querySelector: () => r.edit }) };
  r.action = { closest: sel => (sel.startsWith('.rowact') ? r.action : null) };
  return r;
}
function root(rows) {
  return {
    querySelectorAll(sel) {
      if (sel === EDITOR) return rows.filter(r => r.editor).map(r => r.editorEl);
      if (sel === EDIT_BTN) return rows.map(r => r.edit);
      return [];
    },
    addEventListener(t, fn) { this.fn = fn; },
    removeEventListener() { this.fn = null; },
  };
}

{
  const a = row(true), b = row(false);
  const r = root([a, b]);
  ok(openEditButtons(r).length === 1 && openEditButtons(r)[0] === a.edit, 'the open row is found');
  syncEditLit(r);
  is(a.edit.attrs['aria-pressed'], 'true', 'its Edit button is pressed');
  ok(a.edit.cls.has('on') && a.edit.cls.has('atk'), 'and lit');
  is(b.edit.attrs['aria-pressed'], 'false', 'a closed row is not pressed');
  ok(!b.edit.cls.has('on'), 'and not lit');
  is(leaveEditMode(r), 1, 'leaving closes the one open editor');
  is(a.clicks, 1, 'by pressing its Edit button');
  is(b.clicks, 0, 'and leaves the rest alone');
  syncEditLit(r);
  is(a.edit.attrs['aria-pressed'], 'false', 'the button goes dark again');
  is(leaveEditMode(r), 0, 'nothing open, nothing pressed');
}

{
  const a = row(true);
  const r = root([a]);
  const stop = watchEditMode(r);
  ok(typeof r.fn === 'function', 'watching listens for clicks');
  r.fn({ target: a.action });
  is(a.clicks, 1, 'an action button leaves edit mode');
  const c = row(true);
  const r2 = root([c]);
  watchEditMode(r2);
  r2.fn({ target: { closest: () => null } });
  is(c.clicks, 0, 'any other click does not');
  ok(isActionTarget(a.action) && !isActionTarget({ closest: () => null }), 'only a row action counts');
  stop();
  ok(r.fn === null, 'stopping takes the listener off');
}

ok(read('gaslight/scripts/sheet.js').includes('watchEditMode('), 'the table watches each sheet window');
ok(read('scripts/active-sheet.js').includes('watchEditMode('), 'the Companion watches its panels');

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
