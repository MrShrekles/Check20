/* Rally and Got Your Back (S16): the two Half-Actions on a party member's row.

   Play carries them for one tap in a fight, and the Loyalty tab beside the
   rest of that row (S18). Written once for both. Each spends on this sheet and
   says so in the chat; nobody's device writes another player's sheet. */

import { esc } from './html.js';
import { partyRows, partyMember, rallyLoyalty, spendLoyalty, rallyLine, backLine } from '../loyalty.js';

/** The controls for row `i` of partyRows. */
export const loyaltyActionsHtml = (r, i) => `
      <button type="button" class="tbbtn" data-rally="${i}"${r.loyalty < 1 && !r.freeRally ? ' disabled' : ''}
        title="Spend 1: they gain an extra Off-Action this round">Rally${r.freeRally ? ' (free)' : ''}</button>
      <select data-back-n="${i}" aria-label="Loyalty to spend on ${esc(r.name)}"${r.loyalty < 1 ? ' disabled' : ''}>
        ${Array.from({ length: Math.max(1, r.loyalty) }, (_, n) => `<option value="${n + 1}">+${n + 1}</option>`).join('')}
      </select>
      <button type="button" class="tbbtn" data-back="${i}"${r.loyalty < 1 ? ' disabled' : ''}
        title="They add what you spend to their next check">Got Your Back</button>`;

/**
 * A tap on one of them. `el` is the section's root, where the amount is read.
 * @returns {boolean} false when the button was neither
 */
export function useLoyaltyAction(host, ch, el, t) {
  if (!t.dataset.rally && !t.dataset.back) return false;
  const i = +(t.dataset.rally ?? t.dataset.back);
  const row = partyRows(ch, host.room?.() || null)[i];
  if (!row) return true;
  const who = ch.name || 'Someone';
  const entry = partyMember(ch, row);
  let text = '';
  if (t.dataset.rally) {
    const cost = rallyLoyalty(entry);
    if (cost !== null) text = rallyLine(who, entry.name, cost, entry.loyalty);
  } else {
    const n = +el.querySelector(`[data-back-n="${i}"]`)?.value || 1;
    if (spendLoyalty(entry, n)) text = backLine(who, entry.name, n, entry.loyalty);
  }
  if (text) {
    host.say({ type: 'sys', text, shared: true });
    host.changed(ch, 'party');
  }
  return true;
}
