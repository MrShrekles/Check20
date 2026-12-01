/* The Narrator sheet's Party tab (S19): who the party is right now, and who
   has what loyalty with whom. Both are drawn by the Party panel's own
   functions (partypanel.js), read only; a name opens that sheet. */

import { state } from './state.js';
import { partyRosterHTML, openPartyRow, loyaltyGridHTML } from './partypanel.js';

function draw(el) {
  el.innerHTML = `
    <div class="sblock"><h4>Party</h4>${partyRosterHTML()}</div>
    <div class="sblock"><h4>Loyalty</h4>${loyaltyGridHTML(state.chars)}</div>`;
  el.addEventListener('click', e => openPartyRow(e.target));
}

/* The two blocks as they would be drawn: cheap for a party's worth. */
const signature = () => partyRosterHTML() + loyaltyGridHTML(state.chars);

export const partyPane = { draw, signature };
