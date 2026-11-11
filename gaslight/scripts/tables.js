/* Damage tables: what a hit does beyond its damage.

   From data/damage.json. The rule: roll 1d6 per extra success beyond the first
   (2 successes = 1 roll, 3 = 2 rolls) on the table matching the damage type.
   The roll itself is tableRoll() in scripts/check20/rulesref.js, which the
   Companion's rollDamageTable() calls too (S10).

   Tables are rolled from the Rules tab (the shared Rules section), or from the button an attack card
   shows when it earns them. */

import { $, toast } from './dom.js';
import { get, load } from './data.js';
import { addMsg, now, addPostHook } from './chat.js';
import { state } from './state.js';
import { successCount } from './dice.js';
import { conditionInfo } from './conditions.js';
import { tableKey as keyIn, tableRoll } from '../../scripts/check20/rulesref.js';

export const ensureTableData = () => load('damage');
export const damageTables = () => get('damage')?.types || {};
export const damageRule = () => get('damage')?.rule || '';

/** Display order of table groups, as the website has it (scripts/check20/rulesref.js). */
export { TABLE_GROUPS } from '../../scripts/check20/rulesref.js';

/** "⚔️ Slashing" or "slashing" -> "Slashing", or null if there is no such table. */
export const tableKey = type => keyIn(damageTables(), type);

/** Roll a damage table one or more times and post the result. */
export async function rollDamageTable(type, { times = 1, charName = '' } = {}) {
  try { await ensureTableData(); } catch { return toast('Damage tables could not be loaded'); }
  // One die the size of the table per roll, the same rule on both apps (S10).
  const msg = tableRoll(damageTables(), type, { times, charName, effectOf: r => conditionInfo(r)?.effect || '' });
  if (!msg) return toast(`There is no ${type} table`);
  addMsg({ ...msg, time: now() });
}

/* With auto-roll on, an attack that earns its table does not wait to be asked.
   The narrator sets the bar in Settings; below it the card keeps its button. */
function autoRoll(m) {
  const s = state.settings || {};
  if (!s.autoRollTables || m.type !== 'roll' || !m.attack || !m.damage?.type) return;
  const successes = successCount(m.total);
  if (successes < Math.max(2, s.autoRollAt || 2)) return;
  rollDamageTable(m.damage.type, { times: successes - 1, charName: m.charName || '' });
}

/** Attack cards carry a button for the table they earned; one listener serves them all. */
export function initTables() {
  addPostHook(autoRoll);

  /* The book, at boot. It is one small file and two things want it before
     anybody asks: auto-roll, which fires on the first attack of the night, and
     the damage-type list on an attack form, which is an empty dropdown until
     this lands. Failing is fine — both fall back to asking for it. */
  ensureTableData().catch(() => { });

  $('chatlog').addEventListener('click', e => {
    // The shared card's button (scripts/check20/cards.js), the same on the phone.
    const b = e.target.closest('[data-c20="dmgtable"]');
    if (!b || b.disabled) return;
    b.disabled = true;
    b.textContent = 'Rolled';
    rollDamageTable(b.dataset.type, { times: +b.dataset.rolls || 1, charName: b.dataset.who || '' });
  });
}
