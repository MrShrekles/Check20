/* Other Gains: the pure part (one-sheet S8).

   Anything picked up in play that is not a step, an item or a check point (a
   boon from a god, a scar, a title, a favour owed). One list,
   `ch.progression.otherGains`, an array of plain strings; the Features section
   and the table's Progression panel (Custom Gains) edit the same one.

   Moved from gaslight/scripts/othergains.js, which re-exports these two.
   Pure: no DOM. */

export const MAX_GAIN_LEN = 160;

/** Add one gain; returns false when there is nothing to add. */
export function addOtherGain(ch, text) {
  const t = String(text ?? '').trim().slice(0, MAX_GAIN_LEN);
  if (!t) return false;
  const p = ch.progression ||= {};
  (p.otherGains = Array.isArray(p.otherGains) ? p.otherGains : []).push(t);
  return true;
}

/** Remove the gain at index i; returns false when there is none. */
export function removeOtherGain(ch, i) {
  const list = ch.progression?.otherGains;
  if (!Array.isArray(list) || i < 0 || i >= list.length) return false;
  list.splice(i, 1);
  return true;
}
