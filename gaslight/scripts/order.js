/* The order's bookkeeping that needs no screen: finding a combatant's token
   on whichever page it is on, counting conditions down by the round, and
   saying what a fight came to when it ends.

   Imports only shared pure code, so the tests load it as it is. initiative.js does the drawing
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

/* Conditions with a duration now live in scripts/check20/durations.js, so the
   Companion uses the same rules. Re-exported for the existing callers. */
export {
  setDuration, dropDuration, roundsLeft, pruneDurations, tickDurations, expiryLine,
} from '../../scripts/check20/durations.js';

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
