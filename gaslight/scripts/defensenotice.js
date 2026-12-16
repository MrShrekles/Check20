/* The Narrator's warning when damage meets a monster's defense.

   Only the Narrator is told, in the toast, and nothing is blocked or changed:
   the damage math is the table's to settle. The roll tray calls this where
   the damage type and the target token are both known (an attack or spell
   aimed at a token); numeric Damage buttons on a card carry no type, so they
   cannot warn. The monster is found by name in the flattened book, so a
   variation's own defenses count. */

import { toast } from './dom.js';
import { allMonsters } from './monsters.js';
import { isPlayerMode } from './session.js';
import { defenseNotice } from '../../scripts/check20/monsterdefenses.js';

/** The book entry for a token (by its monster name), or null. */
export const monsterOf = token => {
  const name = String(token?.monster || '').trim().toLowerCase();
  return name ? allMonsters().find(m => String(m.name).trim().toLowerCase() === name) || null : null;
};

/** Toast the notice for `type` damage (or a condition) aimed at `token`; the text, or '' when nothing was said. */
export function warnDefense(token, type) {
  if (isPlayerMode()) return '';
  const what = String(type ?? '').replace(/[^\x20-\x7E]/g, '').trim();
  const m = what ? monsterOf(token) : null;
  const text = m ? defenseNotice(m, token.name || m.name, what) : '';
  if (text) toast(text);
  return text;
}
