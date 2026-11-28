/* Quick actions for a token that is bound to a character.

   Clicking such a token with Select opens this card next to it: wounds and
   armor steppers, damage, conditions at a glance, and a way into the full
   sheet. Tokens with no character behind them fall through to the ordinary
   item property popup. */

import { state } from './state.js';
import { $, esc, safeColor } from './dom.js';
import { requestDraw, anchorCardBeside } from './view.js';
import { w2s, drawnY } from './geometry.js';
import { woundsMax, reconcile, applyDamage, checkTotal, checkLabel } from './character.js';
import { disadvantageFor, conditionPickerHTML, wireConditionPicker } from './conditions.js';
import { rollCheck } from './chat.js';
import { openSheet, refreshSheet } from './sheet.js';
import { renderRoster } from './roster.js';
import { showPopFor, narratorOnlyChanged } from './props.js';
import { narratorOnlyHTML, wireNarratorOnly } from './itemflags.js';
import { attackWith } from './gear.js';
import { equippedOf, slotOf } from '../../scripts/check20/inventory.js';
import { KIND_ICON } from '../../scripts/check20/sheet/sections/inventory.js';
import { askRoll } from './rolltray.js';
import { isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { noteHTML, wireNote, noteReadable, playerNoteHTML, wirePlayerNote } from './tokennote.js';
import { presenceOf, stepPlayerVitals, damagePlayerVitals, publishMyNote } from './sync.js';
import { viewPlayerSheet } from './sheetwin.js';
import { presenceVitals } from '../../scripts/check20/narratorset.js';

let tokenItem = null;
const condUI = { open: false, query: '' };

/* Damage is an icon in the header that opens a box (hand check 2026-11-28):
   most hits are a click on a stepper, so a standing damage row was room
   spent on the rare case. Enter applies, Escape shuts it. */
let dmgOpen = false;
const hitBtn = () => `<button class="icobtn tchit${dmgOpen ? ' lit' : ''}" data-tc="hit" title="Damage: type an amount, Armor takes it first">
        <svg viewBox="0 0 24 24"><path d="M12 2l2.2 5.6L20 6l-3.2 5 4.2 3.6-5.6.6L14.6 21 12 16.4 9.4 21l-.8-5.8L3 14.6 7.2 11 4 6l5.8 1.6z"/></svg>
      </button>`;
const dmgRow = () => (dmgOpen ? `<div class="tcrow">
      <span class="tclbl">Damage</span>
      <input type="number" min="0" id="tcDmg" class="tcdmg" placeholder="0">
      <button class="tcstep" data-tc="dmg" title="Apply damage">✓</button>
    </div>` : '');
function wireDamageBox(card) {
  const input = card.querySelector('#tcDmg');
  if (!input) return;
  input.focus();
  input.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') { ev.preventDefault(); card.querySelector('[data-tc="dmg"]')?.click(); }
    if (ev.key === 'Escape') { ev.stopPropagation(); dmgOpen = false; refreshTokenCard(); }
  });
}

export const characterFor = it =>
  it && it.charId ? state.chars.find(c => c.id === it.charId) || null : null;

export function hideTokenCard() {
  $('tokenCard').classList.remove('on');
  tokenItem = null;
  dmgOpen = false;
}

/** Re-render in place if the card is showing. */
export function refreshTokenCard() {
  if (tokenItem) showTokenCard(tokenItem);
}

/* A token the Narrator placed for somebody on the Companion (S6b A2): no
   character on this table, only the summary their phone writes to the room.
   The card shows that and steps it; the phone applies the change. */
const roomPlayerOf = it =>
  (it && !it.charId && it.playerUid && !isPlayerMode() && !state.playerView) ? presenceOf(it.playerUid) : null;

/** Does this token open the quick card (a character, or a Companion player)? */
export const hasTokenCard = it => !!(characterFor(it) || roomPlayerOf(it));

function showPlayerCard(it, p) {
  tokenItem = it;
  const v = presenceVitals(p) || { woundsCur: 0, woundsMax: 0, armor: 0, conditions: [] };
  const card = $('tokenCard');
  const note = noteHTML(it, { editable: true, readable: true })
    + playerNoteHTML(it, { editable: false, readable: true });
  card.innerHTML = `
    <div class="tchead">
      <span class="rdot" style="background:${safeColor(it.color)}"></span>
      <b class="tcname">${esc(p.name || it.name || 'Player')}</b>
      ${hitBtn()}
      <button class="icobtn" data-tc="close" title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="tcpair">
      <div class="tcrow">
        <span class="tclbl">Armor</span>
        <button class="tcstep" data-tc="ar-" title="−1">−</button>
        <span class="tcval">${v.armor}</span>
        <button class="tcstep" data-tc="ar+" title="+1">+</button>
      </div>
      <div class="tcrow">
        <span class="tclbl">Wounds</span>
        <button class="tcstep" data-tc="hp-" title="−1">−</button>
        <span class="tcval">${v.woundsCur}/${v.woundsMax}</span>
        <button class="tcstep" data-tc="hp+" title="+1">+</button>
      </div>
    </div>
    ${dmgRow()}
    ${v.conditions.length ? `<div class="tcrow"><span class="tclbl">Conditions</span><span class="tcval">${esc(v.conditions.join(', '))}</span></div>` : ''}
    ${note}
    <p class="hint">On the Companion: changes here reach their phone.</p>
    <div class="tcbtns util">
      <button class="tbbtn tb-book" data-tc="sheet">Sheet</button>
      <button class="tbbtn tb-style" data-tc="mark" title="Mark, colour and size">Style</button>
    </div>`;

  wireNote(card, it, requestDraw);
  anchorCardBeside(card, it, w2s(it.x, drawnY(it)), state.grid.size, state.cam.z);
  card.classList.add('on');
  wireDamageBox(card);

  card.onclick = e => {
    const a = e.target.closest('[data-tc]')?.dataset.tc;
    if (!a) return;
    const uid = it.playerUid;
    if (a === 'close') return hideTokenCard();
    if (a === 'hit') { dmgOpen = !dmgOpen; return refreshTokenCard(); }
    if (a === 'mark') { hideTokenCard(); return showPopFor(it); }
    if (a === 'sheet') { hideTokenCard(); return viewPlayerSheet(uid, p.name || it.name); }
    if (a === 'hp-') stepPlayerVitals(uid, 'wounds', -1);
    if (a === 'hp+') stepPlayerVitals(uid, 'wounds', 1);
    if (a === 'ar-') stepPlayerVitals(uid, 'armor', -1);
    if (a === 'ar+') stepPlayerVitals(uid, 'armor', 1);
    if (a === 'dmg') {
      const input = card.querySelector('#tcDmg');
      if (!damagePlayerVitals(uid, input.value)) return;
      input.value = '';
      dmgOpen = false;
    }
    refreshTokenCard();
    requestDraw();
  };
}

/* ---- equipped, on the card (hand check 2026-11-27) ----
   Two to a row: the slot's picture (the sheet's own), the name, and its
   number: damage for a weapon, Armor for armor and a shield. */
const rollsAttack = e => slotOf(e) === 'weapon' && !!String(e?.check || '').trim();

function equippedHTML(eq) {
  if (!eq.length) return '';
  return `<div class="tceq">${eq.map((e, i) => {
    const slot = slotOf(e);
    const ar = Number(e.armor ?? e.armorRating) || 0;
    const stat = slot === 'weapon' ? String(e.damage || '') : ar ? `+${ar}` : '';
    const icon = KIND_ICON[slot === 'weapon' ? 'weapon' : slot === 'fashion' ? 'kit' : 'armour'];
    const tip = rollsAttack(e) ? `Attack (${e.check})` : 'Open Inventory';
    return `<button type="button" class="tceqi${rollsAttack(e) ? ' atk' : ''}${e.fav ? ' fav' : ''}" data-tc="eq:${i}"
        title="${esc(`${e.name || 'Item'}: ${tip}`)}"><span class="tceqico" aria-hidden="true">${icon}</span><b>${esc(e.name || 'Item')}</b>${stat ? `<small>${esc(stat)}</small>` : ''}</button>`;
  }).join('')}</div>`;
}

export function showTokenCard(it) {
  if (it !== tokenItem) dmgOpen = false;
  const ch = characterFor(it);
  const rp = ch ? null : roomPlayerOf(it);
  if (rp) return showPlayerCard(it, rp);
  if (!ch) return hideTokenCard();
  tokenItem = it;
  reconcile(ch);

  const card = $('tokenCard');
  const wm = woundsMax(ch);
  /* Everything in hand or worn, starred first in each slot (hand check
     2026-11-27; it was the first three weapons). A weapon with a check rolls
     its attack, as before; anything else opens Inventory. */
  const eq = equippedOf(ch);
  const spellCount = (ch.favoriteSpells || []).length;
  /* The note is the narrator's to write. A player sees it on their own token,
     read-only: their edits would never reach the room, since the narrator's
     board is the one that is published. */
  const asPlayer = isPlayerMode() || state.playerView;
  const readable = noteReadable(it, asPlayer, PLAYER_CHAR_ID);
  /* B14b: the player writes a note of their own on their own token; the
     Narrator reads it here and in the order and the group card. */
  const note = noteHTML(it, { editable: !asPlayer, readable })
    + playerNoteHTML(it, { editable: asPlayer && it.charId === PLAYER_CHAR_ID, readable });

  card.innerHTML = `
    <div class="tchead">
      <span class="rdot" style="background:${safeColor(ch.color)}"></span>
      <b class="tcname" data-tc-name contenteditable="true" spellcheck="false"
        title="Click to rename">${esc(ch.name || 'Unnamed')}</b>
      ${hitBtn()}
      ${narratorOnlyHTML(it, !asPlayer)}
      <button class="icobtn" data-tc="close" title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="tcpair">
      <div class="tcrow">
        <span class="tclbl">Armor</span>
        <button class="tcstep" data-tc="ar-" title="−1">−</button>
        <span class="tcval">${ch.res.armor.current}/${ch.res.armor.max}</span>
        <button class="tcstep" data-tc="ar+" title="+1">+</button>
      </div>
      <div class="tcrow">
        <span class="tclbl">Wounds</span>
        <button class="tcstep" data-tc="hp-" title="−1">−</button>
        <span class="tcval">${ch.res.hp.current}/${wm}</span>
        <button class="tcstep" data-tc="hp+" title="+1">+</button>
      </div>
    </div>
    ${dmgRow()}
    <div class="tcrow">
      <span class="tclbl">Height</span>
      <button class="tcstep" data-tc="fly-" title="Down">&minus;</button>
      <span class="tcval${it.elev ? ' aloft' : ''}">${it.elev ? `${it.elev > 0 ? '+' : ''}${it.elev}` : 'ground'}</span>
      <button class="tcstep" data-tc="fly+" title="Up">+</button>
    </div>
    ${conditionPickerHTML(ch, condUI.query, condUI.open)}
    ${note}
    ${equippedHTML(eq)}
    <div class="tcbtns">
      <button class="tbbtn tb-init" data-tc="check" title="Roll any check, with the tray">Check</button>
      ${spellCount ? `<button class="tbbtn tb-book" data-tc="go:spells">Spells <b>${spellCount}</b></button>` : ''}
    </div>
    <div class="tcbtns util">
      <button class="tbbtn tb-book" data-tc="sheet">Sheet</button>
      <button class="tbbtn tb-style" data-tc="mark" title="Mark, colour and size">Style</button>
    </div>`;

  /* Renaming a character here renames the character, and every token bound
     to it follows on the next paint. */
  const nameEl = card.querySelector('[data-tc-name]');
  nameEl.addEventListener('blur', () => {
    const v = nameEl.textContent.trim();
    if (v && v !== ch.name) {
      ch.name = v;
      for (const t of state.items) if (t.charId === ch.id) t.name = v;
    }
    syncAfterEdit(ch);
  });
  nameEl.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') { ev.preventDefault(); nameEl.blur(); }
    if (ev.key === 'Escape') { nameEl.textContent = ch.name || 'Unnamed'; nameEl.blur(); }
  });

  wireConditionPicker(card, ch, condUI, () => syncAfterEdit(ch));
  wireNote(card, it, requestDraw);
  wirePlayerNote(card, it, text => { publishMyNote(text); requestDraw(); });
  wireNarratorOnly(card, it, narratorOnlyChanged);

  anchorCardBeside(card, it, w2s(it.x, drawnY(it)), state.grid.size, state.cam.z);
  card.classList.add('on');
  wireDamageBox(card);

  card.onclick = e => {
    const a = e.target.closest('[data-tc]')?.dataset.tc;
    if (!a) return;
    if (a === 'close') return hideTokenCard();
    if (a === 'hit') { dmgOpen = !dmgOpen; return refreshTokenCard(); }
    // The mark picker lives in the property panel, which a carded token never
    // opens on its own. This is the way in.
    if (a === 'mark') {
      hideTokenCard();
      return showPopFor(it);
    }
    if (a === 'sheet') {
      hideTokenCard();
      return openSheet(ch);
    }
    if (a.startsWith('eq:')) {
      const e = eq[+a.slice(3)];
      if (rollsAttack(e)) return attackWith(ch, e);
      hideTokenCard();
      return openSheet(ch, 'gear');
    }

    /* Any check, not one the card picked. Agility was only ever there because
       something had to be, and a card that offers one of ten checks is telling
       the player the other nine do not exist. */
    if (a === 'check') {
      const start = 'agi';
      const dis = disadvantageFor(ch, start);
      return askRoll({
        charName: ch.name || 'Unnamed', labelBase: '', label: checkLabel(start),
        mod: checkTotal(ch, start),
        rollType: dis ? 'dis' : 'flat', conditions: ch.conditions,
      }, {
        forcedBy: dis,
        checks: { key: start, suggested: [], whyShort: '' },
        modFor: k => checkTotal(ch, k),
        disFor: k => disadvantageFor(ch, k),
      }, rollCheck);
    }

    if (a.startsWith('go:')) {
      hideTokenCard();
      return openSheet(ch, a.slice(3));
    }
    /* A step is one cell, whatever a cell measures — five feet on a
       battlemap, ten miles on a world map. Flying is a position, not a
       condition, so it lives on the token rather than the sheet. */
    if (a === 'fly+' || a === 'fly-') {
      const per = Number(state.scale?.per) > 0 ? Number(state.scale.per) : 5;
      it.elev = Math.round(((+it.elev || 0) + (a === 'fly+' ? per : -per)) * 10) / 10;
      if (!it.elev) delete it.elev;
      requestDraw();
    }
    if (a === 'hp-') ch.res.hp.current = Math.max(0, ch.res.hp.current - 1);
    if (a === 'hp+') ch.res.hp.current = Math.min(wm, ch.res.hp.current + 1);
    if (a === 'ar-') ch.res.armor.current = Math.max(0, ch.res.armor.current - 1);
    if (a === 'ar+') ch.res.armor.current = Math.min(ch.res.armor.max, ch.res.armor.current + 1);
    if (a === 'dmg') {
      const input = card.querySelector('#tcDmg');
      if (!applyDamage(ch, input.value)) return;
      input.value = '';
      dmgOpen = false;
    }
    syncAfterEdit(ch);
  };
}

function syncAfterEdit(ch) {
  reconcile(ch);
  renderRoster();
  refreshSheet(ch);
  refreshTokenCard();
  requestDraw();
}
