/* Quick actions for a token that is bound to a character.

   Clicking such a token with Select opens this card next to it: wounds and
   armor steppers, damage, conditions at a glance, and a way into the full
   sheet. Tokens with no character behind them fall through to the ordinary
   item property popup. */

import { state } from './state.js';
import { $, esc, safeColor } from './dom.js';
import { requestDraw, anchorCardBeside } from './view.js';
import { w2s, drawnY } from './geometry.js';
import { woundsMax, reconcile, applyDamage } from './character.js';
import { conditionPickerHTML, wireConditionPicker } from './conditions.js';
import { openSheet, refreshSheet } from './sheet.js';
import { renderRoster } from './roster.js';
import { menuButtonsHTML, wireMenuButtons } from './tokenmenu.js';
import { attackWith } from './gear.js';
import { equippedOf, slotOf } from '../../scripts/check20/inventory.js';
import { KIND_ICON } from '../../scripts/check20/sheet/sections/inventory.js';
import { isPlayerMode } from './session.js';
import { presenceOf, stepPlayerVitals, damagePlayerVitals } from './sync.js';
import { viewPlayerSheet } from './sheetwin.js';
import { presenceVitals } from '../../scripts/check20/narratorset.js';
import { damageBox, vitalsHTML } from './cardtop.js';

let tokenItem = null;
const condUI = { open: false, query: '' };

/* The damage box and the Armor and Wounds pair: cardtop.js, shared with the
   monster and stat cards (hand check 2026-11-30). */
const dmg = damageBox('data-tc');

export const characterFor = it =>
  it && it.charId ? state.chars.find(c => c.id === it.charId) || null : null;

export function hideTokenCard() {
  $('tokenCard').classList.remove('on');
  tokenItem = null;
  dmg.open = false;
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
  card.innerHTML = `
    <div class="tchead">
      <span class="rdot" style="background:${safeColor(it.color)}"></span>
      <b class="tcname">${esc(p.name || it.name || 'Player')}</b>
      ${dmg.hit()}
      ${menuButtonsHTML(it)}
      <button class="icobtn" data-tc="close" title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    ${vitalsHTML('data-tc', { armor: v.armor, wounds: `${v.woundsCur}/${v.woundsMax}` })}
    ${dmg.row()}
    ${v.conditions.length ? `<div class="tcrow"><span class="tclbl">Conditions</span><span class="tcval">${esc(v.conditions.join(', '))}</span></div>` : ''}
    <p class="hint">On the Companion: changes here reach their phone.</p>
    <div class="tcbtns util">
      <button class="tbbtn tb-book" data-tc="sheet">Sheet</button>
    </div>`;

  wireMenuButtons(card, it, hideTokenCard, showTokenCard);
  anchorCardBeside(card, it, w2s(it.x, drawnY(it)), state.grid.size, state.cam.z);
  card.classList.add('on');
  dmg.wire(card, refreshTokenCard);

  card.onclick = e => {
    const a = e.target.closest('[data-tc]')?.dataset.tc;
    if (!a) return;
    const uid = it.playerUid;
    if (a === 'close') return hideTokenCard();
    if (a === 'hit') { dmg.open = !dmg.open; return refreshTokenCard(); }
    if (a === 'sheet') { hideTokenCard(); return viewPlayerSheet(uid, p.name || it.name); }
    if (a === 'hp-') stepPlayerVitals(uid, 'wounds', -1);
    if (a === 'hp+') stepPlayerVitals(uid, 'wounds', 1);
    if (a === 'ar-') stepPlayerVitals(uid, 'armor', -1);
    if (a === 'ar+') stepPlayerVitals(uid, 'armor', 1);
    if (a === 'dmg') {
      if (!damagePlayerVitals(uid, dmg.value(card))) return;
      dmg.open = false;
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
  if (it !== tokenItem) dmg.open = false;
  const ch = characterFor(it);
  const rp = ch ? null : roomPlayerOf(it);
  if (rp) return showPlayerCard(it, rp);
  if (!ch) return hideTokenCard();
  tokenItem = it;
  reconcile(ch);

  const card = $('tokenCard');
  const wm = woundsMax(ch);
  /* The weapons in hand, starred first (hand check 2026-11-28: armor and the
     rest added nothing here, the quick bar has them). One with a check rolls
     its attack; one without opens Inventory. */
  const eq = equippedOf(ch).filter(e => slotOf(e) === 'weapon');
  const spellCount = (ch.favoriteSpells || []).length;
  card.innerHTML = `
    <div class="tchead">
      <span class="rdot" style="background:${safeColor(ch.color)}"></span>
      <b class="tcname" data-tc-name contenteditable="true" spellcheck="false"
        title="Click to rename">${esc(ch.name || 'Unnamed')}</b>
      ${dmg.hit()}
      ${menuButtonsHTML(it)}
      <button class="icobtn" data-tc="close" title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    ${vitalsHTML('data-tc', { armor: `${ch.res.armor.current}/${ch.res.armor.max}`, wounds: `${ch.res.hp.current}/${wm}` })}
    ${dmg.row()}
    ${conditionPickerHTML(ch, condUI.query, condUI.open)}
    ${equippedHTML(eq)}
    ${spellCount ? `<div class="tcbtns">
      <button class="tbbtn tb-book" data-tc="go:spells">Spells <b>${spellCount}</b></button>
    </div>` : ''}
    <div class="tcbtns util">
      <button class="tbbtn tb-book" data-tc="sheet">Sheet</button>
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
  wireMenuButtons(card, it, hideTokenCard, showTokenCard);

  anchorCardBeside(card, it, w2s(it.x, drawnY(it)), state.grid.size, state.cam.z);
  card.classList.add('on');
  dmg.wire(card, refreshTokenCard);

  card.onclick = e => {
    const a = e.target.closest('[data-tc]')?.dataset.tc;
    if (!a) return;
    if (a === 'close') return hideTokenCard();
    if (a === 'hit') { dmg.open = !dmg.open; return refreshTokenCard(); }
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

    if (a.startsWith('go:')) {
      hideTokenCard();
      return openSheet(ch, a.slice(3));
    }
    if (a === 'hp-') ch.res.hp.current = Math.max(0, ch.res.hp.current - 1);
    if (a === 'hp+') ch.res.hp.current = Math.min(wm, ch.res.hp.current + 1);
    if (a === 'ar-') ch.res.armor.current = Math.max(0, ch.res.armor.current - 1);
    if (a === 'ar+') ch.res.armor.current = Math.min(ch.res.armor.max, ch.res.armor.current + 1);
    if (a === 'dmg') {
      if (!applyDamage(ch, dmg.value(card))) return;
      dmg.open = false;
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
