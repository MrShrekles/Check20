/* The quick bar's pins: the pure part (one-sheet S11).

   A pin is something on the sheet a player wants one click away: a check, an
   item (a weapon attacks, anything else is read out), a spell at one tier, a
   feature, a damage table, a condition, a glossary rule, an action or a
   stance (B11). It is
   kept on the character, `ch.pins`, an array in the player's own order, so it
   travels with the character between the table and the Companion (the
   Companion keeps it and shows no bar: the quick bar is the table's only,
   ruled 2026-11-09). shape.js and charmerge.js carry it untouched, whole.

     { kind, id, label }

   `id` finds the thing again when the pin is used: a check's key, an item's
   id (else its name), "Spell|Intent", a feature's key, a table's, a
   condition's, a rule's, an action's or a stance's name. `label` is what the bar shows,
   and what it says when the thing is gone.

   Pure: no DOM. */

export const PIN_KINDS = ['check', 'item', 'spell', 'feature', 'table', 'condition', 'rule', 'action', 'stance'];
export const MAX_PINS = 24;

/** A pin, or null when it is not one. */
export function makePin(kind, id, label = '') {
  if (!PIN_KINDS.includes(kind) || id == null || String(id) === '') return null;
  return { kind, id: String(id), label: String(label || id).slice(0, 60) };
}

export const pinId = p => `${p?.kind}:${p?.id}`;

const valid = p => !!p && PIN_KINDS.includes(p.kind) && p.id != null && String(p.id) !== '';

/* Pins made under a name the glossary has since changed (S6, 2026-11-27: the
   action list has one copy, in data/glossary.json). Read as the new name, so
   the pin keeps working; the next change to the character's pins stores it. */
export const PIN_RENAMES = Object.freeze({
  'action:Pick Up Item': 'Pick up an Item',
  'action:Administer Potion': 'Administer a Potion',
});

const renamed = p => {
  const to = PIN_RENAMES[pinId(p)];
  return to ? { ...p, id: to, label: p.label === p.id ? to : p.label } : p;
};

/** The character's pins, in order, bad entries left out, old names brought up to date. */
export const pinsOf = ch => (Array.isArray(ch?.pins) ? ch.pins.filter(valid).map(renamed) : []);

export const isPinned = (ch, p) => !!p && pinsOf(ch).some(x => pinId(x) === pinId(p));

/**
 * Pin it, or unpin it if it is pinned. Returns 'added', 'removed', 'full'
 * (no room: MAX_PINS) or false (not a pin).
 */
export function togglePin(ch, p) {
  const pin = p && makePin(p.kind, p.id, p.label);
  if (!pin || !ch) return false;
  const list = pinsOf(ch);
  const at = list.findIndex(x => pinId(x) === pinId(pin));
  if (at >= 0) { list.splice(at, 1); ch.pins = list; return 'removed'; }
  if (list.length >= MAX_PINS) return 'full';
  ch.pins = [...list, pin];
  return 'added';
}

/** Remove the pin at index i. True when one went. */
export function removePinAt(ch, i) {
  const list = pinsOf(ch);
  if (!(i >= 0 && i < list.length)) return false;
  list.splice(i, 1);
  ch.pins = list;
  return true;
}

/** Move the pin at `from` to `to`. True when it moved. */
export function movePin(ch, from, to) {
  const list = pinsOf(ch);
  if (!(from >= 0 && from < list.length) || !(to >= 0 && to < list.length) || from === to) return false;
  const [p] = list.splice(from, 1);
  list.splice(to, 0, p);
  ch.pins = list;
  return true;
}

/** The pin a spell tier makes, and the parts of a spell pin's id. */
export const spellPin = (name, intent) => makePin('spell', `${name}|${intent}`, `${name} · ${intent}`);
export function spellPinParts(id) {
  const s = String(id || '');
  const at = s.lastIndexOf('|');
  return at < 0 ? { name: s, intent: '' } : { name: s.slice(0, at), intent: s.slice(at + 1) };
}

/** An item's pin: by its id when it has one, else by its name. */
export const itemPin = it => makePin('item', it?.id ? 'id:' + it.id : 'name:' + (it?.name || ''), it?.name);
export function itemForPin(ch, id) {
  const s = String(id || '');
  const list = Array.isArray(ch?.equipment) ? ch.equipment : [];
  if (s.startsWith('id:')) return list.find(it => it?.id === s.slice(3)) || null;
  const name = s.startsWith('name:') ? s.slice(5) : s;
  return list.find(it => it?.name === name) || null;
}

/** The short tag a pin shows for its kind. */
export const PIN_TAG = {
  check: 'Check', item: 'Item', spell: 'Spell', feature: 'Feature',
  table: 'Table', condition: 'Condition', rule: 'Rule', action: 'Action', stance: 'Stance',
};
