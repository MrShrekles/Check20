/* Experience and the steps it buys: the pure rules (one-sheet S9).

   Each step past the opening one costs 20 XP. Path steps are linear: step N
   needs every earlier step, and a taken step can be given back only while
   nothing after it is taken. Talent steps may be taken and given back in any
   order. The opening step (step 0) comes with choosing the path or talent:
   never bought, never given back.

   Every bought step grants one of: +1 to any check (no check above 15), +1
   Mana, or +1 Class Resource. The grant is kept against the step's key in
   `progression.gains`, not applied, so giving the step back takes its grant
   with it (rules.js derives the totals from what is held).

   Keys are `${entryName}:${index}`, index counting every step including the
   opening one (rules.js stepKey). Moved from the table's
   gaslight/scripts/progression.js and stepgain.js; the Companion's own
   (getXpSpent, renderProgStep, askStepGain) is replaced by the shared
   Progression section, which calls these.

   Pure: no DOM. */

import { stepKey, isFreeStep, isFreeKey, gainText, ALL_CHECKS, checkLabel, CHECK_CAP } from './rules.js';
import { checkTotal, checkAtCap, manaMax, unassignedSteps } from './character.js';
import { grantOpeningSteps } from './identity.js';

export const XP_PER_STEP = 20;

/* Step 0 is the path's own: granted, never bought. So is a second opening
   step, where the data has one (rules.js noteFreeSteps). */
export const isFree = isFreeStep;

/** XP spent: 20 for every step held past the opening one. */
export function xpSpent(ch) {
  const paid = store => Object.entries(store || {})
    .filter(([key, on]) => on && !isFreeKey(key))
    .length;
  return (paid(ch?.progression?.pathChecked) + paid(ch?.progression?.talentChecked)) * XP_PER_STEP;
}

export const xpTotal = ch => Math.max(0, +ch?.progression?.xp || 0);
export const xpAvailable = ch => xpTotal(ch) - xpSpent(ch);

/** Set the XP total: a whole number, never below 0. Returns the new total. */
export function setXp(ch, n) {
  const p = ch.progression ||= {};
  p.xp = Math.max(0, Math.floor(+n) || 0);
  return p.xp;
}

/** Add (or take away) XP, never below 0. */
export const addXp = (ch, delta) => setXp(ch, xpTotal(ch) + (Math.floor(+delta) || 0));

/** The steps of an entry: `kind` is 'path' or 'talent'. */
export const stepsOf = (entry, kind) => (kind === 'path' ? entry?.path?.steps : entry?.talent?.steps) || [];

const storeOf = kind => (kind === 'path' ? 'pathChecked' : 'talentChecked');

/**
 * Every step of an entry with where it stands, in order:
 *   { step, i, key, state: 'taken'|'next'|'locked', free, refundable, gain }
 * A path only ever offers the step after the last taken one; a talent offers
 * all of them. Grants the opening step first (safe to repeat).
 */
export function stepRows(ch, entry, kind) {
  if (!entry) return [];
  grantOpeningSteps(ch);
  const linear = kind === 'path';
  const taken = ch.progression?.[storeOf(kind)] || {};
  const gains = ch.progression?.gains || {};
  const has = i => !!taken[stepKey(entry.name, i)];
  return stepsOf(entry, kind).map((step, i) => {
    const key = stepKey(entry.name, i);
    const on = has(i);
    const state = on ? 'taken' : (!linear || i === 0 || has(i - 1)) ? 'next' : 'locked';
    return {
      step, i, key, state,
      free: isFree(i, entry.name),
      refundable: on && !isFree(i, entry.name) && (!linear || !has(i + 1)),
      gain: gains[key] || null,
    };
  });
}

/** The rows grouped as the panel shows them. */
export function stepGroups(rows) {
  const g = { next: [], taken: [], locked: [] };
  for (const r of rows || []) g[r.state].push(r);
  return g;
}

/**
 * Take step `i` of the entry. { ok: true } or { ok: false, why } where why
 * is one line to show the player.
 */
export function takeStep(ch, entry, kind, i) {
  const row = stepRows(ch, entry, kind)[i];
  if (!row) return { ok: false, why: 'There is no such step.' };
  if (row.state === 'taken') return { ok: false, why: 'Already taken.' };
  if (row.state === 'locked') return { ok: false, why: 'Take the step before it first.' };
  if (xpAvailable(ch) < XP_PER_STEP) return { ok: false, why: `Needs ${XP_PER_STEP} XP` };
  (ch.progression[storeOf(kind)] ||= {})[row.key] = true;
  return { ok: true, key: row.key };
}

/** Give step `i` back, with its grant. False when it cannot be. */
export function giveBackStep(ch, entry, kind, i) {
  const row = stepRows(ch, entry, kind)[i];
  if (!row?.refundable) return false;
  delete ch.progression[storeOf(kind)][row.key];
  if (ch.progression.gains) delete ch.progression.gains[row.key];
  return true;
}

/** Keep what a step grants. A null gain ("decide later") changes nothing. */
export function setStepGain(ch, key, gain) {
  if (!gain || !key) return false;
  if (gain.type === 'check' && !ALL_CHECKS.some(c => c.key === gain.key)) return false;
  if (!['check', 'mana', 'classRes'].includes(gain.type)) return false;
  const p = ch.progression ||= {};
  (p.gains ||= {})[key] = gain.type === 'check' ? { type: 'check', key: gain.key } : { type: gain.type };
  return true;
}

/** Steps bought without a grant yet, as keys. */
export const ungranted = ch => unassignedSteps(ch);

/** Does this character have a class resource worth granting a point to? */
export const hasClassResource = ch =>
  !!(String(ch?.res?.classRes?.label || '').trim() && ch.res.classRes.label !== 'Resource')
  || (ch?.res?.classRes?.baseMax || 0) > 0
  || (ch?.res?.classRes?.max || 0) > 0;

/** One line for a stored grant: "+1 Agility", "+1 Mana", "+1 Grit". */
export const gainLabel = (ch, gain) => gainText(gain, ch?.res?.classRes?.label || 'Class Resource');

/**
 * What the grant chooser offers: every check (with its total, and whether it
 * is at the cap), Mana, and the class resource when there is one.
 */
export function gainChoices(ch) {
  const mm = manaMax(ch);
  const res = ch?.res?.classRes || {};
  const canRes = hasClassResource(ch);
  return {
    cap: CHECK_CAP,
    checks: ALL_CHECKS.map(c => {
      const total = checkTotal(ch, c.key);
      return { key: c.key, label: checkLabel(c.key), total, full: checkAtCap(ch, c.key) };
    }),
    mana: { from: mm, to: mm + 1 },
    classRes: {
      ok: canRes,
      label: canRes ? res.label || 'Class Resource' : 'Class Resource',
      from: +res.max || 0,
      to: (+res.max || 0) + 1,
    },
  };
}
