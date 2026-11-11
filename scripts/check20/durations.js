/* Conditions with a duration: the pure rules, shared by the table (which
   counts them down with the order) and the Companion (which shows and sets
   them). Moved from gaslight/scripts/order.js in one-sheet stage S1;
   order.js re-exports them so its callers did not change.

   Pure: no DOM, no storage, no imports. */

/* ── Conditions with a duration ─────────────────────────────────────────

   `conditions` stays what it has always been, an array of names, on a
   character and on a token alike: the phone, the pips, Press On and the
   disadvantage table all read it, and none of them needs to know about
   rounds. A duration sits beside it, in two maps keyed by name:

     condRounds  { Bleeding: 3 }      rounds left
     condClears  { Bleeding: true }   take it off when it runs out

   A holder without either is a holder saved before this existed, and reads
   as "no durations". A name in the maps but no longer in `conditions` was
   taken off by hand, and is dropped the next time anything looks.

   Running out REMINDS by default. A number of rounds is counted, but
   whether the thing is really over — the poison was strong, the fire spread —
   is the narrator's call, so the app says so in the chat and leaves the pip
   where it is unless the narrator asked, when setting it, for it to go. */

/** Give a condition a number of rounds, or none (0 or less clears it). */
export function setDuration(holder, name, rounds, clears = false) {
  const n = Math.floor(Number(rounds) || 0);
  if (n <= 0) return dropDuration(holder, name);
  holder.condRounds ||= {};
  holder.condRounds[name] = n;
  if (clears) (holder.condClears ||= {})[name] = true;
  else if (holder.condClears) {
    delete holder.condClears[name];
    if (!Object.keys(holder.condClears).length) delete holder.condClears;
  }
}

/** Forget a condition's duration, leaving the condition itself alone. */
export function dropDuration(holder, name) {
  if (holder?.condRounds) {
    delete holder.condRounds[name];
    if (!Object.keys(holder.condRounds).length) delete holder.condRounds;
  }
  if (holder?.condClears) {
    delete holder.condClears[name];
    if (!Object.keys(holder.condClears).length) delete holder.condClears;
  }
}

/** Rounds left on a condition, or 0 for one with no duration. */
export const roundsLeft = (holder, name) =>
  (holder?.condRounds && (holder.conditions || []).includes(name) && holder.condRounds[name]) || 0;

/** Drop any duration whose condition is no longer on the holder. */
export function pruneDurations(holder) {
  const on = new Set(holder?.conditions || []);
  for (const name of Object.keys(holder?.condRounds || {})) if (!on.has(name)) dropDuration(holder, name);
  for (const name of Object.keys(holder?.condClears || {})) if (!on.has(name)) dropDuration(holder, name);
}

/**
 * Count every duration down by some rounds.
 *
 * @param {object[]} holders   characters and tokens, anything with `conditions`
 * @param {number} [by=1]      rounds passed; a phone can wrap more than one
 * @returns {{holder: object, name: string, cleared: boolean}[]} what ran out
 */
export function tickDurations(holders, by = 1) {
  const n = Math.floor(Number(by) || 0);
  const out = [];
  if (n <= 0) return out;
  for (const h of holders || []) {
    if (!h?.condRounds) continue;
    pruneDurations(h);
    for (const name of Object.keys(h.condRounds || {})) {
      const left = h.condRounds[name] - n;
      if (left > 0) { h.condRounds[name] = left; continue; }
      const cleared = !!h.condClears?.[name];
      dropDuration(h, name);
      if (cleared) h.conditions = (h.conditions || []).filter(c => c !== name);
      out.push({ holder: h, name, cleared });
    }
  }
  return out;
}

/* ── Setting and showing them (B14b) ────────────────────────────────────── */

/** A number of rounds as typed into a box: a whole number from 0 to 99. */
export const clampRounds = v => Math.max(0, Math.min(99, Math.floor(Number(v) || 0)));

/**
 * Give a condition its rounds when it goes on, or when it is already on.
 * Blank or 0 rounds leaves an existing count alone, so putting Bleeding on a
 * crowd with the box empty does not wipe the rounds one of them already had.
 * Returns true when a count was set.
 */
export function timeCondition(holder, name, rounds, clears = false) {
  const n = clampRounds(rounds);
  if (!n || !(holder?.conditions || []).includes(name)) return false;
  setDuration(holder, name, n, clears);
  return true;
}

/**
 * The rounds left on each condition that is on and counted, as the room's
 * order carries them to the phones: { Bleeding: 3 }, or null when none is.
 */
export function roundsOn(holder) {
  const out = {};
  for (const name of holder?.conditions || []) {
    const n = roundsLeft(holder, name);
    if (n > 0) out[name] = n;
  }
  return Object.keys(out).length ? out : null;
}

/** "Bleeding · 3r", or the bare name when it has no count. */
export const durationLabel = (name, rounds) => {
  const n = Math.floor(Number(rounds) || 0);
  return n > 0 ? `${name} · ${n}r` : String(name);
};

/** Each condition on a holder (a character, a token or an entry of the
    room's order) with its rounds, in the holder's own order. */
export const durationLabels = holder =>
  (holder?.conditions || []).map(name => durationLabel(name, roundsLeft(holder, name)));

/** The chat line for one condition running out. */
export function expiryLine({ holder, name, cleared }, who) {
  const whose = who || holder?.name || 'Someone';
  return cleared
    ? `${name} on ${whose} has run its rounds and is cleared.`
    : `${name} on ${whose} has run its rounds. Still on until somebody takes it off.`;
}
