/* What a quick bar pin does when it is pressed (one-sheet S11).

   The bar is the table's (gaslight/scripts/quickbar.js draws it); what a pin
   does is here, through a sheet host, so it is the same thing the pinned row
   does on the sheet and can be tested with nullHost:

     check      roll it (Play's checkRollOf), through the tray
     item       a wielded weapon attacks (Inventory's attackWith); anything
                else is read out to the table (sendEntry)
     spell      cast that tier (Spells' castSpell: the tray, then the Mana)
     feature    roll its check, else its damage, else read it out
     table      roll the damage table into the chat
     condition  put it on the character, or take it off
     rule       read the glossary entry out to the table
     action     send the action to the chat
     stance     take it (a Half-Action, said in the chat), or leave it (B11)

   A pin whose thing has gone (an item given away, a path changed) says so
   and does nothing. Data a pin needs and the page has not loaded is loaded
   first. */

import { CHECK_KEYS, checkLabel } from '../rules.js';
import { pinsOf, itemForPin, spellPinParts, PIN_TAG } from '../pins.js';
import { tableRoll, tablesOf, conditionEffect, actionRows } from '../rulesref.js';
import { checkTotal } from '../character.js';
import { withOverride } from '../shape.js';
import { checkRollOf, toggleCondition, useStance } from './sections/play.js';
import { hasStance } from '../stances.js';
import { attackWith, weaponsOf, sendEntry } from './sections/inventory.js';
import { castSpell, spellList, spellTiers } from './sections/spells.js';
import { featureModel, featureRoll, featureDamage, featureNote, FEATURES_DATA } from './sections/features.js';

/** The data each kind of pin reads. */
export const PIN_DATA = {
  spell: ['spells'], feature: FEATURES_DATA, table: ['damage'], condition: ['conditions'], rule: ['glossary'],
};

const fmt = n => (n >= 0 ? '+' : '') + n;

/**
 * What the bar shows for each pin: { pin, label, tag, sub, on }. `sub` is a
 * check's total; `on` is a condition the character has, or a stance held.
 */
export function barModel(ch) {
  return pinsOf(ch).map(pin => ({
    pin,
    label: pin.label,
    tag: PIN_TAG[pin.kind] || '',
    sub: pin.kind === 'check' && CHECK_KEYS.includes(pin.id) ? fmt(checkTotal(ch, pin.id)) : '',
    on: (pin.kind === 'condition' && (ch?.conditions || []).includes(pin.id))
      || (pin.kind === 'stance' && hasStance(ch, pin.id)),
  }));
}

/** Every feature card the sheet lists for this character, flat. */
export function allFeatureCards(data, ch) {
  const m = featureModel(data, ch);
  if (!m) return [];
  return [
    ...m.species, ...m.classCards,
    ...m.groups.flatMap(g => [...g.have.flatMap(x => [x.base, ...x.upgrades]), ...g.missing]),
  ];
}

const gone = (host, pin) => { host.toast(`${pin.label} is no longer on this sheet`); return 'gone'; };

/**
 * Use a pin through the host. Resolves to what happened: 'rolled', 'said',
 * 'toggled', 'gone' or 'failed' (its data would not load).
 */
export async function usePin(host, pin) {
  const need = (PIN_DATA[pin?.kind] || []).filter(n => host.data(n) == null);
  if (need.length) {
    try { await host.load(...need); } catch { /* said below */ }
    if (need.some(n => host.data(n) == null)) { host.toast(`${pin.label} could not be loaded`); return 'failed'; }
  }
  const ch = host.getChar();
  switch (pin?.kind) {
    case 'check': {
      if (!CHECK_KEYS.includes(pin.id)) return gone(host, pin);
      const r = checkRollOf(ch, pin.id);
      host.roll(r.spec, r.opts);
      return 'rolled';
    }
    case 'item': {
      const it = itemForPin(ch, pin.id);
      if (!it) return gone(host, pin);
      if (weaponsOf(ch).includes(it)) { attackWith(host, ch, it); return 'rolled'; }
      host.say(sendEntry(ch, it));
      return 'said';
    }
    case 'spell': {
      const { name, intent } = spellPinParts(pin.id);
      const sp = spellList(host.data('spells')).find(s => s.name === name);
      const eff = sp && spellTiers(sp).find(t => (t.intent || 'Cast') === intent);
      if (!eff) return gone(host, pin);
      castSpell(host, sp, eff);
      return 'rolled';
    }
    case 'feature': {
      const data = { species: host.data('species'), classNew: host.data('class-new'), classes: host.data('classes') };
      const base = allFeatureCards(data, ch).find(c => c.key === pin.id);
      if (!base) return gone(host, pin);
      const f = withOverride(ch, base);
      const r = f.hideRoll ? null : featureRoll(ch, f);
      if (r) { host.roll(r.spec, r.opts); return 'rolled'; }
      const d = featureDamage(ch, f);
      if (d) { host.rollDice({ label: d.label, formula: d.formula }); return 'rolled'; }
      host.say(featureNote(ch, f));
      return 'said';
    }
    case 'table': {
      const msg = tableRoll(tablesOf(host.data('damage')), pin.id, {
        charName: ch?.name || '', effectOf: r => conditionEffect(host.data('conditions'), r),
      });
      if (!msg) return gone(host, pin);
      host.say(msg);
      return 'said';
    }
    case 'condition': {
      if (!(host.data('conditions') || []).some(c => c.name === pin.id)) return gone(host, pin);
      const on = toggleCondition(ch, pin.id);
      host.toast(`${pin.id} ${on ? 'put on' : 'taken off'} ${ch.name || 'this character'}`);
      host.changed(ch, 'conditions');
      return 'toggled';
    }
    case 'stance': {
      /* Any name is a stance a character may take, so a stance pin is never gone. */
      return useStance(host, ch, pin.id) ? 'toggled' : 'failed';
    }
    case 'rule': {
      const g = (host.data('glossary') || []).find(x => x.term === pin.id);
      if (!g) return gone(host, pin);
      host.say({ type: 'note', charName: ch?.name || '', label: g.term, tags: [g.type, g.category].filter(Boolean), text: g.definition || '' });
      return 'said';
    }
    case 'action': {
      const row = actionRows(host.data('actions'), host.data('glossary') || []).rows.find(r => r.name === pin.id);
      if (!row) return gone(host, pin);
      host.say({ type: 'note', charName: ch?.name || '', label: row.name, text: row.desc || '' });
      return 'said';
    }
    default:
      return gone(host, pin || { label: 'That pin' });
  }
}

/** A check pin's title on the bar. */
export const checkTitle = key => `Roll ${checkLabel(key)}`;
