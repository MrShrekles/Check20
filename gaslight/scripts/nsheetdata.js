/* The Narrator sheet's own data, and the sums its tabs need (S19).

   `state.narrator.sheet = { attacks, pins, events, npcs, notes }`: saved with the
   table, never published (`state.narrator` is the Narrator's own).

     attacks  { id, name, mod, damage, type, range, text }  quick attacks
     events   { id, name, text, roll }   `roll` is a quick attack's id, a dice
                                         string, or ''
     pins     { kind: 'attack' | 'event', id }, in the Narrator's order
     notes    one block of text

   No DOM, so the tests load it. Ids are counted inside each list, not taken
   from the table's counter, which does not look in here. */

import { woundsMax } from '../../scripts/check20/character.js';
import { presenceVitals } from '../../scripts/check20/narratorset.js';
import { tokenWounds } from './cardtop.js';

export const NSHEET_TABS = [
  ['encounter', 'Encounter'], ['rolls', 'Rolls'], ['party', 'Party'], ['prep', 'Prep'], ['rules', 'Rules'],
];

/* `npcs` is the ids of table characters the Narrator keeps as NPCs, not as
   party (the Party tab's NPCs group). */

/* What a new table starts with, the user's blank Roll20 narrator sheet: all
   three can be edited or deleted. */
export const STARTERS = [
  { id: 'qa1', name: 'Strike', mod: 0, damage: '1d8', type: 'Slashing', range: 'Melee', text: '' },
  { id: 'qa2', name: 'Shot', mod: 0, damage: '1d6', type: 'Piercing', range: 'Medium', text: '' },
  { id: 'qa3', name: 'Hazard', mod: 0, damage: '1d6', type: 'Impact', range: '', text: 'A trap or an event: its check, then its damage.' },
];

export const emptySheet = () => ({ attacks: STARTERS.map(a => ({ ...a })), pins: [], events: [], npcs: [], notes: '' });

/**
 * The sheet on `narrator`, made when the table has none. A sheet that is
 * there keeps what it has: three starters a Narrator deleted stay deleted.
 */
export function sheetOf(narrator) {
  const s = narrator.sheet;
  if (!s || typeof s !== 'object') return (narrator.sheet = emptySheet());
  for (const k of ['attacks', 'pins', 'events', 'npcs']) if (!Array.isArray(s[k])) s[k] = [];
  if (typeof s.notes !== 'string') s.notes = '';
  return s;
}

/* ---- the lists ---- */

const LISTS = { attack: 'attacks', event: 'events' };
const PREFIX = { attack: 'qa', event: 'ev' };

function nextId(list, prefix) {
  const top = list.reduce((n, x) => Math.max(n, +String(x?.id || '').slice(prefix.length) || 0), 0);
  return prefix + (top + 1);
}

/* What each field may hold. Anything not named here is not stored. */
const clean = {
  attack: {
    name: v => String(v ?? '').slice(0, 60),
    mod: v => Math.max(-99, Math.min(99, Math.round(+v || 0))),
    damage: v => String(v ?? '').trim().slice(0, 40),
    type: v => String(v ?? '').slice(0, 30),
    range: v => String(v ?? '').slice(0, 30),
    text: v => String(v ?? '').slice(0, 600),
  },
  event: {
    name: v => String(v ?? '').slice(0, 60),
    text: v => String(v ?? '').slice(0, 2000),
    roll: v => String(v ?? '').trim().slice(0, 40),
  },
};

export const entryOf = (sheet, kind, id) => sheet[LISTS[kind]]?.find(x => x.id === id) || null;

/** Change the named fields of one entry. Returns it, or null. */
export function editEntry(sheet, kind, id, patch) {
  const e = entryOf(sheet, kind, id);
  if (!e) return null;
  for (const [k, v] of Object.entries(patch || {})) if (clean[kind][k]) e[k] = clean[kind][k](v);
  return e;
}

/** Add an entry at the foot of its list. */
export function addEntry(sheet, kind, seed = {}) {
  const list = sheet[LISTS[kind]];
  const blank = kind === 'attack'
    ? { name: 'New attack', mod: 0, damage: '1d6', type: '', range: 'Melee', text: '' }
    : { name: 'New event', text: '', roll: '' };
  const e = { id: nextId(list, PREFIX[kind]) };
  list.push(e);
  for (const [k, v] of Object.entries({ ...blank, ...seed })) if (clean[kind][k]) e[k] = clean[kind][k](v);
  return e;
}

/** Take an entry out, with its pin, and off any event that rolled it. */
export function removeEntry(sheet, kind, id) {
  const list = sheet[LISTS[kind]];
  const i = list.findIndex(x => x.id === id);
  if (i < 0) return false;
  list.splice(i, 1);
  sheet.pins = sheet.pins.filter(p => !(p.kind === kind && p.id === id));
  if (kind === 'attack') for (const ev of sheet.events) if (ev.roll === id) ev.roll = '';
  return true;
}

function shift(list, i, by) {
  const j = i + Math.sign(by);
  if (i < 0 || j < 0 || j >= list.length || i === j) return false;
  [list[i], list[j]] = [list[j], list[i]];
  return true;
}

/** One place up (-1) or down (+1) its list. */
export const moveEntry = (sheet, kind, id, by) =>
  shift(sheet[LISTS[kind]], sheet[LISTS[kind]].findIndex(x => x.id === id), by);

/* ---- pins ---- */

export const pinAt = (sheet, kind, id) => sheet.pins.findIndex(p => p.kind === kind && p.id === id);

/** Pin or unpin. True when it is pinned after. */
export function togglePin(sheet, kind, id) {
  const i = pinAt(sheet, kind, id);
  if (i >= 0) { sheet.pins.splice(i, 1); return false; }
  if (!entryOf(sheet, kind, id)) return false;
  sheet.pins.push({ kind, id });
  return true;
}

export const movePin = (sheet, kind, id, by) => shift(sheet.pins, pinAt(sheet, kind, id), by);

/** The pins with what each points at, in order; a pin on nothing is left out. */
export const pinned = sheet => sheet.pins
  .map(p => ({ ...p, entry: entryOf(sheet, p.kind, p.id) }))
  .filter(p => p.entry);

/* ---- rolls ---- */

/** A quick attack as the roll tray takes it: a monster attack's shape. */
export const attackRoll = a => ({
  charName: 'Narrator',
  label: a.name || 'Attack',
  mod: +a.mod || 0,
  attack: true,
  damage: { formula: a.damage || '', type: a.type || '' },
  note: a.text || '',
});

/** What an event's Roll button does: { attack }, { dice }, or null for none. */
export function eventRoll(sheet, ev) {
  const r = String(ev?.roll || '').trim();
  if (!r) return null;
  const attack = entryOf(sheet, 'attack', r);
  return attack ? { attack } : { dice: r };
}

/**
 * One tray, many cards: what the Narrator chose for the first roll (`asked`
 * went in, `answered` came out) put onto another's own roll. The bonus they
 * added is added, the Advantage is shared, and damage they retyped replaces
 * each one's; damage left alone stays each one's own.
 */
export function spreadRoll(asked, answered, own) {
  const retyped = (answered.damage?.formula || '') !== (asked.damage?.formula || '')
    || (answered.damage?.type || '') !== (asked.damage?.type || '');
  return {
    ...own,
    mod: (+own.mod || 0) + ((+answered.mod || 0) - (+asked.mod || 0)),
    rollType: answered.rollType || 'flat',
    damage: retyped ? answered.damage : own.damage,
  };
}

/* ---- the encounter ---- */

/** A monster or stat-block token with no wounds left. One with no most has no "down". */
export const isDown = it => !!it?.hpMax && (+it.taken || 0) >= it.hpMax;

/* "Crate 2" is one of the Crates. */
const baseName = name => String(name || '').trim().replace(/\s+\d+$/, '') || 'Token';

/**
 * The scene's monsters and stat-block tokens, grouped by kind: a book monster
 * by its book name, a stat block by its token's name less the number. The
 * party's minions are not here (they are in the Party tab).
 *
 * `orderIds` is the turn order's token ids: while a fight runs, groups and
 * their members follow it; those not in it come after, by name.
 * @returns {{ key: string, label: string, members: object[] }[]}
 */
export function encounterGroups(items, orderIds = []) {
  const turn = new Map(orderIds.map((id, i) => [id, i]));
  const at = it => (turn.has(it.id) ? turn.get(it.id) : Infinity);
  const byName = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });
  const inOrder = (a, b) => (at(a) === at(b) ? byName(a.name, b.name) : at(a) - at(b));
  const groups = new Map();
  for (const it of items || []) {
    if (it?.kind !== 'token' || it.minionOf || it.charId || it.playerUid || !(it.monster || it.stat)) continue;
    const label = it.monster || baseName(it.name);
    const key = (it.monster ? 'm:' : 's:') + label;
    if (!groups.has(key)) groups.set(key, { key, label, members: [] });
    groups.get(key).members.push(it);
  }
  const out = [...groups.values()];
  for (const g of out) g.members.sort(inOrder);
  const first = g => Math.min(...g.members.map(at));
  return out.sort((a, b) => (first(a) === first(b) ? byName(a.label, b.label) : first(a) - first(b)));
}

/* ---- the party ---- */

/**
 * Who the party is right now: the room's players first, as their app last
 * said, then the table's finished characters that nobody in the room is
 * running (matched by name).
 * @param {object[]} chars    state.chars
 * @param {{uid: string, name: string}[]} present  inTheRoom()
 */
export function partyStatus(chars, present = [], npcIds = []) {
  const here = (present || []).map(p => {
    const v = presenceVitals(p);
    return {
      uid: p.uid, name: p.name || 'Player',
      armor: v ? v.armor : null, wounds: v ? `${v.woundsCur}/${v.woundsMax}` : '',
      conditions: v?.conditions || [],
    };
  });
  const names = new Set(here.map(r => r.name.toLowerCase()));
  const mine = (chars || [])
    .filter(c => !c.draft && !names.has(String(c.name || '').toLowerCase()) && !(npcIds || []).includes(c.id))
    .map(c => ({ charId: c.id, name: c.name || 'Unnamed', ...charVitals(c) }));
  return [...here, ...mine];
}

/* A table character's Armor, Wounds and conditions, as the party rows show them. */
function charVitals(c) {
  const max = woundsMax(c);
  return {
    armor: c.res?.armor?.current ?? 0, wounds: `${c.res?.hp?.current ?? max}/${max}`,
    conditions: c.conditions || [],
  };
}

/* ---- the NPCs ---- */

/** Mark a table character as an NPC (or back to the party). True when they are an NPC after. */
export function setNpc(sheet, charId, on) {
  sheet.npcs = (sheet.npcs || []).filter(x => x !== charId);
  if (on && charId) sheet.npcs.push(charId);
  return !!on && !!charId;
}

export const isNpcChar = (sheet, charId) => (sheet?.npcs || []).includes(charId);

/** The marked characters that have a token on this scene: only these leave the
    Party list, so one with no token here is never lost from view. */
export const npcCharsHere = (sheet, items) => (sheet?.npcs || [])
  .filter(cid => (items || []).some(it => it?.kind === 'token' && it.charId === cid));

/**
 * The scene's tokens that carry a sheet or a stat block and are not a player's:
 * a table character the Narrator marked as an NPC, a stat-block token, a
 * party minion. A plain book monster (no stat block) is the Encounter tab's.
 * A row: { itemId, charId?, name, tag, armor, wounds, conditions }.
 * @param {object[]} items  state.items, this scene's
 * @param {object[]} chars  state.chars
 * @param {string[]} npcIds the sheet's `npcs`
 */
export function npcStatus(items, chars, npcIds = []) {
  const rows = [];
  for (const it of items || []) {
    if (it?.kind !== 'token' || it.playerUid) continue;
    if (it.charId) {
      const c = (chars || []).find(x => x.id === it.charId);
      if (!c || c.draft || !(npcIds || []).includes(c.id)) continue;
      rows.push({ itemId: it.id, charId: c.id, name: c.name || it.name || 'Unnamed', tag: 'character', ...charVitals(c) });
    } else if (it.stat) {
      rows.push({
        itemId: it.id, name: it.name || 'Token', tag: it.minionOf ? 'minion' : 'stat block',
        armor: Math.max(0, Math.round(+it.armor || 0)), wounds: tokenWounds(it).wounds,
        conditions: (Array.isArray(it.conditions) ? it.conditions : []).filter(c => typeof c === 'string'),
      });
    }
  }
  return rows.sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true }));
}

/* ---- the people ---- */

/** A journal entry that is a person: kept from the NPC generator, which marks
    it, or written the way it writes one (an entry kept before the mark). */
export const isPerson = j => j?.person === true
  || (/^To the party: /m.test(j?.body || '') && /^Wants: /m.test(j?.body || ''));

export const people = journal => (journal || []).filter(isPerson);
