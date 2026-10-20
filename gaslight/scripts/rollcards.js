/* Chat cards, the table's way.

   What a card says is no longer decided here. `cardModel()` and
   `renderCard()` in scripts/check20/cards.js draw every message type either
   app posts, so a phone weapon attack, a narrator's recovery card and a
   table note come out the same on both screens (G0.6). This file is only the
   table's say in how: glossary terms linked, the damage table offered only
   when there is one and auto-roll has not already rolled it, Provoke as a
   line rather than a button (the table has no "Provoke!" post of its own).

   The look is styles/rollcards.css, on the shared c20-* class names. */

import { linkTerms } from './glossary.js';
import { state } from './state.js';
import { successCount } from './dice.js';
import { cardModel, renderCard } from '../../scripts/check20/cards.js';
import { tableKey } from './tables.js';

/* Two or more successes on a hit earns rolls on the damage-type table. With
   auto-roll on, the table has already been rolled, so there is no button. */
const tableFor = m => type => {
  const set = state.settings || {};
  if (set.autoRollTables && successCount(m.total) >= Math.max(2, set.autoRollAt || 2)) return null;
  return tableKey(type);
};

/** One message as card HTML, and the model it was drawn from. `emojiTools` is
    the animation bar a big emoji gets. */
export function drawCard(m, { uid = null, emojiTools = '' } = {}) {
  const model = cardModel(m, { uid });
  const html = renderCard(model, {
    inline: linkTerms,
    tableKey: tableFor(m),
    provokeButton: false,
    initiative: false,
    showWho: true,
    emojiTools,
  });
  return { model, html };
}
