/* The top of every token card (hand check 2026-11-30): one head, one Armor and
   Wounds pair, one damage box, so a character, a monster and a plain token
   with a stat block read the same.

   The head's damage icon opens the box; Enter applies, Escape shuts it.
   Damage hits Armor first, then Wounds, on every token (How To Play,
   "Damage Order"): a character through applyDamage (scripts/check20), a
   monster or a stat-block token through damageToken here.

   `attr` is the card's own action attribute (data-tc, data-mc, data-sc), so
   each card's click handler reads its buttons as it always has. No DOM at
   import time: Node tests load this file. */

const HIT_SVG = '<svg viewBox="0 0 24 24"><path d="M12 2l2.2 5.6L20 6l-3.2 5 4.2 3.6-5.6.6L14.6 21 12 16.4 9.4 21l-.8-5.8L3 14.6 7.2 11 4 6l5.8 1.6z"/></svg>';

/**
 * A damage box for one card. `open` is whether it shows; the card resets it
 * when it closes or moves to another token.
 * @param {string} attr  the card's action attribute, e.g. 'data-mc'
 */
export function damageBox(attr) {
  const box = { open: false };
  box.hit = () => `<button class="icobtn tchit${box.open ? ' lit' : ''}" ${attr}="hit" title="Damage: type an amount, Armor takes it first">
        ${HIT_SVG}
      </button>`;
  box.row = () => (box.open ? `<div class="tcrow">
      <span class="tclbl">Damage</span>
      <input type="number" min="0" data-dmg-in class="tcdmg" placeholder="0">
      <button class="tcstep tcapply" ${attr}="dmg" title="Apply damage">✓</button>
    </div>` : '');
  /** What was typed in the box on this card. */
  box.value = card => card.querySelector('[data-dmg-in]')?.value ?? '';
  /** Focus the box when it is open; Enter applies, Escape shuts it. */
  box.wire = (card, refresh) => {
    const input = card.querySelector('[data-dmg-in]');
    if (!input) return;
    input.focus();
    input.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') { ev.preventDefault(); card.querySelector(`[${attr}="dmg"]`)?.click(); }
      if (ev.key === 'Escape') { ev.stopPropagation(); box.open = false; refresh(); }
    });
  };
  return box;
}

/**
 * Armor and Wounds side by side: the label on top, the stepper under it.
 * @param {string} attr  the card's action attribute
 * @param {object} v
 * @param {string|number} v.armor   what Armor reads
 * @param {string|number} v.wounds  what Wounds reads
 * @param {boolean} [v.out]         Wounds are gone: drawn in the danger colour
 * @param {string} [v.hurt]         the action on Wounds' minus
 * @param {string} [v.heal]         the action on Wounds' plus
 */
export function vitalsHTML(attr, { armor, wounds, out = false, hurt = 'hp-', heal = 'hp+', hurtTitle = '−1', healTitle = '+1' }) {
  return `<div class="tcpair">
      <div class="tcrow">
        <span class="tclbl">Armor</span>
        <button class="tcstep" ${attr}="ar-" title="−1">−</button>
        <span class="tcval">${armor}</span>
        <button class="tcstep" ${attr}="ar+" title="+1">+</button>
      </div>
      <div class="tcrow">
        <span class="tclbl">Wounds</span>
        <button class="tcstep" ${attr}="${hurt}" title="${hurtTitle}">−</button>
        <span class="tcval${out ? ' out' : ''}">${wounds}</span>
        <button class="tcstep" ${attr}="${heal}" title="${healTitle}">+</button>
      </div>
    </div>`;
}

/**
 * Wounds as a monster or stat-block token shows them. With a most (`hpMax`)
 * it reads what is LEFT, so minus wounds it; with none it is a tally of what
 * it has TAKEN, so the two swap.
 */
export function tokenWounds(it) {
  const taken = Math.max(0, Math.round(+it?.taken || 0));
  if (it?.hpMax) {
    return {
      wounds: `${Math.max(0, it.hpMax - taken)}/${it.hpMax}`, out: taken >= it.hpMax,
      hurt: 'dmg-', heal: 'dmg+', hurtTitle: 'Take 1 wound', healTitle: 'Heal 1',
    };
  }
  return { wounds: String(taken), out: false, hurt: 'dmg-', heal: 'dmg+', hurtTitle: 'Undo 1 taken', healTitle: 'Take 1 wound' };
}

/**
 * The Armor and Wounds steppers on a monster or a stat-block token. They move
 * the number shown (tokenWounds), not the hidden tally behind it.
 * @returns {boolean} false when the action was not one of them
 */
export function stepVital(it, action) {
  const taken = Math.max(0, Math.round(+it.taken || 0));
  const armor = Math.max(0, Math.round(+it.armor || 0));
  if (action === 'dmg-') it.taken = it.hpMax ? Math.min(it.hpMax, taken + 1) : Math.max(0, taken - 1);
  else if (action === 'dmg+') it.taken = it.hpMax ? Math.max(0, taken - 1) : taken + 1;
  else if (action === 'ar-') it.armor = Math.max(0, armor - 1);
  else if (action === 'ar+') it.armor = armor + 1;
  else return false;
  return true;
}

/**
 * Damage to a monster or a stat-block token: Armor takes it first, the rest
 * is Wounds taken (never past its most, when it has one).
 * @returns {{ dmg: number, toArmor: number, toWounds: number, down: boolean }|null}
 *   null when there was nothing to apply
 */
export function damageToken(it, amount) {
  const n = Math.max(0, Math.round(+amount || 0));
  if (!it || !n) return null;
  const armor = Math.max(0, Math.round(+it.armor || 0));
  const toArmor = Math.min(armor, n);
  if (toArmor) it.armor = armor - toArmor;
  const toWounds = n - toArmor;
  const taken = Math.max(0, Math.round(+it.taken || 0)) + toWounds;
  it.taken = it.hpMax ? Math.min(it.hpMax, taken) : taken;
  return { dmg: n, toArmor, toWounds, down: !!it.hpMax && it.taken >= it.hpMax };
}
