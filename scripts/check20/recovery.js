/* Press On and the Long Rest, as rules (one-sheet S7). No DOM, no data
   loading: the condition durations and the dice are passed in, so the table,
   the Companion and the tests all come to the same numbers.

   Moved from gaslight/scripts/recovery.js, which keeps its old names as
   wrappers. The settings live on the character as `recovery` (the shape both
   apps share): uses a day, what Press On gives, the two descriptions, and
   what has been spent today.

   Press On is written "usable twice per day, not consecutively". The count is
   kept; "another fight first" is the table's judgement and nothing here
   enforces it (see the note that was in recovery.js). */

import { checkTotal, woundsMax, manaMax } from './character.js';
import { pressOnGains, conditionsCleared } from './rules.js';
import { rollFormula } from './dice.js';

export const RECOVERY_DEFAULTS = {
  poUses: 2,        // times a day
  poResource: 1,    // class resource regained
  poMana: 1,        // mana recovered
  poArmor: 'd6',    // armor repaired, plus Crafting
  poHeal: 'd6',     // wounds healed, plus Survival
  lrResource: '',   // class resource regained on a Long Rest: empty is all of it
};

/* What a rest gives a resource is the class's rule, and class options change
   it (ruled 2026-11-15, R7; the Merchant regains 1 token on a Long Rest, not
   all three, R3). So it is written per resource, as a few words:

     ''  or 'none'   nothing: the rest leaves it alone
     'full'          back to its maximum
     a number        that many, up to the maximum

   The class resource keeps its Press On number in `recovery.poResource` and
   its Long Rest words in `recovery.lrResource` (empty there means full, as it
   always did). A resource of the player's own keeps both on itself: `po` and
   `lr`, both empty until the player says otherwise. */

/** What the words give: the new current value, or null for "leave it". */
export function regained(spec, current, max) {
  const s = String(spec ?? '').trim().toLowerCase();
  const cur = +current || 0, top = Math.max(0, +max || 0);
  if (!s || s === 'none' || s === '0') return null;
  if (s === 'full' || s === 'all') return Math.max(cur, top);
  const n = Math.floor(+s);
  if (!(n > 0)) return null;
  return Math.max(cur, Math.min(top, cur + n));
}

/* Apply `spec` to every resource of the player's own; returns the gain lines. */
function restCustom(ch, which) {
  const gains = [];
  for (const r of (Array.isArray(ch.res?.custom) ? ch.res.custom : [])) {
    const to = regained(r?.[which], r.current, r.max);
    if (to == null || to <= (+r.current || 0)) continue;
    gains.push(to >= r.max && which === 'lr' && /^(full|all)$/i.test(String(r.lr).trim())
      ? `${r.label} full` : `${to - (+r.current || 0)} ${r.label}`);
    r.current = to;
  }
  return gains;
}

/* The rule as the Companion words it, shown when the player has written no
   description of their own (recovery.poDesc / recovery.lrDesc). */
export const PO_TEXT = 'Remove all conditions and effects lasting for 1 minute or less. '
  + 'This option can be used twice per day, but not consecutively without engaging in another combat.';
export const LR_TEXT = 'A long rest requires 10 hours of uninterrupted downtime, fully restoring all wounds, '
  + 'recharging class resources, repairing all Armor to at least half, and removing any conditions '
  + 'that last one day or less. Once per day, somewhere safe.';

/* What each recovery gives, as one line, for the paper sheet. `rec` is the
   character's `recovery` as it stands (or nothing: the rule as written, the
   defaults above). An empty `resLabel` means the character has no class resource. Read-only: it never writes to the character. The player's
   own description, if they wrote one, follows the line. */
const settings = rec => {
  const r = { ...(rec && typeof rec === 'object' ? rec : {}) };
  for (const [k, v] of Object.entries(RECOVERY_DEFAULTS)) if (r[k] === undefined) r[k] = v;
  return r;
};
const sentence = (gives, clears, own) => [gives, clears, String(own || '').trim()].filter(Boolean).map(s => s.replace(/\.?$/, '.')).join(' ');

/** What Press On gives: "1 Rage, 1 Mana, d6 + Crafting Armor, d6 + Survival Wounds. Clears conditions of 1 minute or less." */
export function pressOnLine(rec, resLabel = 'class resource') {
  const r = settings(rec);
  const parts = [];
  if (resLabel && r.poResource > 0) parts.push(`${r.poResource} ${resLabel}`);
  if (r.poMana > 0) parts.push(`${r.poMana} Mana`);
  if (String(r.poArmor || '').trim()) parts.push(`${String(r.poArmor).trim()} + Crafting Armor`);
  if (String(r.poHeal || '').trim()) parts.push(`${String(r.poHeal).trim()} + Survival Wounds`);
  return sentence(parts.join(', ') || 'No gain', 'Clears conditions of 1 minute or less', r.poDesc);
}

/** What a Long Rest gives: "Wounds and Mana full, Rage full, Armor to at least half. Clears conditions of a day or less." */
export function longRestLine(rec, resLabel = 'class resource') {
  const r = settings(rec);
  const spec = String(r.lrResource ?? '').trim().toLowerCase();
  const n = Math.floor(+spec);
  const res = !resLabel ? '' : !spec || spec === 'full' || spec === 'all' ? `${resLabel} full` : n > 0 ? `${n} ${resLabel}` : '';
  return sentence(['Wounds and Mana full', res, 'Armor to at least half'].filter(Boolean).join(', '), 'Clears conditions of a day or less', r.lrDesc);
}

/** The character's recovery settings, defaults filled in on first read. */
export function recoveryOf(ch) {
  const r = ch.recovery ||= {};
  for (const [k, v] of Object.entries(RECOVERY_DEFAULTS)) if (r[k] === undefined) r[k] = v;
  r.pressOnUsed ||= 0;
  r.longRestUsed = !!r.longRestUsed;
  return r;
}

export const pressOnLeft = ch => {
  const r = recoveryOf(ch);
  return Math.max(0, (r.poUses || 0) - (r.pressOnUsed || 0));
};

/* A bare "d6" is one die; the roller wants a count. */
const normalise = f => (/^\d/.test(String(f).trim()) ? String(f).trim() : '1' + String(f).trim());

/* Which recovery shifts which condition is the shared rule
   (conditionsCleared in rules.js), read from the written durations. */
function clearConditions(ch, tier, durationOf) {
  const { gone, keep } = conditionsCleared(ch.conditions || [], tier, durationOf || (() => ''));
  ch.conditions = keep;
  return gone;
}

/**
 * Spend one use of Press On.
 * @param {{ durationOf?: (name: string) => string, roll?: (f: string) => number }} [o]
 *   `durationOf` is a condition's written duration (data/conditions.json);
 *   `roll` rolls a formula and gives its total (rollFormula by default).
 * @returns {{gains: string[]}|null} null when there is nothing left to spend.
 */
export function pressOn(ch, { durationOf, roll } = {}) {
  const r = recoveryOf(ch);
  if (pressOnLeft(ch) <= 0) return null;

  const gains = [];
  const res = ch.res;

  if (r.poResource > 0 && res.classRes.max > 0) {
    const before = res.classRes.current;
    res.classRes.current = Math.min(res.classRes.max, before + r.poResource);
    if (res.classRes.current > before) {
      gains.push(`${res.classRes.current - before} ${res.classRes.label || 'Resource'}`);
    }
  }

  gains.push(...restCustom(ch, 'po'));

  if (r.poMana > 0) {
    const mm = manaMax(ch);
    const before = res.mana.current;
    res.mana.current = Math.min(mm, before + r.poMana);
    if (res.mana.current > before) gains.push(`${res.mana.current - before} Mana`);
  }

  /* Repair is the roll plus Crafting, healing the roll plus Survival; the
     arithmetic is the shared pressOnGains(). */
  const dice = roll || (f => rollFormula(f)?.total || 0);
  const rolled = f => (String(f || '').trim() ? (dice(normalise(f)) || 0) : null);
  const po = pressOnGains({
    repairRoll: res.armor.max > 0 ? rolled(r.poArmor) : null, crafting: checkTotal(ch, 'cra'),
    healRoll: rolled(r.poHeal), survival: checkTotal(ch, 'sur'),
  });

  if (String(r.poArmor || '').trim() && res.armor.max > 0) {
    const before = res.armor.current;
    res.armor.current = Math.min(res.armor.max, before + po.repair);
    if (res.armor.current > before) gains.push(`${res.armor.current - before} Armor repaired`);
  }

  if (String(r.poHeal || '').trim()) {
    const before = res.hp.current;
    res.hp.current = Math.min(woundsMax(ch), before + po.heal);
    if (res.hp.current > before) gains.push(`${res.hp.current - before} Wounds`);
  }

  // Healing above zero is no longer Injured.
  if (res.hp.current > 0) {
    const i = (ch.conditions || []).indexOf('Injured');
    if (i >= 0) ch.conditions.splice(i, 1);
  }

  const gone = clearConditions(ch, 'press', durationOf);
  if (gone.length) gains.push('Cleared ' + gone.join(', '));

  r.pressOnUsed += 1;
  return { gains };
}

/**
 * A long rest: everything to full, armor to at least half, conditions that a
 * day ends are gone.
 * @returns {{gains: string[]}|null} null if one has already been taken today.
 */
export function longRest(ch, { durationOf } = {}) {
  const r = recoveryOf(ch);
  if (r.longRestUsed) return null;

  const res = ch.res;
  res.hp.current = woundsMax(ch);
  res.mana.current = manaMax(ch);
  /* Empty means all of it; a number is that many (the Merchant's 1). */
  const lrSpec = String(r.lrResource ?? '').trim();
  const resBefore = +res.classRes.current || 0;
  const resTo = lrSpec ? regained(lrSpec, resBefore, res.classRes.max) : res.classRes.max;
  if (resTo != null) res.classRes.current = resTo;
  const resLabel = res.classRes.label || 'Resource';
  const resLine = res.classRes.current >= res.classRes.max ? `${resLabel} full`
    : res.classRes.current > resBefore ? `${res.classRes.current - resBefore} ${resLabel}` : null;
  const own = restCustom(ch, 'lr');
  res.armor.current = Math.max(res.armor.current, Math.ceil(res.armor.max / 2));

  // Wounds are full, and healing is what ends Injured.
  const injured = (ch.conditions || []).indexOf('Injured');
  const healedOut = injured >= 0 && res.hp.current > 0;
  if (healedOut) ch.conditions.splice(injured, 1);

  const gone = clearConditions(ch, 'rest', durationOf);
  if (healedOut) gone.unshift('Injured');
  const left = (ch.conditions || []).length;

  r.longRestUsed = true;
  // Loyalty with each creature can be gained once per long rest (loyalty.js).
  ch.rests = (+ch.rests || 0) + 1;
  return {
    gains: [
      'Wounds full',
      'Mana full',
      resLine,
      ...own,
      `Armor to ${res.armor.current}`,
      gone.length ? 'Cleared ' + gone.join(', ') : 'No conditions to clear',
      left ? 'Still carrying ' + ch.conditions.join(', ') : null,
    ].filter(Boolean),
  };
}

/** A new day: Press On and the Long Rest are available again. */
export function resetDay(ch) {
  const r = recoveryOf(ch);
  r.pressOnUsed = 0;
  r.longRestUsed = false;
}

/** What a recovery says in the chat, as a note. */
export const recoveryEntry = (ch, title, gains) => ({
  type: 'note',
  charName: ch.name || 'Unnamed',
  label: title,
  text: gains.length ? gains.join(' · ') : 'Nothing to recover',
});
