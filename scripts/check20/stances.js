/* Stances (Batch 11): the pure rules, shared by the table and the Companion.

   The rule, as the Narrator gave it: taking a stance is a Half-Action; one
   stance at a time by default; it lasts until the start of your next turn.
   The cap is a number on the character (default 1) that can be overridden.

   ── The data ─────────────────────────────────────────────────────────────

   On the character, beside `conditions`:

     stances    [{ name: 'Guard Stance', at: '3:1' }]   held, in the order taken
     stanceCap  2                                        absent means 1

   `at` is the turn it was taken in, `${round}:${turn}` from the order (the
   same two numbers on the table, `state.init`, and on the phone, the room's
   encounterRound and encounterTurnIndex), or '' outside a fight. A stance is
   dropped when its holder's turn starts, which is read as: it is now this
   holder's turn, and the stance was taken in some other turn. So the drop can
   run on every redraw and on every device without ever taking away a stance
   taken in the turn that is running, and two apps dropping the same stance
   agree.

   The phone keeps a character's own fields in `char` (shape.js), so both
   fields are read and written there when it is present, as `hands` is.

   ── Over the cap ─────────────────────────────────────────────────────────

   Never refused, like a weapon swap: the stance is taken, and the line that
   announces it counts what is held against the cap and says it is over.

   Pure: no DOM, no storage, no imports. */

/** The three every character has (the Half-Action list in chat-cards.js and the glossary's Stance entry). */
export const BASE_STANCES = ['Advantage Stance', 'Disadvantage Stance', 'Guard Stance'];

export const STANCE_CAP_DEFAULT = 1;
export const STANCE_CAP_MAX = 9;

const holderOf = ch => (ch?.char && typeof ch.char === 'object' ? ch.char : ch);
const clean = name => String(name ?? '').trim().slice(0, 60);

/** The turn key: `${round}:${turn}`, or '' when there is no fight. */
export function turnKey(round, turn, fighting = true) {
  if (!fighting) return '';
  const r = Math.max(1, Math.floor(Number(round) || 1));
  const t = Math.max(0, Math.floor(Number(turn) || 0));
  return `${r}:${t}`;
}

/** The stances held, in the order taken, bad entries left out. */
export function stancesOf(ch) {
  const list = holderOf(ch)?.stances;
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const s of list) {
    const name = clean(typeof s === 'string' ? s : s?.name);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, at: typeof s === 'object' && s?.at ? String(s.at) : '' });
  }
  return out;
}

/** Just the names. */
export const stanceNames = ch => stancesOf(ch).map(s => s.name);

export const hasStance = (ch, name) => stanceNames(ch).includes(clean(name));

/** How many stances the character may hold at once: 1 unless overridden (1 to 9). */
export function stanceCap(ch) {
  const v = Math.floor(Number(holderOf(ch)?.stanceCap));
  return Number.isFinite(v) && v >= 1 ? Math.min(STANCE_CAP_MAX, v) : STANCE_CAP_DEFAULT;
}

/** Set the cap. 1 is the default and is not stored. Returns the cap now. */
export function setStanceCap(ch, n) {
  const h = holderOf(ch);
  if (!h) return STANCE_CAP_DEFAULT;
  const r = Math.round(Number(n));
  const v = Number.isFinite(r) ? Math.min(STANCE_CAP_MAX, Math.max(1, r)) : STANCE_CAP_DEFAULT;
  if (v === STANCE_CAP_DEFAULT) delete h.stanceCap; else h.stanceCap = v;
  return v;
}

function store(ch, list) {
  const h = holderOf(ch);
  if (!h) return;
  if (list.length) h.stances = list; else delete h.stances;
}

/** The count line's tail: "2 held, over the cap of 1". */
const overText = (count, cap) => `${count} held, over the cap of ${cap}`;

/**
 * Take a stance. Never refused: over the cap it is taken all the same, and
 * the line says so. Taking one already held renews it for this turn.
 * @param {object} ch
 * @param {string} name
 * @param {{ who?: string, at?: string }} [opts]  `at` is turnKey() now
 * @returns {{ ok: boolean, renewed: boolean, count: number, cap: number, over: number, line: string }}
 */
export function takeStance(ch, name, { who = '', at = '' } = {}) {
  const n = clean(name);
  const cap = stanceCap(ch);
  if (!n || !holderOf(ch)) return { ok: false, renewed: false, count: stancesOf(ch).length, cap, over: 0, line: '' };
  const list = stancesOf(ch);
  const was = list.find(s => s.name === n);
  if (was) was.at = String(at || '');
  else list.push({ name: n, at: String(at || '') });
  store(ch, list);
  const count = list.length;
  const over = Math.max(0, count - cap);
  const person = who || 'Someone';
  const line = `${person} ${was ? 'renews' : 'takes'} ${n} (Half-Action)${over ? `: ${overText(count, cap)}` : ''}`;
  return { ok: true, renewed: !!was, count, cap, over, line };
}

/** Leave a stance. Returns whether one went, and a line. */
export function dropStance(ch, name, { who = '' } = {}) {
  const n = clean(name);
  const list = stancesOf(ch);
  const i = list.findIndex(s => s.name === n);
  if (i < 0) return { ok: false, line: '' };
  list.splice(i, 1);
  store(ch, list);
  return { ok: true, line: `${who || 'Someone'} leaves ${n}` };
}

/** Take it if it is not held, leave it if it is. */
export function toggleStance(ch, name, opts = {}) {
  if (hasStance(ch, name)) return { taken: false, ...dropStance(ch, name, opts) };
  return { taken: true, ...takeStance(ch, name, opts) };
}

/**
 * The start of this holder's turn: drop every stance not taken in the turn
 * `at` names. Call it whenever the turn running is the holder's; it does
 * nothing the second time. With no fight (`at` ''), nothing is dropped.
 * @returns {{ dropped: string[], line: string }}
 */
export function dropStancesAtTurnStart(ch, at, { who = '' } = {}) {
  const now = String(at || '');
  if (!now) return { dropped: [], line: '' };
  const list = stancesOf(ch);
  const keep = list.filter(s => s.at === now);
  const dropped = list.filter(s => s.at !== now).map(s => s.name);
  if (!dropped.length) return { dropped, line: '' };
  store(ch, keep);
  return { dropped, line: `${who || 'Someone'}'s ${andList(dropped)} ${dropped.length > 1 ? 'end' : 'ends'} as the turn starts` };
}

/**
 * What an app calls when it reads the order: `at` is turnKey() now ('' with
 * no fight), `mine` whether the turn running is this holder's. In a fight, a
 * holder's own turn drops what was taken before it. With no fight, a stance
 * taken in a fight is dropped (the fight it lasted through is over); one
 * taken outside a fight stays until the next turn start.
 * @returns {{ dropped: string[], line: string }}
 */
export function settleStances(ch, at, { mine = false, who = '' } = {}) {
  const now = String(at || '');
  if (now) return mine ? dropStancesAtTurnStart(ch, now, { who }) : { dropped: [], line: '' };
  const list = stancesOf(ch);
  const dropped = list.filter(s => s.at).map(s => s.name);
  if (!dropped.length) return { dropped, line: '' };
  store(ch, list.filter(s => !s.at));
  return { dropped, line: `${who || 'Someone'}'s ${andList(dropped)} ${dropped.length > 1 ? 'end' : 'ends'} with the fight` };
}

/** Clear every stance (by hand). Returns the names that went. */
export function clearStances(ch) {
  const names = stanceNames(ch);
  if (names.length) store(ch, []);
  return names;
}

/**
 * The stances to offer: the action list's own stance rows (REF_ACTIONS, as
 * actionRows gives them), else the three every character has; then any held
 * that are not on it (a class stance typed in), so it can be left.
 * @param {{ name: string, desc?: string }[]} [rows]
 * @param {object} [ch]
 * @returns {{ name: string, desc: string }[]}
 */
export function stanceOptions(rows, ch) {
  const fromRows = (Array.isArray(rows) ? rows : [])
    .filter(r => r?.name && /\bstance$/i.test(String(r.name).trim()))
    .map(r => ({ name: clean(r.name), desc: String(r.desc || '') }));
  const base = fromRows.length ? fromRows : BASE_STANCES.map(name => ({ name, desc: '' }));
  const have = new Set(base.map(o => o.name));
  return [...base, ...stanceNames(ch).filter(n => !have.has(n)).map(name => ({ name, desc: '' }))];
}

/**
 * The pip: what the chip, the quick bar and the sheet show. Null when none
 * is held. `text` is short ("Guard", or "2 stances"); `title` names them all.
 */
export function stancePip(ch) {
  const names = stanceNames(ch);
  if (!names.length) return null;
  const cap = stanceCap(ch);
  const over = Math.max(0, names.length - cap);
  const short = n => n.replace(/\s*stance$/i, '') || n;
  return {
    names, count: names.length, cap, over,
    text: names.length === 1 ? short(names[0]) : `${names.length} stances`,
    title: `${andList(names)}${over ? ` (${overText(names.length, cap)})` : ''}`,
  };
}

function andList(xs) {
  return xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}
