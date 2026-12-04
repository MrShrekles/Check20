/* One-sheet stage S1: the gap list closed. Pure helpers only; the screens
   are on the check-by-hand list in docs/notes/one-sheet-s1.md. */

import { addOtherGain, removeOtherGain } from '../scripts/othergains.js';
import { addNpc, shiftNpc } from '../scripts/npcs.js';
import { speciesLoreParts } from '../../scripts/check20/featurelist.js';
import * as durations from '../../scripts/check20/durations.js';
import * as order from '../scripts/order.js';
import { sheetSnapshot } from '../../scripts/check20/sheetview.js';
import { movement, lowLight } from '../../scripts/check20/character.js';
import { coverageGaps } from '../../scripts/check20/sheet/fields.js';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

let pass = 0, fail = 0;
const fails = [];
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}

/* ---- Other Gains / Custom Gains: one list ---- */
{
  const ch = {};
  is(addOtherGain(ch, '   '), false, 'an empty gain is not added');
  is(addOtherGain(ch, ' Blessed by Vey '), true, 'a gain is added');
  is(ch.progression.otherGains, ['Blessed by Vey'], 'trimmed, on progression.otherGains');
  addOtherGain(ch, 'x'.repeat(300));
  is(ch.progression.otherGains[1].length, 160, 'capped at 160 characters, as the room copy is');
  is(removeOtherGain(ch, 5), false, 'removing past the end does nothing');
  is(removeOtherGain(ch, 0), true, 'removes by index');
  is(ch.progression.otherGains.length, 1, 'one left');
  const old = { progression: { otherGains: 'junk' } };
  addOtherGain(old, 'a');
  is(old.progression.otherGains, ['a'], 'a non-array is replaced, not appended to');
}

/* ---- Loyalty & NPCs: the Companion's { name, loyalty, notes } ---- */
{
  const ch = {};
  is(addNpc(ch, ''), false, 'a contact needs a name');
  is(addNpc(ch, 'Old Mag', 9, ' fence '), true, 'a contact is added');
  is(ch.npcs[0], { name: 'Old Mag', loyalty: 5, notes: 'fence' }, 'loyalty clamped to +5, notes trimmed');
  addNpc(ch, 'Guard', 'Suspicious');
  is(ch.npcs[1].loyalty, -3, 'an old named band reads as its number');
  is(shiftNpc(ch, 1, -5), -5, 'shifts clamp at -5');
  is(shiftNpc(ch, 0, 1), 5, 'and at +5');
  is(shiftNpc(ch, 7, 1), null, 'no contact, no shift');
}

/* ---- species lore: the parts, in the book's order ---- */
{
  is(speciesLoreParts(null), [], 'no species, no lore');
  is(speciesLoreParts({ description: 'flat' }), [], 'a string description is not lore parts');
  is(speciesLoreParts({ description: { lore: 'Old.', physical: ' Tall ', culture: '' } }).map(p => [p.label, p.text]),
    [['Physical', 'Tall'], ['Lore', 'Old.']], 'empty parts dropped, the rest in order');
}

/* ---- durations: moved to shared code, the table's names still work ---- */
{
  for (const k of ['setDuration', 'dropDuration', 'roundsLeft', 'pruneDurations', 'tickDurations', 'expiryLine']) {
    is(order[k] === durations[k], true, `order.js re-exports ${k} from check20/durations.js`);
  }
  // The Companion's holder: conditions copied from its Set.
  const h = { conditions: ['Bleeding', 'Prone'] };
  durations.setDuration(h, 'Bleeding', 2, true);
  durations.setDuration(h, 'Prone', 1);
  is(durations.roundsLeft(h, 'Bleeding'), 2, 'rounds set');
  const out = durations.tickDurations([h], 1);
  is(out.map(o => [o.name, o.cleared]), [['Prone', false]], 'Prone ran out and stays (reminder only)');
  is(h.conditions, ['Bleeding', 'Prone'], 'nothing taken off yet');
  durations.tickDurations([h], 1);
  is(h.conditions, ['Prone'], 'Bleeding ran out and was set to end, so it is taken off');
  is(h.condRounds, undefined, 'no rounds left anywhere, the map is gone');
}

/* ---- the Narrator view: step grants count in the check totals ---- */
{
  const ch = {
    shape: 1, name: 'Ash', checks: { agi: { mod: 2, bonus: 1, armorBonus: 0 }, str: { mod: 15 } },
    pathName: 'Bulwark',
    progression: {
      pathChecked: { 'Bulwark:0': true, 'Bulwark:1': true, 'Bulwark:2': true },
      gains: { 'Bulwark:1': { type: 'check', key: 'agi' }, 'Bulwark:2': { type: 'check', key: 'str' } },
      xp: 40,
    },
  };
  const snap = sheetSnapshot(ch);
  const agi = snap.checks.find(c => c.key === 'agi');
  is([agi.total, agi.gain], [4, 1], 'a step grant adds to the room copy\'s total');
  is(snap.checks.find(c => c.key === 'str').total, 15, 'and the cap of 15 still holds');
}

/* ---- an item's move and Low Light bonus feed the readouts ---- */
{
  const ch = {
    shape: 1, checks: { agi: { mod: 4 }, obs: { mod: 2 } }, moveMod: 0, lowlightMod: 0,
    equipment: [{ name: 'Boots', category: 'Fashion', equipped: true, moveMod: 10, lowlightMod: 5 },
      { name: 'Spare boots', category: 'Fashion', equipped: false, moveMod: 10 }],
  };
  const bare = { ...ch, equipment: [] };
  is(movement(ch) - movement(bare), 10, 'worn boots\' move bonus counts, a packed pair does not');
  const kit = { ...ch, equipment: [{ name: 'Lantern', category: 'gear', lowlightMod: 10 }] };
  is(lowLight(kit) - lowLight(bare), 10, 'kit with no slot counts while carried, as before');
  is(lowLight(ch) - lowLight(bare), 5, 'and its Low Light bonus');
}

/* ---- the register: no gaps left on either app ---- */
{
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const read = p => { const f = join(root, p); return existsSync(f) ? readFileSync(f, 'utf8') : ''; };
  is(coverageGaps('vtt', read).map(g => g.id), [], 'the VTT carries every field it should');
  is(coverageGaps('companion', read).map(g => g.id), [], 'the Companion carries every field it should');
}

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
