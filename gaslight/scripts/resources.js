/* Mana recovery and a character's own resources — the two pieces of the
   companion's Resources section the table did not have. No DOM, so the tests
   can hold both apps to the same numbers.

   Recover Mana is the companion's `recoverMN()`: roll the casting check, get
   back that much Mana, never past the maximum. The roll itself goes through
   the tray like every other roll; this only says what the total buys.

   Custom resources are `res.custom = [{ id, label, current, max }]`, the
   companion's own shape, which `fromActiveSheet()` has been importing all
   along with nothing on the sheet to show it. Rage, Ki, a charm with three
   charges — whatever a class or a narrator invents that is not Mana and not
   the one class resource. The shape is kept exactly, so a character carried
   back to the phone later reads them unchanged. */

import { manaMax } from './character.js';

/* ---- Recover Mana ---- */

/**
 * What a recovery roll of `total` buys. Nothing is changed.
 * A low roll on Disadvantage can come out negative; that recovers nothing
 * rather than draining what is left, since the rule gives Mana back and never
 * takes it. The maximum is the derived one, so a stale `res.mana.max` from an
 * old save cannot cap it wrongly.
 * @returns {{gained: number, after: number, max: number, full: boolean}}
 */
export function manaRecovery(ch, total) {
  const max = manaMax(ch);
  const cur = Math.max(0, Math.min(max, ch?.res?.mana?.current || 0));
  const gained = Math.max(0, Math.min(Math.floor(+total || 0), max - cur));
  return { gained, after: cur + gained, max, full: cur >= max };
}

/** Apply a recovery roll. Returns the same summary manaRecovery gives. */
export function recoverMana(ch, total) {
  const r = manaRecovery(ch, total);
  ch.res.mana.current = r.after;
  return r;
}

/** The line the roll card carries, in the companion's words. */
export function recoveryNote(r) {
  return r.gained > 0
    ? `Recovered ${r.gained} Mana — now ${r.after}/${r.max}`
    : 'Mana already at maximum.';
}

/* Who is offered the button. The companion shows it only when the class text
   names a Spellcasting check. The table does not read class text for that yet
   (it is being moved into the shared rules, G0.2), and copying the scan here
   would be a third copy of a rule that already has two. So the test is the
   one the phone already uses to hide its Mana pill: a maximum above zero
   means there is Mana to get back. A character with Spirit 2 and no spells
   sees the button too — harmless, and the roll card says what happened. */
export const canRecoverMana = ch => manaMax(ch) > 0;

/* ---- custom resources ---- */

/** The list, created on a character from before it existed. */
export function customResources(ch) {
  ch.res ||= {};
  if (!Array.isArray(ch.res.custom)) ch.res.custom = [];
  return ch.res.custom;
}

const newId = () => (globalThis.crypto?.randomUUID?.()
  || `cr${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);

const clampMax = n => Math.max(0, Math.floor(+n || 0));

/**
 * Add one, full — the companion starts a new resource at its maximum, since
 * you add Rage on the morning you have it. An empty name adds nothing.
 * @returns the new entry, or null
 */
export function addCustomResource(ch, label, max, id = newId()) {
  const name = String(label || '').trim();
  if (!name) return null;
  const m = clampMax(max);
  const r = { id, label: name, current: m, max: m };
  customResources(ch).push(r);
  return r;
}

export const findCustomResource = (ch, id) => customResources(ch).find(r => r.id === id) || null;

/** − and + step by one and stay between 0 and the maximum, as on the phone. */
export function stepCustomResource(ch, id, delta) {
  const r = findCustomResource(ch, id);
  if (!r) return null;
  r.current = Math.max(0, Math.min(r.max, (r.current || 0) + (+delta || 0)));
  return r;
}

/** Typing a number in: same bounds as the buttons. */
export function setCustomResource(ch, id, value) {
  const r = findCustomResource(ch, id);
  if (!r) return null;
  r.current = Math.max(0, Math.min(r.max, Math.floor(+value || 0)));
  return r;
}

/**
 * Rename it, or change its maximum. The phone can only add and remove; a
 * typo there meant deleting and re-adding. A lower maximum pulls the current
 * value down with it; a higher one leaves it, since a bigger pool is not a
 * refill. An empty name keeps the old one.
 */
export function editCustomResource(ch, id, { label, max } = {}) {
  const r = findCustomResource(ch, id);
  if (!r) return null;
  if (label != null && String(label).trim()) r.label = String(label).trim();
  if (max != null) {
    r.max = clampMax(max);
    r.current = Math.min(r.current || 0, r.max);
  }
  return r;
}

export function removeCustomResource(ch, id) {
  const list = customResources(ch);
  const i = list.findIndex(r => r.id === id);
  if (i < 0) return false;
  list.splice(i, 1);
  return true;
}
