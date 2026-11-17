/* S5: item origins shown on the gear pages and the sheet.
 *
 *   node tests/s5-item-origins.test.mjs
 *
 * originTag (the sheet's tag) and the gift payload are pure; the pages are
 * wiring, read from the files. Screens are on the list in docs/notes/s5-item-origins.md.
 */

import { originTag, originLabel } from '../../scripts/check20/sheet/origins.js';
import { transferPayload, entryFromPayload } from '../../scripts/check20/inventory.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

let pass = 0, fail = 0;
const fails = [];
const is = (a, e, what) => {
  const x = JSON.stringify(a), y = JSON.stringify(e);
  if (x === y) pass++; else { fail++; fails.push(`${what}\n    expected ${y}\n    got      ${x}`); }
};
const ok = (c, what) => { if (c) pass++; else { fail++; fails.push(what); } };

/* ---- the sheet's tag ---- */
is(originLabel('tECH'), 'Tech', 'an origin prints in Title Case whatever the data holds');
is(originLabel(''), '', 'and nothing prints as nothing');
is(originTag('Pure'), '', 'Pure draws no tag');
is(originTag(''), '', 'neither does no origin');
is(originTag(undefined), '', 'or a missing one');
ok(originTag('Tech').includes('>Tech<') && originTag('Tech').includes('darkblue'), 'Tech is a tag on its colour');
ok(originTag('divine').includes('origintag light'), 'the palest origin takes dark text');
ok(!originTag('Arcane').includes('light'), 'and the others do not');
ok(!originTag('<b>x</b>').includes('<b>'), 'an origin is never written as markup');

/* ---- a gift keeps the origin ---- */
{
  const p = transferPayload({ name: 'Rifle', origin: 'Tech', bulk: 3 }, 1);
  is(p.origin, 'Tech', 'the wire payload carries the origin');
  ok(!('origin' in transferPayload({ name: 'Stick' }, 1)), 'and leaves the field off when there is none (Firestore takes no undefined)');
  is(entryFromPayload(p, 'table').origin, 'Tech', 'the table gives it back on the row');
  is(entryFromPayload(p, 'phone').origin, 'Tech', 'and the phone');
}

/* ---- the pages ---- */
for (const page of ['weapons.html', 'armor.html', 'gear.html', 'enchanted.html']) {
  ok(read(page).includes('scripts/origin-colors.js'), `${page} loads the origin helper`);
}
const colors = read('scripts/origin-colors.js');
ok(colors.includes('function originChip(') && colors.includes('function originsIn(') && /key === 'pure'/.test(colors), 'the helper draws a chip (not for Pure) and lists the origins in the data');
ok(read('styles/origin-tokens.css').includes('.origin-chip'), 'the chip has its one rule beside the other origin styles');
ok(read('scripts/weapons.js').includes('originChip(w.origin)') && read('weapons.html').includes('data-key="origin"'), 'the weapons page: chip and an Origin filter');
ok(read('scripts/armor.js').includes('originChip(item.origin)'), 'the armor page: chip');
const gear = read('scripts/gear.js');
ok(['w.origin', 'a.origin', 'it.origin'].every(x => gear.includes(`originChip(${x})`)), 'gear: a chip on weapon, armor and item rows');
ok(['weapon', 'armor', 'item'].every(x => read('gear.html').includes(`id="${x}-origin-toggles"`)) && gear.includes('buildOriginToggles('), 'gear: an Origin filter on each tab');
ok(read('scripts/enchanted-render.js').includes('originChip(item.origin)') && read('enchanted.html').includes('enchanted-origin-filter') && read('scripts/enchanted-ui.js').includes('_encOrigin'), 'enchanted: chip and an Origin filter');
ok(read('scripts/check20/sheet/sections/inventory.js').includes('originTag(it.origin)') && read('styles/sheet/inventory.css').includes('.origintag'), 'the sheet row shows the tag');

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('FAIL: ' + f);
process.exit(fail ? 1 : 0);
