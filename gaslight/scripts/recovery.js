/* Press On, Long Rest, and the day they sit in.

   The rules are the companion app's, so the two agree at a table where one
   player is on their phone and another is at the laptop:

     Press On    After a combat encounter: regain 1 class resource, 1 Mana,
                 repair Armor for 1d6 + Crafting, heal for 1d6 + Survival, and
                 remove every condition lasting a minute or less. Twice a day,
                 and never twice running without a fight in between.
     Long Rest   Ten uninterrupted hours somewhere safe: Wounds full, class
                 resources recharged, all armor repaired to at least half,
                 and every condition lasting a day or less removed. Once a day.
     Reset Day   puts both back, for the next day.

   The condition clearing is the table below, not a parse: `duration` in
   conditions.json is prose ("Lasts 1 minute", "Until a Long Rest", "Lasts 6
   weeks"), and prose cannot be compared against a minute.

   Nothing here is stored on the character until it is used, so a table saved
   before this existed loads with the defaults. */

import { esc, toast } from './dom.js';
import { rollFormula } from './dice.js';
import { checkTotal, woundsMax, manaMax, reconcile } from './character.js';
import { allConditions } from './conditions.js';
import { postNote } from './chat.js';
import { pressOnGains, conditionsCleared } from '../../scripts/check20/rules.js';

const DEFAULTS = {
  poUses: 2,        // times a day
  poResource: 1,    // class resource regained
  poMana: 1,        // mana recovered
  poArmor: 'd6',    // armor repaired, plus Crafting
  poHeal: 'd6',     // wounds healed, plus Survival
};

/* The rule as the Companion words it, shown when the player has written no
   description of their own (recovery.poDesc / recovery.lrDesc, which the
   Companion edits too and the shape carries both ways). */
const PO_TEXT = 'Remove all conditions and effects lasting for 1 minute or less. '
  + 'This option can be used twice per day, but not consecutively without engaging in another combat.';
const LR_TEXT = 'A long rest requires 10 hours of uninterrupted downtime, fully restoring all wounds, '
  + 'recharging class resources, repairing all Armor to at least half, and removing any conditions '
  + 'that last one day or less. Once per day, somewhere safe.';


/* Which recovery shifts which condition is the shared rule now
   (CONDITION_CLEARED_BY in scripts/check20/rules.js), so the phone's Long Rest
   clears what this one does. The written durations it is read from are
   data/conditions.json's. */
function clearConditions(ch, tier) {
  const durationOf = name => allConditions().find(c => c.name === name)?.duration || '';
  const { gone, keep } = conditionsCleared(ch.conditions || [], tier, durationOf);
  ch.conditions = keep;
  return gone;
}

/** The character's recovery settings, defaults filled in on first read. */
export function recoveryOf(ch) {
  const r = ch.recovery ||= {};
  for (const [k, v] of Object.entries(DEFAULTS)) if (r[k] === undefined) r[k] = v;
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

/**
 * Spend one use of Press On.
 * @returns {{gains: string[]}|null} null when there is nothing left to spend.
 */
export function pressOn(ch) {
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

  if (r.poMana > 0) {
    const mm = manaMax(ch);
    const before = res.mana.current;
    res.mana.current = Math.min(mm, before + r.poMana);
    if (res.mana.current > before) gains.push(`${res.mana.current - before} Mana`);
  }

  /* Repair is the roll plus Crafting, healing the roll plus Survival; the
     arithmetic is the shared pressOnGains(), so the phone comes to the same. */
  const rolled = f => (String(f || '').trim() ? (rollFormula(normalise(f))?.total || 0) : null);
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
    const amount = po.heal;
    const before = ch.res.hp.current;
    ch.res.hp.current = Math.min(woundsMax(ch), before + amount);
    if (ch.res.hp.current > before) gains.push(`${ch.res.hp.current - before} Wounds`);
  }

  // Healing above zero is no longer Injured.
  if (ch.res.hp.current > 0) {
    const i = (ch.conditions || []).indexOf('Injured');
    if (i >= 0) ch.conditions.splice(i, 1);
  }

  const gone = clearConditions(ch, 'press');
  if (gone.length) gains.push('Cleared ' + gone.join(', '));

  r.pressOnUsed += 1;

  reconcile(ch);
  return { gains };
}

/**
 * A long rest: everything to full, armor to at least half, conditions gone.
 * @returns {{gains: string[]}|null} null if one has already been taken today.
 */
export function longRest(ch) {
  const r = recoveryOf(ch);
  if (r.longRestUsed) return null;

  const res = ch.res;
  res.hp.current = woundsMax(ch);
  res.mana.current = manaMax(ch);
  res.classRes.current = res.classRes.max;
  res.armor.current = Math.max(res.armor.current, Math.ceil(res.armor.max / 2));

  // Wounds are full, and healing is what ends Injured — which the table
  // otherwise keeps, since no rest is written as clearing it.
  const injured = (ch.conditions || []).indexOf('Injured');
  const healedOut = injured >= 0 && res.hp.current > 0;
  if (healedOut) ch.conditions.splice(injured, 1);

  const gone = clearConditions(ch, 'rest');
  if (healedOut) gone.unshift('Injured');
  const left = (ch.conditions || []).length;

  r.longRestUsed = true;

  reconcile(ch);

  return {
    gains: [
      'Wounds full',
      'Mana full',
      `${res.classRes.label || 'Resource'} full`,
      `Armor to ${res.armor.current}`,
      gone.length ? 'Cleared ' + gone.join(', ') : 'No conditions to clear',
      left ? 'Still carrying ' + ch.conditions.join(', ') : null,
    ].filter(Boolean),
  };
}

/* ---- what used to be here ----

   Press On is written "usable twice per day, not consecutively", and this app
   used to ENFORCE the second half: using it set a flag, the Use button went
   dead, and a bar appeared asking the narrator to confirm a fight had happened
   before it would come back.

   That is the app deciding, which is the one thing it is not supposed to do.
   "Another fight first" is a judgement about what happened at the table, and
   the table is the only thing that knows — a scuffle in an alley counts if the
   narrator says it does. Blocking the button until somebody filled in a form
   about it made the rule the app's business instead of theirs.

   The count stays, because two a day is a number and a number can be counted.
   The rest of the rule lives on the button as a note. Nothing is stopped.

   `markCombatEnded` is kept as a no-op rather than deleted: `initiative.js`
   calls it when the order is cleared, and that is still the right place to
   hang anything later that genuinely wants to know a fight ended. */
export function markCombatEnded() { }

/** A new day: Press On and the Long Rest are available again. */
export function resetDay(ch) {
  const r = recoveryOf(ch);
  r.pressOnUsed = 0;
  r.longRestUsed = false;
}

/** Say what happened in the chat log, the way a roll does. */
export function postRecovery(ch, title, gains) {
  postNote({
    charName: ch.name || 'Unnamed',
    label: title,
    text: gains.length ? gains.join(' · ') : 'Nothing to recover',
  });
  toast(`${title}: ${gains.length ? gains.join(', ') : 'nothing to recover'}`);
}

/** The Recovery block for the Checks panel. */
export function recoveryBlock(ch, changed, block) {
  const r = recoveryOf(ch);
  const el = block('Recovery', 'What Press On gives this character');
  const left = pressOnLeft(ch);

  const drawer = document.createElement('div');
  drawer.className = 'smods';
  drawer.hidden = true;
  drawer.innerHTML = `
    <div class="smodgrid">
      <label>Uses a day <input type="number" min="0" max="9" data-rec="poUses" value="${r.poUses}"></label>
      <label>Resource <input type="number" min="0" data-rec="poResource" value="${r.poResource}"></label>
      <label>Mana <input type="number" min="0" data-rec="poMana" value="${r.poMana}"></label>
      <label>Repair <input type="text" data-rec="poArmor" value="${esc(r.poArmor)}" placeholder="d6"></label>
      <label>Healing <input type="text" data-rec="poHeal" value="${esc(r.poHeal)}" placeholder="d6"></label>
    </div>
    <div class="hint">Repair adds Crafting, healing adds Survival. Leave a field
      empty to skip that part. Press On also clears every condition lasting a
      minute or less; a long rest clears anything lasting a day or less.</div>
    <label class="recdesclbl">Press On description
      <textarea data-rec="poDesc" rows="3" placeholder="${esc(PO_TEXT)}">${esc(r.poDesc || '')}</textarea>
    </label>
    <label class="recdesclbl">Long Rest description
      <textarea data-rec="lrDesc" rows="3" placeholder="${esc(LR_TEXT)}">${esc(r.lrDesc || '')}</textarea>
    </label>`;

  el.querySelector('[data-cog]').addEventListener('click', () => { drawer.hidden = !drawer.hidden; });
  drawer.querySelectorAll('[data-rec]').forEach(i => i.addEventListener('change', () => {
    r[i.dataset.rec] = i.type === 'number' ? Math.max(0, +i.value || 0) : i.value.trim();
    changed(ch);
  }));

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="recrow">
      <span class="reclbl">Press On</span>
      <span class="recpips">${Array.from({ length: r.poUses }, (_, i) =>
        `<i class="recpip${i < left ? ' on' : ''}"></i>`).join('')}</span>
      <span class="recleft">${left}/${r.poUses}</span>
      <button class="tbbtn tb-init" data-rec-act="press"
        title="${esc(r.poDesc || PO_TEXT)}"
        ${left ? '' : 'disabled'}>Use</button>
    </div>
    ${r.poDesc ? `<div class="hint recdesc">${esc(r.poDesc)}</div>` : ''}
    <div class="recrow">
      <span class="reclbl">Long Rest</span>
      <span class="recnote">${r.longRestUsed ? 'Taken today' : '10 hours, somewhere safe'}</span>
      <button class="tbbtn tb-style" data-rec-act="rest" title="${esc(r.lrDesc || LR_TEXT)}"
        ${r.longRestUsed ? 'disabled' : ''}>Rest</button>
    </div>
    ${r.lrDesc ? `<div class="hint recdesc">${esc(r.lrDesc)}</div>` : ''}
    <div class="recrow">
      <button class="tbbtn" data-rec-act="reset">Reset the day</button>
    </div>`;

  wrap.querySelector('[data-rec-act=press]').addEventListener('click', () => {
    const out = pressOn(ch);
    if (!out) return toast('No Press On left today');
    postRecovery(ch, 'Press On', out.gains);
    changed(ch);
  });
  wrap.querySelector('[data-rec-act=rest]').addEventListener('click', () => {
    const out = longRest(ch);
    if (!out) return toast('A long rest has already been taken today');
    postRecovery(ch, 'Long Rest', out.gains);
    changed(ch);
  });
  wrap.querySelector('[data-rec-act=reset]').addEventListener('click', () => {
    resetDay(ch);
    toast('A new day: Press On and the long rest are back');
    changed(ch);
  });

  el.appendChild(drawer);
  el.appendChild(wrap);
  return el;
}
