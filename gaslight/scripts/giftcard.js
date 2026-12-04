/* Somebody sent you something: the popup that asks before it lands.

   The companion applies a gift the moment the document arrives — it pushes it
   onto the sheet, toasts, and deletes the gift. That is fine most of the time
   and wrong exactly when it matters: an item appearing on your sheet with no
   warning is a nice surprise when somebody hands you a sword and a bad one
   when it is a cursed thing you would have refused, or when the narrator
   misread the room and sent it to the wrong person.

   So this side asks. **Turning it down is not a bin** — a refused item goes
   into the party's pile, because somebody still owns it and the pile is where
   a thing with no owner lives. The dialog says so before you press anything.

   Gifts queue. Three arriving at once is three questions, one at a time, in
   the order they came. */

import { state } from './state.js';
import { $, esc, toast } from './dom.js';
import { isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { acceptGift, declineGift, addToPile } from './loot.js';
import { receiveTransfer, fromLabel } from '../../scripts/check20/inventory.js';
import { activeCharacterId, refreshSheet } from './sheet.js';
import { addMsg, now } from './chat.js';
import { id } from './state.js';

const queue = [];
let showing = null;

/* Where an accepted item goes.

   A player has exactly one character and it is theirs. A narrator has whoever
   is set in the rail, which is the one they are looking at — and if there is
   nobody at all the item goes to the party rather than nowhere. The dialog
   prints this, so the question is never "accept into what". */
function target() {
  if (isPlayerMode()) return state.chars.find(c => c.id === PLAYER_CHAR_ID) || null;
  const set = activeCharacterId();
  return state.chars.find(c => c.id === set) || null;
}

/** Queue a gift, and show it if nothing else is up. */
export function offerGift(gift) {
  if (!gift) return;
  queue.push(gift);
  if (!showing) next();
}

function next() {
  showing = queue.shift() || null;
  const dlg = $('giftDialog');
  if (!dlg) return;
  if (!showing) {
    dlg.classList.remove('on');
    return;
  }
  render(showing, dlg);
}

function lineOf(g) {
  return [g.damage, g.damageType, g.range, g.armorRating ? `${g.armorRating} armor` : '']
    .filter(Boolean).join(' · ');
}

function render(g, dlg) {
  const ch = target();
  const where = ch ? `${ch.name || 'your character'}&rsquo;s kit` : 'the party&rsquo;s loot';
  const line = lineOf(g);

  dlg.innerHTML = `
    <div class="giftbox">
      <div class="gifthead">
        <span class="giftfrom">${esc(g.fromName || 'Someone')} sent you something</span>
        ${queue.length ? `<span class="giftmore">${queue.length} more waiting</span>` : ''}
      </div>
      <div class="giftitem">
        <b>${esc(g.name || 'An item')}</b>
        ${line ? `<small>${esc(line)}</small>` : ''}
        ${g.desc ? `<p>${esc(g.desc)}</p>` : ''}
        ${g.amount > 1 ? `<small>x${esc(g.amount)}</small>` : ''}
        ${fromLabel(g) ? `<span class="giftcat">${esc(fromLabel(g))}</span>` : ''}
        ${g.category && g.category !== 'gear'
    ? `<span class="giftcat">${esc(g.category)}</span>` : ''}
      </div>
      <div class="giftacts">
        <button class="tbbtn tb-init" data-gift="yes">Take it</button>
        <button class="tbbtn" data-gift="no">No thanks</button>
      </div>
      <p class="gifthint">Taking it puts it in ${where}.
        Turning it down puts it in the party&rsquo;s loot, not in the bin.</p>
    </div>`;
  dlg.classList.add('on');

  dlg.onclick = e => {
    const a = e.target.closest('[data-gift]')?.dataset.gift;
    if (!a) return;
    if (a === 'yes') take(g); else refuse(g);
  };
}

async function take(g) {
  const ch = target();
  const entry = await acceptGift(g);
  if (ch) {
    ch.equipment ||= [];
    receiveTransfer(ch, entry, { shape: 'table', makeId: id, toName: ch.name || '' });
    refreshSheet(ch);
    toast(`${g.name || 'It'} is in ${ch.name || 'your'} kit`);
  } else {
    /* Nobody set in the rail. Rather than refusing the gift or guessing a
       character, it goes where a thing with no owner goes. */
    await addToPile(entry);
    toast(`${g.name || 'It'} went into the party's loot. Nobody is set as the active character`);
  }
  addMsg({
    type: 'sys',
    text: `${ch?.name || 'The party'} took ${g.name || 'an item'} from ${g.fromName || 'someone'}.`,
    time: now(),
  });
  next();
}

async function refuse(g) {
  await declineGift(g);
  toast(`${g.name || 'It'} went into the party's loot`);
  addMsg({
    type: 'sys',
    text: `${g.name || 'An item'} from ${g.fromName || 'someone'} went into the party's loot instead.`,
    time: now(),
  });
  next();
}
