/* The inventory rules (batch 11b), checked without a browser.

     node tests/inventory.test.mjs

   scripts/check20/inventory.js: hands, the three one-item slots, equipping that
   never refuses, the old-save migration, favourites, quantity, and the phone
   adapter keeping all of it. */

import * as inv from '../../scripts/check20/inventory.js';
import * as shape from '../../scripts/check20/shape.js';
import * as table from '../scripts/character.js';
import { cardActions, weaponsOf } from '../scripts/gear.js';

let pass = 0, fail = 0;
const fails = [];
const is = (actual, expected, what) => {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
};
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };

const sword = (name = 'Shortsword') => ({ name, category: 'melee', properties: '1 Hand, light', check: 'Agility', damage: '1d6' });
const maul = (name = 'Maul') => ({ name, category: 'melee', properties: '2 Hand, Hefty', check: 'Strength', damage: '1d10' });
const mail = (name = 'Mail') => ({ name, category: 'armor', armor: 3 });
const shield = (name = 'Buckler') => ({ name, category: 'shield', armor: 1 });
const hat = (name = 'Hat') => ({ name, category: 'Fashion' });
const rope = { name: 'Rope', category: 'Tools & Equipment' };
const srt = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
const names = list => list.map(x => x.name);
const kit = (...items) => ({ name: 'Mara', equipment: items });

/* ---- what takes what ---- */

is(inv.handsOf(sword()), 1, 'a light weapon takes one hand');
is(inv.handsOf(maul()), 2, '"2 Hand, Hefty" takes two');
is(inv.handsOf({ ...sword(), properties: '2 hand' }), 2, '"2 hand" in any case takes two');
is(inv.handsOf({ ...sword(), properties: '', hefty: true }), 2, 'hefty: true takes two');
is(inv.handsOf(mail()), 0, 'armour takes no hand');
is(inv.slotOf(shield()), 'shield', 'a shield is its own slot');
is(inv.slotOf(hat()), 'fashion', 'Fashion has a slot');
is(inv.slotOf(rope), null, 'kit has none');
is(inv.isEquippable(rope), false, 'kit is never equipped');
is(inv.qtyOf({ name: 'x' }), 1, 'qty defaults to 1');
is(inv.qtyOf({ qty: 4 }), 4, 'qty reads');

/* ---- hands ---- */

{
  const a = sword('A'), b = sword('B'), c = sword('C');
  const ch = kit(a, b, c);
  inv.equip(ch, a); inv.equip(ch, b);
  is(names(inv.equippedWeapons(ch)), ['A', 'B'], 'two light weapons fit');
  const r = inv.equip(ch, c, { name: 'Mara' });
  is(names(r.displaced), ['A'], 'a third displaces the one equipped longest');
  is(a.equipped, false, 'and it went back to the Pack');
  is(names(inv.packOf(ch)), ['A'], 'the Pack shows it');
  ok(/A went back to the Pack/.test(r.said), 'and it says so');
  is(r.swap, 'Mara swaps to C, putting away A (Off-Action)', 'the Off-Action line names the swap');
}
{
  const a = sword('A'), b = sword('B'), m = maul();
  const ch = kit(a, b, m);
  inv.equip(ch, a); inv.equip(ch, b);
  const r = inv.equip(ch, m);
  is(names(r.displaced).sort(), ['A', 'B'], 'a hefty weapon sends both light ones back');
  is(names(inv.equippedWeapons(ch)), ['Maul'], 'and is alone in hand');
  const r2 = inv.equip(ch, a);
  is(names(r2.displaced), ['Maul'], 'a light weapon after a hefty one displaces it');
}
{
  const ws = [sword('A'), sword('B'), sword('C'), sword('D'), sword('E')];
  const ch = { name: 'Octo', hands: 4, equipment: ws };
  ws.slice(0, 4).forEach(w => inv.equip(ch, w));
  is(inv.equippedWeapons(ch).length, 4, 'ch.hands = 4 holds four');
  const r = inv.equip(ch, ws[4]);
  is(names(r.displaced), ['A'], 'the fifth displaces the oldest');
  ok(inv.handsUsed(ch) <= 4, 'never over the hands');
}
{
  const a = sword('A'), b = sword('B');
  const ch = kit(a, b);
  inv.equip(ch, a); inv.equip(ch, b);
  inv.unequip(ch, a); inv.equip(ch, a);
  const c = sword('C'); ch.equipment.push(c);
  is(names(inv.equip(ch, c).displaced), ['B'], 'equipped longest is by when it was equipped, not list order');
}
is(inv.equip(kit(), { ...rope }).ok, false, 'kit does not equip');

/* ---- the one-item slots ---- */

{
  const m1 = mail('M1'), m2 = mail('M2'), s1 = shield('S1'), s2 = shield('S2'), h1 = hat('H1'), h2 = hat('H2'), w = sword(), mm = maul();
  const ch = kit(m1, m2, s1, s2, h1, h2, w, mm);
  inv.equip(ch, m1); inv.equip(ch, s1); inv.equip(ch, h1); inv.equip(ch, w);
  is(names(inv.equip(ch, m2).displaced), ['M1'], 'one armour at a time');
  is(names(inv.equip(ch, s2).displaced), ['S1'], 'one shield at a time');
  is(names(inv.equip(ch, h2).displaced), ['H1'], 'one Fashion at a time');
  ok(w.equipped === true, 'a shield does not use a hand: the sword stays');
  inv.equip(ch, mm);
  is(names(inv.equippedWeapons(ch)), ['Maul'], 'a hefty weapon displaces the sword');
  ok(s2.equipped === true, 'but not the shield');
  is(inv.equip(ch, m2).displaced.length, 0, 'equipping what is equipped is a no-op');
  is(inv.unequip(ch, m2).swap, null, 'armour changes say nothing at the table');
  is(names(inv.equippedGroups(ch).flatMap(([, i]) => i)), ['Maul', 'S2', 'H2'], 'groups run weapons, armour, shield, fashion');
}

/* ---- what counts ---- */

{
  const m1 = mail(), w = sword(), pot = { name: 'Cloak', moveMod: 5 };
  const ch = kit(m1, w, pot);
  is(names(inv.activeGear(ch)), ['Cloak'], 'unequipped armour and weapons count for nothing; kit still does');
  inv.equip(ch, m1);
  is(names(inv.activeGear(ch)), ['Mail', 'Cloak'], 'worn armour counts');
  // The table's armour maximum goes through the same helper.
  const t = shape.toCanonical({ shape: 1, equipment: [{ ...mail(), equipped: false }] });
  table.recalcEquipment(t);
  is(t.res.armor.max, 0, 'armour in the Pack gives no armour');
  t.equipment[0].equipped = true;
  table.recalcEquipment(t);
  is(t.res.armor.max, 3, 'worn armour does');
}

/* ---- favourites, order, the token card ---- */

{
  const a = sword('A'), b = sword('B'), c = sword('C');
  c.fav = true;
  is(names(inv.sortForDisplay([a, b, c])), ['C', 'A', 'B'], 'favourites first, the rest in the player\'s order');
  const ch = { name: 'M', hands: 3, equipment: [a, b, c] };
  [a, b, c].forEach(x => inv.equip(ch, x));
  is(names(weaponsOf(ch)), ['C', 'A', 'B'], 'only equipped weapons are attacks, favourites first');
  is(names(cardActions(ch)), ['C'], 'the card offers the starred one when any is starred');
  inv.unequip(ch, c);
  is(names(cardActions(ch, 3)), ['A', 'B'], 'an unequipped weapon is not offered');
}

/* ---- the old save ---- */

{
  const items = () => [sword('A'), sword('B'), sword('C'), mail('M1'), mail('M2'), shield('S1'), shield('S2'), hat('H1'), hat('H2'), rope];
  const ch = kit(...items());
  inv.autoEquip(ch);
  is(names(inv.equippedWeapons(ch)), ['A', 'B'], 'old save: weapons until the hands are full');
  is(names(inv.equippedOf(ch)), ['A', 'B', 'M1', 'S1', 'H1'], 'the first armour, shield and Fashion too');
  is(ch.equipment.every(i => typeof i.equipped === 'boolean'), true, 'every item now says which');
  const once = JSON.stringify(ch);
  inv.autoEquip(ch);
  is(JSON.stringify(ch), once, 'a second pass changes nothing');
  ch.equipment[0].equipped = false;
  inv.autoEquip(ch);
  is(ch.equipment[0].equipped, false, 'a player\'s Pack choice is left alone');

  const heavy = kit(maul('Big'), sword('Small'));
  inv.autoEquip(heavy);
  is(names(inv.equippedOf(heavy)), ['Big'], 'a hefty first item leaves no hand for the next');

  const marked = kit({ ...sword('A'), equipped: false }, sword('B'));
  inv.autoEquip(marked);
  is(marked.equipment.map(i => i.equipped), [false, true], 'only items without the field are placed');
}

/* ---- onCard becomes fav ---- */

{
  const ch = kit({ ...sword('A'), onCard: true }, { ...sword('B'), onCard: false });
  const canon = shape.toCanonical({ shape: 1, equipment: ch.equipment });
  is(canon.equipment[0].fav, true, 'onCard: true is fav: true');
  is('onCard' in canon.equipment[0], false, 'and onCard is gone');
  is(canon.equipment[1].fav, undefined, 'onCard: false is no favourite');
  is(canon.equipment[0].equipped, true, 'the normaliser equips an old save on load');
  const again = shape.toCanonical(JSON.parse(JSON.stringify(canon)));
  is(again.equipment, canon.equipment, 'and loading it again changes nothing');
}

/* ---- the Pack and quantity ---- */

{
  const ch = kit();
  const proto = { name: 'Rope', category: 'Tools & Equipment', bulk: 1 };
  const first = inv.addToPack(ch, proto, 1, () => 'id1');
  is([first.equipped, ch.equipment.length], [false, 1], 'a catalogue item lands in the Pack');
  inv.addToPack(ch, proto, 1, () => 'id2');
  is([ch.equipment.length, inv.qtyOf(first)], [1, 2], 'the same item again raises qty');
  first.notes = 'knotted';
  inv.addToPack(ch, proto, 1, () => 'id3');
  is(ch.equipment.length, 2, 'an edited one is not stacked onto');
  is(inv.bumpQty(first, -1), 1, 'minus goes down');
  is(inv.bumpQty(first, -1), 1, 'minus at 1 stays at 1');
  is('qty' in first, false, 'and qty 1 is simply absent');
  const w = { ...sword(), id: 'w' };
  const heldW = inv.addToPack(ch, w); inv.equip(ch, heldW);
  inv.addToPack(ch, w);
  is(ch.equipment.length, 4, 'an equipped one is never stacked onto');
}

{
  const ch = kit();
  const a = inv.addToPack(ch, { name: 'Arrow', category: 'Tools & Equipment' }, 5);
  is(inv.qtyOf(a), 5, 'addToPack takes a count');
  inv.addToPack(ch, { name: 'Arrow', category: 'Tools & Equipment', qty: 3 });
  is([ch.equipment.length, inv.qtyOf(a)], [1, 8], 'an item carrying its own qty stacks by it');
  is(inv.addToPack(ch, { name: 'Gem', equipped: true }).equipped, false, 'whatever arrives lands unequipped');
  is(inv.sameStack({ name: 'A', qty: 2, fav: true, equipped: true, equippedAt: 4, id: 'x' }, { name: 'A', id: 'y' }), true,
    'same apart from equipped, qty, fav, id and timestamp');
  is(inv.sameStack({ name: 'A', notes: 'n' }, { name: 'A' }), false, 'an edited item is a different stack');
}

/* ---- a stack is never equipped whole ---- */

{
  const s = { ...sword('Dagger'), qty: 3, id: 'd' };
  const ch = kit(s);
  const r = inv.equip(ch, s);
  is(ch.equipment.length, 2, 'equipping a stack splits one off');
  is([r.item.equipped, inv.qtyOf(r.item)], [true, 1], 'the equipped row is one');
  is([s.equipped === true, inv.qtyOf(s)], [false, 2], 'the rest stays in the Pack as the same stack');
  ok(r.item.id !== s.id, 'and the new row has its own id');
  const u = inv.unequip(ch, r.item);
  is([ch.equipment.length, inv.qtyOf(s)], [1, 3], 'unequipping merges back into the stack');
  is(u.item, s, 'and says which row now holds it');
  const solo = kit(sword('Solo'));
  inv.equip(solo, solo.equipment[0]);
  inv.unequip(solo, solo.equipment[0]);
  is([solo.equipment.length, solo.equipment[0].equipped], [1, false], 'with no stack to join, it is its own Pack row');
}
{
  const a = { ...sword('A'), qty: 2 }, b = sword('B'), c = sword('C');
  const ch = { name: 'M', equipment: [a, b, c] };
  const one = inv.equip(ch, a).item;
  inv.equip(ch, b);
  const r = inv.equip(ch, c);
  is(names(r.displaced), ['A'], 'displacing the split-off one');
  is([ch.equipment.filter(i => i.name === 'A').length, inv.qtyOf(a)], [1, 2], 'merges back into the Pack stack');
  void one;
}

/* ---- hands ---- */

{
  const a = sword('A'), b = sword('B'), c = sword('C');
  const ch = { name: 'M', hands: 3, equipment: [a, b, c] };
  [a, b, c].forEach(x => inv.equip(ch, x));
  const r = inv.setHands(ch, 2, { name: 'Mara' });
  is(names(r.displaced), ['A'], 'lowering hands displaces the longest-held');
  is('hands' in ch, false, 'two is the default and is not stored');
  is(r.swap, 'Mara puts away A (Off-Action)', 'and it is an Off-Action');
  inv.setHands(ch, 99);
  is(inv.handsAvailable(ch), 8, 'at most 8');
  inv.setHands(ch, 0);
  is(inv.handsAvailable(ch), 1, 'at least 1');
  is(inv.equippedWeapons(ch).length, 1, 'one hand holds one weapon');
  const big = { name: 'M', equipment: [maul()] };
  inv.equip(big, big.equipment[0]); inv.setHands(big, 1);
  is(inv.equippedWeapons(big).length, 1, 'a lone hefty weapon is still held with one hand');
  const ph = { char: { name: 'P', hands: 4 }, equipment: [] };
  is(inv.handsAvailable(ph), 4, 'the phone keeps it in char');
  inv.setHands(ph, 3);
  is(ph.char.hands, 3, 'and sets it there');
}
{
  const there = shape.toCanonical({ shape: 1, hands: 4, equipment: [] });
  is(there.hands, 4, 'hands is in the shared shape');
  const st = { char: { name: 'M', hands: 4 }, resources: {}, checks: { physical: [], mental: [] }, equipment: [] };
  const back = shape.phoneFromCanonical(shape.toCanonical(st)).save;
  is(back.char.hands, 4, 'and survives the phone round trip');
}

/* ---- the phone round trip ---- */

{
  const st = {
    char: { name: 'Mara' }, resources: {}, checks: { physical: [], mental: [] },
    equipment: [
      { name: 'Sword', category: 'weapon', properties: '1 Hand', check: 'Agility', equipped: true, equippedAt: 1, fav: true },
      { name: 'Mail', category: 'armor', armorRating: 3, equipped: false },
      { name: 'Rope', category: 'gear', equipped: false, qty: 3 },
    ],
  };
  const there = shape.toCanonical(st);
  is(there.equipment.map(i => [i.equipped, i.fav, i.qty]), [[true, true, undefined], [false, undefined, undefined], [false, undefined, 3]],
    'the new fields reach the canonical shape');
  is(there.equipment[1].armor, 3, 'armorRating still becomes armor');
  const back = shape.phoneFromCanonical(there).save;
  is(back.equipment.map(srt), st.equipment.map(srt), 'and the phone gets them back exactly');
}

/* ---- giving, taking and where an item came from ---- */

{
  const potion = { name: 'Potion', category: 'Potions & Salves', bulk: 1, qty: 4, fav: true, equipped: false };
  const t0 = 1700000000000;
  const meta = { via: 'gift', fromName: 'Mara', fromUid: 'u1', toName: 'Sam', at: t0 };

  /* partial stack give, phone to table */
  const p = inv.transferPayload(potion, 3, meta);
  is([p.name, p.amount, p.from, p.history], ['Potion', 3, { name: 'Mara', via: 'gift', at: t0, uid: 'u1' }, [{ from: 'Mara', to: 'Sam', via: 'gift', at: t0, qty: 3 }]],
    'a payload carries the count and a first hop');
  ok(!('qty' in p) && !('equipped' in p) && !('fav' in p), 'and nothing of the sender\'s sheet');
  ok(Object.values(p).every(v => v !== undefined), 'no field is undefined (Firestore refuses them)');
  const sam = kit();
  const got = inv.receiveTransfer(sam, p, { shape: 'table' });
  is([got.name, inv.qtyOf(got), got.equipped, got.from.name, got.history.length], ['Potion', 3, false, 'Mara', 1], 'it lands on the table as one stack of 3 with its mark');
  const again = inv.receiveTransfer(sam, inv.transferPayload(potion, 2, { ...meta, at: t0 + 5 }), { shape: 'table' });
  is([sam.equipment.length, inv.qtyOf(again)], [1, 5], 'more from the same giver stacks, whatever the time or history');

  /* and back, table to phone */
  const row = sam.equipment[0];
  const back = inv.transferPayload(row, 5, { via: 'gift', fromName: 'Sam', toName: 'Mara', at: t0 + 9 });
  const mara = kit();
  const landed = inv.receiveTransfer(mara, back, { shape: 'phone' });
  is([landed.name, landed.equipped, inv.qtyOf(landed), landed.from.name, landed.history.map(h => h.from)], ['Potion', false, 5, 'Sam', ['Mara', 'Sam']],
    'the phone reads what the table sent, and the chain grows');

  /* A to B to the pile to C */
  const toPile = inv.transferPayload(landed, 5, { via: 'party', fromName: 'Mara', toName: 'the party', at: t0 + 20 });
  const carl = kit();
  const c = inv.receiveTransfer(carl, toPile, { via: 'party', count: 2, toName: 'Carl', at: t0 + 30 });
  is([inv.qtyOf(c), c.from.name, c.from.via, c.history.map(h => `${h.from}>${h.to}`)],
    [2, 'the party', 'party', ['Mara>Sam', 'Sam>Mara', 'Mara>the party', 'the party>Carl']], 'A to B to the pile to C shows the whole chain');
  is(inv.fromLabel(c), 'from the party', 'the badge for a pile item');
  is(inv.fromLabel({ from: { name: 'Mara', via: 'gift', at: 1 } }), 'from Mara', 'the badge for a gift');
  is(inv.fromLabel({ from: { name: 'the Narrator', via: 'narrator', at: 1 } }), 'from the Narrator', 'the badge for the Narrator');
  is(inv.fromLabel({ name: 'Mine' }), '', 'an item the player added has no badge');
  is(inv.historyLines(c).length, 4, 'one history line per hop');
  ok(/^2023-11-14: Mara to Sam, x5 \(gift\)$/.test(inv.historyLines(c)[0]) || /^2023-11-14: Mara to Sam, x3 \(gift\)$/.test(inv.historyLines(c)[0]), 'a history line has date, who, count and route');
}

{
  /* the cap */
  let it = { name: 'Box of butts', category: 'gear' };
  for (let i = 0; i < 14; i++) {
    const p = inv.transferPayload(it, 1, { via: 'gift', fromName: `P${i}`, toName: `P${i + 1}`, at: 1000 + i });
    it = inv.receiveTransfer(kit(), p, { shape: 'table' });
  }
  is([it.history.length, it.history[0].from, it.history[9].from, it.from.name], [10, 'P4', 'P13', 'P13'], 'history keeps the last 10, oldest first');
  is(inv.cleanHistory(Array.from({ length: 30 }, (_, i) => ({ from: 'a', to: 'b', via: 'gift', at: i, qty: 1 }))).length, 10, 'a long history from the wire is cut to 10');
}

{
  /* an older client: no history, no amount, no from */
  const old = { name: 'Rope', category: 'gear', fromName: 'Dev', fromUid: 'u9', toUid: 'me', bulk: 1 };
  const ch = kit();
  const r = inv.receiveTransfer(ch, old, { shape: 'phone', toName: 'Mara' });
  is([inv.qtyOf(r), r.from.name, r.from.via, r.from.uid, r.history.length], [1, 'Dev', 'gift', 'u9', 1], 'an old gift starts a new history, count 1');
  const nar = inv.receiveTransfer(kit(), { name: 'Key', fromName: 'Narrator' }, { shape: 'table' });
  is([nar.from.via, nar.from.name], ['narrator', 'the Narrator'], 'an old gift from the Narrator is marked narrator');
  const pileOld = inv.receiveTransfer(kit(), { name: 'Coil', amount: 3 }, { shape: 'table', via: 'party', toName: 'X' });
  is([inv.qtyOf(pileOld), pileOld.from.via, pileOld.history[0].from], [3, 'party', 'the party'], 'a pile entry with no history gets one hop from the party');
  const junk = inv.entryFromPayload({ name: 'X', from: { name: 5, via: 'bogus' }, history: [{ via: 'nope' }, 'x'] }, 'table');
  ok(!('from' in junk) && !('history' in junk), 'a malformed mark from the wire is dropped');
}

{
  /* sameStack and provenance */
  const mine = { name: 'Potion' };
  const mara = { name: 'Potion', from: { name: 'Mara', via: 'gift', at: 5 }, history: [{ from: 'Mara', to: 'Sam', via: 'gift', at: 5, qty: 1 }] };
  const mara2 = { name: 'Potion', from: { name: 'Mara', via: 'gift', at: 99 }, history: [] };
  const kai = { name: 'Potion', from: { name: 'Kai', via: 'gift', at: 5 } };
  const pty = { name: 'Potion', from: { name: 'Mara', via: 'party', at: 5 } };
  is(inv.sameStack(mara, mara2), true, 'same giver and route stack, whatever the time or history');
  is(inv.sameStack(mara, mine), false, 'a received item never merges into a self-added one');
  is(inv.sameStack(mine, mara), false, 'nor the other way round');
  is(inv.sameStack(mara, kai), false, 'a different giver does not stack');
  is(inv.sameStack(mara, pty), false, 'a different route does not stack');
  const ch = kit({ ...mine, equipped: false, qty: 2 });
  inv.addToPack(ch, mara, 3);
  inv.addToPack(ch, mara2, 1);
  is(ch.equipment.map(i => [inv.qtyOf(i), !!i.from]), [[2, false], [4, true]], 'three of Mara\'s stay apart from the two bought');
}

{
  /* detach: partial, whole, equipped */
  const ch = kit({ ...sword('Dagger'), qty: 5, equipped: false });
  const d = inv.detach(ch, ch.equipment[0], 2);
  is([d.count, inv.qtyOf(ch.equipment[0])], [2, 3], 'giving part leaves the rest');
  const w = ch.equipment[0];
  inv.equip(ch, w);
  const eq = ch.equipment.find(i => i.equipped === true);
  const d2 = inv.detach(ch, eq, 1);
  is([d2.count, ch.equipment.filter(i => i.equipped === true).length, ch.equipment.reduce((n, i) => n + inv.qtyOf(i), 0)], [1, 0, 2],
    'giving an equipped one puts it away first, then gives it');
  const solo = kit({ ...sword('Knife') });
  inv.detach(solo, solo.equipment[0], 1);
  is(solo.equipment.length, 0, 'giving the last one removes the row');
  const big = kit({ name: 'Arrow', qty: 3 });
  is(inv.detach(big, big.equipment[0], 99).count, 3, 'asking for more than there is gives what there is');
}

{
  const ch = kit();
  ch.equipment = [];
  inv.addStartingKit(ch, [sword('A'), mail(), mail('Spare'), { name: 'Rope', category: 'gear' }, { name: 'Rope', category: 'gear' }]);
  is(names(inv.equippedOf(ch)), ['A', 'Mail'], 'a starting kit is wielded and worn within the slots');
  is(ch.equipment.filter(i => i.name === 'Rope').map(inv.qtyOf), [2], 'and duplicates stack');
  is(inv.packOf(ch).some(i => i.name === 'Spare'), true, 'the spare armour waits in the Pack');
}

console.log(`\n  ${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL  ' + f);
process.exit(fail ? 1 : 0);
