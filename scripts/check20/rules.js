/* Check20's character rules, on plain numbers.

   Nothing here knows what a character looks like. The table keeps checks as
   a map ({ agi: { mod, bonus } }) and the phone as two arrays of
   { key, mod, bonus }; until G0.3 settles one shape, both of them can still
   hand these functions the same numbers and get the same answers back.
   character.js, next door, is the same rules read off the table's shape.

   Moved out of gaslight/scripts/character.js in G0.2. Each rule here used to
   be written twice, once per app, and the two had started to disagree. */

/* The ten checks, in sheet order. Short keys match vocab.json and both apps. */
export const CHECKS = {
  physical: [
    { key: 'agi', label: 'Agility' },
    { key: 'cra', label: 'Crafting' },
    { key: 'ste', label: 'Stealth' },
    { key: 'str', label: 'Strength' },
    { key: 'sur', label: 'Survival' },
  ],
  mental: [
    { key: 'inf', label: 'Influence' },
    { key: 'int', label: 'Intellect' },
    { key: 'lck', label: 'Luck' },
    { key: 'obs', label: 'Observation' },
    { key: 'spi', label: 'Spirit' },
  ],
};

export const ALL_CHECKS = [...CHECKS.physical, ...CHECKS.mental];
export const CHECK_KEYS = ALL_CHECKS.map(c => c.key);

const LABEL_BY_KEY = Object.fromEntries(ALL_CHECKS.map(c => [c.key, c.label]));
const KEY_BY_LABEL = Object.fromEntries(ALL_CHECKS.map(c => [c.label.toLowerCase(), c.key]));

export const checkLabel = key => LABEL_BY_KEY[key] || key;
export const checkKey = label => KEY_BY_LABEL[String(label).toLowerCase()] || null;

/* ---- checks ----

   No check goes above 15, however it got there: the glossary's Progression
   entry says "+1 to any check (max 15)". Gaslight applied the cap and the
   phone did not, which is D12. */

export const CHECK_CAP = 15;

/** A check's total, capped. Pass every part that goes into it. */
export const capCheck = n => Math.min(CHECK_CAP, Number(n) || 0);

/* ---- derived values ---- */

/** Wounds = Agility + Strength + Survival + any bonus (a Tank's +10). Floored at
    1, as the glossary says, so a wound bar always has a denominator. */
export const woundsFrom = (o = {}) =>
  Math.max(WOUNDS_MIN, WOUNDS_CHECKS.reduce((n, k) => n + (o?.[k] || 0), 0) + (o?.bonus || 0));

/** The checks Wounds adds up, and the floor. The paper sheet prints its formula from these. */
export const WOUNDS_CHECKS = ['agi', 'str', 'sur'];
export const WOUNDS_MIN = 1;

/** Every 2 Spirit grants 1 Mana. */
export const MANA_PER_SPIRIT = { points: 2, mana: 1 };
export const manaFromSpirit = spirit => Math.floor((Number(spirit) || 0) / MANA_PER_SPIRIT.points) * MANA_PER_SPIRIT.mana;

/* Feet, both of them: 30 to start, 5 more for every 2 points of the check. */
export const BASE_FEET = 30;
/** Every `points` of the check add `feet` more. */
export const FEET_PER = { points: 2, feet: 5 };

/** Bulk limit: this plus the Strength check (at least this), plus what bags add. */
export const BULK_BASE = 1;
export const bulkBaseFrom = str => Math.max(BULK_BASE, BULK_BASE + (Number(str) || 0));

/** Movement: 30 ft + 5 per 2 Agility, plus whatever else moves it. */
export const movementFrom = (agi, extra = 0) => BASE_FEET + Math.floor((agi || 0) / FEET_PER.points) * FEET_PER.feet + (extra || 0);

/** Low light: 30 ft + 5 per 2 Observation, plus whatever else moves it. */
export const lowLightFrom = (obs, extra = 0) => BASE_FEET + Math.floor((obs || 0) / FEET_PER.points) * FEET_PER.feet + (extra || 0);

/**
 * Maximum Mana, and the parts it is made of, for showing where it came from.
 *
 * The parts add up. Spirit always contributes (the glossary: "every 2 Spirit
 * grants 1 Max Mana"), and the class's own pool goes on top of it — "You have
 * 6 Mana", "+3 Mana". A class that reads "Mana equal to your spellcasting
 * check" adds that check's total. That is how the companion always counted it.
 *
 * `flat` is the hand-typed override from the table's Health cog: when it is a
 * number it replaces Spirit and the class text both, because the person who
 * typed it has already done that sum. An empty override is not zero — it means
 * work it out — so only a finite number counts.
 *
 * @param {object} o
 * @param {number} o.spirit     Spirit, mod + bonus
 * @param {object} [o.detected] what detectMana() read out of the class text
 * @param {number} [o.castTotal] the spellcasting check's total, for "equal to"
 * @param {string} [o.castLabel] and its name, for saying so
 * @param {number} [o.flat]     the override, or null
 * @param {number} [o.bonus]    added on top of whichever base is in play
 * @param {number} [o.gain]     Mana granted by path and talent steps
 * @returns {{ max: number, base: number, baseParts: object[], parts: {amount: number, from: string}[] }}
 *   `baseParts` is what makes up `base`; `parts` adds the bonus and grants.
 */
export function manaFrom({
  spirit = 0, detected = null, castTotal = 0, castLabel = '', flat = null, bonus = 0, gain = 0,
} = {}) {
  const parts = [];
  if (Number.isFinite(flat)) {
    parts.push({ amount: Math.max(0, flat), from: 'the override' });
  } else {
    const fromSpirit = manaFromSpirit(spirit);
    if (fromSpirit) parts.push({ amount: fromSpirit, from: `Spirit ${spirit}` });
    for (const p of detected?.parts || []) parts.push({ amount: p.amount, from: p.from });
    if (detected?.statBased && castTotal > 0) {
      parts.push({ amount: castTotal, from: `${castLabel || 'the spellcasting check'} (${detected.statBased.from})` });
    }
  }
  const base = Math.max(0, parts.reduce((n, p) => n + p.amount, 0));
  const baseParts = [...parts];
  if (bonus) parts.push({ amount: bonus, from: 'bonus' });
  if (gain) parts.push({ amount: gain, from: gain === 1 ? 'a step' : `${gain} steps` });
  return { max: Math.max(0, base + (bonus || 0) + (gain || 0)), base, baseParts, parts };
}

/** "3 from Spirit 7 + 6 from Boneclad, step 0" — the parts as one readable line. */
export const partsLine = parts => (parts || []).map(p => `${p.amount} from ${p.from}`).join(' + ');

/* ---- damage and healing ---- */

/**
 * Armor absorbs first, the remainder cuts into wounds, and neither goes below
 * zero. Returns the new numbers rather than changing anything, so each app
 * writes them back into its own shape. Null if the amount was not a positive
 * number.
 */
export function throughArmour(armor, wounds, amount) {
  const dmg = Math.max(0, Math.floor(Number(amount) || 0));
  if (!dmg) return null;
  const a = Math.max(0, Number(armor) || 0);
  const w = Math.max(0, Number(wounds) || 0);
  const armorHit = Math.min(a, dmg);
  const woundsHit = dmg - armorHit;
  const left = Math.max(0, w - woundsHit);
  // Reaching 0 wounds is the Injured condition: any further damage is Death.
  return { dmg, armorHit, woundsHit, armor: a - armorHit, wounds: left, downed: left <= 0 };
}

/** Healing, capped at the maximum. Null if the amount was not a positive number.
    Anything above zero is no longer Injured; the caller clears the condition. */
export function healTo(current, max, amount) {
  const amt = Math.max(0, Math.floor(Number(amount) || 0));
  if (!amt) return null;
  const before = Number(current) || 0;
  const after = Math.min(Number(max) || 0, before + amt);
  return { current: after, healed: Math.max(0, after - before) };
}

/* ---- creatures and the turn order ---- */

/** A monster's or a minion's wounds: its PL squared, never under 1. Derived
    rather than stored, so a creature raised to PL 4 does not keep the 9 it
    had at PL 3. Gaslight's minionWounds and the narrator page's monsterHp
    were the same rule written twice. */
export const woundsFromPL = pl => Math.max(1, Math.round(Number(pl) || 0) ** 2);

/**
 * The order as it is played, from the room's `encounter` list: every entry of
 * type 'enemy' (or no type) acts as one group, so does every 'npc', and
 * everything else takes its own turn. A group goes at the best roll among its
 * members and slots in front of the first entry rolled no higher; ties keep
 * list order.
 *
 * `encounterTurnIndex` on the room indexes THIS list, so the phone, the
 * narrator page and Gaslight must all build it the same way — which is why it
 * lives here once. chat-cards.js keeps a copy for when the rules have not
 * loaded, and a test holds the two together.
 */
export function groupedOrder(encounter) {
  const list = encounter || [];
  const enemies = list.filter(c => !c.type || c.type === 'enemy');
  const npcs = list.filter(c => c.type === 'npc');
  const others = list.filter(c => c.type && c.type !== 'enemy' && c.type !== 'npc');
  const result = [...others].sort((a, b) => b.initiative - a.initiative);
  const insertGroup = group => {
    const at = result.findIndex(c => c.initiative <= group.initiative);
    if (at === -1) result.push(group); else result.splice(at, 0, group);
  };
  if (enemies.length) {
    insertGroup({ _isEnemyGroup: true, initiative: Math.max(0, ...enemies.map(e => e.initiative || 0)), id: '_enemy_group_', name: 'Enemy Turn', enemies });
  }
  if (npcs.length) {
    insertGroup({ _isNpcGroup: true, initiative: Math.max(0, ...npcs.map(e => e.initiative || 0)), id: '_npc_group_', name: 'NPC Turn', enemies: npcs });
  }
  return result;
}

/* ---- recovery: Press On, Long Rest, Recover Mana ----

   Each app keeps its own buttons and its own record of what was used today.
   What is here is what the numbers come to, because that is where the two had
   drifted: the phone healed without Survival and repaired with a raw Crafting
   mod, and cleared every condition on a long rest where the table cleared only
   the ones whose written duration a rest ends. */

/**
 * What Press On's two rolled parts come to: healing is the roll plus the
 * Survival check, repair is the roll plus the Crafting check. Pass the check
 * TOTALS (grants in, capped at 15), as each app's checkTotal gives them. A
 * part with no roll (its field left empty) gives nothing. Repair is never less
 * than 1 — a rolled repair always mends something — and healing never less
 * than 0.
 * @param {{healRoll?: number|null, survival?: number, repairRoll?: number|null, crafting?: number}} o
 * @returns {{heal: number, repair: number}}
 */
export function pressOnGains({ healRoll = null, survival = 0, repairRoll = null, crafting = 0 } = {}) {
  return {
    heal: healRoll == null ? 0 : Math.max(0, (Number(healRoll) || 0) + (Number(survival) || 0)),
    repair: repairRoll == null ? 0 : Math.max(1, (Number(repairRoll) || 0) + (Number(crafting) || 0)),
  };
}

/* Which recovery shifts a condition, read off its written `duration` in
   data/conditions.json. 'press' also clears on a long rest; 'rest' needs the
   full ten hours; 'never' is beyond either. The rulebook's text decides; the
   ones marked CALL are a judgement where the text gives no time, and changing
   one here changes both apps. */
export const CONDITION_CLEARED_BY = Object.freeze({
  Bleeding:    'press',   // "Lasts 1 minute"
  Coughing:    'press',   // "Until a Press On or irritant removed"
  Stunned:     'press',   // "Until end of next turn or Press On"
  Confused:    'press',   // "Until end of next turn"
  Deaf:        'press',   // "Until end of next turn"
  Exposed:     'press',   // "Until end of next turn"
  Slowed:      'press',   // "Until source removed or until the end of your next turn"
  Fear:        'press',   // ends when the source is out of sight, turn-scoped
  Prone:       'press',   // CALL - "Requires 15 ft of movement to stand"
  Pinned:      'press',   // CALL - "Off-Action Physical Check"
  Constrained: 'press',   // CALL - "Off-Action removal; escape from restraints"
  Dislocation: 'press',   // CALL - "Off-Action Survival Check, or Until a Long Rest"

  Concussion:  'rest',    // "Until a Long Rest"
  Exhaustion:  'rest',    // "Persists until a long rest..."
  Exhausted:   'rest',    // the same thing under its other name
  Unconscious: 'rest',    // CALL - "a set duration, damage taken, or ally assistance"
  Blind:       'rest',    // CALL - "Off-Action removal unless permanent"

  Broken:      'never',   // "Lasts 6 weeks"
  Charmed:     'never',   // "Ends based on the charm's source"
  Invisible:   'never',   // an effect being run, not an injury to sleep off
  Intangible:  'never',   // the same
  Injured:     'never',   // healing removes it, which Press On already does
  Death:       'never',   // resurrection only
});

/** 'press', 'rest' or 'never'. A condition added to the data later and not in
    the table is read from its own text; anything unclear is left alone, since
    under-clearing beats wiping something the narrator was tracking. */
export function conditionClearedBy(name, duration = '') {
  if (CONDITION_CLEARED_BY[name]) return CONDITION_CLEARED_BY[name];
  const d = String(duration || '').toLowerCase();
  if (d.includes('press on')) return 'press';
  if (d.includes('long rest')) return 'rest';
  return 'never';
}

/**
 * Split a list of condition names into what a recovery clears and what stays.
 * A long rest does everything Press On does, so 'rest' takes both tiers.
 * @param {Iterable<string>} names
 * @param {'press'|'rest'} tier
 * @param {(name: string) => string} [durationOf]  the condition's written duration
 * @returns {{gone: string[], keep: string[]}}
 */
export function conditionsCleared(names, tier, durationOf = () => '') {
  const gone = [], keep = [];
  for (const n of names || []) {
    const by = conditionClearedBy(n, durationOf(n));
    const shifts = tier === 'rest' ? (by === 'press' || by === 'rest') : by === 'press';
    (shifts ? gone : keep).push(n);
  }
  return { gone, keep };
}

/**
 * Recover Mana: the casting check's total comes back as Mana, never past the
 * maximum. A roll under zero (Disadvantage on a low check) recovers nothing
 * rather than draining what is left — the rule gives Mana back.
 * @returns {{current: number, gained: number, full: boolean}}
 *   `full` is whether it was already at the maximum before the roll.
 */
export function recoverManaTo(cur, max, roll) {
  const m = Math.max(0, Number(max) || 0);
  const c = Math.max(0, Math.min(m, Number(cur) || 0));
  const gained = Math.max(0, Math.min(Math.floor(Number(roll) || 0), m - c));
  return { current: c + gained, gained, full: c >= m };
}

/* ---- path and talent steps, and what they grant ----

   Every path or talent step past the opening one buys one of three things:
   +1 to a check (capped at 15), +1 Mana, or +1 Class Resource (D12). The
   choice is kept against the step that bought it, keyed by the entry's name
   and the step's index in its `steps` array:

     progression.gains['Steadfast:3'] = { type: 'check', key: 'agi' }
     progression.gains['Brawler:2']   = { type: 'mana' }

   and the steps held are kept the same way, in `pathChecked` and
   `talentChecked`. That is the table's shape. The phone keys its steps by a
   different index (see heldFromIndexKeyed below) but stores its grants in this
   one, so G0.3 has only the steps to convert, never the grants.

   Kept rather than applied. A step given back takes its grant with it, with no
   record of what to undo: the totals are derived from what is held. */

export const GAIN_TYPES = ['check', 'mana', 'classRes'];

export const stepKey = (entryName, i) => `${entryName}:${i}`;
export const stepIndexOf = key => +String(key).slice(String(key).lastIndexOf(':') + 1);

/* The opening step is the free one: choosing the path gives it. A few
   entries open with two (Bannerlord, Boneclad, Demonologist): the data gives
   both `step: 0`, and both come at creation (ruled 2026-11-15, R1). Which
   indexes those are is read out of class-new.json once, when an app loads it
   (noteFreeSteps); until then only index 0 is known to be free. */
const FREE = new Map();   // entry name -> [index, ...] of the opening steps past the first

/** Tell the rules which steps are opening ones. `classNew` is class-new.json's
    `classes`. Safe to call again. */
export function noteFreeSteps(classNew) {
  for (const list of Object.values(classNew || {})) {
    for (const e of Object.values(list || {})) {
      for (const kind of ['path', 'talent']) {
        const extra = [];
        (e?.[kind]?.steps || []).forEach((s, i) => { if (i > 0 && +s?.step === 0) extra.push(i); });
        if (extra.length) FREE.set(e.name, extra);
      }
    }
  }
}

/** Every opening index of an entry: 0, and any other step the data marks 0. */
export const freeIndexes = entryName => [0, ...(FREE.get(entryName) || [])];

/** True for an opening step. Without the entry's name only index 0 is known. */
export const isFreeStep = (i, entryName) => i === 0 || (FREE.get(entryName) || []).includes(i);

/** The same, from a stored key (`Name:index`). */
export const isFreeKey = key => {
  const k = String(key), at = k.lastIndexOf(':');
  return isFreeStep(+k.slice(at + 1), k.slice(0, at));
};

const heldOf = prog => ({ ...(prog?.pathChecked || {}), ...(prog?.talentChecked || {}) });

/** Every grant actually bought: held, past the opening step. */
export function gainsHeld(prog) {
  const held = heldOf(prog);
  return Object.entries(prog?.gains || {})
    .filter(([key]) => held[key] && !isFreeKey(key))
    .map(([, g]) => g)
    .filter(Boolean);
}

/** How many +1s a check has been given by steps. */
export const checkGainIn = (prog, key) => gainsHeld(prog).filter(g => g.type === 'check' && g.key === key).length;
export const manaGainIn = prog => gainsHeld(prog).filter(g => g.type === 'mana').length;
export const classResGainIn = prog => gainsHeld(prog).filter(g => g.type === 'classRes').length;

/** Steps bought but never given a grant — each app chases these. */
export function unassignedIn(prog) {
  const held = heldOf(prog);
  const gains = prog?.gains || {};
  return Object.keys(held).filter(k => held[k] && !isFreeKey(k) && !gains[k]);
}

/** One line for a stored grant: "+1 Agility", "+1 Mana", "+1 Grit". */
export function gainText(gain, resourceLabel = 'Class Resource') {
  if (!gain) return '';
  if (gain.type === 'check') return `+1 ${checkLabel(gain.key)}`;
  if (gain.type === 'mana') return '+1 Mana';
  if (gain.type === 'classRes') return `+1 ${resourceLabel || 'Class Resource'}`;
  return '';
}

/* ---- the phone's step keys ----

   The companion stores `pathChecked[j] = true`, where j counts only the steps
   past the opening one: its j = 0 is the first step bought. The table counts
   every step, opening included. So the phone's j is the table's index of the
   j-th step whose `step` is not 0 — which is j + 1 for every entry but the
   three that have two opening steps (Bannerlord, Boneclad, Demonologist). */

/** The table's index for the phone's j, given the entry's steps; j + 1 without them. */
export function indexFromPhone(steps, j) {
  j = +j;
  if (!Array.isArray(steps)) return j + 1;
  let n = -1;
  for (let i = 0; i < steps.length; i++) {
    if (Number(steps[i]?.step) === 0) continue;
    if (++n === j) return i;
  }
  return j + 1;
}

/** The table-shape key for the phone's step j of this entry. */
export const keyFromPhone = (entry, kind, j) =>
  stepKey(entry?.name, indexFromPhone(entry?.[kind]?.steps, j));

/**
 * The phone's index-keyed steps, as the table's held keys. The opening steps
 * are held whenever the entry is chosen, as on the table.
 * @param {object} entry   a class-new.json entry, or null
 * @param {'path'|'talent'} kind
 * @param {Object<string, boolean>} checked  the phone's pathChecked or talentChecked
 */
export function heldFromIndexKeyed(entry, kind, checked) {
  const out = {};
  if (!entry?.name) return out;
  const steps = entry[kind]?.steps || [];
  steps.forEach((s, i) => { if (Number(s?.step) === 0) out[stepKey(entry.name, i)] = true; });
  for (const [j, on] of Object.entries(checked || {})) {
    if (on) out[stepKey(entry.name, indexFromPhone(steps, j))] = true;
  }
  return out;
}
