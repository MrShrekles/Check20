/* The roll tray, as data.

   Gaslight asks before every roll (askRoll in gaslight/scripts/rolltray.js),
   and the companion had three modals that each asked part of it: the check
   drawer, the feature roll and the spell roll. Each modal decided for itself
   which checks to offer, whether a condition forced Disadvantage and what a
   short Mana pool meant, so the same spell asked different questions on the
   phone and at the table.

   What the tray asks is decided here, once, with no DOM:

     which check, and why    the item's own list first, any of the ten after,
                             and a sentence saying where the list came from
     a temporary modifier    the sheet's number, plus whatever you type
     Advantage               asked every time; a condition forcing
                             Disadvantage still does, and is named
     damage                  editable, rolled with the check
     Mana                    what it costs, what you have, and "Cast anyway"
                             rather than a greyed-out button

   Each app draws its own tray from the model - a centred panel at the table,
   a bottom sheet on the phone - and hands what the player chose back to
   trayResult(), which gives the roll to make. rollMessage() then rolls it
   into the chat message both apps post, so the dice, the shape and the
   fields are one implementation. */

import { checkRoll, rollFormula } from './dice.js';
import { ALL_CHECKS, CHECK_KEYS, checkLabel } from './rules.js';

const PHYSICAL = ['agi', 'cra', 'ste', 'str', 'sur'];
const MENTAL = ['inf', 'int', 'lck', 'obs', 'spi'];

/** Condition name -> the check keys it drags to Disadvantage, or 'all'. Was
    written out in both apps; the phone's copy lacked "Exhausted". */
export const CONDITION_DISADVANTAGE = {
  Broken: PHYSICAL,
  Dislocation: PHYSICAL,
  Concussion: MENTAL,
  Coughing: MENTAL,
  Charmed: MENTAL,
  Confused: MENTAL,
  Deaf: ['ste', 'spi'],
  Blind: 'all',
  Exhaustion: 'all',
  Exhausted: 'all',
  Stunned: 'all',
  Pinned: 'all',
};

/** The first of these conditions that penalises this check, or null. */
export function disadvantageFrom(conditions, key) {
  for (const name of conditions || []) {
    const rule = CONDITION_DISADVANTAGE[name];
    if (!rule) continue;
    if (rule === 'all' || rule.includes(key)) return name;
  }
  return null;
}

/** The words under the Advantage row when a condition decides it. */
export const forcedLine = name => `${name} forces Disadvantage — change it only if the narrator says so.`;

/**
 * What a cast costs, said rather than refused. A greyed-out Cast reads as a
 * broken app; a live one that says "you have 1" and is renamed "Cast anyway"
 * leaves the overcast to the narrator, who could always allow one.
 */
export function manaPlan(cost, have, who = 'this character') {
  cost = Math.max(0, +cost || 0);
  have = Math.max(0, +have || 0);
  const short = cost > have;
  return {
    cost, have, short,
    costNote: cost ? `${cost} Mana · ${have} left` : 'Free',
    warn: short ? `Not enough Mana: this costs ${cost} and ${who} has ${have}. Casting anyway is the narrator's call.` : '',
    actionLabel: short ? 'Cast anyway' : 'Cast',
  };
}

/**
 * Everything the tray shows, as plain data.
 *
 * @param {object} roll  the roll as the caller would make it:
 *   { charName, label, labelBase, mod, rollType, conditions, damage, note, … }
 *   `damage` present (even empty) means the tray offers a damage row.
 * @param {object} [opts]
 *   `checks`   { key, suggested[], why, whyShort } - the check selector
 *   `modFor`   (key) => the modifier for that check, else `mods` { key: n }
 *   `disFor`   (key) => what forces Disadvantage, else read off roll.conditions
 *   `forcedBy` the forcing condition, when there is no check selector
 *   `desc`, `costNote`, `warn`, `actionLabel`  shown as given
 *   `spend`    { cost, optional } - a Mana cost the player may decline
 *   `damageOnly` offer "Damage only" beside the roll
 */
export function trayModel(roll, opts = {}) {
  roll = roll || {};
  const mods = {}, forced = {};
  for (const k of CHECK_KEYS) {
    mods[k] = opts.modFor ? (+opts.modFor(k) || 0) : (opts.mods?.[k] ?? (+roll.mod || 0));
    forced[k] = opts.disFor ? (opts.disFor(k) || null) : disadvantageFrom(roll.conditions, k);
  }
  const c = opts.checks || null;
  const key = c?.key || null;
  const suggested = (c?.suggested || []).filter(k => CHECK_KEYS.includes(k));
  const forcedBy = key ? forced[key] : (opts.forcedBy || null);
  const start = roll.rollType === 'adv' || roll.rollType === 'dis' ? roll.rollType : 'flat';

  return {
    title: roll.label || 'Check',
    desc: opts.desc || '',
    cost: opts.costNote || '',
    warn: opts.warn || '',
    actionLabel: opts.actionLabel || 'Roll',
    checks: c ? {
      key,
      why: c.why || '',
      whyShort: c.whyShort || 'Suggested',
      suggested: suggested.map(k => ({ key: k, label: checkLabel(k), mod: mods[k] })),
      others: ALL_CHECKS.filter(x => !suggested.includes(x.key)).map(x => ({ key: x.key, label: checkLabel(x.key), mod: mods[x.key] })),
    } : null,
    key,
    mods,
    forced,
    base: key ? mods[key] : (+roll.mod || 0),
    rollType: forcedBy ? 'dis' : start,
    forcedBy,
    forcedText: forcedBy ? forcedLine(forcedBy) : '',
    damage: roll.damage !== undefined ? { formula: roll.damage?.formula || '', type: roll.damage?.type || '' } : null,
    damageOnly: !!opts.damageOnly,
    spend: opts.spend?.cost ? { cost: +opts.spend.cost, optional: !!opts.spend.optional } : null,
  };
}

/**
 * The tray after the check is changed. The modifier follows the check, and
 * so does anything forcing Disadvantage: Blind hits every check, Deaf only
 * two. A forced check moves the roll to Disadvantage; an unforced one leaves
 * whatever the player had picked.
 */
export function trayChoose(model, key, rollType = model.rollType) {
  if (!CHECK_KEYS.includes(key)) return model;
  const forcedBy = model.forced[key] || null;
  return {
    ...model,
    key,
    base: model.mods[key],
    forcedBy,
    forcedText: forcedBy ? forcedLine(forcedBy) : '',
    rollType: forcedBy ? 'dis' : rollType,
  };
}

/**
 * The roll to make, from what the player chose.
 * @param {object} model  from trayModel/trayChoose
 * @param {object} roll   the roll the tray was opened with
 * @param {{key?: string, extra?: number, rollType?: string, formula?: string, type?: string, spend?: boolean}} input
 */
export function trayResult(model, roll, input = {}) {
  const key = input.key || model.key || null;
  const base = key ? model.mods[key] : (+roll.mod || 0);
  const formula = String(input.formula ?? model.damage?.formula ?? '').trim();
  const out = {
    ...roll,
    /* The label follows the check, so a swap shows in the log: "Lantern Mace
       (Luck)", or a bare check's own name. */
    label: key ? (roll.labelBase ? `${roll.labelBase} (${checkLabel(key)})` : checkLabel(key)) : roll.label,
    checkKey: key || roll.checkKey,
    mod: base + (+input.extra || 0),
    rollType: ['adv', 'dis'].includes(input.rollType) ? input.rollType : 'flat',
    damage: formula ? { formula, type: String(input.type ?? model.damage?.type ?? '').trim() } : null,
  };
  if (model.spend) out.spend = model.spend.optional ? input.spend !== false : true;
  return out;
}

/* ── "Ask before rolling" (B14b) ─────────────────────────────────────────

   The table has had the switch in its settings since G0.6 (`askBeforeRoll`,
   on by default); the Companion gets the same switch. Off, a roll goes out as
   the tray would have sent it with nothing touched: the check the item named,
   the sheet's modifier, Disadvantage when a condition forces it, the damage as
   written, and an optional Mana cost spent. On the phone the choice is the
   device's, as the table mood's is. */

/** The roll the tray would make if the player pressed Roll straight away. */
export const trayAsIs = (model, roll) =>
  trayResult(model, roll, { key: model.key, rollType: model.rollType });

export const ASK_ROLL_KEY = 'arc-ask-before-roll';

/** Does this device open the tray before a roll? On unless switched off. */
export function askBeforeRolling() {
  try { return !(typeof localStorage !== 'undefined' && localStorage.getItem(ASK_ROLL_KEY) === '0'); }
  catch { return true; }
}

export function setAskBeforeRolling(on) {
  try { if (on) localStorage.removeItem(ASK_ROLL_KEY); else localStorage.setItem(ASK_ROLL_KEY, '0'); }
  catch { /* storage blocked: the switch is not kept */ }
}

/* Firestore refuses a field set to undefined, and the phone writes a message
   to the room exactly as it was built. */
const defined = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/**
 * Roll it, as the chat message both apps post.
 * @param {object} o  a trayResult, or any roll of the same shape. `noteFor`
 *   is a note that depends on the total (Recover Mana says what it got back).
 */
export function rollMessage(o) {
  const r = checkRoll(o.mod || 0, o.rollType || 'flat');
  let damage;
  if (o.damage?.formula) {
    const d = rollFormula(o.damage.formula);
    if (d) damage = { notation: d.notation, total: d.total, faces: d.faces, bonus: d.bonus, type: o.damage.type || '' };
  }
  return defined({
    type: 'roll',
    charName: o.charName || '',
    label: o.label || 'Check',
    ...r,
    checkKey: o.checkKey || undefined,
    conditions: o.conditions?.length ? [...o.conditions] : undefined,
    attack: o.attack || undefined,
    damage,
    note: o.note || o.noteFor?.(r.total) || undefined,
    tags: o.tags?.length ? [...o.tags] : undefined,
    noOutcome: o.noOutcome || undefined,
    // B12: who the roll is aimed at; both apps' cards show it.
    target: o.target ? String(o.target) : undefined,
  });
}

/** A raw NdM+K roll as a dice message, or null when the formula does not read. */
export function diceMessage({ charName = '', label = '', formula }) {
  const r = rollFormula(formula);
  if (!r) return null;
  return {
    type: 'dice', charName, label: label || r.notation,
    notation: r.notation, total: r.total, faces: r.faces, bonus: r.bonus, crit: r.crit,
  };
}
