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
import { reconcile } from './character.js';
import { allConditions } from './conditions.js';
import { postNote } from './chat.js';

import {
  recoveryOf, pressOnLeft, resetDay, PO_TEXT, LR_TEXT,
  pressOn as sharedPressOn, longRest as sharedLongRest,
} from '../../scripts/check20/recovery.js';

/* The rules moved to scripts/check20/recovery.js in one-sheet S7; these keep
   the table's names, read the durations from the loaded conditions and keep
   the character reconciled, as before. */
export { recoveryOf, pressOnLeft, resetDay };

const durationOf = name => allConditions().find(c => c.name === name)?.duration || '';

export function pressOn(ch) {
  const out = sharedPressOn(ch, { durationOf, roll: f => rollFormula(f)?.total || 0 });
  if (out) reconcile(ch);
  return out;
}

export function longRest(ch) {
  const out = sharedLongRest(ch, { durationOf });
  if (out) reconcile(ch);
  return out;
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
