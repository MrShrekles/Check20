/* What the party owns between them. No DOM, so the tests can reach the rules.

   The Party tab used to be a roster and nothing else: a row per character with
   wounds and conditions. Everything a party holds jointly had nowhere to live,
   so it lived in somebody's head or in a notebook beside the laptop — the loot
   they have not split, the gold, who owes them a favour, the thing following
   them around, and what the table agreed last week.

   Five things, and each is here because it belongs to the group rather than to
   a sheet:

     - **Loot.** Gold and a pile of items nobody has claimed yet. A haul comes
       out of the generator as a heap, and splitting it is a conversation; it
       has to be able to sit somewhere during that conversation.
     - **Loyalty.** Check20 tracks trust on a scale from -5 Hostile to +5
       Devoted. A faction's opinion of the party is the party's, not one
       character's, even though the companion also tracks a private list per
       character.
     - **Progression.** XP is per character, and deliberately stays that way -
       see below.
     - **Minions.** A stat block the party owns and can put on the map.
     - **Notes.** What the table agreed, where anyone can read it.

   Party data rides to the room with the board, so a player sees the loot, the
   loyalty, the minions and the notes. **Nothing here is private.** The journal
   is where a narrator keeps what the table may not read; writing a secret into
   a panel called Party would be putting it on everyone's screen. */

import { state, id } from './state.js';
import { makeStat, statPL, statCheck, setStatPL, setStatCheck } from './tokenstats.js';
import { woundsFromPL } from '../../scripts/check20/rules.js';

const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const str = v => String(v ?? '').trim();

/* ---- the whole of it ----

   One definition, in one place. `state.js` starts `party` as null rather than
   repeating this literal, because the last time a shape was written out twice
   — `makeScene()` and a hand-listed field list — the two drifted apart and
   every reload dropped the battlemap. */

export function makeParty() {
  return {
    gold: 0,
    loot: [],
    loyalty: [],
    minions: [],
    notes: '',
  };
}

/**
 * The party, made if the table has none.
 *
 * A table saved before this existed has no `party` at all, and one saved
 * mid-way through may be missing a list, so every field is checked rather
 * than assumed. That is cheaper than a migration and it cannot be forgotten.
 */
export function theParty(st = state) {
  const p = st.party ||= makeParty();
  p.gold = Math.max(0, Math.round(num(p.gold)));
  p.loot ||= [];
  p.loyalty ||= [];
  p.minions ||= [];
  if (typeof p.notes !== 'string') p.notes = '';
  for (const list of [p.loot, p.loyalty, p.minions]) freshenIds(list);
  return p;
}

/**
 * Make sure nothing in a list shares an id with anything else in it.
 *
 * This repairs a real bug rather than guarding against a theoretical one. Ids
 * come from `state.js`'s counter, and that counter is rebuilt on load from the
 * ids already in use — but the scan only looked at layers, items and scenes.
 * The party was not in it. So a table reloaded with three minions restarted the
 * counter below their ids, and the next minion added was handed an id one of
 * them already had.
 *
 * Everything then looks up a minion with `find(x => x.id === id)`, which
 * returns the FIRST match. Pressing Open on the third minion opened the
 * second. The symptom was a button that opened the wrong creature, which gives
 * no hint at all that the cause is an id.
 *
 * `partyIds` below is the other half: the counter knows about the party now.
 * This is for the tables that were saved while it did not.
 */
export function freshenIds(list) {
  if (!Array.isArray(list)) return list;
  const seen = new Set();
  for (const entry of list) {
    if (!entry) continue;
    if (!entry.id || seen.has(entry.id)) entry.id = id();
    seen.add(entry.id);
  }
  return list;
}

/** Every id the party is holding, so the counter can start above them. */
export function partyIds(party) {
  const p = party || {};
  return [p.loot, p.loyalty, p.minions]
    .filter(Array.isArray)
    .flatMap(list => list.map(x => x?.id).filter(Boolean));
}

/* ---- loyalty ----

   Check20's glossary: "A scale from -5 (Hostile) to +5 (Devoted) tracking
   trust with NPCs and factions. Starts at 0 (Neutral). Shifts through
   meaningful actions, gifts, and betrayals."

   The bands below are the companion app's, copied exactly rather than
   reinvented. A number carried from a phone to the laptop has to mean the same
   thing on both, and a second opinion about where Wary ends would make the two
   screens disagree about the same creature. */

export const LOYALTY_MIN = -5;
export const LOYALTY_MAX = 5;

/** A stored value, which may be one of the old names rather than a number. */
export function loyaltyVal(raw) {
  if (typeof raw === 'number') return clamp(Math.round(raw), LOYALTY_MIN, LOYALTY_MAX);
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

/** The band as a class name, so the colour is the companion's too. */
export const loyaltyBand = n => 'loy-' + loyaltyLabel(n).toLowerCase();

export function makeContact(seed = {}) {
  return {
    id: seed.id || id(),
    name: str(seed.name) || 'Someone',
    value: loyaltyVal(seed.value ?? seed.loyalty),
    note: str(seed.note ?? seed.notes),
  };
}

/** Shift one track, clamped. Returns the new value. */
export function shiftLoyalty(contact, by) {
  contact.value = clamp(loyaltyVal(contact.value) + Math.round(num(by)), LOYALTY_MIN, LOYALTY_MAX);
  return contact.value;
}

/* ---- loot ----

   Gold and items, held jointly until somebody claims them. The item shape is
   the companion's party inventory — name, desc, amount — so a list typed on a
   phone and a list banked from the generator are the same list. */

export function makeLootItem(seed = {}) {
  return {
    id: seed.id || id(),
    name: str(seed.name) || 'Something',
    desc: str(seed.desc),
    amount: Math.max(1, Math.round(num(seed.amount, 1))),
  };
}

/**
 * Bank a generated haul: gold added, items stacked by name.
 *
 * Stacking matters because a haul is rolled repeatedly. Three Canned Foods
 * from three hauls are one line reading 3, not three lines reading 1, and a
 * party list that grows a duplicate row every roll stops being readable by
 * the second fight.
 */
export function bankHaul(party, haul) {
  const p = party;
  p.gold = Math.max(0, Math.round(num(p.gold) + num(haul?.gold)));
  for (const raw of haul?.loot || []) {
    const entry = makeLootItem(raw);
    const same = p.loot.find(x => x.name.toLowerCase() === entry.name.toLowerCase()
      && x.desc === entry.desc);
    if (same) same.amount += entry.amount;
    else p.loot.push(entry);
  }
  return p;
}

/** What the pile is worth on paper: gold, plus how many things are in it. */
export const lootCount = party => (party?.loot || []).reduce((n, x) => n + Math.max(1, num(x.amount, 1)), 0);

/* ---- minions ----

   A minion is a stat block the party owns, so it IS a stat block: the same
   `tokenstats` block a custom token carries, which means Physical and Mental
   are two halves of PL here too and placing one on the map is a copy rather
   than a conversion.

   **Wounds are PL squared.** That is the companion's rule, shown live as it
   builds one ("HP: 9 (PL² = 3×3)"), so a PL 3 minion has 9 and a PL 5 has 25.
   It is derived rather than stored: a minion raised to PL 4 should not keep
   the 9 wounds it had at PL 3 because somebody forgot to retype it. */

// The shared rule (scripts/check20/rules.js); the narrator page's monsters use it too.
export const minionWounds = woundsFromPL;

/* The party's creatures as the phone's Cast list reads them.

   `rooms/{CODE}.characters` is the companion's list of who else is about —
   narrator.html wrote it from its own NPCs, minions and companions, and under
   Gaslight it was empty. The party's minions are this table's answer to it.
   A minion out on the map reports how that body is doing; one still on the
   list is whole. Loyalty tracks stay off it: half of them are factions, and a
   guild is not somebody standing in the room. */
export function castOf(party, items = []) {
  return (party?.minions || []).map(m => {
    const whole = minionWounds(statPL(m.stat));
    const tok = items.find(it => it.kind === 'token' && it.minionOf === m.id);
    const maxHp = tok?.hpMax > 0 ? tok.hpMax : whole;
    const hp = tok?.hpMax > 0 ? Math.max(0, tok.hpMax - (tok.taken || 0)) : whole;
    return { id: m.id, name: m.name, role: 'minion', hp, maxHp, conditions: [...(tok?.conditions || [])] };
  });
}

/* What a minion looks like once it is on the map.

   On the minion rather than only on the token it becomes, because a party
   running four creatures needs to tell them apart before they are placed and
   again every time one is placed afresh. Setting the colour on the token after
   every summon is the sort of thing nobody does twice. */
const DEFAULT_MINION_COLOR = '#8a6f4a';

export function makeMinion(seed = {}) {
  const stat = makeStat(seed.stat || { pl: seed.pl, physical: seed.physical });
  return {
    id: seed.id || id(),
    name: str(seed.name) || 'Minion',
    color: str(seed.color) || DEFAULT_MINION_COLOR,
    /* A mark, or nothing. Nothing means the token falls back to its initials,
       which is what a token with no glyph has always done. */
    glyph: str(seed.glyph),
    size: Math.max(1, Math.min(6, Math.round(num(seed.size, 1)))),
    /* Where it came from — "Nature", "Arcane", a patron's name. Free text,
       the way the companion asks for it, because the list of things that can
       follow a party around is not a list. */
    origin: str(seed.origin),
    note: str(seed.note),
    stat,
  };
}

export const minionPL = m => statPL(m?.stat);
export const minionCheck = (m, key) => statCheck(m?.stat, key);

/** Move a minion's power level, which moves its wounds with it. */
export function setMinionPL(m, pl) {
  setStatPL(m.stat, pl);
  return m;
}

/** Spend from one half of a minion's budget into the other. */
export function setMinionCheck(m, key, value) {
  setStatCheck(m.stat, key, value);
  return m;
}

/**
 * A token for a minion, as the fields a token needs.
 *
 * The block is COPIED, for the reason borrowing from the monster book is a
 * copy: once it is on the map it is a thing in the fight, and wounding it must
 * not edit the recipe the party keeps. Two of the same minion on the map are
 * two creatures.
 */
export function minionToken(m) {
  const pl = minionPL(m);
  const tok = {
    kind: 'token',
    name: m.name || 'Minion',
    color: str(m.color) || DEFAULT_MINION_COLOR,
    size: Math.max(1, Math.min(6, Math.round(num(m.size, 1)))),
    stat: makeStat(m.stat),
    hpMax: minionWounds(pl),
    taken: 0,
  };
  // An empty mark is left OFF the token, so it falls back to the initials
  // rather than drawing an empty string over itself.
  if (str(m.glyph)) tok.glyph = str(m.glyph);
  return tok;
}

/* ---- progression ----

   There is no party XP pool, and that is on purpose.

   XP is per character: `ch.progression.xp`, and `progression.js` owns both the
   price of a step and how much of it is still unspent. A second number on the
   party would be a second truth about the same thing, and the first question
   anyone asked of it — "has Vex spent hers?" — could only be answered by the
   sheets. So the panel awards to everyone at once and then reports what each
   of them is sitting on. The award is the group action; the total never was. */

/**
 * Award XP to every character given, and say what was awarded.
 *
 * Drafts are skipped: a character still being built has no sheet to put it on,
 * and silently handing XP to a half-made one means it turns up as a surprise
 * later. The caller is told the count so it can say who got it.
 */
export function awardXP(chars, amount) {
  const n = Math.round(num(amount));
  if (!n) return { amount: 0, given: [] };
  const given = [];
  for (const ch of chars || []) {
    if (!ch || ch.draft) continue;
    ch.progression ||= {};
    ch.progression.xp = Math.max(0, Math.round(num(ch.progression.xp) + n));
    given.push(ch);
  }
  return { amount: n, given };
}

/* ---- resting the party ----

   Long Rest and Reset Day for everyone at once, the way XP is awarded. The
   rest itself is recovery.js's, one character at a time, handed in rather than
   imported: recovery.js reaches the chat and the toasts, and this file stays
   loadable by the tests.

   A character who has already had their long rest today is not rested again;
   they are reported, so the narrator can see who and press Reset Day if the
   day really has turned. Drafts are skipped for the same reason XP skips them. */

/**
 * @param {object[]} chars
 * @param {(ch: object) => any} act   per character; null means "could not"
 * @returns {{done: object[], skipped: object[]}}
 */
export function restParty(chars, act) {
  const done = [], skipped = [];
  for (const ch of chars || []) {
    if (!ch || ch.draft) continue;
    (act(ch) === null ? skipped : done).push(ch);
  }
  return { done, skipped };
}
