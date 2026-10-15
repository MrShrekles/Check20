/* The order's bookkeeping that needs no screen: finding a combatant's token
   on whichever page it is on, counting conditions down by the round, and
   saying what a fight came to when it ends.

   No imports, so the tests load it as it is. initiative.js does the drawing
   and the chat; everything here is handed the state it reads.

   ── Every scene, not just the open one ──────────────────────────────────

   The order is table-wide (D6). It used to look for its tokens only in
   `state.items`, which is the open scene, so switching page mid-fight blanked
   the turn cards' wounds and colours until you came back. The middle answer
   D6 picked: keep one order, but look on the shelf too. The live scene is
   searched first, and the open scene's shelf entry is skipped, because its
   `items` is the same array as `state.items` until the next switch — or a
   stale copy of it, which would be worse than none. */

/** Every item list on the table, open scene first. */
export function itemLists(st) {
  const lists = [st?.items || []];
  for (const sc of st?.scenes || []) {
    if (!sc?.items || sc.id === st.sceneId || sc.items === st.items) continue;
    lists.push(sc.items);
  }
  return lists;
}

/** Every item on every page, open scene first. */
export const itemsEverywhere = st => itemLists(st).flat();

/** The token behind a combatant in the order, on whichever page it is. */
export function itemForCombatant(st, c) {
  if (!c) return null;
  const match = c.itemId ? (i => i.id === c.itemId) : c.charId ? (i => i.charId === c.charId) : null;
  if (!match) return null;
  for (const list of itemLists(st)) {
    const it = list.find(match);
    if (it) return it;
  }
  return null;
}

/** Rename every token standing for a character, on every page. Returns how
    many it touched. The player-token rename used to walk only the open scene,
    so a token on another page kept its old name until that page was opened. */
export function renameTokensEverywhere(st, charId, name) {
  let n = 0;
  for (const it of itemsEverywhere(st)) {
    if (it.charId === charId && it.name !== name) { it.name = name; n++; }
  }
  return n;
}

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

/** The chat line for one condition running out. */
export function expiryLine({ holder, name, cleared }, who) {
  const whose = who || holder?.name || 'Someone';
  return cleared
    ? `${name} on ${whose} has run its rounds and is cleared.`
    : `${name} on ${whose} has run its rounds. Still on until somebody takes it off.`;
}

/* ── The end of a fight ─────────────────────────────────────────────────

   What a cleared order can say for certain: how many rounds it ran, what that
   is at ten seconds a round, and who was on no wounds when it stopped.
   Nothing is guessed. A token with no wound ceiling has no "down" to be at,
   so it is not listed either way; a fight that never had anyone in it is not
   a fight and gets no card at all. */

/**
 * @param {{list: object[], round: number}} init   state.init, before clearing
 * @param {object} look   look.char(c), look.item(c), as encounter.js takes them
 * @returns {{rounds: number, down: string[]}|null}
 */
export function fightSummary(init, look) {
  const list = init?.list || [];
  if (!list.length) return null;
  const rounds = Math.max(1, Math.floor(Number(init.round) || 1));
  const down = [];
  for (const c of list) {
    const ch = look.char(c);
    if (ch) {
      if (ch.res?.hp && (ch.res.hp.current || 0) <= 0) down.push(ch.name || c.name || 'Someone');
      continue;
    }
    const it = look.item(c);
    if (it?.hpMax > 0 && (it.taken || 0) >= it.hpMax) down.push(it.name || c.name || 'Something');
  }
  return { rounds, down };
}
