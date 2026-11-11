/* The turn order, in the shape the companion app reads.

   The phone's Initiative panel, its End Turn button and its list of targets
   all read three fields off the room document:

     rooms/{CODE}.encounter            [{ id, name, type, initiative, hp, maxHp,
                                          conditions, condRounds, hidden, defeated }]
                                       (hp and maxHp on a 'player' only;
                                       condRounds { name: rounds left } only
                                       when a condition is counted, B14b;
                                       note, the Narrator's, only on a
                                       token a player has claimed)
     rooms/{CODE}.encounterRound       1-based
     rooms/{CODE}.encounterTurnIndex   an index into the companion's GROUPED order

   Gaslight's order lives in the board instead, so for as long as the table
   ran a fight the phone said "No encounter in progress". This turns
   `state.init` into those three fields, and reads a turn the phone ended back
   into it. No DOM, so the tests check it.

   ── The index is the hard part ───────────────────────────────────────────

   `encounterTurnIndex` indexes the order AS PLAYED, and the companion builds
   that with `groupedTurnOrder()` in `scripts/chat-cards.js`: every entry of
   type `enemy` acts together, so does every `npc`, and everything else takes
   its own turn. Gaslight's `playOrder()` groups the opposition only when the
   setting is on and there are two of them.

   So the types are chosen to make the companion's grouping come out the same
   as Gaslight's, rather than translating an index between two different
   orders:

     a character                         'player'
     a foe in a grouped opposition       'enemy'   — the companion groups these
     a foe taking its own turn           'foe'     — not a type it groups
     a name typed into the order         'event'   — no wounds to show

   Both group at the best roll among the members and slot the group in front
   of the first entry rolled no higher, and both keep ties in list order. The
   list is already sorted highest first, so the two orders are the same list
   and the index means the same thing on both screens. `groupedOrder()` is
   that grouping, now written once in scripts/check20/rules.js and read by
   both apps; it is re-exported here so nothing that imported it moved. */

export { groupedOrder } from '../../scripts/check20/rules.js';
import { roundsOn } from '../../scripts/check20/durations.js';

/** A stable id for a combatant, so the phone's target survives a re-sort. */
export const combatantId = (c, i) =>
  c.charId ? `char:${c.charId}` : c.itemId ? `item:${c.itemId}` : `name:${c.name}:${i}`;

/**
 * The room's encounter fields for an order.
 *
 * @param {{list: object[], turn: number, round: number}} init   state.init
 * @param {object[]} order   playOrder() — what is actually played
 * @param {object} look      how to read a combatant:
 *   look.char(c)   the character behind it, or null
 *   look.item(c)   the token behind it, or null
 *   look.hidden(c) whether the table cannot see it (a hidden or narrator-only layer)
 */
export function toEncounter(init, order, look) {
  const grouped = new Set();
  for (const e of order) if (e.group) for (const m of e.members) grouped.add(m);

  const encounter = (init?.list || []).map((c, i) => {
    const ch = look.char(c);
    const it = look.item(c);
    const out = {
      id: combatantId(c, i),
      name: ch?.name || c.name || 'Someone',
      type: c.charId ? 'player' : (c.itemId ? (grouped.has(c) ? 'enemy' : 'foe') : 'event'),
      initiative: Number(c.val) || 0,
      conditions: [...(ch?.conditions || it?.conditions || [])],
    };
    /* B14b: the rounds left on what is counted, so a phone's order can say
       "Bleeding · 3r" as the table's pips do. */
    const rounds = roundsOn(ch?.conditions ? ch : it);
    if (rounds) out.condRounds = rounds;
    /* Only a character's wounds go up. Everything else sends whether it is
       down and nothing more: every phone reads this list, a player gets no word
       or number for another token's health, and a monster's maxHp is its PL
       squared, so the number alone tells the table how dangerous it is. */
    if (ch?.res?.hp) {
      out.hp = ch.res.hp.current || 0;
      out.maxHp = ch.res.hp.max || 0;
    } else if (it?.hpMax > 0) {
      out.defeated = (it.taken || 0) >= it.hpMax;
    }
    /* The Narrator's note on a player's own token (follow-up to B14b), so the
       Companion can show it on that player's card. Only on a token a player
       has claimed: the board already carries exactly those notes to every
       phone in the room (tokennote.js shareableItems), and every other
       token's note stays on the Narrator's machine. */
    const note = it?.playerUid ? String(it.note ?? '').trim() : '';
    if (note) out.note = note;
    if (look.hidden(c)) out.hidden = true;
    return out;
  });

  return {
    encounter,
    encounterRound: init?.round || 1,
    encounterTurnIndex: order.length ? Math.min(Math.max(0, init?.turn || 0), order.length - 1) : 0,
  };
}

/** The two fields the phone writes, as a pair, or null if they are not there. */
export function roomTurn(data) {
  const turn = Number(data?.encounterTurnIndex);
  const round = Number(data?.encounterRound);
  if (!Number.isInteger(turn) || !Number.isInteger(round)) return null;
  return { turn, round };
}

/**
 * A turn somebody else ended, read back. The companion writes only the index
 * and the round; the list is ours.
 *
 * Compared with what the room said LAST time, never with the table's own
 * order. The narrator pressing Next changes `state.init` up to 450ms before
 * the publish lands, and a snapshot arriving in that gap — a reaction, a
 * player joining — still carries the old index. Compared with local state it
 * would look like the phone had wound the turn back, and undo the Next.
 * Compared with the room's previous value it is plainly nobody's change.
 *
 * Returns null when there is nothing to apply.
 */
export function turnFromRoom(data, last, orderLength) {
  const now = roomTurn(data);
  if (!now || !orderLength) return null;
  if (last && now.turn === last.turn && now.round === last.round) return null;
  return {
    turn: ((now.turn % orderLength) + orderLength) % orderLength,
    round: Math.max(1, now.round),
  };
}
