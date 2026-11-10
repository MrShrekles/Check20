/* Other Gains: anything picked up in play that is not a step, an item or a
   check point (a boon from a god, a scar, a title, a favour owed).

   One list, `ch.progression.otherGains`, an array of plain strings. The
   Companion shows the same list in two places (Features and Progression) and
   so does this: the Features panel calls it Other Gains, the Progression panel
   Custom Gains, and both edit the one array. The shape carries it both ways
   (scripts/check20/shape.js). */

import { esc } from './dom.js';
import { bindDragReorder } from './reorder.js';
import { addOtherGain, removeOtherGain, MAX_GAIN_LEN } from '../../scripts/check20/othergains.js';

/* The pure part (add, remove) moved to scripts/check20/othergains.js in one-sheet S8; the
   Features section draws Other Gains on both apps. This block is the table's Progression
   panel's Custom Gains. */
export { addOtherGain, removeOtherGain };

const MAX_LEN = MAX_GAIN_LEN;

/**
 * The block, as an `.sblock`. `title` is 'Other Gains' or 'Custom Gains'.
 * @param {object} ch
 * @param {(ch: object) => void} onChanged
 * @param {string} title
 */
export function otherGainsBlock(ch, onChanged, title = 'Other Gains') {
  const gains = Array.isArray(ch.progression?.otherGains) ? ch.progression.otherGains : [];
  const el = document.createElement('div');
  el.className = 'sblock';
  el.innerHTML = `
    <h4>${esc(title)}</h4>
    <div class="gainlist">
      ${gains.length ? gains.map((g, i) => `
        <div class="gainrow" data-drag-idx="${i}">
          <span class="draghandle" title="Drag to reorder">
            <svg viewBox="0 0 24 24"><path d="M8 7h.01M8 12h.01M8 17h.01M16 7h.01M16 12h.01M16 17h.01"/></svg>
          </span>
          <span class="gaintext">${esc(g)}</span>
          <button class="gaindel" data-gain-del="${i}" title="Remove" aria-label="Remove ${esc(g)}">&times;</button>
        </div>`).join('')
      : '<div class="hint">Anything gained during play that is not a step or an item.</div>'}
    </div>
    <div class="gainadd">
      <input type="text" maxlength="${MAX_LEN}" placeholder="Ability, boon, title or note" aria-label="New gain">
      <button class="tbbtn" data-gain-add>Add</button>
    </div>`;

  const input = el.querySelector('.gainadd input');
  const add = () => { if (addOtherGain(ch, input.value)) onChanged(ch); };
  el.querySelector('[data-gain-add]').addEventListener('click', add);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  el.querySelectorAll('[data-gain-del]').forEach(b => b.addEventListener('click', () => {
    if (removeOtherGain(ch, +b.dataset.gainDel)) onChanged(ch);
  }));
  if (gains.length) bindDragReorder(el.querySelector('.gainlist'), gains, () => onChanged(ch));
  return el;
}
