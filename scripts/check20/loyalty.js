/* Loyalty: the scale, its bands, and a character's own contacts (one-sheet S6).

   Check20's glossary: "A scale from -5 (Hostile) to +5 (Devoted) tracking
   trust with NPCs and factions. Starts at 0 (Neutral). Shifts through
   meaningful actions, gifts, and betrayals."

   The bands are the Companion's, copied exactly rather than reinvented, so a
   number carried from a phone to the laptop means the same on both. Moved
   here from gaslight/scripts/party.js (the party's shared tracks) and
   gaslight/scripts/npcs.js (the character's contacts), which re-export them.

   Two lists on the character (spec S16, rulings of 2026-11-28):
     ch.npcs   contacts: { name, loyalty, notes, kind?, location?, origin?, gained? },
               -5 to +5. `kind` is one of CONTACT_KINDS; none means an NPC.
     ch.party  party members: { id, name, loyalty, notes?, gained?, freeRally? }, 0 to 5.
   Minions are in neither. An older save's contacts read as they are.

   Loyalty with one creature can be gained once per long rest: `ch.rests`
   counts them (longRest() in recovery.js adds 1), and a gain writes that
   number on the entry as `gained`. Losses are never capped.

   Pure: no DOM, no storage. */

import { successCount } from './dice.js';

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

/** What a contact can be. 'npc' is the default and is not written. */
export const CONTACT_KINDS = [
  ['npc', 'NPC'], ['monster', 'Monster'], ['business', 'Business'], ['faction', 'Faction'], ['other', 'Other'],
];
const KIND_KEYS = new Set(CONTACT_KINDS.map(k => k[0]));
export const contactKindLabel = k => (CONTACT_KINDS.find(x => x[0] === k) || CONTACT_KINDS[0])[1];

/** A contact's free-text fields and how long each may be. */
export const CONTACT_FIELDS = { notes: 240, location: 80, origin: 80 };

/** Add a contact; false when the name is empty. */
export function addNpc(ch, name, loyalty = 0, notes = '', kind = 'npc') {
  const n = String(name ?? '').trim().slice(0, 80);
  if (!n) return false;
  (ch.npcs = Array.isArray(ch.npcs) ? ch.npcs : []).push({
    name: n, loyalty: clamp(loyaltyVal(loyalty)), notes: String(notes ?? '').trim().slice(0, 240),
    ...(KIND_KEYS.has(kind) && kind !== 'npc' ? { kind } : {}),
  });
  return true;
}

/** One of a contact's text fields (notes, location, origin). `final` trims. False when there is no such contact or field. */
export function setContactField(ch, i, field, text, final = false) {
  const c = ch.npcs?.[i];
  const max = CONTACT_FIELDS[field];
  if (!c || !max) return false;
  const s = String(text ?? '');
  c[field] = (final ? s.trim() : s).slice(0, max);
  return true;
}

/** A contact's kind. False when there is no such contact. */
export function setContactKind(ch, i, kind) {
  const c = ch.npcs?.[i];
  if (!c) return false;
  if (KIND_KEYS.has(kind) && kind !== 'npc') c.kind = kind; else delete c.kind;
  return true;
}

/** A party member's note. `final` trims. False when there is no such entry. */
export function setPartyNote(ch, i, text, final = false) {
  const e = ch.party?.[i];
  if (!e) return false;
  const s = String(text ?? '');
  e.notes = (final ? s.trim() : s).slice(0, 240);
  return true;
}

/**
 * A step of a party member's or contact's number by hand. A step up while the
 * entry has not gained this rest counts as the rest's gain, so the sheet can
 * show it.
 * @param {'party'|'npcs'} list
 */
export function stepEntry(ch, entry, by, list = 'npcs') {
  if (!entry) return null;
  const k = Math.round(+by || 0);
  const before = loyaltyVal(entry.loyalty);
  const v = list === 'party' ? shiftParty(entry, k) : (entry.loyalty = clamp(before + k));
  if (v > before && canGain(ch, entry)) entry.gained = restOf(ch);
  return v;
}

/**
 * The room's other players a party member could be added from: each with
 * their character and, when the room knows it, the player's name. Those
 * already on the list are left out.
 * @param {{peers?: {uid: string, name: string, player?: string}[]}|null} room
 */
export function roomChoices(ch, room = null) {
  return (room?.peers || [])
    .filter(p => !findPartyMember(ch, { id: p.uid, name: p.name }))
    .map(p => ({ uid: p.uid, name: p.name, player: String(p.player || '') }));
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

/* ---- the loyalty rules (S16) ---- */

/** The lowest an entry can go: 'party' stops at Neutral, anyone else at Hostile. */
export const loyaltyFloor = list => (list === 'party' ? 0 : LOYALTY_MIN);

const restOf = ch => Math.max(0, Math.round(+ch?.rests || 0));

/** May this entry gain loyalty before the next long rest? */
export const canGain = (ch, entry) => !!entry && entry.gained !== restOf(ch);

/** The once-per-rest +1. False when it has gained this rest, or is already at the top. */
export function gainLoyalty(ch, entry) {
  if (!canGain(ch, entry) || loyaltyVal(entry.loyalty) >= LOYALTY_MAX) return false;
  entry.loyalty = loyaltyVal(entry.loyalty) + 1;
  entry.gained = restOf(ch);
  return true;
}

/** A loss: never capped by the rest, never under the list's floor. Returns the new value. */
export function loseLoyalty(entry, n = 1, list = 'npcs') {
  if (!entry) return null;
  entry.loyalty = Math.max(loyaltyFloor(list), loyaltyVal(entry.loyalty) - Math.max(0, Math.round(+n || 0)));
  return entry.loyalty;
}

/** What there is to spend: only loyalty above 0. */
export const loyaltyToSpend = entry => Math.max(0, loyaltyVal(entry?.loyalty));

/** Spend `n`. False, and nothing changes, for less than 1 or more than is held. */
export function spendLoyalty(entry, n) {
  const k = Math.round(+n || 0);
  if (!entry || k < 1 || k > loyaltyToSpend(entry)) return false;
  entry.loyalty = loyaltyVal(entry.loyalty) - k;
  return true;
}

/** Rally: spends 1, or nothing after a scene left the pair In Sync. Returns the cost, or null. */
export function rallyLoyalty(entry) {
  if (!entry) return null;
  if (entry.freeRally) { delete entry.freeRally; return 0; }
  return spendLoyalty(entry, 1) ? 1 : null;
}

/** The party entry for a member, matched by id and then by name, or null. */
export function findPartyMember(ch, { id, name } = {}) {
  const list = Array.isArray(ch?.party) ? ch.party : [];
  const n = String(name ?? '').trim().toLowerCase();
  return (id && list.find(e => e.id === id))
    || (n && list.find(e => (!e.id || !id) && String(e.name).trim().toLowerCase() === n))
    || null;
}

/** The party entry for a member, made at Neutral if there is none. The name is kept, so paper and offline read. */
export function partyMember(ch, { id = '', name = '' } = {}) {
  const n = String(name).trim().slice(0, 80);
  let e = findPartyMember(ch, { id, name: n });
  if (e) {
    if (id && !e.id) e.id = id;
    if (n) e.name = n;
    return e;
  }
  if (!n) return null;
  e = { id: String(id || ''), name: n, loyalty: 0 };
  (ch.party = Array.isArray(ch.party) ? ch.party : []).push(e);
  return e;
}

/**
 * The party rows a sheet shows: the character's own entries, then anyone in
 * the room without one yet (at Neutral, written only once something changes).
 * @param {{peers?: {uid: string, name: string}[]}|null} room  host.room()
 * @returns {{id: string, name: string, loyalty: number, index: number, here: boolean, gained?: number, freeRally?: boolean}[]}
 */
export function partyRows(ch, room = null) {
  const list = Array.isArray(ch?.party) ? ch.party : [];
  const peers = room?.peers || [];
  const matched = new Set();
  for (const p of peers) {
    const e = findPartyMember(ch, { id: p.uid, name: p.name });
    if (e) matched.add(e);
  }
  const rows = list.map((e, index) => ({
    ...e, id: e.id || '', loyalty: Math.max(0, loyaltyVal(e.loyalty)), index, here: matched.has(e),
  }));
  for (const p of peers) {
    if (!findPartyMember(ch, { id: p.uid, name: p.name })) {
      rows.push({ id: p.uid, name: p.name, loyalty: 0, index: -1, here: true });
    }
  }
  return rows;
}

/** Who has what with whom, for the Narrator: each character with any loyalty written. */
export function loyaltyGrid(chars) {
  return (Array.isArray(chars) ? chars : []).map(ch => ({
    who: String(ch?.name || 'Unnamed'),
    party: (Array.isArray(ch?.party) ? ch.party : []).map(e => ({ name: e.name, loyalty: Math.max(0, loyaltyVal(e.loyalty)) })),
    contacts: (Array.isArray(ch?.npcs) ? ch.npcs : []).map(c => ({ name: c.name, loyalty: loyaltyVal(c.loyalty), faction: c.kind === 'faction', kind: c.kind || 'npc' })),
  })).filter(r => r.party.length || r.contacts.length);
}

/** Shift a party member's number by hand, within 0..+5. */
export function shiftParty(entry, by) {
  if (!entry) return null;
  entry.loyalty = Math.max(0, Math.min(LOYALTY_MAX, loyaltyVal(entry.loyalty) + Math.round(+by || 0)));
  return entry.loyalty;
}

/* What the loyalty actions say in the chat. They announce only: nobody's
   device writes another player's sheet. */
export const rallyLine = (who, target, cost, left) =>
  `${who} uses Rally on ${target} (Half-Action, ${cost ? `spent ${cost}` : 'free, In Sync'}, ${left} left). ${target} gains an extra Off-Action this round.`;
export const backLine = (who, target, n, left) =>
  `${who} uses Got Your Back on ${target} (Half-Action, spent ${n}, ${left} left). ${target} adds +${n} to their next check.`;
export const favorLine = (who, target, n, left) =>
  `${who} calls in a favor from ${target} (Downtime, spent ${n}, ${left} left).`;

/**
 * What a rolled loyalty scene posts to the chat. A success (or any result of
 * Clearing the Air) carries `takes`: each named player presses their own on
 * their own device. Nobody's device writes another player's sheet.
 */
export function sceneEntry({ id, tier = 'quick', scene = 'Scene', clearing = false, total = 0, names = [] }) {
  const degrees = successCount(+total || 0);
  const who = names.join(', ');
  const failed = clearing ? 'each loses 1 loyalty with the other.'
    : tier === 'involved' ? 'the other player picks a twist.'
      : tier === 'group' ? "roll on the event's Consequences table." : 'nothing changes.';
  const text = degrees > 0
    ? `Success on ${total}${degrees > 1 ? ` (${degrees} degrees)` : ''}. ${who}: take it on your own sheet.`
    : `Failure on ${total}: ${failed}`;
  return {
    type: 'note', label: `Loyalty Scene: ${scene}`, text, shared: true,
    ...(degrees > 0 || clearing ? { takes: { id, tier, clearing, total: +total || 0, names: [...names] } } : {}),
  };
}

/**
 * One named player takes their side of a scene: loyalty with every other
 * participant, once per scene.
 * @returns {null | {name: string, change: number, inSync: boolean}[]} null when
 *   this is not their sheet, or it has already been taken.
 */
export function takeScene(ch, takes, forName, room = null) {
  const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
  if (!ch || !takes?.id || !same(ch.name, forName) || (ch.scenesTaken || []).includes(takes.id)) return null;
  const out = (takes.names || []).filter(n => !same(n, forName)).map(name => {
    const peer = room?.peers?.find(p => same(p.name, name));
    const e = partyMember(ch, { id: peer?.uid, name });
    const r = sceneResult(ch, e, { total: takes.total, tier: takes.tier, clearing: takes.clearing });
    return { name, change: r.change, inSync: r.inSync };
  });
  ch.scenesTaken = [...(ch.scenesTaken || []), takes.id].slice(-20);
  return out;
}

/** What taking a scene did, for a toast. */
export const takenText = list => list.map(r =>
  `${r.name} ${r.change > 0 ? '+' + r.change : r.change || 'no change'}${r.inSync ? ', In Sync' : ''}`).join(' · ');

export function removePartyMember(ch, i) {
  if (!Array.isArray(ch.party) || !ch.party[i]) return false;
  ch.party.splice(i, 1);
  return true;
}

/**
 * Apply my side of a loyalty scene to one entry. Each player's own sheet
 * applies its own: one shared roll or each their own, the total is the one
 * that counts for this character.
 * @param {object} o  `total` the check's total; `tier` 'quick' | 'involved' | 'group';
 *   `clearing` for Clearing the Air, which loses 1 on a failure; `list` 'party' or 'npcs'
 * @returns {{degrees: number, change: number, inSync: boolean}}
 */
export function sceneResult(ch, entry, { total, tier = 'quick', clearing = false, list = 'party' } = {}) {
  const degrees = successCount(+total || 0);
  const before = loyaltyVal(entry?.loyalty);
  if (degrees > 0) gainLoyalty(ch, entry);
  else if (clearing) loseLoyalty(entry, 1, list);
  const inSync = !!entry && tier === 'involved' && degrees >= 2;
  if (inSync) entry.freeRally = true;
  return { degrees, change: loyaltyVal(entry?.loyalty) - before, inSync };
}

/** Remove a contact. False when there is no such contact. */
export function removeNpc(ch, i) {
  if (!Array.isArray(ch.npcs) || !ch.npcs[i]) return false;
  ch.npcs.splice(i, 1);
  return true;
}
