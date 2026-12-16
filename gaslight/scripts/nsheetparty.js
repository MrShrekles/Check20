/* The Narrator sheet's Party tab (S19): who the party is right now, and who
   has what loyalty with whom, and the NPCs: the scene's tokens with a sheet or
   a stat block that are not a player's. All are drawn by the Party panel's own
   functions (partypanel.js), read only; a name opens that sheet or card, the
   one its token opens (the sheet, or the stat card). The NPC and Party buttons
   move a table character between the two lists (`sheet.npcs`). */

import { state } from './state.js';
import { partyRosterHTML, npcRosterHTML, openPartyRow, loyaltyGridHTML } from './partypanel.js';
import { openSheet } from './sheet.js';
import { showStatCard } from './statcard.js';
import { setNpc } from './nsheetdata.js';

/* A token's own action: a character's sheet, else its stat block's card. */
function openNpcToken(id) {
  const it = state.items.find(x => x.id === id);
  if (!it) return;
  const ch = it.charId ? state.chars.find(c => c.id === it.charId) : null;
  if (ch) openSheet(ch);
  else if (it.stat) showStatCard(it);
}

function draw(el, ctx) {
  el.innerHTML = `
    <div class="sblock"><h4>Party</h4>${partyRosterHTML()}</div>
    <div class="sblock"><h4>NPCs</h4>${npcRosterHTML()}</div>
    <div class="sblock"><h4>Loyalty</h4>${loyaltyGridHTML(state.chars)}</div>`;
  el.addEventListener('click', e => {
    const mv = e.target.closest('[data-npc-char]');
    if (mv) {
      setNpc(ctx.sheet, mv.dataset.npcChar, !!mv.dataset.npcOn);
      return ctx.redraw();
    }
    const npc = e.target.closest('[data-npc-item]');
    if (npc) return openNpcToken(npc.dataset.npcItem);
    openPartyRow(e.target);
  });
}

/* The blocks as they would be drawn: cheap for a party's worth. It moves when
   a token is added, removed, hurt or renamed, or a character changes. */
const signature = () => partyRosterHTML() + npcRosterHTML() + loyaltyGridHTML(state.chars);

export const partyPane = { draw, signature };
