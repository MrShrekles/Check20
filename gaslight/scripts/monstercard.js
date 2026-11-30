/* The card for a monster's token.

   A character's token has the sheet behind it; a monster's has the book. This
   card is the bit of the book you need with the token in front of you: what it
   has taken, what it can do, and a way into the full stat block.

   Wounds are per token, the way a narrator runs them at the table: give this
   one 12 and the next one 8, or give neither a number and just keep a tally.
   The book writes no wounds for monsters, so nothing is assumed here. */

import { state } from './state.js';
import { $, esc, safeColor, toast } from './dom.js';
import { requestDraw, anchorCardBeside } from './view.js';
import { w2s, drawnY } from './geometry.js';
import { rollCheck } from './chat.js';
import { askRoll } from './rolltray.js';
import {
  allMonsters, monsterPL, monsterCheck, monsterDamage, attackCheck, cleanType,
  ensureMonsterData, setPL, setCheck,
} from './monsters.js';
import { showMonster } from './narrator.js';
import { isPlayerMode } from './session.js';
import { conditionPickerHTML, wireConditionPicker } from './conditions.js';
import { menuButtonsHTML, wireMenuButtons } from './tokenmenu.js';
import { damageBox, vitalsHTML, tokenWounds, damageToken } from './cardtop.js';
import { addCombatant, renderInit } from './initiative.js';
import { d20 } from './dice.js';
import { revealWin } from './dock.js';

let tokenItem = null;
/* The picker's own transient state: whether the search is open and what is
   typed in it. Not saved — the conditions themselves are. */
const condUI = { open: false, query: '' };

/** The book entry a monster token came from, if the book is loaded. */
export const monsterFor = it =>
  it?.monster ? allMonsters().find(m => m.name === it.monster) || null : null;

export function hideMonsterCard() {
  $('monsterCard').classList.remove('on');
  tokenItem = null;
  dmg.open = false;
}

/* The head, the Armor and Wounds pair and the damage box are the character
   card's (cardtop.js, hand check 2026-11-30). Wounds' most is set in the
   token's menu. */
const dmg = damageBox('data-mc');

export function refreshMonsterCard() {
  if (tokenItem) showMonsterCard(tokenItem);
}

const SLOTS = [['melee_attack', 'Melee'], ['ranged_attack', 'Ranged'], ['spell', 'Spell']];

export function showMonsterCard(it) {
  // The book is the narrator's. A player never opens it; a narrator checking
  // player view is told why nothing happened, rather than thinking it broke.
  if (isPlayerMode()) return hideMonsterCard();
  if (state.playerView) {
    toast('Player view: monster cards are hidden');
    return hideMonsterCard();
  }

  const m = monsterFor(it);
  // The book is loaded lazily by the narrator rail, so after a reload a monster
  // token has nothing to read and the card would silently refuse to open.
  // Fetch the book, then open once it is there. `monsterFor` guards the retry,
  // so a token naming a monster the book does not have still just closes.
  if (!m) {
    if (it?.monster) {
      ensureMonsterData()
        .then(() => { if (monsterFor(it)) showMonsterCard(it); })
        .catch(() => { toast('The monster book could not be loaded'); });
    }
    return hideMonsterCard();
  }
  if (it !== tokenItem) dmg.open = false;
  tokenItem = it;
  it.taken ||= 0;

  const card = $('monsterCard');
  const pl = monsterPL(m);
  const attacks = SLOTS.filter(([slot]) => m[slot]?.name);

  card.innerHTML = `
    <div class="tchead">
      <span class="rdot" style="background:${safeColor(it.color)}"></span>
      <b class="tcname" data-mc-name contenteditable="true" spellcheck="false"
        title="Click to rename this token">${esc(it.name || m.name)}</b>
      <span class="mcpl">PL ${pl}</span>
      ${dmg.hit()}
      ${menuButtonsHTML(it)}
      <button class="icobtn" data-mc="close" title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    ${vitalsHTML('data-mc', { armor: it.armor || 0, ...tokenWounds(it) })}
    ${dmg.row()}
    <div class="tcrow">
      <span class="tclbl">Power</span>
      <button class="tcstep" data-mc="pl-" title="Drop a power level">−</button>
      <span class="tcval">PL ${pl}</span>
      <button class="tcstep" data-mc="pl+" title="Raise a power level">+</button>
    </div>
    <div class="mcchecks">
      <span>Physical
        <button class="tcstep sm" data-mc="ph-" title="−1">−</button>
        <b>${monsterCheck(m, 'check_physical')}</b>
        <button class="tcstep sm" data-mc="ph+" title="+1">+</button>
      </span>
      <span>Mental
        <button class="tcstep sm" data-mc="me-" title="−1">−</button>
        <b>${monsterCheck(m, 'check_mental')}</b>
        <button class="tcstep sm" data-mc="me+" title="+1">+</button>
      </span>
    </div>
    ${conditionPickerHTML(it, condUI.query, condUI.open)}
    ${attacks.length ? `<div class="tcbtns">
      ${attacks.map(([slot, label]) =>
        `<button class="tbbtn tb-atk" data-mc="atk:${slot}">${esc(m[slot].name || label)}</button>`).join('')}
    </div>` : ''}
    <div class="tcbtns util">
      <button class="tbbtn tb-init" data-mc="init">Initiative</button>
      <button class="tbbtn tb-book" data-mc="book">Stat block</button>
    </div>`;

  anchorCardBeside(card, it, w2s(it.x, drawnY(it)), state.grid.size, state.cam.z);
  card.classList.add('on');

  // Conditions live on the token itself: two Brutes take their own.
  it.conditions ||= [];
  wireConditionPicker(card, it, condUI, () => { requestDraw(); refreshMonsterCard(); });
  wireMenuButtons(card, it, hideMonsterCard);

  /* Rename in place. The card is rebuilt on every change, so committing on
     blur rather than on input keeps the caret where the narrator put it. */
  const nameEl = card.querySelector('[data-mc-name]');
  nameEl.addEventListener('blur', () => {
    const v = nameEl.textContent.trim();
    it.name = v || m.name;
    requestDraw();
    refreshMonsterCard();
  });
  nameEl.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') { ev.preventDefault(); nameEl.blur(); }
    if (ev.key === 'Escape') { nameEl.textContent = it.name || m.name; nameEl.blur(); }
  });

  dmg.wire(card, refreshMonsterCard);

  card.onclick = e => {
    const a = e.target.closest('[data-mc]')?.dataset.mc;
    if (!a) return;
    if (a === 'close') return hideMonsterCard();
    if (a === 'hit') { dmg.open = !dmg.open; return refreshMonsterCard(); }
    if (a === 'book') { hideMonsterCard(); return showMonster(m.name); }

    /* Power level and the two checks, tuned from the token. The same setters
       the book's panel uses, so a change here shows there and saves with the
       table. Physical and Mental share the power level as one budget, so
       moving one moves the other. */
    if (a === 'pl-' || a === 'pl+') {
      setPL(m, pl + (a === 'pl+' ? 1 : -1));
      requestDraw();
      return refreshMonsterCard();
    }
    if (a === 'ph-' || a === 'ph+') {
      setCheck(m, 'check_physical', monsterCheck(m, 'check_physical') + (a === 'ph+' ? 1 : -1));
      return refreshMonsterCard();
    }
    if (a === 'me-' || a === 'me+') {
      setCheck(m, 'check_mental', monsterCheck(m, 'check_mental') + (a === 'me+' ? 1 : -1));
      return refreshMonsterCard();
    }

    if (a === 'init') {
      const roll = d20() + monsterCheck(m, 'check_physical');
      addCombatant(it.name || m.name, roll, { itemId: it.id });
      renderInit();
      revealWin('init');
      return;
    }

    if (a.startsWith('atk:')) {
      const slot = a.slice(4);
      const atk = m[slot];
      const formula = monsterDamage(m, slot);
      const type = cleanType(atk.damage_type);
      return askRoll({
        charName: it.name || m.name,
        label: `${atk.name}${pl !== (m.pl || 0) ? ` · PL ${pl}` : ''}`,
        mod: monsterCheck(m, attackCheck(m, slot)),
        attack: true,
        damage: { formula: formula || '', type },
        note: atk.effect || atk.description || '',
      }, {
        desc: atk.effect || atk.description || '',
        // B12: aimed from this token. A melee slot with no range written is Melee.
        aim: { range: atk.range || (slot === 'melee_attack' ? 'Melee' : ''), from: () => it },
      }, rollCheck);
    }

    /* The steppers move the number on the card, not the hidden tally behind
       it. With a ceiling the card reads what is LEFT, so − wounds it and +
       heals it; with no ceiling it reads what it has TAKEN, so they swap. */
    if (a === 'dmg-') it.taken = it.hpMax ? Math.min(it.hpMax, it.taken + 1) : Math.max(0, it.taken - 1);
    if (a === 'dmg+') it.taken = it.hpMax ? Math.max(0, it.taken - 1) : it.taken + 1;
    if (a === 'ar-') it.armor = Math.max(0, (it.armor || 0) - 1);
    if (a === 'ar+') it.armor = (it.armor || 0) + 1;
    if (a === 'dmg') {
      if (!damageToken(it, dmg.value(card))) return;
      dmg.open = false;
    }
    requestDraw();
    refreshMonsterCard();
  };
}
