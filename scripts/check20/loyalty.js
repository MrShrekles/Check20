/* Loyalty: the scale, its bands, and a character's own contacts (one-sheet S6).

   Check20's glossary: "A scale from -5 (Hostile) to +5 (Devoted) tracking
   trust with NPCs and factions. Starts at 0 (Neutral). Shifts through
   meaningful actions, gifts, and betrayals."

   The bands are the Companion's, copied exactly rather than reinvented, so a
   number carried from a phone to the laptop means the same on both. Moved
   here from gaslight/scripts/party.js (the party's shared tracks) and
   gaslight/scripts/npcs.js (the character's contacts), which re-export them.

   A contact on the character: `ch.npcs`, an array of { name, loyalty, notes },
   the Companion's shape. The Bio section (sheet/sections/bio.js) draws it.

   Pure: no DOM, no storage. */

export const LOYALTY_MIN = -5;
export const LOYALTY_MAX = 5;

const clamp = n => Math.max(LOYALTY_MIN, Math.min(LOYALTY_MAX, n));

/** A stored value, which may be one of the old names rather than a number. */
export function loyaltyVal(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? clamp(Math.round(raw)) : 0;
  const MAP = {
    Hostile: -5, Suspicious: -3, Wary: -1, Neutral: 0,
    Friendly: 2, Ally: 3, Loyal: 3, Devoted: 5,
  };
  return MAP[raw] ?? 0;
}

export function loyaltyLabel(n) {
  if (n <= -4) return 'Hostile';
  if (n <= -2) return 'Suspicious';
  if (n === -1) return 'Wary';
  if (n === 0) return 'Neutral';
  if (n <= 2) return 'Friendly';
  if (n <= 4) return 'Loyal';
  return 'Devoted';
}

/** The band as a class name, so the colour is the same everywhere. */
export const loyaltyBand = n => 'loy-' + loyaltyLabel(n).toLowerCase();

/** "+2", "0", "-3". */
export const loyaltySigned = n => (n > 0 ? '+' : '') + n;

/** A stored value as words: "Friendly (+2)". The paper sheet's line (batch 17). */
export const loyaltyText = raw => { const v = loyaltyVal(raw); return `${loyaltyLabel(v)} (${loyaltySigned(v)})`; };

/** One step of the new-contact stepper, clamped. */
export const stepLoyalty = (n, by) => clamp(loyaltyVal(n) + Math.round(+by || 0));

/** Add a contact; false when the name is empty. */
export function addNpc(ch, name, loyalty = 0, notes = '') {
  const n = String(name ?? '').trim().slice(0, 80);
  if (!n) return false;
  (ch.npcs = Array.isArray(ch.npcs) ? ch.npcs : []).push({
    name: n, loyalty: clamp(loyaltyVal(loyalty)), notes: String(notes ?? '').trim().slice(0, 240),
  });
  return true;
}

/** Shift one contact's loyalty by `by`, clamped to -5..+5. Returns the new value or null. */
export function shiftNpc(ch, i, by) {
  const npc = ch.npcs?.[i];
  if (!npc) return null;
  npc.loyalty = clamp(loyaltyVal(npc.loyalty) + Math.round(+by || 0));
  return npc.loyalty;
}

/** A contact's notes. `final` trims, as leaving the field does. False when there is no such contact. */
export function setNpcNote(ch, i, text, final = false) {
  const npc = ch.npcs?.[i];
  if (!npc) return false;
  const s = String(text ?? '');
  npc.notes = (final ? s.trim() : s).slice(0, 240);
  return true;
}

/** Remove a contact. False when there is no such contact. */
export function removeNpc(ch, i) {
  if (!Array.isArray(ch.npcs) || !ch.npcs[i]) return false;
  ch.npcs.splice(i, 1);
  return true;
}
