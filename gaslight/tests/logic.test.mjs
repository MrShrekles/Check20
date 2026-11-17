/* Check20 rules, checked without a browser.
 *
 *   node tests/logic.test.mjs
 *
 * Two jobs. The obvious one is the assertions below. The quieter one matters
 * more: importing the modules really loads them as ES modules, so a syntax
 * error or a missing export fails here. `node --check file.js` does NOT catch
 * either — on a .js file Node tries CommonJS, meets `import`, falls back to
 * ESM detection and swallows the error. A literal newline inside a string in
 * generators.js passed `node --check` and took the whole app down.
 *
 * Only DOM-free modules can be imported: character.js, dice.js and state.js
 * have no imports at all. Anything reaching dom.js or data.js needs a browser,
 * so it is covered by `npm run check` in the README instead.
 */

import {
  applyDamage, heal, woundsMax, manaMax, movement, checkTotal, reconcile, bulkStatus,
} from '../scripts/character.js';
import { checkRoll, rollFormula, successCount } from '../scripts/dice.js';
import {
  makeScene, migrateScene, SCENE_FIELDS, DEFAULT_LIGHT, DEFAULT_TINT,
} from '../scripts/state.js';
import {
  parseBands, bandFor, pathFeet, legFeet, measureLabel, toCells, FEET_PER_CELL,
  scaleOf, unitIsFeet,
} from '../scripts/ranges.js';
import {
  backdropRect, fitToCells, nudgeBackdrop, zoomBackdrop, elevWorld, drawnY, isAloft,
  isoCellOf, isoCenter, isoLineRange, snapCenter, cellOf, cellCorners, cellEdgeMid,
  CELL_NEIGHBOURS, DOOR_EDGE,
} from '../scripts/geometry.js';
import { TOOL_KEYS, WINDOW_KEYS, HOTKEYS, toolFor, windowFor } from '../scripts/keymap.js';
import {
  SEP, UNFILED, MAX_DEPTH, cleanPath, folderOf, depthOf, leafOf, parentOf,
  prefixesOf, isUnder, renamedPath, folderNamesFor, filedIn, filedUnder,
} from '../scripts/folders.js';
import {
  MAX_PL, makeStat, statOf, clearStat, hasStat, isSomebody, statPL, statCheck,
  setStatPL, setStatCheck, makeAttack, makeFeature, makeAttr, removeAt, moveIn,
  withPL, attackMod, attackDamage, statFromMonster,
} from '../scripts/tokenstats.js';
import {
  makeParty, theParty, LOYALTY_MIN, LOYALTY_MAX, loyaltyVal, loyaltyLabel,
  loyaltyBand, makeContact, shiftLoyalty, makeLootItem, bankHaul, lootCount,
  minionWounds, makeMinion, minionPL, minionCheck, setMinionPL, setMinionCheck,
  minionToken, awardXP, freshenIds, partyIds,
} from '../scripts/party.js';
import {
  FILL_DEFAULT, fillAlpha, hasFill, arrowHead, pointInPoly, closesPoly,
} from '../scripts/drawing.js';
import {
  DEFAULT_REACTION_EMOJI, ANIMS, LOCAL_UID, ANIM_FRESH_MS, isEmojiOnly,
  toggleReaction, reacted, chipsOf, shouldPlay, parsePicker,
} from '../scripts/reactions.js';
import {
  limitFor, usedFraction, perHour, hoursLeft, perScreen, readsIn,
} from '../scripts/quota.js';
import { inviteUrl, codeFromSearch, normaliseCode, isValidCode, genRoomCode, roomLink } from '../scripts/rooms.js';

let pass = 0, fail = 0;
const fails = [];

function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; return; }
  fail++; fails.push(`${what}\n    expected ${e}\n    got      ${a}`);
}

function ok(cond, what) {
  if (cond) { pass++; return; }
  fail++; fails.push(what);
}

/* A character with the checks the rules read: wounds are Agility + Strength +
   Survival, so 4 + 3 + 3 is 10. */
const make = (over = {}) => ({
  name: 'Test',
  /* All ten, because reconcile() walks CHECK_KEYS and a partial character
     throws. The five that matter carry values; the rest sit at zero. */
  checks: {
    agi: { mod: 4, bonus: 0 }, cra: { mod: 0, bonus: 0 }, ste: { mod: 0, bonus: 0 },
    str: { mod: 3, bonus: 0 }, sur: { mod: 3, bonus: 0 }, inf: { mod: 0, bonus: 0 },
    int: { mod: 0, bonus: 0 }, lck: { mod: 0, bonus: 0 }, obs: { mod: 2, bonus: 0 },
    spi: { mod: 7, bonus: 0 },
  },
  equipment: [],
  conditions: [],
  res: {
    hp: { current: 10, bonus: 0 },
    armor: { current: 0, max: 0 },
    mana: { current: 0, max: 0 },
    classRes: { current: 0, max: 0, label: 'Resource' },
  },
  ...over,
});

/* ---- wounds are a capacity, counted down from the maximum ---- */

is(woundsMax(make()), 10, 'woundsMax = Agility + Strength + Survival');
is(woundsMax(make({ res: { hp: { current: 10, bonus: 5 }, armor: { current: 0, max: 0 }, mana: { current: 0, max: 0 }, classRes: { current: 0, max: 0, label: 'Resource' } } })), 15,
  'woundsMax adds the hp bonus');
is(woundsMax({ checks: {}, res: {} }), 1, 'woundsMax never drops below 1');

{
  const ch = make();
  const r = applyDamage(ch, 5);
  is(ch.res.hp.current, 5, 'a sword for 5 against 10 wounds leaves 5');
  is(r.armorHit, 0, 'no armor means nothing is absorbed');
  is(r.woundsHit, 5, 'all 5 land on wounds');
  ok(!r.downed, '5 of 10 is not downed');
}

/* ---- armor goes down first ---- */

{
  const ch = make({ res: { hp: { current: 10, bonus: 0 }, armor: { current: 3, max: 3 }, mana: { current: 0, max: 0 }, classRes: { current: 0, max: 0, label: 'Resource' } } });
  const r = applyDamage(ch, 5);
  is(ch.res.armor.current, 0, '3 armor against 5 damage is stripped');
  is(ch.res.hp.current, 8, 'the 2 left over take wounds from 10 to 8');
  is([r.armorHit, r.woundsHit], [3, 2], 'the split is reported as 3 armor, 2 wounds');
}

{
  const ch = make({ res: { hp: { current: 10, bonus: 0 }, armor: { current: 6, max: 6 }, mana: { current: 0, max: 0 }, classRes: { current: 0, max: 0, label: 'Resource' } } });
  const r = applyDamage(ch, 4);
  is(ch.res.armor.current, 2, 'armor absorbs the whole hit and keeps the rest');
  is(ch.res.hp.current, 10, 'wounds are untouched while armor holds');
  is(r.woundsHit, 0, 'nothing reached wounds');
}

/* ---- the floor, and what reaching it means ---- */

{
  const ch = make();
  const r = applyDamage(ch, 25);
  is(ch.res.hp.current, 0, 'wounds stop at 0 rather than going negative');
  ok(r.downed, 'reaching 0 reports downed');
  ok(ch.conditions.includes('Injured'), 'reaching 0 wounds applies Injured');
}

{
  const ch = make();
  applyDamage(ch, 25);
  applyDamage(ch, 3);
  is(ch.conditions.filter(c => c === 'Injured').length, 1, 'Injured is not applied twice');
}

/* ---- healing ---- */

{
  const ch = make();
  applyDamage(ch, 25);
  heal(ch, 4);
  is(ch.res.hp.current, 4, 'healing brings wounds back up');
  ok(!ch.conditions.includes('Injured'), 'healing above 0 clears Injured');
}

{
  const ch = make();
  applyDamage(ch, 3);
  heal(ch, 99);
  is(ch.res.hp.current, 10, 'healing is capped at the maximum');
}

/* ---- damage that is not a number ---- */

{
  const ch = make();
  is(applyDamage(ch, 0), null, 'zero damage does nothing');
  is(applyDamage(ch, ''), null, 'empty damage does nothing');
  is(applyDamage(ch, -5), null, 'negative damage does nothing');
  is(ch.res.hp.current, 10, 'and none of that moved the wounds');
}

/* ---- the other derived values the README states ---- */

is(manaMax(make()), 3, 'mana is floor(Spirit / 2), so 7 gives 3');
is(movement(make()), 40, 'movement is 30 ft + 5 per 2 Agility, so 4 gives 40');

/* ---- successes: 15 is one, every 5 above is another ---- */

is(successCount(14), 0, '14 is no successes');
is(successCount(15), 1, '15 is one success');
is(successCount(19), 1, '19 is still one');
is(successCount(20), 2, '20 is two');
is(successCount(25), 3, '25 is three');

/* ---- advantage keeps the higher die, disadvantage the lower ---- */

/* The shifted die competes on its shifted value, so the raw kept die can be
   the lower of the two. What must hold is that the ADJUSTED value won. */
for (let i = 0; i < 400; i++) {
  const adv = checkRoll(0, 'adv');
  ok(adv.kept + adv.keptAdj >= adv.dropped, 'advantage keeps the higher adjusted die');
  ok(adv.total === adv.kept + adv.keptAdj, 'advantage total is the kept die plus its shift');

  const dis = checkRoll(0, 'dis');
  ok(dis.kept + dis.keptAdj <= dis.dropped, 'disadvantage keeps the lower adjusted die');

  const flat = checkRoll(3, 'flat');
  ok(flat.dropped === null, 'a flat check drops nothing');
  ok(flat.total === flat.kept + 3, 'a flat check is the die plus the modifier');
  ok(flat.kept >= 1 && flat.kept <= 20, 'a d20 stays within 1 and 20');
}

/* The shift is ±4, so it can be worth at most 4 either way. */
{
  let sawShift = false;
  for (let i = 0; i < 400; i++) {
    const r = checkRoll(0, 'adv');
    ok(r.keptAdj === 0 || r.keptAdj === 4, 'advantage shifts by 4 or not at all');
    if (r.keptAdj === 4) sawShift = true;
  }
  ok(sawShift, 'advantage does sometimes keep the shifted die');
}

/* ---- dice formulas stay inside their bounds ---- */

for (let i = 0; i < 200; i++) {
  const r = rollFormula('2d6+3');
  ok(r.total >= 5 && r.total <= 15, '2d6+3 lands between 5 and 15');
  const flat = rollFormula('1d1+2');
  is(flat.total, 3, '1d1+2 is always 3');
}

/* ---- moving things on the map ----

   The bug these guard: a pencil stroke carried no x/y, the drag computed
   `w.x - undefined`, and NaN went into every point. The drawing did not move
   wrongly — it stopped having coordinates. It parsed, it linked, it rendered,
   and it died on first contact. */

const { moveItem, normaliseItem, itemIsSane } =
  await import('../scripts/geometry.js');

const items = () => ({
  token:   { kind: 'token', x: 10, y: 20, size: 1 },
  lamp:    { kind: 'lamp', x: 10, y: 20 },
  stroke:  { kind: 'stroke', x: 10, y: 20, pts: [[10, 20], [14, 26], [18, 20]] },
  line:    { kind: 'line', x: 10, y: 20, x2: 30, y2: 40 },
  shape:   { kind: 'shape', x: 10, y: 20, w: 8, h: 6 },
  ellipse: { kind: 'ellipse', x: 10, y: 20, w: 8, h: 6 },
  text:    { kind: 'text', x: 10, y: 20, text: 'hi', size: 16 },
});

for (const [kind, it] of Object.entries(items())) {
  moveItem(it, 110, 220);
  is([it.x, it.y], [110, 220], `${kind} lands where it was moved`);
  ok(itemIsSane(it), `${kind} still has real coordinates after a move`);
}

{
  // A shape carries its whole self, not just its anchor.
  const l = items().line;
  moveItem(l, 110, 220);
  is([l.x2, l.y2], [130, 240], 'a line carries its far end');

  const s = items().stroke;
  moveItem(s, 110, 220);
  is(s.pts, [[110, 220], [114, 226], [118, 220]], 'a stroke carries every point');
}

{
  // The original bug, exactly: a stroke with no anchor at all.
  const s = { kind: 'stroke', pts: [[5, 5], [9, 9]] };
  ok(!itemIsSane(s), 'a stroke with no anchor is spotted');
  normaliseItem(s);
  ok(itemIsSane(s), 'normalising gives it one');
  is([s.x, s.y], [5, 5], 'the anchor comes from its first point');
  moveItem(s, 15, 15);
  is(s.pts, [[15, 15], [19, 19]], 'and it then moves correctly');
}

{
  // A bad destination must never be written into the item.
  for (const bad of [NaN, undefined, Infinity, null]) {
    const it = items().stroke;
    const before = JSON.stringify(it);
    ok(moveItem(it, bad, 5) === false, `a move to ${String(bad)} is refused`);
    ok(moveItem(it, 5, bad) === false, `a move with ${String(bad)} for y is refused`);
    is(JSON.parse(before), it, `the item is untouched by a ${String(bad)} move`);
  }
}

{
  // Damaged coordinates are pulled back rather than left to spread.
  const it = normaliseItem({ kind: 'line', x: NaN, y: 3, x2: undefined, y2: 9 });
  ok(itemIsSane(it), 'a broken line is repaired');
  const st = normaliseItem({ kind: 'stroke', pts: [[1, 2], [NaN, 4], [5, 6]] });
  is(st.pts, [[1, 2], [5, 6]], 'a broken point is dropped, the rest kept');
  ok(itemIsSane(st), 'and the stroke is sane again');
  const empty = normaliseItem({ kind: 'stroke', pts: [] });
  ok(itemIsSane(empty), 'even a stroke with no points left is made sane');
}

{
  // Moving is idempotent in the way a drag depends on: many small moves and
  // one big one land in the same place.
  const a = items().stroke, b = items().stroke;
  for (let i = 1; i <= 50; i++) moveItem(a, 10 + i * 2, 20 + i);
  moveItem(b, 110, 70);
  is(a.pts, b.pts, 'fifty small moves land where one big one does');
}


/* ---- the opening step of a path or talent is free ----

   Step 0 is what choosing the path gives you. It is never bought and never
   given back, so it must not eat 20 XP. */

const { xpSpent, xpAvailable, isFree, XP_PER_STEP } =
  await import('../scripts/progression.js');

ok(isFree(0), 'step 0 is the free one');
ok(!isFree(1) && !isFree(5), 'nothing else is');

/* R1: an entry may open with two steps (both `step: 0` in the data). Both are
   free and both come with choosing it. */
{
  const rules = await import('../../scripts/check20/rules.js');
  const steps = await import('../../scripts/check20/steps.js');
  const id = await import('../../scripts/check20/identity.js');
  const entry = { name: 'Twofold', talent: { steps: [{ step: 0, name: 'A' }, { step: 0, name: 'B' }, { step: 1, name: 'C' }] } };
  rules.noteFreeSteps({ tank: [entry] });
  ok(rules.isFreeStep(1, 'Twofold') && !rules.isFreeStep(2, 'Twofold'), 'the second step 0 is free, the next is not');
  ok(rules.isFreeKey('Twofold:1') && !rules.isFreeKey('Steadfast:1'), 'free by key, and only for that entry');
  const ch = { talentName: 'Twofold', progression: { xp: 20 } };
  id.grantOpeningSteps(ch);
  ok(ch.progression.talentChecked['Twofold:0'] && ch.progression.talentChecked['Twofold:1'], 'both opening steps are granted');
  is(steps.xpSpent(ch), 0, 'neither costs XP');
  const rows = steps.stepRows(ch, entry, 'talent');
  ok(rows[1].free && !rows[1].refundable, 'the second opening step cannot be given back');
  ok(steps.takeStep(ch, entry, 'talent', 2).ok && steps.xpSpent(ch) === 20, 'the next step costs 20');
  ch.progression.gains = { 'Twofold:1': { type: 'mana' }, 'Twofold:2': { type: 'mana' } };
  is(rules.manaGainIn(ch.progression), 1, 'an opening step gives no grant');
}

{
  const ch = { progression: { xp: 100, pathChecked: {}, talentChecked: {} } };
  ch.progression.pathChecked['Steadfast:0'] = true;
  ch.progression.talentChecked['Brawler:0'] = true;
  is(xpSpent(ch), 0, 'two opening steps cost nothing');
  is(xpAvailable(ch), 100, 'and none of the XP is gone');
}

{
  const ch = { progression: { xp: 100, pathChecked: {}, talentChecked: {} } };
  ch.progression.pathChecked['Steadfast:0'] = true;   // free
  ch.progression.pathChecked['Steadfast:1'] = true;   // 20
  ch.progression.pathChecked['Steadfast:2'] = true;   // 20
  is(xpSpent(ch), 2 * XP_PER_STEP, 'only the bought steps are counted');
  is(xpAvailable(ch), 100 - 2 * XP_PER_STEP, 'the rest of the XP is still there');
}

{
  // A path whose name has a colon in it must still resolve its index.
  const ch = { progression: { xp: 60, pathChecked: { 'Storm: Stance:0': true, 'Storm: Stance:1': true }, talentChecked: {} } };
  is(xpSpent(ch), XP_PER_STEP, 'a colon in the name does not break the index');
}


/* ---- layer typing (B4: three fixed groups) ----

   Tokens in Tokens, map art in Room, everything else in Fixtures. The kind
   decides; nothing is picked. */

const { layerAccepts, layerTypeFor, layerForKind, TOOL_LAYER, state: vttState } =
  await import('../scripts/state.js');

is(layerTypeFor('token'), 'token', 'a token wants a token layer');
is(layerTypeFor('lamp'), 'draw', 'a lamp is a fixture');
is(layerTypeFor('stroke'), 'draw', 'a stroke wants a drawing layer');
is(layerTypeFor('text'), 'draw', 'so does a label');

{
  const tok = { type: 'token' }, draw = { type: 'draw' }, map = { type: 'map' };
  ok(layerAccepts(tok, 'token'), 'a token layer takes a token');
  ok(!layerAccepts(tok, 'stroke'), 'and refuses a drawing');
  ok(layerAccepts(draw, 'stroke'), 'a drawing layer takes a drawing');
  ok(!layerAccepts(draw, 'token'), 'and refuses a token');
  ok(!layerAccepts(map, 'stroke'), 'Room takes no drawing');
  ok(layerAccepts(map, 'image'), 'only map art');
  ok(!layerAccepts(map, 'lamp'), 'and never a lamp');
  ok(!layerAccepts(null, 'token'), 'no layer takes nothing');
}

{
  // The default table: Map, Drawings, Tokens.
  const types = vttState.layers.map(l => l.type);
  is(types, ['map', 'draw', 'token'], 'a new table has one layer of each kind');
  is(layerForKind('token').type, 'token', 'a token finds the token layer');
  is(layerForKind('stroke').type, 'draw', 'a stroke finds the drawing layer');
}

{
  // One group a kind, locked or hidden or not: there is nothing to choose between.
  const F = vttState.layers.find(l => l.type === 'draw');
  F.locked = true;
  is(layerForKind('stroke').id, 'g-fixtures', 'a locked Fixtures group is still where a drawing belongs');
  F.locked = false;
  is(vttState.layers.map(l => l.id), ['g-room', 'g-fixtures', 'g-tokens'], 'the groups have fixed ids');
}

is(TOOL_LAYER.lamp, 'draw', 'the Lamp tool works on Fixtures');
is(TOOL_LAYER.token, 'token', 'the Token tool works on token layers');
is(TOOL_LAYER.draw, 'draw', 'the Draw tool works on drawing layers');
is(TOOL_LAYER.rooms, 'map', 'the Rooms tool works on the map');
ok(!TOOL_LAYER.select && !TOOL_LAYER.pan, 'Select and Pan touch no layer');


/* ---- what a step grants ----

   +1 to a check (capped at 15), +1 Mana, or +1 Class Resource. Grants are
   stored against the step that bought them, so giving the step back takes the
   grant with it. */

const {
  checkGain, manaGain, classResGain, allGains, unassignedSteps,
  checkAtCap, checkPointsTotal, CHECK_CAP,
} = await import('../scripts/character.js');

const withGains = (gains, held) => make({
  progression: { xp: 200, pathChecked: held || {}, talentChecked: {}, gains },
});

{
  const ch = withGains(
    { 'P:1': { type: 'check', key: 'agi' }, 'P:2': { type: 'check', key: 'agi' }, 'P:3': { type: 'mana' } },
    { 'P:0': true, 'P:1': true, 'P:2': true, 'P:3': true });
  is(checkGain(ch, 'agi'), 2, 'two steps into Agility count twice');
  is(checkGain(ch, 'str'), 0, 'and not into anything else');
  is(manaGain(ch), 1, 'a mana step counts once');
  is(classResGain(ch), 0, 'nothing went to the class resource');
  is(checkTotal(ch, 'agi'), 6, 'Agility is its base 4 plus the two grants');
  is(manaMax(ch), 4, 'mana is floor(Spirit/2) plus the grant');
}

{
  // A grant only counts while the step that bought it is held.
  const ch = withGains({ 'P:1': { type: 'check', key: 'agi' } }, { 'P:1': true });
  is(checkGain(ch, 'agi'), 1, 'held, so it counts');
  delete ch.progression.pathChecked['P:1'];
  is(checkGain(ch, 'agi'), 0, 'given back, so it does not');
  is(allGains(ch).length, 0, 'and it is not in the list any more');
}

{
  // The opening step grants nothing, even if something was written against it.
  const ch = withGains({ 'P:0': { type: 'check', key: 'agi' } }, { 'P:0': true });
  is(checkGain(ch, 'agi'), 0, 'step 0 grants nothing');
}

{
  // The cap holds however the total got there.
  const gains = {}, held = {};
  for (let i = 1; i <= 30; i++) { gains['P:' + i] = { type: 'check', key: 'agi' }; held['P:' + i] = true; }
  const ch = withGains(gains, held);
  is(checkTotal(ch, 'agi'), CHECK_CAP, 'thirty grants still stop at the cap');
  ok(checkAtCap(ch, 'agi'), 'and the check reports itself full');
  ok(!checkAtCap(ch, 'str'), 'while an untouched check does not');
}

{
  const ch = withGains({}, {});
  is(checkPointsTotal(ch), 4 + 3 + 3 + 7 + 2, 'the check total adds the ten checks');
}

{
  // Steps bought but never assigned are findable.
  const ch = withGains({ 'P:1': { type: 'mana' } }, { 'P:0': true, 'P:1': true, 'P:2': true, 'P:3': true });
  is(unassignedSteps(ch).sort(), ['P:2', 'P:3'], 'the unassigned steps are listed');
  ok(!unassignedSteps(ch).includes('P:0'), 'and the free step is never among them');
}

{
  /* The bug this nearly shipped with: reconcile recomputed classRes.max from
     max + grants, so every call added the grants again and the resource grew
     without anyone touching it. baseMax is captured once. */
  const ch = withGains({ 'P:1': { type: 'classRes' } }, { 'P:1': true });
  ch.res.classRes = { current: 0, max: 3, label: 'Grit' };
  reconcile(ch);
  is(ch.res.classRes.max, 4, 'base 3 plus one grant');
  reconcile(ch); reconcile(ch); reconcile(ch);
  is(ch.res.classRes.max, 4, 'and it stays there however often it is recomputed');
  is(ch.res.classRes.baseMax, 3, 'with the base remembered separately');
}


/* ---- mana bases, bonuses, and what you cast on ----

   Classes need both escapes. "You have 6 Mana" replaces the Spirit formula;
   "+2 Mana" adds to it. And an Intellect spellcaster does not cast on Spirit. */

const { manaBase, castingCheck } = await import('../scripts/character.js');

is(manaBase(make()), 3, 'the base is floor(Spirit / 2) by default');

{
  // An Intellect spellcaster: "You have 6 Mana."
  const ch = make();
  ch.res.mana.flat = 6;
  is(manaBase(ch), 6, 'a flat base replaces the Spirit formula outright');
  is(manaMax(ch), 6, 'and that is the maximum');
  ch.checks.spi.mod = 20;
  is(manaMax(ch), 6, 'however high Spirit goes');
}

{
  // A smaller feature: "+2 Mana".
  const ch = make();
  ch.res.mana.bonus = 2;
  is(manaMax(ch), 5, 'a bonus adds to the Spirit base');
  ch.res.mana.flat = 6;
  is(manaMax(ch), 8, 'and to a flat base too');
}

{
  // Empty is not zero: it means work it out from Spirit.
  const ch = make();
  ch.res.mana.flat = null;
  is(manaMax(ch), 3, 'a null base falls back to Spirit');
  ch.res.mana.flat = 0;
  is(manaMax(ch), 0, 'but an explicit zero is a real zero');
}

{
  // Grants stack on top of whichever base is in play.
  const ch = make({ progression: { xp: 0, pathChecked: { 'P:1': true }, talentChecked: {}, gains: { 'P:1': { type: 'mana' } } } });
  ch.res.mana.flat = 6;
  is(manaMax(ch), 7, 'a step grant adds to a flat base');
}

{
  // Reconcile keeps a full pool full when the maximum moves.
  const ch = make();
  reconcile(ch);
  is(ch.res.mana.max, 3, 'reconcile sets the maximum');
  ch.res.mana.current = 3;
  ch.res.mana.flat = 6;
  reconcile(ch);
  is([ch.res.mana.current, ch.res.mana.max], [6, 6], 'a full pool stays full when the base grows');
  ch.res.mana.flat = 2;
  reconcile(ch);
  is([ch.res.mana.current, ch.res.mana.max], [2, 2], 'and is clamped when it shrinks');
}

is(castingCheck(make()), 'spi', 'Spirit is what you cast on by default');
is(castingCheck(make({ castingCheck: 'int' })), 'int', 'an Intellect spellcaster casts on Intellect');

{
  // The Tank: +10 Wounds. The field already existed; this pins it.
  const ch = make();
  ch.res.hp.bonus = 10;
  is(woundsMax(ch), 20, 'a Tank carries its ten extra wounds');
}


/* ---- finding the dice in game text ----

   Spell damage lives in three places and the reader used to see only two, so
   22 effects cast with nothing at all. */

const { markedFormulas, proseFormulas, damageFormulas } =
  await import('../scripts/formulas.js');

is(markedFormulas('deal [[2d6]] fire'), ['2d6'], 'marked dice are read');
is(markedFormulas('deal [[2d6+3]] and [[1d4]]'), ['2d6+3', '1d4'], 'several of them, in order');
is(markedFormulas('[[5 * PL]] armor'), [], 'and arithmetic that is not dice is ignored');
is(markedFormulas('nothing here'), [], 'text with no dice gives nothing');

is(proseFormulas('Creatures take 3d6 acid damage'), ['3d6'], 'dice in prose are found');
is(proseFormulas('takes 2d6 + 3 fire damage'), ['2d6+3'], 'with their bonus, spaces removed');
is(proseFormulas('deal [[1d8]] only'), [], 'marked dice are left to the marked reader');

{
  // The guess prefers dice that sit next to a damage word.
  is(proseFormulas('Make a check, then deal 2d6 fire damage')[0], '2d6',
    'damage dice win over incidental ones');
  is(proseFormulas('Heal for 1d6 and push them 1d4 squares')[0], '1d6',
    'healing counts as damage-ish for this purpose');
  is(proseFormulas('Roll 1d6 to see which door opens')[0], '1d6',
    'with no damage word at all it falls back to the first dice it sees');
}

{
  // The order damage is trusted in: field, then marked, then prose.
  is(damageFormulas('2d6 + 3', 'takes [[1d4]] and 3d6 damage')[0], '2d6+3',
    'the authored field wins');
  is(damageFormulas('', 'takes [[1d4]] and 3d6 damage')[0], '1d4',
    'then marked-up dice');
  is(damageFormulas('', 'takes 3d6 acid damage')[0], '3d6',
    'then whatever the prose says');
  is(damageFormulas('', 'a calming word, no dice'), [],
    'and nothing when there is nothing');
  is(damageFormulas('1d6', 'takes 1d6 damage'), ['1d6'],
    'the same formula twice is listed once');
  is(damageFormulas('2d6 + 3', 'takes 2d6+3 damage'), ['2d6+3'],
    'spacing does not make it look like two different formulas');
}



/* ---- how long a fight has taken ----

   Ten seconds a round, the same rule the companion uses so a phone and a
   laptop at one table agree. */

{
  const ROUND_SECONDS = 10;
  const elapsedLabel = round => {
    const secs = Math.max(0, (round - 1)) * ROUND_SECONDS;
    if (secs < 60) return `${secs}s`;
    const m = Math.floor(secs / 60), r = secs % 60;
    return r ? `${m}m ${r}s` : `${m}m`;
  };

  is(elapsedLabel(1), '0s', 'round one is where the clock starts');
  is(elapsedLabel(2), '10s', 'a round is ten seconds');
  is(elapsedLabel(7), '1m', 'six rounds in is a minute, said as a minute');
  is(elapsedLabel(8), '1m 10s', 'and the seconds come back after it');
  is(elapsedLabel(13), '2m', 'two minutes reads clean');
  is(elapsedLabel(0), '0s', 'a round below one never goes negative');

  // It must agree with the companion, which reports the same thing in minutes.
  const companionMinutes = round => ((round - 1) * 10 / 60).toFixed(2);
  for (const r of [1, 7, 13, 31]) {
    const mine = Math.max(0, r - 1) * ROUND_SECONDS;
    is(mine / 60, +companionMinutes(r), `round ${r} matches the companion's clock`);
  }
}


/* ---- the opposition as one turn ----

   `init.turn` indexes the PLAYED order, which is shorter than the list when
   monsters are grouped. The ordering is pure, so it is tested here; the
   clamping that goes with it is why `clampTurn()` exists. */

{
  // The same shape initiative.js builds, lifted so the maths is pinned.
  const playOrder = (list, grouped, isEnemy) => {
    if (!grouped) return list.map(c => ({ group: false, val: c.val, members: [c] }));
    const foes = list.filter(isEnemy);
    if (foes.length < 2) return list.map(c => ({ group: false, val: c.val, members: [c] }));
    const rest = list.filter(c => !isEnemy(c)).map(c => ({ group: false, val: c.val, members: [c] }));
    const val = Math.max(...foes.map(f => f.val || 0));
    const entry = { group: true, val, members: foes };
    const at = rest.findIndex(e => (e.val || 0) <= val);
    if (at === -1) rest.push(entry); else rest.splice(at, 0, entry);
    return rest;
  };
  const foe = c => !!c.foe;
  // Sorted highest first, the way addCombatant keeps it.
  const list = [
    { name: 'Scorn', val: 23 },
    { name: 'Brute A', val: 21, foe: true },
    { name: 'Barkus', val: 14 },
    { name: 'Brute B', val: 9, foe: true },
    { name: 'Brute C', val: 4, foe: true },
  ];

  {
    const o = playOrder(list, false, foe);
    is(o.length, 5, 'ungrouped, every combatant takes its own turn');
    is(o.map(e => e.members[0].name), ['Scorn', 'Brute A', 'Barkus', 'Brute B', 'Brute C'],
      'and the order is untouched');
  }

  {
    const o = playOrder(list, true, foe);
    is(o.length, 3, 'grouped, three monsters become one turn');
    is(o.map(e => (e.group ? 'FOES' : e.members[0].name)), ['Scorn', 'FOES', 'Barkus'],
      'and it lands at the best roll any of them made');
    is(o[1].val, 21, 'which is the highest monster roll, not the lowest');
    is(o[1].members.length, 3, 'carrying all three');
  }

  {
    // One monster is not a group: it takes its own turn like anyone else.
    const solo = [{ name: 'Scorn', val: 23 }, { name: 'Brute', val: 21, foe: true }];
    const o = playOrder(solo, true, foe);
    is(o.length, 2, 'a lone monster is not grouped');
    ok(!o.some(e => e.group), 'and there is no group entry at all');
  }

  {
    // The opposition rolling highest goes first.
    const fast = [{ name: 'Brute A', val: 30, foe: true }, { name: 'Brute B', val: 28, foe: true }, { name: 'Scorn', val: 9 }];
    const o = playOrder(fast, true, foe);
    is(o.map(e => (e.group ? 'FOES' : e.members[0].name)), ['FOES', 'Scorn'],
      'the opposition can lead the order');
  }

  {
    // The opposition rolling lowest goes last.
    const slow = [{ name: 'Scorn', val: 30 }, { name: 'Brute A', val: 5, foe: true }, { name: 'Brute B', val: 2, foe: true }];
    const o = playOrder(slow, true, foe);
    is(o.map(e => (e.group ? 'FOES' : e.members[0].name)), ['Scorn', 'FOES'],
      'and it can bring up the rear');
  }

  {
    // Turning the setting on must not leave `turn` past the end.
    const o = playOrder(list, true, foe);
    let turn = 4;                            // valid ungrouped, past the end grouped
    if (turn >= o.length) turn = 0;
    is(turn, 0, 'a turn index past the shorter order is brought back to the top');
  }

  {
    // An all-monster fight still plays.
    const all = [{ name: 'A', val: 9, foe: true }, { name: 'B', val: 4, foe: true }];
    const o = playOrder(all, true, foe);
    is(o.length, 1, 'a fight of nothing but monsters is one turn');
    is(o[0].members.length, 2, 'with both of them in it');
  }
}


/* ---- what the token card offers ----

   Starred gear if any is starred, otherwise the first few in the player's own
   order. The card has to be useful before anyone configures it and exactly
   theirs once they have. */

{
  const weaponsOf = ch => (ch.equipment || []).filter(i => String(i.check || '').trim());
  const cardActions = (ch, max = 3) => {
    const all = weaponsOf(ch);
    const pinned = all.filter(i => i.fav);
    return (pinned.length ? pinned : all).slice(0, max);
  };
  const gear = (...names) => ({ equipment: names });
  const w = (name, fav) => ({ name, check: 'Agility', ...(fav ? { fav: true } : {}) });
  const thing = name => ({ name });

  is(cardActions(gear(w('Mace'), w('Pistol'), thing('Cloak'))).map(x => x.name),
    ['Mace', 'Pistol'], 'only gear with a check to roll can be an action');

  is(cardActions(gear(thing('Cloak'), thing('Rope'))).length, 0,
    'carrying nothing rollable offers nothing');

  is(cardActions(gear(w('A'), w('B'), w('C'), w('D'))).map(x => x.name),
    ['A', 'B', 'C'], 'unstarred, it takes the first few in the carried order');

  is(cardActions(gear(w('A'), w('B'), w('C', true), w('D'))).map(x => x.name),
    ['C'], 'one star and only that one is offered');

  is(cardActions(gear(w('A', true), w('B'), w('C', true))).map(x => x.name),
    ['A', 'C'], 'several stars keep their carried order');

  is(cardActions(gear(w('A', true), w('B', true), w('C', true), w('D', true))).map(x => x.name),
    ['A', 'B', 'C'], 'more stars than the card holds are cut to what fits');

  {
    // Reordering the gear reorders the card, which is the point of dragging.
    const ch = gear(w('Mace'), w('Pistol'));
    is(cardActions(ch).map(x => x.name), ['Mace', 'Pistol'], 'carried order to begin with');
    ch.equipment.reverse();
    is(cardActions(ch).map(x => x.name), ['Pistol', 'Mace'], 'and it follows a reorder');
  }

  is(cardActions({}).length, 0, 'a character with no equipment at all is fine');
}


/* ---- telling gear apart ----

   Three kinds so a glance can sort them: something you hit with, something you
   hide behind, and everything else. Category first, what it does as a
   fallback, so custom items land somewhere sensible. */

{
  const W = new Set(['melee', 'ranged', 'firearm', 'magic']);
  const A = new Set(['armor', 'armour', 'shield']);
  const gearKind = it => {
    const c = String(it.category || '').trim().toLowerCase();
    if (W.has(c)) return 'weapon';
    if (A.has(c)) return 'armour';
    if (String(it.check || '').trim() && String(it.damage || '').trim()) return 'weapon';
    if (+it.armor > 0) return 'armour';
    return 'kit';
  };

  is(gearKind({ category: 'melee' }), 'weapon', 'melee is a weapon');
  is(gearKind({ category: 'firearm' }), 'weapon', 'and so is a firearm');
  is(gearKind({ category: 'magic' }), 'weapon', 'and a magic one');
  is(gearKind({ category: 'armor' }), 'armour', 'armor is armor');
  is(gearKind({ category: 'shield' }), 'armour', 'and so is a shield');
  is(gearKind({ category: 'Potions & Salves' }), 'kit', 'a potion is kit');
  is(gearKind({ category: 'Tools & Equipment' }), 'kit', 'so are tools');

  // Casing and spacing from the data should not decide the answer.
  is(gearKind({ category: ' Melee ' }), 'weapon', 'spacing does not matter');
  is(gearKind({ category: 'ARMOR' }), 'armour', 'nor does casing');

  // A custom item has no category, so what it does has to answer.
  is(gearKind({ name: 'Narrator special', check: 'Agility', damage: '1d6' }), 'weapon',
    'a custom thing that rolls and hurts is a weapon');
  is(gearKind({ name: 'Plate of a kind', armor: 4 }), 'armour',
    'a custom thing with an armor rating is armor');
  is(gearKind({ name: 'Odd trinket' }), 'kit', 'and anything else is kit');
  is(gearKind({ name: 'Focus', check: 'Intellect' }), 'kit',
    'a check with no damage is not a weapon');
}


/* ---- rewriting a feature for one character ----

   The data is shared and read-only, so a change is an override on the
   character. Only what actually differs is stored, so a later fix to the
   rulebook still reaches a character who only rewrote the flavour. */

const { withOverride, setOverride, clearOverride, isOverridden } =
  await import('../scripts/character.js');

{
  const written = { key: 'Careward:3', name: 'Banish', effect: 'Touch a creature...', check: 'Intellect' };
  const ch = { name: 'Scorn', featureOverrides: {} };

  is(withOverride(ch, written).name, 'Banish', 'untouched, it reads as written');
  ok(!withOverride(ch, written).edited, 'and is not marked as edited');
  ok(!isOverridden(ch, written), 'with nothing stored');

  setOverride(ch, written, 'name', 'Send Away');
  is(withOverride(ch, written).name, 'Send Away', 'the change shows');
  is(withOverride(ch, written).check, 'Intellect', 'and everything else is still the written version');
  ok(withOverride(ch, written).edited, 'the card can tell it was changed');
  is(Object.keys(ch.featureOverrides['Careward:3']), ['name'], 'only the changed field is stored');
}

{
  // Setting a field back to what the data says must not leave it "edited".
  const written = { key: 'P:1', name: 'Banish', effect: 'Text' };
  const ch = { featureOverrides: {} };
  setOverride(ch, written, 'name', 'Other');
  ok(isOverridden(ch, written), 'changed');
  setOverride(ch, written, 'name', 'Banish');
  ok(!isOverridden(ch, written), 'and changed back leaves nothing behind');
  is(ch.featureOverrides['P:1'], undefined, 'the whole entry goes, not an empty object');
}

{
  // A later fix to the rulebook reaches a character who only rewrote the text.
  const ch = { featureOverrides: {} };
  const v1 = { key: 'P:2', name: 'Banish', effect: 'Old text', damage: '1d6' };
  setOverride(ch, v1, 'effect', 'My own words');
  const v2 = { ...v1, damage: '2d6' };        // the data was corrected
  const read = withOverride(ch, v2);
  is(read.damage, '2d6', 'the corrected damage comes through');
  is(read.effect, 'My own words', 'while the rewritten text is kept');
}

{
  // Reset puts the written feature back exactly.
  const written = { key: 'P:3', name: 'A', effect: 'B', check: 'Spirit' };
  const ch = { featureOverrides: {} };
  setOverride(ch, written, 'name', 'X');
  setOverride(ch, written, 'check', 'Luck');
  clearOverride(ch, written);
  is(withOverride(ch, written), written, 'nothing is left of the override');
}

{
  // One character's change is nobody else's.
  const written = { key: 'P:4', name: 'Shared' };
  const a = { featureOverrides: {} }, b = { featureOverrides: {} };
  setOverride(a, written, 'name', 'Mine');
  is(withOverride(a, written).name, 'Mine', 'the one who changed it sees it');
  is(withOverride(b, written).name, 'Shared', 'and nobody else does');
}

{
  // A feature with no key cannot be overridden, and must not throw.
  const ch = { featureOverrides: {} };
  const noKey = { name: 'Nameless' };
  setOverride(ch, noKey, 'name', 'X');
  is(Object.keys(ch.featureOverrides).length, 0, 'a feature with no key stores nothing');
  is(withOverride(ch, noKey).name, 'Nameless', 'and reads as written');
  is(withOverride(null, noKey).name, 'Nameless', 'with no character either');
  setOverride(ch, written_none(), 'nope', 'X');
  function written_none() { return { key: 'P:5' }; }
  is(ch.featureOverrides['P:5'], undefined, 'and a field that is not a feature field is refused');
}


/* ---- a feature and the upgrades it carries ----

   "Bloodletting: Bloodmark" is not a thing a character announces. It is how
   Bloodletting behaves once it is bought, so the base carries it and an
   upgrade read out on its own would say "deal an additional 1d6" with no sign
   of what it is additional to. */

{
  const featFamily = name =>
    String(name || '').split(':')[0].replace(/\s+(II|III|IV|V|VI|VII|VIII|IX|X)\s*$/i, '').trim();
  const shortName = name => {
    const t = String(name || ''); const i = t.indexOf(':');
    return i > 0 ? t.slice(i + 1).trim() : t;
  };
  const familyGroups = cards => {
    const out = new Map();
    for (const c of cards) {
      const fam = featFamily(c.name) || c.name || 'Unnamed';
      if (!out.has(fam)) out.set(fam, []);
      out.get(fam).push(c);
    }
    return out;
  };

  is(featFamily('Bloodletting: Bloodmark'), 'Bloodletting', 'a colon marks an upgrade');
  is(featFamily('Storm Stance II'), 'Storm Stance', 'and so does a roman numeral');
  is(featFamily('Sanctuary'), 'Sanctuary', 'a base is its own family');
  is(shortName('Bloodletting: Bloodmark'), 'Bloodmark', 'an upgrade is named short once the family is known');
  is(shortName('Sanctuary'), 'Sanctuary', 'and a base keeps its whole name');

  {
    // The real Barber talent, in the order it is bought.
    const cards = ['Bloodletting', 'Bloodletting: Bloodmark', 'Bloodletting: Regen',
      'Bloodletting: Infernal Force', 'Bloodletting: Bloodlink'].map(name => ({ name }));
    const [[fam, list]] = [...familyGroups(cards)];
    is(fam, 'Bloodletting', 'all five are one family');
    is(list.length, 5, 'with every step in it');
    const [base, ...upgrades] = list;
    is(base.name, 'Bloodletting', 'the first bought is the base');
    is(upgrades.map(u => shortName(u.name)),
      ['Bloodmark', 'Regen', 'Infernal Force', 'Bloodlink'],
      'and the rest are what it carries');
  }

  {
    // A base sends its own text plus each upgrade's, and every die from both.
    const damageFormulas = (field, text) => {
      const out = [];
      const f = String(field || '').replace(/\s+/g, '');
      if (f) out.push(f);
      for (const m of String(text || '').matchAll(/(\d*d\d+)/g)) if (!out.includes(m[1])) out.push(m[1]);
      return out;
    };
    const base = { name: 'Bloodletting', effect: 'Touch a creature and make an Influence check.', damage: '1d6' };
    const carried = [
      { name: 'Bloodletting: Bloodmark', effect: 'Deal an additional 1d6 damage.' },
      { name: 'Bloodletting: Bloodlink', effect: 'Your ally takes 2 healing.' },
    ];
    const parts = [base.effect, ...carried.map(u => `${shortName(u.name)}: ${u.effect}`)];
    const rolls = [...damageFormulas(base.damage, base.effect)];
    for (const u of carried) for (const r of damageFormulas(u.damage, u.effect)) if (!rolls.includes(r)) rolls.push(r);

    is(parts.length, 3, 'one post carries the base and both upgrades');
    ok(parts[1].startsWith('Bloodmark:'), 'each upgrade is labelled by its short name');
    is(rolls, ['1d6'], 'and a die named twice is offered once');
  }
}


/* ---- a note is not one paragraph ----

   A feature sent with four upgrades used to arrive as one block, because the
   markup was a single <p> and HTML eats newlines. */

{
  const paras = text => String(text || '')
    .split(/\n{2,}/)
    .map(t => t.trim())
    .filter(Boolean);

  is(paras('one'), ['one'], 'a single run of prose is one paragraph');
  is(paras('one\n\ntwo'), ['one', 'two'], 'a blank line breaks it');
  is(paras('one\ntwo'), ['one\ntwo'], 'a single newline does not');
  is(paras('one\n\n\n\ntwo'), ['one', 'two'], 'however many blank lines there are');
  is(paras('  spaced  \n\n  out  '), ['spaced', 'out'], 'and each is trimmed');
  is(paras(''), [], 'nothing gives nothing');
  is(paras(null), [], 'and neither does null');
}

/* ---- scenes: a table's pages ----

   The open scene's map is live at the top of `state`; the rest wait in
   `state.scenes`. Switching writes the live fields back and reads the arriving
   ones over the top, which is cheap and works — as long as SCENE_FIELDS names
   every field that belongs to a page.

   That list is the whole risk. A field added to a scene and left out of it
   would look fine, because the arrays are shared by reference and most edits
   write straight through. It would go wrong on the first switch, quietly, by
   carrying one page's setting onto another. So the first test here is the one
   that matters: the list and the model must agree. */

{
  const sc = makeScene('Cellar');
  is(sc.name, 'Cellar', 'a scene is named when it is made');
  ok(Array.isArray(sc.items) && sc.items.length === 0, 'and starts with an empty map');
  is(sc.layers.length, 3, 'with the three default layers');
  is(sc.activeLayerId, sc.layers[2].id, 'the token layer active, as the app does');
  ok(sc.id !== makeScene().id, 'every scene gets its own id');
  is(sc.folder, '', 'and is loose until it is filed in a folder');

  /* Bookkeeping, not map: the name, the preview and the folder it is filed
     under are the scene's own, and the id identifies it. Everything else is
     the page itself and has to travel when you switch. */
  const BOOKKEEPING = new Set(['id', 'name', 'thumb', 'folder']);
  const modelled = Object.keys(sc).filter(k => !BOOKKEEPING.has(k));
  is(modelled.slice().sort(), SCENE_FIELDS.slice().sort(),
    'SCENE_FIELDS names every field of a scene that is not bookkeeping');

  for (const k of SCENE_FIELDS) {
    ok(k in sc, `a new scene carries ${k}, so switching to it never reads undefined`);
  }
}

/* The switch itself, as scenes.js does it: sync the live fields into the scene
   that is leaving, then copy the arriving one's over the top. */
{
  const live = {};
  const load = (st, sc) => { for (const k of SCENE_FIELDS) st[k] = sc[k]; };
  const sync = (st, sc) => { for (const k of SCENE_FIELDS) sc[k] = st[k]; };

  const road = makeScene('Road');
  const inn = makeScene('Inn');
  load(live, road);

  live.items.push({ id: 'i9', kind: 'token', name: 'Brute' });
  is(road.items.length, 1, 'an item pushed onto the live map is on the scene: the array is shared');

  live.cam = { x: 40, y: 0, z: 2 };
  is(road.cam.z, 1, 'but replacing a whole object breaks that link');
  sync(live, road);
  is(road.cam.z, 2, 'which is exactly what the sync before a switch is for');

  load(live, inn);
  is(live.items.length, 0, 'the inn is empty, as it was made');
  is(live.cam.z, 1, 'and brings its own camera');
  is(road.items.length, 1, 'the road still has its token');

  load(live, road);
  is(live.items[0].name, 'Brute', 'and going back finds it where it was left');
  is(live.cam.z, 2, 'camera and all');
}

/* Lighting is per scene, so an outdoor road and a lit cellar are two settings
   rather than one the narrator keeps flipping. */
{
  const a = makeScene('Outside');
  const b = makeScene('Cellar');
  a.light.enabled = false;
  a.light.dim = 0;
  ok(b.light.enabled === true, 'turning the light off outside leaves the cellar lit');
  is(b.light.dim, DEFAULT_LIGHT().dim, 'and its dim untouched');

  a.tint = { color: '#16284a', amount: .34 };
  is(b.tint, DEFAULT_TINT(), 'and a colour wash on one is not on the other');
  is(DEFAULT_TINT().amount, 0, 'a fresh scene has no wash at all, so the pass is skipped');
}

/* A scene copied for a variant of the same room must not share its map with
   the original, or drawing on one would draw on both. This is the clone
   duplicateScene() makes. */
{
  const sc = makeScene('Crypt');
  sc.items.push({ id: 'i1', kind: 'token', name: 'Wight' });
  const copy = structuredClone({ ...sc, id: undefined });
  copy.id = 'i99';
  copy.name = 'Crypt copy';
  copy.items.push({ id: 'i2', kind: 'token', name: 'Second wight' });
  is(sc.items.length, 1, 'adding to the copy does not add to the original');
  is(copy.items.length, 2, 'the copy has both');
  ok(copy.items[0] !== sc.items[0], 'and the items themselves are separate objects');
  ok(copy.id !== sc.id, 'a copy is its own scene');
}

/* ---- the ruler ----

   Check20 writes its range bands in the glossary, with the distances in the
   definition. The ruler parses them from there rather than keeping a second
   copy of the numbers, so tuning the rules tunes the ruler. These are the
   entries as data/glossary.json has them. */

const GLOSS = [
  { term: 'Melee Range', category: 'Range', definition: '5ft or touching.' },
  { term: 'Reach Range', category: 'Range', definition: '10ft.' },
  { term: 'Short Range', category: 'Range', definition: 'Within 50ft.' },
  { term: 'Medium Range', category: 'Range', definition: '50-200ft.' },
  { term: 'Long Range', category: 'Range', definition: '200-1000ft.' },
  { term: 'Visible Range', category: 'Range', definition: 'Within line of sight.' },
  { term: 'Prone', category: 'Condition', definition: 'You are on the ground.' },
];

{
  const bands = parseBands(GLOSS);
  is(bands.map(b => b.name), ['Melee', 'Reach', 'Short', 'Medium', 'Long'],
    'the five bands with a distance, near to far');
  ok(!bands.some(b => b.name === 'Visible'),
    'line of sight is a range but not a distance, so it is not a band');
  ok(!bands.some(b => b.name === 'Prone'),
    'and nothing outside the Range category gets in');

  is(bands.find(b => b.name === 'Short'), { name: 'Short', min: 0, max: 50 },
    '"Within 50ft" is nought to fifty');
  is(bands.find(b => b.name === 'Medium'), { name: 'Medium', min: 50, max: 200 },
    'and "50-200ft" carries both ends');

  /* The tighter band wins: 10ft is Reach, not Short, even though Short covers
     it too \u2014 the tighter one is what a player means. */
  is(bandFor(0, bands), 'Melee', 'touching is Melee');
  is(bandFor(5, bands), 'Melee', 'and so is five feet');
  is(bandFor(6, bands), 'Reach', 'a foot past Melee is Reach');
  is(bandFor(10, bands), 'Reach', 'ten feet is still Reach');
  is(bandFor(11, bands), 'Short', 'past Reach is Short');
  is(bandFor(50, bands), 'Short', 'fifty feet is the end of Short');
  is(bandFor(51, bands), 'Medium', 'and one more is Medium');
  is(bandFor(200, bands), 'Medium', 'two hundred is the end of Medium');
  is(bandFor(201, bands), 'Long', 'past that is Long');
  is(bandFor(1000, bands), 'Long', 'a thousand feet is the end of Long');
  is(bandFor(1001, bands), '', 'and past the longest band there is no name for it');
  is(bandFor(-1, bands), '', 'a negative distance is not a distance');
  is(bandFor(10, []), '', 'with no bands loaded it says nothing rather than guessing');
}

/* A cell is five feet, the same as the map's grid. */
{
  is(FEET_PER_CELL, 5, 'one cell is five feet');
  const g = 50;   // 50px to a cell, the default grid
  is(legFeet([0, 0], [50, 0], g), 5, 'one cell across is five feet');
  is(legFeet([0, 0], [500, 0], g), 50, 'ten cells is fifty');
  is(Math.round(legFeet([0, 0], [150, 200], g)), 25, 'and a diagonal is measured, not counted');
  is(toCells(47), 9, 'feet round to the nearest whole cell');

  /* R4: a scene counts diagonals 5 ft then 10 ft unless it says otherwise. */
  {
    const r = await import('../scripts/ranges.js');
    is(r.scaleOf({}).diag, 'alt', 'the default is 5 then 10');
    is(r.scaleOf({ scale: { diag: 'nonsense' } }).diag, 'alt', 'and an unknown way falls back to it');
    is(r.cellsAcross(1, 1, 'alt'), 1, 'the first diagonal is one cell');
    is(r.cellsAcross(2, 2, 'alt'), 3, 'the second costs two');
    is(r.cellsAcross(4, 4, 'alt'), 6, 'four diagonals are 30 ft');
    is(r.cellsAcross(-3, 4, 'alt'), 5, 'three diagonal and one straight is 25 ft');
    is(r.cellsAcross(3, 4, 'flat'), 4, 'flat counts the longer side');
    is(r.cellsAcross(3, 4, 'true'), 5, 'true measures the line');
    is(legFeet([0, 0], [100, 100], g, 5, 'alt'), 15, 'the ruler uses it');
    is(pathFeet([[0, 0], [50, 50], [100, 100]], g, 5, 'alt'), 10, 'each leg counts its own diagonals');
    const at = (c, row, more) => ({ x: c * g + g / 2, y: row * g + g / 2, ...more });
    is(r.tokenFeet(at(0, 0), at(2, 2), { gridSize: g, diag: 'alt' }), 15, 'and so does range to a target');
    is(r.tokenFeet({ x: g, y: g, size: 2 }, at(2, 2), { gridSize: g, diag: 'alt' }), 5, 'a size 2 token touches the cell at its corner');
    is(r.tokenFeet(at(0, 0), at(4, 0, { elev: 30 }), { gridSize: g, diag: 'alt' }), Math.hypot(20, 30), 'height still goes on as a triangle');
  }

  /* Waypoints are the whole point of a path: a token walking an L does not
     travel the hypotenuse. */
  const L = [[0, 0], [200, 0], [200, 150]];
  is(pathFeet(L, g), 35, 'an L is its legs added up');
  is(Math.round(legFeet(L[0], L[2], g)), 25, 'which is further than the straight line');
  is(pathFeet([[0, 0]], g), 0, 'one point is no distance');
  is(pathFeet([], g), 0, 'and no points is none either');

  /* The grid can be resized, and the feet have to follow it. */
  is(legFeet([0, 0], [80, 0], 80), 5, 'a bigger grid still makes one cell five feet');
}

{
  const bands = parseBands(GLOSS);
  is(measureLabel(47, bands), '45 ft · 9 cells · Short', 'the label reads distance, cells and band');
  is(measureLabel(5, bands), '5 ft · 1 cell · Melee', 'and one cell is singular');
  is(measureLabel(0, bands), '0 ft · 0 cells · Melee', 'nowhere is still Melee');
  is(measureLabel(1200, bands), '1200 ft · 240 cells', 'past the last band it just says how far');
}

/* ---- a scene measures in its own units ----

   Five feet to a cell is the Check20 default and what a battlemap means, but a
   city map might be fifty to the cell and a world map ten miles. A ruler that
   insisted on five would be lying on both. */

{
  is(scaleOf(null), { per: 5, unit: 'ft', diag: 'alt' }, 'no scene at all falls back to the Check20 default');
  is(scaleOf({}), { per: 5, unit: 'ft', diag: 'alt' }, 'and so does a scene that has never been given one');
  is(scaleOf({ scale: { per: 10, unit: 'miles' } }), { per: 10, unit: 'miles', diag: 'alt' },
    'a world map keeps what it was told');
  is(scaleOf({ scale: { per: 0, unit: 'ft' } }), { per: 5, unit: 'ft', diag: 'alt' },
    'nought to the cell is not a scale, so the default stands');
  is(scaleOf({ scale: { per: -3, unit: 'ft' } }), { per: 5, unit: 'ft', diag: 'alt' },
    'and neither is a negative one');
  is(scaleOf({ scale: { per: 20, unit: '   ' } }), { per: 20, unit: 'ft', diag: 'alt' },
    'a blank unit falls back rather than rendering an empty word');

  ok(unitIsFeet('ft') && unitIsFeet('Feet') && unitIsFeet('FOOT'),
    'feet is feet however it is written');
  ok(!unitIsFeet('m') && !unitIsFeet('miles') && !unitIsFeet(''),
    'and nothing else is');
}

{
  const bands = parseBands(GLOSS);
  const g = 50;

  // Ten cells across, on three different scales.
  is(legFeet([0, 0], [500, 0], g, 5), 50, 'ten cells at five feet is fifty feet');
  is(legFeet([0, 0], [500, 0], g, 50), 500, 'the same ten cells at fifty is five hundred');
  is(legFeet([0, 0], [500, 0], g, 10), 100, 'and at ten miles to the cell, a hundred miles');

  is(measureLabel(50, bands, { per: 5, unit: 'ft' }), '50 ft · 10 cells · Short',
    'a battlemap gets the band');
  is(measureLabel(100, bands, { per: 10, unit: 'miles' }), '100 miles · 10 cells',
    'a world map gets no band: the bands are written in feet, so on miles they would be a lie');
  is(measureLabel(500, bands, { per: 50, unit: 'ft' }), '500 ft · 10 cells · Long',
    'a city map in feet still gets one, at its own scale');
  is(measureLabel(50, bands), '50 ft · 10 cells · Short',
    'and with no scale passed it behaves as it always did');

  is(pathFeet([[0, 0], [200, 0], [200, 150]], g, 50), 350,
    'a path adds its legs up at the scene scale');
}

/* ---- placing a battlemap ----

   A dropped image is a picture with no idea how big a room is. 4000px is not
   4000 map pixels of anything in particular, so it is placed by cells: its
   longest side spans a number of them, and the narrator adjusts from there.

   All of this is arithmetic with no canvas in it, and arithmetic that puts a
   map in the wrong place is worth a test. */

{
  const g = 50;                                   // 50px to a cell
  const raw = { w: 4000, h: 3000, x: 0, y: 0, scale: 1 };

  is(backdropRect(raw), { x: 0, y: 0, w: 4000, h: 3000 },
    'at scale 1 the image pixels are the map pixels');
  is(backdropRect({ ...raw, scale: .5 }), { x: 0, y: 0, w: 2000, h: 1500 },
    'and scale multiplies both sides');
  is(backdropRect(null), { x: 0, y: 0, w: 0, h: 0 },
    'no image is no rectangle rather than a crash');
  is(backdropRect({}), { x: 0, y: 0, w: 0, h: 0 },
    'and neither is an empty one');

  // Forty cells wide: the longest side spans 40 * 50 = 2000 world pixels.
  const fitted = fitToCells(raw, 40, g);
  is(fitted.scale, 0.5, 'forty cells across a 4000px map is half size');
  const r = backdropRect(fitted);
  is(r.w, 2000, 'which is forty cells wide');
  is(r.h, 1500, 'and the aspect ratio is kept');

  // A tall map fits by its own longest side, which is its height.
  const tall = fitToCells({ w: 1000, h: 2000, x: 0, y: 0, scale: 1 }, 40, g);
  is(backdropRect(tall).h, 2000, 'a tall map spans forty cells top to bottom');
  is(backdropRect(tall).w, 1000, 'and is narrower than it is high');

  is(fitToCells({ x: 0, y: 0 }, 10, g).scale, 500,
    'a map with no size still gets a number rather than a NaN');
}

/* Nudging is for lining a map's own grid up with the table's, so it must move
   the map and change nothing else. */
{
  const im = { w: 100, h: 100, x: 10, y: 20, scale: 2 };
  is(nudgeBackdrop(im, 5, -5), { w: 100, h: 100, x: 15, y: 15, scale: 2 },
    'nudge moves it and leaves the scale alone');
  is(im.x, 10, 'and does not touch the one it was given');
  is(nudgeBackdrop({ w: 10, h: 10 }, 3, 4).x, 3, 'a map with no position starts at nought');
}

/* Resizing happens about the centre. Growing from the top-left would walk the
   map away from wherever it had just been lined up. */
{
  const im = { w: 100, h: 100, x: 0, y: 0, scale: 1 };
  const big = zoomBackdrop(im, 2);
  is(big.scale, 2, 'twice the size');
  is(backdropRect(big), { x: -50, y: -50, w: 200, h: 200 },
    'grown about its own centre, so the middle has not moved');

  const mid = c => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 });
  is(mid(backdropRect(im)), mid(backdropRect(big)), 'the centre is where it was');
  is(mid(backdropRect(zoomBackdrop(im, .5))), mid(backdropRect(im)),
    'and shrinking keeps it too');

  /* Nudge then resize: the whole point of centring. The centre the narrator
     lined up stays lined up. */
  const placed = nudgeBackdrop(im, 37, -14);
  is(mid(backdropRect(zoomBackdrop(placed, 1.1))), mid(backdropRect(placed)),
    'a map nudged into place stays put when it is resized');

  ok(zoomBackdrop(im, 1000).scale <= 40, 'there is a ceiling on how big it goes');
  ok(zoomBackdrop(im, 0.00001).scale >= .02, 'and a floor on how small');
}

/* ---- a scene survives being saved and read back ----

   This is the test that should have existed already. The old reader
   hand-listed the fields it carried, and by the time a scene had a map, a
   scale and a folder it was listing nine of twelve — so every reload silently
   dropped the battlemap, reset the scale to five feet and lost the folders.
   Nothing said so; the table just came back slightly wrong.

   The rule the reader now follows, and that this pins down: everything in
   SCENE_FIELDS comes back, plus the bookkeeping. */

{
  const layers = [{ id: 'l1', name: 'Map', type: 'map', visible: true, locked: false, opacity: 1, narrator: false }];
  const saved = {
    id: 'sc7',
    name: 'The Cellar',
    folder: 'Chapter 2',
    layers,
    items: [{ id: 'i1', kind: 'token', name: 'Wight', x: 10, y: 20 }],
    activeLayerId: 'l1',
    grid: { show: false, size: 80 },
    cam: { x: -120, y: 44, z: 1.5 },
    light: { enabled: false, dim: .2, cells: { '1,1': 3 }, doors: {}, nextRegion: 4 },
    tint: { color: '#16284a', amount: .34 },
    scale: { per: 10, unit: 'miles' },
    image: { src: 'local', key: 'm123', w: 2048, h: 1536, x: -40, y: -30, scale: .5 },
    thumb: 'data:image/jpeg;base64,abc',
  };

  const back = migrateScene(saved, 'Fallback');

  /* The one that was actually broken. Since G1.5 a scene's map is an image
     item on the map layer rather than a field, so it comes back as one: at
     the bottom, in exactly the place and size it was saved with. */
  const art = back.items.find(i => i.kind === 'image');
  is(art && [art.src, art.key, art.w, art.h, art.x, art.y, art.scale, art.layerId],
    ['local', 'm123', 2048, 1536, -40, -30, .5, 'g-room'],
    'the battlemap comes back — it did not, and every reload lost it');
  is(back.items[0], art, 'under everything else on its layer, where it was always drawn');
  ok(!('image' in back), 'and the scene no longer carries the old field');
  is(back.scale, { ...saved.scale, diag: 'alt' }, 'and so does the scene scale');
  is(back.folder, 'Chapter 2', 'and the folder it was filed in');

  is(back.id, 'sc7', 'a scene keeps its id, so the open one is still the open one');
  is(back.name, 'The Cellar', 'and its name');
  is(back.thumb, saved.thumb, 'and its preview');
  is(back.grid, { show: false, size: 80, ink: '', weight: 1, type: 'square' },
    'the grid is per scene and comes back whole, with the fields it gained');
  is(back.cam, saved.cam, 'and the camera, so you are looking where you left off');
  is(back.tint, saved.tint, 'and the colour wash');
  is(back.light.enabled, false, 'lighting off stays off');
  is(back.light.dim, .2, 'at the dim it was set to');
  is(back.light.cells, { '1,1': 3 }, 'with the rooms that were built');
  is(back.items.length, 2, 'and the map itself: the token, and the image that was the scene field');

  /* The guard that makes the above hold in future: every field the model has
     is carried. Add one to makeScene and forget the reader, and this fails. */
  for (const k of SCENE_FIELDS) {
    ok(back[k] !== undefined, `a saved scene comes back with ${k}`);
  }
}

/* What a file can be wrong about, rather than merely missing. */
{
  const bare = {
    layers: [{ id: 'l1', name: 'Map', type: 'map', visible: true, locked: false, opacity: 1, narrator: false }],
    items: [],
  };

  const back = migrateScene(bare, 'Scene 1');
  is(back.name, 'Scene 1', 'a scene with no name takes the one it is offered');
  is(back.folder, '', 'and is loose');
  is(back.scale, { per: 5, unit: 'ft', diag: 'alt' }, 'and measures in Check20 feet');
  is(back.items.filter(i => i.kind === 'image').length, 0, 'and has no map');
  is(back.grid, { show: true, size: 50, ink: '', weight: 1, type: 'square' }, 'on a default grid');
  is(back.activeLayerId, 'g-tokens', 'with Tokens active, whatever the file said (B4)');
  for (const k of SCENE_FIELDS) ok(back[k] !== undefined, `even bare, it has ${k}`);

  // A half-written grid gains the field it is missing rather than losing the one it has.
  is(migrateScene({ ...bare, grid: { size: 70 } }, 'x').grid,
    { show: true, size: 70, ink: '', weight: 1, type: 'square' },
    'a grid saved before it had `show`, `ink` or `weight` keeps its size and gains them');
  is(migrateScene({ ...bare, grid: { size: 70, ink: '#ff0000' } }, 'x').grid.ink, '#ff0000',
    'and a grid colour set on a scene comes back');
  is(migrateScene({ ...bare, light: { enabled: false } }, 'x').light.dim, DEFAULT_LIGHT().dim,
    'and lighting saved before it had a dim gets the default one');

  /* A map is a reference, never bytes. Anything that is not one is not a map.
     (Since G1.5 a scene's map is an image item, so "is a map" means "became
     one".) */
  const artOf = sc => sc.items.find(i => i.kind === 'image') || null;
  is(artOf(migrateScene({ ...bare, image: {} }, 'x')), null,
    'an image with neither a key nor a url is not a map');
  is(artOf(migrateScene({ ...bare, image: 'sunset.png' }, 'x')), null,
    'and neither is a bare string');
  ok(artOf(migrateScene({ ...bare, image: { src: 'url', url: 'https://x/y.png' } }, 'x')),
    'a linked map is');

  // v1 files carried light items that are rooms now.
  is(migrateScene({ ...bare, items: [{ id: 'i1', kind: 'light' }, { id: 'i2', kind: 'token', x: 0, y: 0 }] }, 'x').items.length,
    1, 'v1 light items are dropped, the rest are kept');

  let threw = false;
  try { migrateScene({ items: [] }, 'x'); } catch { threw = true; }
  ok(threw, 'a scene with no layers is not a scene, and says so rather than half-loading');
}

/* ---- every kind of map survives being read back ----

   The reader checked for `key || url` and a room map carries neither \u2014 it has
   `mapId`. Every board a player received ran through here, so a map shared
   with the room was deleted on arrival, every single time, and the narrator
   lost it on reload. Items and drawings came through, which made it look like
   images specifically were broken rather than one predicate being short.

   A source added to backdrop.js and forgotten here fails this. */

{
  const bare = {
    layers: [{ id: 'l1', name: 'Map', type: 'map', visible: true, locked: false, opacity: 1, narrator: false }],
    items: [],
  };
  // The scene field becomes an image item (G1.5); read the item back.
  const read = image => migrateScene({ ...bare, image }, 'x').items.find(i => i.kind === 'image') || null;

  is(read({ src: 'local', key: 'm123', w: 100, h: 80 })?.key, 'm123',
    'a map kept in this browser comes back');
  is(read({ src: 'room', mapId: 'm456', w: 100, h: 80 })?.mapId, 'm456',
    'and one shared with the room \u2014 which it did not, so nobody ever saw one');
  is(read({ src: 'url', url: 'https://x/y.png' })?.url, 'https://x/y.png',
    'and a linked one');
  is(read({ src: 'cloud', url: 'https://s/m.png', path: 'rooms/A/x.png' })?.path, 'rooms/A/x.png',
    'and one in cloud storage');

  // Everything that is not a reference to bytes somewhere.
  is(read({}), null, 'an image naming no source is not a map');
  is(read({ src: 'room' }), null, 'and neither is a source with nothing to fetch');
  is(read('sunset.png'), null, 'nor a bare string');
  is(read(null), null, 'nor nothing at all');

  /* Placement travels with it: a narrator who lined a map up with the grid
     should not find it moved when a player loads it. */
  const placed = read({ src: 'room', mapId: 'm9', w: 2048, h: 1536, x: -40, y: -30, scale: .5 });
  is([placed.x, placed.y, placed.scale], [-40, -30, .5], 'and so does where it sits');
}

/* ---- nothing undefined may reach Firestore ----

   `setDoc` throws on a field whose value is `undefined`, and the throw lands
   in a catch that marks the table offline \u2014 so one stray key stops the board
   publishing and the failure looks like a network problem. Spreading an object
   to remove a key (`{ ...im, key: undefined }`) is how one gets in. */

{
  // The sanitiser sync.js applies before every write.
  const clean = v => {
    if (Array.isArray(v)) return v.map(clean);
    if (v && typeof v === 'object') {
      const out = {};
      for (const [k, x] of Object.entries(v)) if (x !== undefined) out[k] = clean(x);
      return out;
    }
    return v;
  };

  is(clean({ a: 1, b: undefined }), { a: 1 }, 'an undefined field is dropped');
  is(clean({ image: { src: 'room', key: undefined, mapId: 'm1' } }),
    { image: { src: 'room', mapId: 'm1' } }, 'including one nested inside a map');
  is(clean({ items: [{ x: 1, y: undefined }] }), { items: [{ x: 1 }] },
    'and inside an array of items');
  is(clean({ a: null, b: 0, c: '', d: false }), { a: null, b: 0, c: '', d: false },
    'null, zero, empty string and false are values and are kept');
  is(clean([1, undefined, 3]), [1, undefined, 3].map(clean),
    'an array keeps its length, since a hole would shift every index after it');
}

/* ---- the key table ----

   Keys went wrong twice before this table existed: they lived as a literal in
   tools.js and as a hand-written list in the README, so the README lagged, and
   nothing stopped two things claiming the same letter. Both are checkable. */

{
  is(toolFor('s'), 'select', 'S selects');
  is(toolFor('S'), 'select', 'and case does not matter');
  is(toolFor('p'), 'pan', 'P pans');
  is(toolFor('r'), 'ruler', 'R is the ruler');
  is(toolFor('b'), 'rooms', 'B builds rooms — R was taken by the ruler');
  is(toolFor('v'), 'select', 'V still selects, as it has for a year');
  is(toolFor('h'), 'pan', 'and H still pans');
  is(toolFor('q'), undefined, 'a key nothing claims means nothing');
  is(windowFor('m'), 'map', 'M opens the Map window');
  is(windowFor('3'), 'map', 'and so does 3');

  /* The failure that matters: one key, two meanings. A tool key that is also
     a window key would fire both, and which one won would depend on the order
     of two ifs in a handler nobody is reading. */
  const clash = Object.keys(TOOL_KEYS).filter(k => k in WINDOW_KEYS);
  is(clash, [], 'no key is both a tool and a window');

  const TOOLS = ['select', 'pan', 'ruler', 'token', 'draw', 'rooms', 'place', 'erase'];
  for (const [k, t] of Object.entries(TOOL_KEYS)) {
    ok(TOOLS.includes(t), `${k} is bound to a tool that exists (${t})`);
  }
  const WINDOWS = ['init', 'layers', 'map', 'monsters', 'gens'];
  for (const [k, w] of Object.entries(WINDOW_KEYS)) {
    ok(WINDOWS.includes(w), `${k} is bound to a window that exists (${w})`);
  }
}

/* The reference is built from the same table, so it cannot describe a key
   nothing does and cannot leave a key undescribed. */
{
  ok(HOTKEYS.length > 0, 'the reference has groups');
  for (const [name, rows] of HOTKEYS) {
    ok(typeof name === 'string' && name, 'every group is named');
    for (const [key, what] of rows) {
      ok(typeof key === 'string' && key.trim(), `${name}: every row shows a key`);
      ok(typeof what === 'string' && what.trim(), `${name}: ${key} says what it does`);
    }
  }

  /* Every single letter the reference lists is one the app binds. A row saying
     "G - does something" with nothing listening is exactly the lie this table
     exists to prevent. */
  const listed = HOTKEYS.flatMap(([, rows]) => rows.map(r => r[0]))
    .flatMap(k => k.split(','))
    .map(k => k.trim())
    .filter(k => /^[A-Za-z]$/.test(k))
    .map(k => k.toLowerCase());
  const unbound = listed.filter(k => !toolFor(k) && !windowFor(k));
  is(unbound, [], 'every letter the reference lists is bound to something');

  // And the reverse: a key bound but never mentioned is one nobody can find.
  const named = new Set(listed);
  const hidden = Object.keys(TOOL_KEYS).filter(k => /^[a-z]$/.test(k) && !named.has(k));
  is(hidden, [], 'every tool key appears in the reference');
}

/* ---- off the ground ----

   A top-down map has no room for height: a flying creature and the ground it
   is over are the same pixel. So the token is drawn shifted up the screen with
   a tether back down, and `x`/`y` stay the creature's real position — which
   is what the ruler, the lighting, the room test and a player's permission to
   drag all keep working on.

   The shift is measured in cells, so it reads the same at any zoom and asks
   the scene how far a cell is. A world map at ten miles to the cell must not
   fling a token off the screen for being ten feet up. */

{
  // geometry.js reads the live state, so these set it the way the app does.
  const { state } = await import('../scripts/state.js');
  state.grid = { show: true, size: 50, ink: '', weight: 1 };

  const battlemap = { per: 5, unit: 'ft' };
  const world = { per: 10, unit: 'miles' };

  state.scale = battlemap;
  is(elevWorld({ elev: 0 }), 0, 'on the ground is no shift at all');
  is(elevWorld({}), 0, 'and a token that has never flown is on the ground');
  is(elevWorld({ elev: 5 }), 50, 'five feet up is one cell up on a battlemap');
  is(elevWorld({ elev: 20 }), 200, 'twenty feet is four cells');
  is(elevWorld({ elev: -10 }), -100, 'and below the ground goes the other way');

  state.scale = world;
  is(elevWorld({ elev: 10 }), 50, 'ten miles up is one cell up on a world map');
  is(elevWorld({ elev: 5 }), 25, 'so ten feet up is half a cell, not two hundred');

  state.scale = battlemap;

  /* The thing that must not drift: the shift is a drawing, and the position
     underneath it is untouched. Everything else in the app reads x/y. */
  const t = { x: 300, y: 400, elev: 15, kind: 'token', size: 1 };
  is(drawnY(t), 250, 'a token fifteen feet up is drawn three cells higher');
  is(t.y, 400, 'and is still standing where it was');
  is(drawnY({ x: 0, y: 400 }), 400, 'a grounded token is drawn where it stands');

  ok(isAloft({ elev: 5 }), 'five feet up is aloft');
  ok(isAloft({ elev: -5 }), 'and so is five feet down — a tether reads both ways');
  ok(!isAloft({ elev: 0 }), 'zero is the ground and is not flying');
  ok(!isAloft({}), 'and neither is a token that has no idea what elevation is');

  // Rubbish in a saved file must not turn a position into NaN.
  is(elevWorld({ elev: 'high' }), 0, 'a non-number is no elevation');
  is(elevWorld(null), 0, 'and neither is nothing');
  is(drawnY(null), 0, 'a missing token is drawn at the origin, not at NaN');

  /* A scene with a broken scale falls back to Check20 feet rather than
     dividing by zero and putting the token at infinity. */
  state.scale = { per: 0, unit: 'ft' };
  is(elevWorld({ elev: 5 }), 50, 'a scale of nought falls back to five feet a cell');
  state.scale = battlemap;
}

/* ---- the isometric lattice ----

   Roll20 has an isometric grid and it is not a camera projection: the map
   stays flat, tokens stay circles, nothing is skewed or depth-sorted. Only the
   lattice changes — diamonds instead of squares, and things snap to their
   centres.

   A diamond is twice as wide as it is tall, the 2:1 every isometric tileset
   has used since Civilization. With the grid size g as the width, the centre
   of cell (col, row) is ((col - row) * g/2, (col + row) * g/4).

   The risk is arithmetic that is subtly wrong in a way you only notice after
   placing forty tokens, so it round-trips here. */

{
  const { state } = await import('../scripts/state.js');
  state.grid = { show: true, size: 100, ink: '', weight: 1, type: 'iso' };

  // Cell (0,0) is the origin, and the four around it are half a cell away.
  is(isoCenter(0, 0), { x: 0, y: 0 }, 'the first diamond sits on the origin');
  is(isoCenter(1, 0), { x: 50, y: 25 }, 'one column along is right and down');
  is(isoCenter(0, 1), { x: -50, y: 25 }, 'one row along is left and down');
  is(isoCenter(1, 1), { x: 0, y: 50 }, 'and one of each is straight down');
  is(isoCenter(2, 0), { x: 100, y: 50 }, 'two columns is a full width across');

  /* Twice as wide as tall. A lattice that drifts off 2:1 stops matching the
     art it is drawn over, which is the entire reason for the mode. */
  const w = isoCenter(2, 0).x - isoCenter(0, 0).x;
  const h = isoCenter(1, 1).y - isoCenter(0, 0).y;
  is(w / h, 2, 'a diamond is twice as wide as it is high');

  // Every cell centre finds its way back to its own cell.
  for (let col = -3; col <= 3; col++) {
    for (let row = -3; row <= 3; row++) {
      const c = isoCenter(col, row);
      is(isoCellOf(c.x, c.y), { cx: col, cy: row }, `cell ${col},${row} round-trips`);
    }
  }

  /* A point just inside a diamond belongs to it. The centre of (1,0) is
     (50,25) and the cell is 100 wide and 50 high, so a nudge of ten in any
     direction is still comfortably inside. */
  is(isoCellOf(55, 27), { cx: 1, cy: 0 }, 'a point near a centre is in that diamond');
  is(isoCellOf(45, 23), { cx: 1, cy: 0 }, 'from the other side too');

  // Snapping goes to the middle of a diamond, not to where a square would be.
  is(snapCenter(55, 27), { x: 50, y: 25 }, 'snapping lands on the diamond centre');
  is(snapCenter(-52, 22), { x: -50, y: 25 }, 'including the ones with negative x');

  /* The grid draws as two families of parallel lines rather than a walked
     mesh. The range has to cover the corners of the visible world or lines
     go missing at the edges as you pan. */
  const r = isoLineRange(0, 0, 200, 100);
  is(r.step, 50, 'lines are half a cell apart in their own axis');
  ok(r.downFrom <= -2 && r.downTo >= 2, 'the down-sloping family covers the view');
  ok(r.upFrom <= 0 && r.upTo >= 4, 'and so does the up-sloping one');

  // A square scene is untouched by any of it.
  state.grid = { show: true, size: 100, ink: '', weight: 1, type: 'square' };
  is(snapCenter(55, 27), { x: 50, y: 50 }, 'a square scene still snaps to square centres');
  is(snapCenter(155, 127), { x: 150, y: 150 }, 'wherever it is');
}

/* ---- a cell's shape, and the rule that lets rooms not care ----

   Rooms, walls, doors and the darkness were drawn as fillRect and four
   axis-aligned edges, which is a square talking. On an isometric scene that
   put square rooms over a diamond lattice.

   The fix rests on one invariant, and this is where it is pinned: a cell's
   IDENTITY does not change with its shape. (cx, cy) is still the cell, the
   flood fill still walks the same neighbours, a door is still on the same
   edge, and every table saved before any of this still means what it meant.
   Only the corners move.

   Which is only true if edge `i` is the edge shared with CELL_NEIGHBOURS[i],
   for both shapes. If that slips, walls appear on the wrong sides of rooms and
   doors open into nothing. */

{
  const { state } = await import('../scripts/state.js');
  const g = 100;

  for (const type of ['square', 'iso']) {
    state.grid = { show: true, size: g, ink: '', weight: 1, type };

    const corners = cellCorners(2, 3);
    is(corners.length, 4, `${type}: a cell has four corners`);
    ok(corners.every(c => c.every(Number.isFinite)), `${type}: all of them are real numbers`);

    /* The invariant. For each edge, the midpoint of MY edge `i` must be the
       midpoint of my neighbour's opposite edge — the same line, described from
       both sides. */
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = CELL_NEIGHBOURS[i];
      const mine = cellEdgeMid(2, 3, i);
      const theirs = cellEdgeMid(2 + dx, 3 + dy, (i + 2) % 4);
      ok(Math.abs(mine.x - theirs.x) < 1e-9 && Math.abs(mine.y - theirs.y) < 1e-9,
        `${type}: edge ${i} is the same line from both cells`);
    }

    // A cell's own centre is inside its own cell, by every route.
    const mid = corners.reduce((a, c) => ({ x: a.x + c[0] / 4, y: a.y + c[1] / 4 }), { x: 0, y: 0 });
    is(cellOf(mid.x, mid.y), { cx: 2, cy: 3 }, `${type}: the middle of a cell is in that cell`);

    // The door keys name real edges.
    is(typeof DOOR_EDGE.e, 'number', `${type}: an east door has an edge index`);
    is(typeof DOOR_EDGE.s, 'number', `${type}: and so does a south one`);
    const eMid = cellEdgeMid(2, 3, DOOR_EDGE.e);
    const eNeighbour = cellEdgeMid(3, 3, (DOOR_EDGE.e + 2) % 4);
    ok(Math.abs(eMid.x - eNeighbour.x) < 1e-9,
      `${type}: an 'e' door sits between (cx,cy) and (cx+1,cy)`);
    const sMid = cellEdgeMid(2, 3, DOOR_EDGE.s);
    const sNeighbour = cellEdgeMid(2, 4, (DOOR_EDGE.s + 2) % 4);
    ok(Math.abs(sMid.y - sNeighbour.y) < 1e-9,
      `${type}: an 's' door sits between (cx,cy) and (cx,cy+1)`);
  }

  // A square cell is still exactly the square it always was.
  state.grid = { show: true, size: g, ink: '', weight: 1, type: 'square' };
  is(cellCorners(0, 0), [[0, 0], [100, 0], [100, 100], [0, 100]],
    'a square cell is the same rectangle it has always been');
  is(cellOf(150, 250), { cx: 1, cy: 2 }, 'and lands in the same cell it always did');

  // A diamond is the 2:1 rhombus, centred on the lattice point.
  state.grid = { show: true, size: g, ink: '', weight: 1, type: 'iso' };
  is(cellCorners(0, 0), [[0, -25], [50, 0], [0, 25], [-50, 0]],
    'a diamond is twice as wide as it is tall, around its centre');
}

/* ---- folder paths ----

   A folder is one string with `/` between the levels. The cost of a string is
   that a person can type anything into it, and this is where that stops being
   a problem. It went wrong exactly once, and the failure is the reason this
   block exists:

   Typing `/` made a level whose name was the empty string. Collapsing that row
   put '' into the set of shut folders, and every top-level folder's PARENT is
   '' — so one blank row, collapsed, hid every folder on the board and
   everything in them. Nothing was deleted and a refresh brought it all back,
   which is worse than being deleted loudly: it looked exactly like data loss.

   Two rules kill the whole class, and both are pinned below: a path is
   cleaned on the way in, so a blank level cannot exist; and an empty parent
   contains nothing, so "top level" can never be collapsed. */

{
  // Cleaning. Anything that amounts to no folder comes back as no folder.
  is(cleanPath('Act One'), 'Act One', 'an ordinary name survives');
  is(cleanPath('Act One/The Inn'), 'Act One/The Inn', 'and so does a path');
  is(cleanPath('/'), '', 'a lone slash is not a folder — this is the bug');
  is(cleanPath('///'), '', 'and neither are several');
  is(cleanPath(' / Lore / '), 'Lore', 'spaces around the levels go');
  is(cleanPath('Act One//The Inn'), 'Act One/The Inn', 'an empty level in the middle is dropped');
  is(cleanPath('/Act One'), 'Act One', 'a leading slash does not make a blank parent');
  is(cleanPath('Act One/'), 'Act One', 'nor a trailing one a blank child');
  is(cleanPath(''), '', 'nothing is nothing');
  is(cleanPath(null), '', 'and so is null');
  is(cleanPath(undefined), '', 'and undefined');

  // Depth is capped, so a pasted path cannot make an unreadable row.
  const deep = cleanPath('a/b/c/d/e/f/g');
  is(deep.split(SEP).length, MAX_DEPTH, `a path is capped at ${MAX_DEPTH} levels`);
  is(deep, 'a/b/c/d', 'keeping the outermost ones');

  is(folderOf({ folder: 'Lore' }), 'Lore', 'an entry reports where it is filed');
  is(folderOf({ folder: '/' }), UNFILED, 'a slash files it nowhere, not in a blank folder');
  is(folderOf({}), UNFILED, 'and so does having no folder at all');
}

/* The fix for the bug, stated as the rule it is: the top level is not a
   folder, so it cannot contain anything and cannot be shut. */
{
  is(parentOf('Act One'), '', 'a top-level folder has no parent');
  is(parentOf('Act One/The Inn'), 'Act One', 'and a nested one has the level above it');
  is(parentOf(UNFILED), '', 'Unfiled is not inside anything');

  ok(!isUnder('Act One', ''), 'an empty parent contains nothing — THE bug');
  ok(!isUnder('Act One', UNFILED), 'and neither does Unfiled');
  ok(!isUnder('', 'Act One'), 'and nothing is not inside anything');

  ok(isUnder('Act One', 'Act One'), 'a folder is itself');
  ok(isUnder('Act One/The Inn', 'Act One'), 'and a child is under its parent');
  ok(isUnder('Act One/The Inn/Cellar', 'Act One'), 'however deep');
  ok(!isUnder('Act Two', 'Act One'), 'a sibling is not');
  ok(!isUnder('Act', 'Act One'), 'and neither is a name that merely starts the same');
  ok(!isUnder('Act OneX', 'Act One'), 'the separator has to be there');
}

/* Rows, and what each one counts. */
{
  const list = [
    { id: 'a', folder: 'Act One' },
    { id: 'b', folder: 'Act One/The Inn' },
    { id: 'c', folder: 'Prologue' },
    { id: 'd' },
  ];

  is(folderNamesFor(list), ['Act One', 'Act One/The Inn', 'Prologue', UNFILED],
    'first appearance, with Unfiled last — not alphabetical, which would put '
    + 'Chapter 2 before Prologue');

  // A level with nothing filed directly in it still needs a row of its own.
  is(folderNamesFor([{ folder: 'Act One/The Inn' }]), ['Act One', 'Act One/The Inn'],
    'a middle level gets a row even when nothing sits in it');
  is(prefixesOf('a/b/c'), ['a', 'a/b', 'a/b/c'], 'every level of a path');
  is(prefixesOf(UNFILED), [UNFILED], 'and Unfiled is only itself');

  is(filedIn(list, 'Act One').map(x => x.id), ['a'], 'filed IN is that level exactly');
  is(filedUnder(list, 'Act One').map(x => x.id), ['a', 'b'],
    'filed UNDER includes the folders inside it, which is what a count means');

  is(depthOf('Act One'), 0, 'the top level is not indented');
  is(depthOf('Act One/The Inn'), 1, 'one level in is indented once');
  is(leafOf('Act One/The Inn'), 'The Inn', 'a row shows its own name');
  is(leafOf(UNFILED), UNFILED, 'and Unfiled shows its own');
}

/* Renaming a level carries everything beneath it. */
{
  is(renamedPath('Act One', 'Act One', 'Act Two'), 'Act Two', 'the level itself');
  is(renamedPath('Act One/The Inn', 'Act One', 'Act Two'), 'Act Two/The Inn',
    'and its children come along, rather than being orphaned');
  is(renamedPath('Act One/The Inn/Cellar', 'Act One', 'Act Two'), 'Act Two/The Inn/Cellar',
    'however deep they are');
  is(renamedPath('Prologue', 'Act One', 'Act Two'), 'Prologue', 'an unrelated folder is untouched');

  // The new text is a leaf, not a path: a nested folder stays nested.
  is(renamedPath('Act One/The Inn', 'Act One/The Inn', 'The Tavern'), 'Act One/The Tavern',
    'renaming a nested folder keeps it where it is');
  is(renamedPath('Act One/The Inn', 'Act One/The Inn', 'a/b/c'), 'Act One/a',
    'and a slash typed into the name is cleaned away rather than moving it');
}

/* ---- a custom token's own stat block ----

   A token on the map could be one of three things and only two of them
   worked. A character token has the sheet behind it, a monster token has the
   book, and a token that was neither had nowhere to put a number: it could not
   be rolled, could not be hurt, and could not take a turn.

   The rule that matters most here is the budget. **Physical and Mental are two
   halves of one budget, and the budget is PL** - the monster book's own rule,
   which 97 of its 99 entries follow. Only Physical is stored and Mental is
   whatever is left, so there is no second number to drift out of step. These
   assertions are what keeps that true. */

{
  const blank = makeStat();
  is(blank.pl, 0, 'a new block has no power level');
  is(blank.attacks, [], 'and no attacks');
  is(blank.features, [], 'no features');
  is(blank.attrs, [], 'and no attributes');

  // Whatever is handed in is cleaned, so a saved table cannot poison the card.
  is(statPL(makeStat({ pl: 999 })), MAX_PL, `PL is capped at ${MAX_PL}`);
  is(statPL(makeStat({ pl: -4 })), 0, 'and cannot go below nothing');
  is(statPL(makeStat({ pl: 'six' })), 0, 'nonsense reads as nothing');
  is(statPL(makeStat({ pl: 4.6 })), 5, 'and a fraction rounds');
  is(statPL(null), 0, 'no block at all is PL 0 rather than a crash');
  is(statCheck(null, 'physical'), 0, 'and rolls nothing rather than NaN');
}

/* The budget. Both halves always add up to the power level. */
{
  const s = makeStat({ pl: 6 });
  is(statCheck(s, 'physical'), 6, 'a new block puts the budget into Physical');
  is(statCheck(s, 'mental'), 0, 'leaving Mental nothing');
  is(statCheck(s, 'physical') + statCheck(s, 'mental'), statPL(s),
    'the halves add up to PL - the rule the whole module exists for');

  setStatCheck(s, 'mental', 2);
  is(statCheck(s, 'mental'), 2, 'setting Mental sets it');
  is(statCheck(s, 'physical'), 4, 'and spends it out of Physical, not out of thin air');
  is(statCheck(s, 'physical') + statCheck(s, 'mental'), 6, 'so they still add up');

  setStatCheck(s, 'physical', 99);
  is(statCheck(s, 'physical'), 6, 'one half cannot exceed the budget');
  is(statCheck(s, 'mental'), 0, 'and takes the whole of it when it tries');

  setStatCheck(s, 'physical', -5);
  is(statCheck(s, 'physical'), 0, 'nor go below nothing');
  is(statCheck(s, 'mental'), 6, 'leaving the other half everything');
}

/* Moving the power level keeps the leaning, rather than redistributing it. */
{
  const brute = makeStat({ pl: 6, physical: 6 });
  setStatPL(brute, 8);
  is(statPL(brute), 8, 'the power level moves');
  is(statCheck(brute, 'physical'), 8, 'and all of it stays Physical');
  is(statCheck(brute, 'mental'), 0,
    'raising what something is worth does not quietly make it clever');

  const even = makeStat({ pl: 4, physical: 2 });
  setStatPL(even, 8);
  is(statCheck(even, 'physical'), 4, 'an even split stays even');
  is(statCheck(even, 'mental'), 4, 'on both halves');

  const zero = makeStat({ pl: 0 });
  setStatPL(zero, 3);
  is(statCheck(zero, 'physical'), 3, 'with no leaning yet, the budget goes to Physical');

  setStatPL(brute, 0);
  is(statCheck(brute, 'physical'), 0, 'dropping to nothing empties both halves');
  is(statCheck(brute, 'mental'), 0, 'rather than leaving a half behind');

  setStatPL(brute, 999);
  is(statPL(brute), MAX_PL, 'and the ceiling holds here too');
}

/* The block arrives on the token, and only ever through statOf. */
{
  const it = { kind: 'token', name: 'Crate' };
  ok(!hasStat(it), 'a token starts with no block, because most tokens are scenery');
  ok(!isSomebody(it), 'and stands for nobody');

  const s = statOf(it);
  ok(hasStat(it), 'asking for one makes one');
  ok(isSomebody(it), 'and now it stands for something');
  ok(statOf(it) === s, 'asking again gives the same one back, not a fresh blank');

  // A token saved by an earlier version with half a block must not throw.
  const old = { kind: 'token', stat: { pl: 3, physical: 3 } };
  const fixed = statOf(old);
  is(fixed.attacks, [], 'a block saved without its lists gets them');
  is(fixed.features, [], 'all three of them');
  is(fixed.attrs, [], 'so the card can render it');

  clearStat(it);
  ok(!hasStat(it), 'and the block can come off again');
  is(it.name, 'Crate', 'leaving the token itself alone');

  ok(isSomebody({ kind: 'token', charId: 'c1' }), 'a character token stands for somebody');
  ok(isSomebody({ kind: 'token', monster: 'Ironhide Brute' }), 'and so does a book monster');
  ok(!isSomebody({ kind: 'shape', stat: {} }), 'but a drawing never does, whatever is on it');
}

/* The lists. Out of range is a no-op, so no button needs a guard. */
{
  const s = makeStat({ pl: 4 });
  s.attacks.push(makeAttack({ name: 'Claw', damage: '1d6 + PL' }));
  s.attacks.push(makeAttack({ name: 'Bite', check: 'mental' }));

  is(s.attacks[0].check, 'physical', 'an attack rolls Physical unless it says otherwise');
  is(s.attacks[1].check, 'mental', 'and Mental when it does');
  is(makeAttack({ check: 'nonsense' }).check, 'physical', 'anything else is Physical');
  is(makeAttack({}).name, 'Attack', 'a nameless attack is still called something');
  is(makeFeature({}).name, 'Feature', 'and so is a feature');
  is(makeAttr({}).name, 'Attribute', 'and an attribute');
  is(makeAttr({ value: 30 }).value, '30', 'an attribute value is text - "30 ft" has to fit too');

  moveIn(s.attacks, 1, 0);
  is(s.attacks.map(a => a.name), ['Bite', 'Claw'], 'an attack moves up');
  moveIn(s.attacks, 0, -1);
  is(s.attacks.map(a => a.name), ['Bite', 'Claw'], 'and the top one has nowhere to go');
  moveIn(s.attacks, 9, 0);
  is(s.attacks.length, 2, 'a row that is not there is left alone');

  removeAt(s.attacks, 0);
  is(s.attacks.map(a => a.name), ['Claw'], 'and one can be dropped');
  removeAt(s.attacks, 9);
  is(s.attacks.length, 1, 'dropping one that is not there does nothing');
}

/* Rolling. The block is written against its own PL, the way the book is. */
{
  is(withPL('2d6 + PL', 4), '2d6 + 4', 'PL is filled in');
  is(withPL('1d8+PL', 3), '1d8+3', 'wherever it sits');
  is(withPL('2d6 + pl', 4), '2d6 + 4', 'in either case');
  is(withPL('2d6 + 3', 4), '2d6 + 3', 'a written number is left alone');
  is(withPL('', 4), '', 'and nothing stays nothing');
  is(withPL('  2d6   +   PL  ', 2), '2d6 + 2', 'the spacing is tidied for the roller');
  // "PLATE" must not become "4ATE": PL is a word, not two letters.
  is(withPL('1d6 + PLATE', 4), '1d6 + PLATE', 'PL only matches as a whole word');

  const s = makeStat({ pl: 5, physical: 3 });
  const claw = makeAttack({ name: 'Claw', damage: '1d6 + PL' });
  const hex = makeAttack({ name: 'Hex', check: 'mental', damage: 'PL' });
  is(attackMod(s, claw), 3, 'a Physical attack rolls the Physical half');
  is(attackMod(s, hex), 2, 'and a Mental one rolls what is left');
  is(attackDamage(s, claw), '1d6 + 5', 'damage reads the power level, not the half');
  is(attackDamage(s, hex), '5', 'however simple the formula');
}

/* Borrowing a block out of the book is a COPY. A linked token is a monster
   token, which already exists; the reason to borrow a Brute is to then change
   it, and changing it must not edit the book or every other Brute on the map. */
{
  const brute = {
    name: 'Ironhide Brute', pl: 6, check_physical: 6, check_mental: 0,
    size: 'Large', origin: 'Pure', environment: 'Prime',
    walk: 40, fly: 0, swim: 0, climb: 0,
    melee_attack: { name: 'Broadsword', damage: '1d6', damage_type: '⚔️ Slashing' },
    ranged_attack: { name: 'Heavy Crossbow', damage: '4d6', damage_type: 'Piercing' },
    feature_name: 'Ironhide Charge', feature_effect: 'Charge up to your full movement speed.',
    features: [{ name: 'Ironhide', effect: 'Has additional [[5 * PL]] armor' }],
  };

  const s = statFromMonster(brute);
  is(statPL(s), 6, 'the power level comes across');
  is(statCheck(s, 'physical'), 6, 'and so does the leaning');
  is(statCheck(s, 'mental'), 0, 'with the budget still adding up');

  is(s.attacks.map(a => a.name), ['Broadsword', 'Heavy Crossbow'], 'both attack slots come across');
  is(s.attacks[0].check, 'physical', 'a melee attack rolls Physical');
  is(s.attacks[0].type, 'Slashing',
    'and the emoji the book writes in front of a damage type is stripped');
  is(s.attacks[0].damage, '1d6', 'the formula is kept as written');

  is(s.features.map(f => f.name), ['Ironhide Charge', 'Ironhide'],
    'the flat feature_* set and the features list both come across, headline first');
  is(s.attrs.map(a => `${a.name} ${a.value}`),
    ['Size Large', 'Origin Pure', 'Environment Prime', 'Walk 40 ft'],
    'tags and the speeds it actually has become attributes - fly 0 is not a speed');

  // The copy is a copy.
  s.attacks[0].name = 'Rusty sword';
  setStatPL(s, 9);
  is(brute.melee_attack.name, 'Broadsword', 'editing the copy does not reach into the book');
  is(brute.pl, 6, 'not even its power level');

  is(statPL(statFromMonster(null)), 0, 'and nothing to copy is a blank block, not a crash');
}

/* ---- what the party owns between them ----

   The Party tab was a roster and nothing else, so everything a party holds
   jointly lived in somebody's head: the loot they have not split, who owes
   them a favour, the thing following them around. Five of those are now state,
   and these are the rules that keep them honest.

   Two of them are borrowed rather than invented, and that is the point:
   loyalty's bands are the companion app's, and a minion's wounds are PL
   squared because the companion says so while you build one. A number carried
   from a phone to the laptop has to mean the same thing on both screens. */

{
  const blank = makeParty();
  is(blank.gold, 0, 'a new party has no gold');
  is(blank.loot, [], 'and an empty pile');
  is(blank.loyalty, [], 'nobody tracked');
  is(blank.minions, [], 'nothing following them');
  is(blank.notes, '', 'and nothing written down');

  /* `state.js` starts party as null rather than repeating the literal, so
     every field has to arrive from here. This is the assertion that catches
     the two drifting apart - the way makeScene() and a hand-listed field list
     once did, and every reload dropped the battlemap. */
  const fresh = {};
  const p = theParty(fresh);
  is(Object.keys(p).sort(), Object.keys(makeParty()).sort(),
    'a table with no party at all gets every field, not some of them');
  ok(theParty(fresh) === p, 'and asking again gives the same one back');

  // A table saved halfway through this feature is missing pieces, not all of it.
  const half = { party: { gold: 12 } };
  const fixed = theParty(half);
  is(fixed.gold, 12, 'what it had is kept');
  is(fixed.loot, [], 'and the lists it lacks are made');
  is(fixed.notes, '', 'including the notes');
  is(theParty({ party: { gold: -5 } }).gold, 0, 'gold cannot go negative');
  is(theParty({ party: { gold: 'lots' } }).gold, 0, 'and nonsense reads as none');
}

/* Loyalty. Check20: "A scale from -5 (Hostile) to +5 (Devoted) tracking trust
   with NPCs and factions. Starts at 0 (Neutral)." The bands between those
   three anchors are the companion's, copied exactly. */
{
  is(loyaltyLabel(-5), 'Hostile', 'the bottom of the scale is named by the glossary');
  is(loyaltyLabel(0), 'Neutral', 'and so is the middle');
  is(loyaltyLabel(5), 'Devoted', 'and the top');
  is(loyaltyLabel(-4), 'Hostile', 'the companion bands: -4 is still Hostile');
  is(loyaltyLabel(-3), 'Suspicious', '-3 is Suspicious');
  is(loyaltyLabel(-2), 'Suspicious', 'and so is -2');
  is(loyaltyLabel(-1), 'Wary', '-1 is Wary on its own');
  is(loyaltyLabel(1), 'Friendly', '+1 is Friendly');
  is(loyaltyLabel(2), 'Friendly', 'and so is +2');
  is(loyaltyLabel(3), 'Loyal', '+3 is Loyal');
  is(loyaltyLabel(4), 'Loyal', 'and so is +4');
  is(loyaltyBand(2), 'loy-friendly', 'the band is the label, for the colour');

  is(loyaltyVal(3), 3, 'a number is a number');
  is(loyaltyVal(99), LOYALTY_MAX, 'clamped at the top');
  is(loyaltyVal(-99), LOYALTY_MIN, 'and at the bottom');
  // The companion stored names before it stored numbers.
  is(loyaltyVal('Devoted'), 5, 'an old stored name still reads');
  is(loyaltyVal('Ally'), 3, 'including one the current bands no longer print');
  is(loyaltyVal('whatever'), 0, 'and anything unrecognised starts Neutral');
  is(loyaltyVal(undefined), 0, 'as does nothing at all');

  const c = makeContact({ name: 'The Harvest Union' });
  is(c.value, 0, 'a new contact starts Neutral, as the glossary says');
  is(shiftLoyalty(c, 2), 2, 'a gift shifts it');
  is(shiftLoyalty(c, 9), LOYALTY_MAX, 'and it stops at Devoted');
  is(shiftLoyalty(c, -99), LOYALTY_MIN, 'and at Hostile');
  // The companion keeps its own per-character list under `npcs`.
  is(makeContact({ loyalty: -3, notes: 'robbed them' }).value, -3,
    'a contact read from the companion shape comes across');
  is(makeContact({ loyalty: -3, notes: 'robbed them' }).note, 'robbed them',
    'its note included');
}

/* Loot. A haul is rolled every fight, so banking has to stack. */
{
  const p = makeParty();
  bankHaul(p, { gold: 40, loot: [{ name: 'Canned Food', desc: 'Snack' }] });
  is(p.gold, 40, 'the gold goes in');
  is(p.loot.length, 1, 'and the item');
  is(p.loot[0].amount, 1, 'as one of them');

  bankHaul(p, { gold: 15, loot: [{ name: 'Canned Food', desc: 'Snack' }] });
  is(p.gold, 55, 'a second haul adds to the purse');
  is(p.loot.length, 1, 'and does not grow a duplicate row');
  is(p.loot[0].amount, 2, 'it stacks');

  bankHaul(p, { gold: 0, loot: [{ name: 'canned food', desc: 'Snack' }] });
  is(p.loot[0].amount, 3, 'stacking ignores case, since the book is not consistent');

  bankHaul(p, { gold: 0, loot: [{ name: 'Canned Food', desc: 'Enchanted' }] });
  is(p.loot.length, 2, 'but the same name with a different description is a different thing');

  is(lootCount(p), 4, 'the count is how many things, not how many rows');
  bankHaul(p, null);
  is(p.gold, 55, 'nothing to bank changes nothing');
  is(makeLootItem({ amount: 0 }).amount, 1, 'an item is at least one of itself');
  is(makeLootItem({ name: '  Rope  ' }).name, 'Rope', 'and its name is trimmed');
}

/* Minions. A minion IS a stat block, so the PL budget applies here too, and
   wounds are PL squared - the companion's rule, shown live as it builds one. */
{
  is(minionWounds(3), 9, 'PL 3 has 9 wounds (PL squared)');
  is(minionWounds(5), 25, 'PL 5 has 25');
  is(minionWounds(0), 1, 'and nothing at all still has one, or it is already dead');

  const m = makeMinion({ name: 'Hound', pl: 3, origin: 'Nature' });
  is(minionPL(m), 3, 'the power level is set');
  is(minionCheck(m, 'physical'), 3, 'with the budget in Physical');
  is(minionCheck(m, 'mental'), 0, 'and nothing in Mental');
  is(minionCheck(m, 'physical') + minionCheck(m, 'mental'), minionPL(m),
    'the halves add up to PL, the same rule a token block follows');

  setMinionCheck(m, 'mental', 1);
  is(minionCheck(m, 'physical'), 2, 'spending into Mental takes from Physical');
  setMinionPL(m, 4);
  is(minionWounds(minionPL(m)), 16, 'raising PL raises the wounds with it');
  is(minionCheck(m, 'physical') + minionCheck(m, 'mental'), 4, 'and the halves still add up');

  is(makeMinion({}).name, 'Minion', 'a nameless one is still called something');

  /* Placing one is a COPY, for the same reason borrowing from the monster book
     is: two of the same minion on the map are two creatures, and wounding one
     must not edit the recipe the party keeps. */
  const tok = minionToken(m);
  is(tok.kind, 'token', 'it places as a token');
  is(tok.hpMax, 16, 'carrying the wounds its PL says');
  is(tok.taken, 0, 'undamaged');
  is(statPL(tok.stat), 4, 'and its own copy of the block');
  setStatPL(tok.stat, 9);
  is(minionPL(m), 4, 'editing the token does not reach back into the party list');
}

/* Progression. There is no party XP total, on purpose: XP is per character and
   a second number would be a second truth about the same thing. The group
   action is the award. */
{
  const vex = { name: 'Vex', progression: { xp: 10 } };
  const mab = { name: 'Mab' };
  const half = { name: 'Half-made', draft: true };
  const chars = [vex, mab, half];

  const out = awardXP(chars, 20);
  is(out.amount, 20, 'the award says how much it was');
  is(out.given.map(c => c.name), ['Vex', 'Mab'],
    'everyone finished gets it, and a draft does not - it has no sheet to put it on');
  is(vex.progression.xp, 30, 'it adds to what they had');
  is(mab.progression.xp, 20, 'and starts the ones who had none');
  ok(!half.progression, 'a draft is left completely alone');

  is(awardXP(chars, 0).given, [], 'nothing awarded touches nobody');
  is(vex.progression.xp, 30, 'and changes nothing');
  awardXP(chars, -40);
  is(vex.progression.xp, 0, 'a correction can take it back, but not below nothing');
  is(awardXP(null, 5).given, [], 'and no party at all is not a crash');
}

/* ---- the drawing tools' maths ----

   Three rules that were about to be written inline in the renderer, where
   nothing can check them. */

/* Fill. Rectangles and ellipses were filled at a flat .35 with no way to say
   otherwise, so an outline - a boundary, a zone edge, a circle round the thing
   you are pointing at - could not be drawn at all.

   Absent still means .35, and that is the assertion that matters: every shape
   drawn before this has no field, and has to keep looking the way it looked. */
{
  is(fillAlpha({}), FILL_DEFAULT, 'a shape with no fill field keeps the old look');
  is(fillAlpha({ fill: undefined }), FILL_DEFAULT, 'and so does an explicit undefined');
  is(fillAlpha({ fill: null }), FILL_DEFAULT, 'and a null');
  is(fillAlpha({ fill: 0 }), 0, 'zero is an outline, which is the point of the field');
  is(fillAlpha({ fill: 0.6 }), 0.6, 'and anything between is a wash');
  is(fillAlpha({ fill: 9 }), 1, 'clamped at solid');
  is(fillAlpha({ fill: -3 }), 0, 'and at nothing');
  is(fillAlpha({ fill: 'thick' }), 0, 'nonsense is no fill rather than NaN');
  is(fillAlpha(null), FILL_DEFAULT, 'and no item at all does not throw');

  ok(hasFill({}), 'an old shape has a fill to draw');
  ok(!hasFill({ fill: 0 }), 'an outline has none, so the renderer skips the path');
}

/* Arrowheads. An arrow is a line with a flag rather than a kind of its own, so
   this is the only new geometry it needed. */
{
  // Pointing right: the corners sit behind the tip, above and below it.
  const [a, b] = arrowHead(0, 0, 100, 0, 10);
  is(a.x, 90, 'both corners sit one head-length back from the tip');
  is(b.x, 90, 'on the line itself');
  is(Math.round(a.y * 100) / 100, 4.2, 'one to the side');
  is(Math.round(b.y * 100) / 100, -4.2, 'and one to the other');
  ok(a.y === -b.y, 'symmetrically, or the head is bent');

  // Pointing down, to check the perpendicular is actually perpendicular.
  const [c, d] = arrowHead(0, 0, 0, 100, 10);
  is(c.y, 90, 'a vertical arrow backs off vertically');
  is(d.y, 90, 'on both corners');
  ok(Math.abs(c.x) > 0 && c.x === -d.x, 'and spreads across the line, not along it');

  /* A head longer than its own line would point backwards out of its tail,
     which is exactly what a 4px drag with a 20px head does. */
  const [e, f] = arrowHead(0, 0, 4, 0, 20);
  ok(e.x >= 0 && f.x >= 0, 'a head is never longer than the line it is on');

  const [g, h] = arrowHead(7, 7, 7, 7, 10);
  is([g.x, g.y, h.x, h.y], [7, 7, 7, 7],
    'an arrow with no length has no direction, so it has no head rather than NaN');
}

/* Polygons. A polygon is a `stroke` with its ends joined, so the only new
   question is whether a point is inside one. */
{
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  ok(pointInPoly(5, 5, square), 'the middle is inside');
  ok(!pointInPoly(-1, 5, square), 'and outside is outside');
  ok(!pointInPoly(15, 5, square), 'on either side');
  ok(!pointInPoly(5, 20, square), 'and below');

  /* Concave shapes are the reason this is ray-casting rather than a bounding
     box: the shape somebody draws round a courtyard is rarely convex, and a
     box would call the courtyard part of the building. */
  const L_SHAPE = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]];
  ok(pointInPoly(2, 8, L_SHAPE), 'the thin arm of an L is inside it');
  ok(pointInPoly(8, 2, L_SHAPE), 'and so is the other arm');
  ok(!pointInPoly(8, 8, L_SHAPE), 'but the notch between them is NOT - a box would say it was');

  ok(!pointInPoly(5, 5, [[0, 0], [10, 10]]), 'two points are a line, and a line has no inside');
  ok(!pointInPoly(5, 5, []), 'and nothing has none either');
  ok(!pointInPoly(5, 5, null), 'nor does nothing at all');
}

/* Closing one. Near the first corner, with at least a triangle down. */
{
  const tri = [[0, 0], [10, 0], [5, 8]];
  ok(closesPoly(tri, 1, 1, 3), 'clicking back on the first corner closes it');
  ok(!closesPoly(tri, 6, 6, 3), 'clicking anywhere else adds a corner instead');
  ok(!closesPoly([[0, 0], [10, 0]], 0, 0, 3),
    'two corners are not a shape yet, so the first one is still just a corner');
  // The tolerance is passed in, because the caller is the one that knows the
  // zoom: the same forgiveness has to be the same number of PIXELS at any zoom.
  ok(closesPoly(tri, 0, 9, 10), 'a generous tolerance closes from further out');
  ok(!closesPoly(tri, 0, 9, 2), 'and a tight one does not');
}

/* ---- reactions ----

   The companion app has had these for a while and gaslight had none, so a
   thumbs-up added on somebody's phone was invisible at the table. The wire
   format is the companion's, field for field, which is why the emoji set below
   is asserted rather than merely chosen: a set that drifted would put chips on
   one screen that the other could not draw. */

{
  is(DEFAULT_REACTION_EMOJI.length, 8, 'eight reactions, as the companion has');
  is(DEFAULT_REACTION_EMOJI[0], '\u{1F44D}', 'thumbs-up first, because it is the one people reach for');
  ok(new Set(DEFAULT_REACTION_EMOJI).size === DEFAULT_REACTION_EMOJI.length, 'and no duplicates, or two chips would be one');

  is(ANIMS.length, 6, 'six animations');
  is(ANIMS.map(a => a[0]), ['dance', 'spin', 'shake', 'boing', 'pop', 'flip'],
    'named exactly as the companion names them - the name travels on the wire, '
    + 'so a seventh invented here would arrive on a phone as nothing at all');
}

/* The picker is a local choice; the wire is not. A reaction is stored as
   `reactions.{emoji}`, so any emoji works on a phone and here whether or not
   it is in anybody's picker - which is what makes the set safe to change. */
{
  is(parsePicker('\u{1F44D}\u{1F525}'), ['\u{1F44D}', '\u{1F525}'],
    'two emoji typed with no space between them are two emoji');
  is(parsePicker('\u{1F44D} \u{1F525}'), ['\u{1F44D}', '\u{1F525}'], 'and with one, the same two');

  // A compound emoji must not be torn into its code points.
  is(parsePicker('\u{1F1EC}\u{1F1E7}'), ['\u{1F1EC}\u{1F1E7}'], 'a flag stays one emoji');
  is(parsePicker('\u2764\uFE0F'), ['\u2764\uFE0F'], 'and so does one with a variation selector');

  is(parsePicker('no \u{1F480} words'), ['\u{1F480}'], 'words are dropped and the emoji kept');
  is(parsePicker('\u{1F44D}\u{1F44D}\u{1F525}'), ['\u{1F44D}', '\u{1F525}'],
    'the same one twice is one chip, not two that do the same thing');
  is(parsePicker(''), [], 'nothing typed is nothing chosen, which means the default');
  is(parsePicker('   '), [], 'and so is whitespace');
  is(parsePicker(null), [], 'and nothing at all');
  is(parsePicker('abc'), [], 'a line with no emoji in it chooses nothing rather than letters');

  // One row. A second row is a palette rather than a shortcut.
  ok(parsePicker('\u{1F600}\u{1F601}\u{1F602}\u{1F603}\u{1F604}\u{1F605}\u{1F606}\u{1F607}\u{1F608}\u{1F609}\u{1F60A}\u{1F60B}\u{1F60C}\u{1F60D}').length === 12,
    'capped at twelve');
}

/* A message that is nothing but emoji is drawn big. The hard part is "nothing
   but": a compound emoji is several code points and a flag is two. */
{
  ok(isEmojiOnly('\u{1F480}'), 'one emoji is emoji-only');
  ok(isEmojiOnly('\u{1F480}\u{1F525}'), 'and so are several');
  ok(isEmojiOnly(' \u{1F480}  \u{1F525} '), 'spacing between them does not count');
  // A thumbs-up with a skin tone, and a joined family: several code points, one emoji.
  ok(isEmojiOnly('\u{1F44D}\u{1F3FD}'), 'a modifier is part of the emoji');
  ok(isEmojiOnly('❤️'), 'and so is a variation selector');
  ok(isEmojiOnly('\u{1F468}‍\u{1F469}‍\u{1F466}'), 'and a zero-width joiner');
  ok(isEmojiOnly('\u{1F1EC}\u{1F1E7}'), 'a flag is two regional indicators and still one emoji');

  /* `\p{Emoji_Component}` would be the obvious one-property answer and is
     wrong: it includes the ASCII digits, because those are the bases of the
     keycap emoji. A log that drew "123" at 34px would be using it. */
  ok(!isEmojiOnly('123'), 'digits are not emoji, whatever the Unicode property says');
  ok(!isEmojiOnly('#'), 'and neither is a hash');

  ok(!isEmojiOnly('nice \u{1F480}'), 'a word in it makes it a message');
  ok(!isEmojiOnly('\u{1F480}!'), 'and so does punctuation');
  ok(!isEmojiOnly(''), 'nothing is not emoji');
  ok(!isEmojiOnly('   '), 'and neither is whitespace');
  ok(!isEmojiOnly(null), 'nor nothing at all');
}

/* Toggling. Pressing the same chip twice takes it back, which is what everyone
   expects and the only reason this is a toggle rather than two calls. */
{
  const m = {};
  ok(toggleReaction(m, '\u{1F525}', 'u1'), 'the first press adds it');
  is(m.reactions['\u{1F525}'], ['u1'], 'with you on it');
  ok(reacted(m, '\u{1F525}', 'u1'), 'and it knows you are');
  ok(!reacted(m, '\u{1F525}', 'u2'), 'and that somebody else is not');

  toggleReaction(m, '\u{1F525}', 'u2');
  is(m.reactions['\u{1F525}'], ['u1', 'u2'], 'a second person joins the same chip');

  ok(!toggleReaction(m, '\u{1F525}', 'u1'), 'pressing it again takes yours back');
  is(m.reactions['\u{1F525}'], ['u2'], 'leaving everyone else');

  /* An emoji nobody is left on is deleted rather than kept as an empty list. A
     zero chip is a chip saying nothing, and a session fills the row with
     them. */
  toggleReaction(m, '\u{1F525}', 'u2');
  ok(!m.reactions, 'the last one out takes the whole field with it');
  is(chipsOf(m), [], 'so there is nothing left to draw');
  is(chipsOf({}), [], 'and a message nobody touched has no chips');
}

/* The chips, in the order the emoji were first used - not by count, because a
   row that reorders itself under the pointer is a row you misclick. */
{
  const m = {};
  toggleReaction(m, '\u{1F525}', 'u1');
  toggleReaction(m, '\u{1F44D}', 'u2');
  toggleReaction(m, '\u{1F44D}', 'u3');
  toggleReaction(m, '\u{1F44D}', 'u4');

  const chips = chipsOf(m);
  is(chips.map(c => c.emoji), ['\u{1F525}', '\u{1F44D}'],
    'first used stays first, however many join the second');
  is(chips.map(c => c.count), [1, 3], 'with the counts beside them');
}

/* The animation broadcast. It is a thing that happened once, not a property of
   a message, so the only questions are "is it recent" and "was it mine". */
{
  const now = 1_000_000;
  const fresh = { chatMsgId: 'r1', anim: 'pop', by: 'them', at: now };
  ok(shouldPlay(fresh, 'me', now), 'a reaction that has just happened plays');
  ok(shouldPlay(fresh, 'me', now + ANIM_FRESH_MS), 'and still does at the edge of the window');
  ok(!shouldPlay(fresh, 'me', now + ANIM_FRESH_MS + 1),
    'but not after it - arriving at a table does not replay the whole evening');

  ok(!shouldPlay({ ...fresh, by: 'me' }, 'me', now),
    'and not your own, which already played the moment you pressed it');

  ok(!shouldPlay(null, 'me', now), 'nothing there is nothing to play');
  ok(!shouldPlay({ anim: 'pop', at: now }, 'me', now), 'and neither is one with no message');
  ok(!shouldPlay({ chatMsgId: 'r1', at: now }, 'me', now), 'or no animation');

  is(LOCAL_UID, 'local', 'offline, you are still somebody, so a solo table can react');
}

/* ---- the invite link ----

   The join flow was: read six characters out over voice chat, and have
   everybody type them into a lobby. Every step of that is a chance to mishear
   a letter, which is why the code alphabet has no O and no I. A link skips the
   whole thing. */

{
  const here = 'https://example.com/gaslight/table.html?room=ABC123&mode=narrator';

  is(inviteUrl('ABC123', here), 'https://example.com/j/ABC123',
    'on a real host the link is the short /j/ form (a Netlify redirect)');
  ok(!inviteUrl('ABC123', here).includes('narrator'), 'never as a narrator, whoever copied it');
  is(inviteUrl('XYZ789', here), 'https://example.com/j/XYZ789',
    'it is the room asked for, not the one being left, and the old query is gone');
  is(inviteUrl('abc123', here), 'https://example.com/j/ABC123',
    'a code typed in lower case is normalised on the way out');
  is(inviteUrl('ABC123', 'https://example.com/table.html'), 'https://example.com/j/ABC123',
    'an address with no folder still works');
  is(inviteUrl('ABC123', here + '#somewhere'), 'https://example.com/j/ABC123',
    'and a fragment is dropped');
  is(roomLink({ online: false, heard: true, fromCache: false }).state, 'offline', 'no connection is offline, whatever was heard');
  is(roomLink({ online: true }).state, 'connecting', 'online but not heard from the room yet');
  is(roomLink({ online: true, heard: true, fromCache: true }).state, 'connecting', 'the phone copy is not live');
  is(roomLink({ online: true, heard: true, fromCache: false }).label, 'Live', 'the room answered: live');
  is(roomLink().state, 'connecting', 'nothing known is connecting');
  is(inviteUrl('ABC123', 'https://shek.netlify.app/companion/narrator.html'),
    'https://shek.netlify.app/j/ABC123', 'the Companion Narrator page gets the same link');

  // No redirect exists on these, so they keep the long form, still as a player.
  is(inviteUrl('ABC123', 'http://localhost:8080/gaslight/table.html?room=ABC123&mode=narrator'),
    'http://localhost:8080/gaslight/table.html?room=ABC123&mode=player', 'localhost keeps the long form');
  is(inviteUrl('ABC123', 'http://127.0.0.1:5500/gaslight/table.html'),
    'http://127.0.0.1:5500/gaslight/table.html?room=ABC123&mode=player', '127.0.0.1 keeps the long form');
  is(inviteUrl('ABC123', 'file:///C:/site/gaslight/table.html?mode=narrator'),
    'file:///C:/site/gaslight/table.html?room=ABC123&mode=player', 'file: keeps the long form');

  // A code read out of a page address, for the Companion and the table.
  is(codeFromSearch('?room=abc123&mode=player'), 'ABC123', 'a code in the URL is read and normalised');
  is(codeFromSearch('?room=ABC12'), null, 'a short code is not a code');
  is(codeFromSearch('?room=ABCO12'), 'ABCO12', 'the same rules as isValidCode, no more');
  is(codeFromSearch(''), null, 'no code is null');

  // The alphabet, since a mistyped code is the thing the link exists to avoid.
  ok(!/[OI01]/.test(genRoomCode()), 'a generated code has no O, I, 0 or 1 to mishear');
  ok(isValidCode(genRoomCode()), 'and is a valid one');
  is(normaliseCode(' abc-123 '), 'ABC123', 'a code pasted with noise in it still reads');
}

/* ---- what a table costs ----

   "How many people can be in a room" has no answer from the architecture, so
   the app measures a real table. These are the rules it measures BY.

   The free tier's day is 50,000 document reads and 20,000 writes. Reads are
   the ones that grow with people: every listener gets its own copy of every
   change, so one more screen is one more read per change, while writes are the
   narrator's alone and do not move. */

{
  is(limitFor('reads'), 50_000, 'the free tier allows 50,000 reads a day');
  is(limitFor('writes'), 20_000, 'and 20,000 writes');
  is(limitFor('nonsense'), 0, 'and nothing for a bucket that does not exist');

  is(usedFraction(25_000, 'reads'), 0.5, 'half the reads is half the bar');
  is(usedFraction(0, 'reads'), 0, 'none of them is none of it');
  is(usedFraction(999_999, 'reads'), 1, 'and over the limit is a full bar, not a broken one');

  const HOUR = 3_600_000;
  is(perHour(1_000, HOUR), 1_000, 'a thousand in an hour is a thousand an hour');
  is(perHour(500, HOUR / 2), 1_000, 'and five hundred in half of one is the same rate');

  /* Under a minute of data says nothing. A rate worked out from eight seconds
     of a narrator dragging a token claims the table runs out before lunch,
     which is nonsense people act on. */
  is(perHour(400, 8_000), null, 'eight seconds is not a measurement');
  is(perHour(400, 60_000), null, 'and neither is exactly a minute');
  ok(perHour(400, 61_000) !== null, 'just over one is');

  // The number a narrator wants before inviting eleven people.
  is(hoursLeft(5_000, HOUR, 'reads'), 9, 'at 5,000 an hour, 45,000 reads left is nine hours');
  is(hoursLeft(100, 8_000, 'reads'), null, 'and too little data gives no answer rather than a wrong one');

  /* Reads divided by screens is what you multiply to answer "can we do
     twenty" without inviting twenty people. */
  is(perScreen(1_200, 6), 200, 'six screens sharing 1,200 reads is 200 each');
  is(perScreen(1_200, 0), 1_200, 'and no screens at all does not divide by zero');
  is(perScreen(0, 5), 0, 'nothing read is nothing each');
}

/* What one delivered snapshot costs.

   This is the one the meter got wrong first time, and it got it wrong in the
   direction that matters: the listener that fires most often is presence, and
   counting the whole collection on every heartbeat reported five times the
   real figure on a five-player table. A meter that overcounts the number it
   exists to report is worse than no meter. */
{
  // A collection's first delivery: everything arrives as `added`, and
  // Firestore charges for all of it.
  const first = { docs: [1, 2, 3, 4, 5], docChanges: () => [1, 2, 3, 4, 5] };
  is(readsIn(first), 5, 'the first delivery of five documents is five reads');

  // One heartbeat later: five documents are still there, one of them changed.
  const beat = { docs: [1, 2, 3, 4, 5], docChanges: () => [3] };
  is(readsIn(beat), 1, 'one document changing in a collection of five is ONE read');

  const quiet = { docs: [1, 2, 3, 4, 5], docChanges: () => [] };
  is(readsIn(quiet), 0, 'a delivery that changed nothing costs nothing');

  // A single-document listener has no docChanges at all.
  is(readsIn({ exists: () => true, data: () => ({}) }), 1, 'one document is one read');
  is(readsIn(null), 1, 'and something unrecognisable counts as one rather than crashing');
}

/* ---- ids, and the bug that made a button open the wrong creature ----

   Ids come from `state.js`'s counter, and that counter is rebuilt on load from
   the ids already in use. The scan looked at layers, items and scenes. It did
   not look at the party.

   So a table reloaded with three minions restarted the counter BELOW their
   ids, and the next minion added was handed an id one of them already had.
   Everything looks a minion up with `find(x => x.id === id)`, which returns
   the first match - so pressing Open on the third minion opened the second.

   The symptom was a button opening the wrong creature, which gives no hint at
   all that the cause is an id. Two halves below: the counter knows about the
   party now, and a table saved while it did not repairs itself on load. */

{
  // The half that stops it happening again.
  const party = {
    loot: [{ id: 'i7' }, { id: 'i8' }],
    loyalty: [{ id: 'i9' }],
    minions: [{ id: 'i20' }, { id: 'i21' }],
  };
  is(partyIds(party).sort(), ['i20', 'i21', 'i7', 'i8', 'i9'],
    'every id the party holds is reported, so the counter can start above them');
  is(partyIds({}), [], 'an empty party holds none');
  is(partyIds(null), [], 'and neither does nothing at all');
  is(partyIds({ minions: 'not a list' }), [], 'nor anything that is not a list');
}

{
  // The half that repairs a table saved before the first half existed.
  const a = { id: 'i5', name: 'James' };
  const b = { id: 'i5', name: 'Alfred' };
  const c = { id: 'i5', name: 'Skonce' };
  freshenIds([a, b, c]);

  is(a.id, 'i5', 'the first one keeps the id it had');
  ok(b.id !== 'i5' && c.id !== 'i5', 'and the ones that collided with it are given new ones');
  ok(b.id !== c.id, 'different from each other, too');
  is(new Set([a.id, b.id, c.id]).size, 3, 'so three creatures have three ids');

  const missing = [{ name: 'nameless' }];
  freshenIds(missing);
  ok(missing[0].id, 'something with no id at all gets one');

  is(freshenIds(null), null, 'and nothing to repair is not a crash');
  is(freshenIds('nope'), 'nope', 'nor is something that is not a list');
}

{
  /* `theParty` repairs on the way out, so a table that was already broken is
     fixed by opening it rather than by the narrator deleting everything and
     starting again - which is what it took before this. */
  const st = { party: { minions: [{ id: 'i3', name: 'A' }, { id: 'i3', name: 'B' }] } };
  const p = theParty(st);
  ok(p.minions[0].id !== p.minions[1].id, 'opening a broken table mends it');
  is(p.minions.map(m => m.name), ['A', 'B'], 'without disturbing what is in it');
}

/* ---- bulk ----

   **The limit is the Strength CHECK, not the Strength modifier.** They are two
   different numbers: the modifier is what the sheet was written with, and the
   check is what you actually roll - mod, plus any bonus, plus what armor does
   to it, plus what progression has added. Carrying is something you do with
   your Strength, so the number you would roll is the one that decides it.

   It used to read the modifier, which meant a character whose Strength check
   had been raised still carried what their unraised sheet said. */

{
  const carrying = (str, extra, bulks) => bulkStatus({
    checks: { str: { mod: str, bonus: extra.bonus || 0, armorBonus: extra.armorBonus || 0 } },
    equipment: bulks.map(b => ({ bulk: b })),
  });

  is(carrying(5, {}, [1, 2]).carried, 3, 'what is carried is the bulk of it added up');
  is(carrying(5, {}, []).carried, 0, 'carrying nothing is nothing');
  is(carrying(5, {}, [1, 2]).limit, 6, 'and the limit is 1 + the Strength check');

  /* The assertion that matters. A bonus moves the check, so it moves what you
     can carry - which reading the bare modifier did not do. */
  is(carrying(5, { bonus: 3 }, []).limit, 9, 'a bonus to Strength raises what you can carry');
  is(carrying(5, { armorBonus: 2 }, []).limit, 8, 'and so does armor that helps it');

  /* And the consequence worth being honest about: armor with a Strength
     penalty on it lowers what you can carry, because it lowered the check. */
  is(carrying(5, { armorBonus: -2 }, []).limit, 4,
    'armor that penalises Strength lowers it too, which is the same rule read backwards');

  // Over, and twice over.
  ok(!carrying(5, {}, [6]).over, 'carrying exactly your limit (1 + Strength) is not over it');
  ok(carrying(5, {}, [7]).over, 'one more is');
  ok(!carrying(5, {}, [7]).exhausted, 'but not yet twice over');
  ok(!carrying(5, {}, [12]).exhausted, 'and neither is exactly twice');
  ok(carrying(5, {}, [13]).exhausted, 'thirteen at Strength 5 is Pinned and Exhaustion');

  // A sheet with nothing on it must not throw.
  is(bulkStatus({}).carried, 0, 'a character with no equipment carries nothing');
  is(bulkStatus({}).limit, 1, 'and one with no checks can still carry 1: the limit is never below 1');
  is(carrying(-3, {}, []).limit, 1, 'a Strength of -3 is still a limit of 1, not -2');
  is(carrying(-3, {}, [1]).over, false, 'so carrying 1 at Strength -3 is not over');
  is(carrying(-3, {}, [2]).over, true, 'and 2 is');
  ok(!bulkStatus({}).over, 'carrying nothing with no Strength is not over anything');
}

/* ---- only what is drawn can be clicked ----

   hitTest() used to search every item whatever its layer was doing, so a token
   on a hidden layer was invisible and still picked up by a click on the empty
   floor. It now asks the same questions the renderer's layer loop does. */

{
  const { state } = await import('../scripts/state.js');
  const { hitTest, pick, layerShown } = await import('../scripts/hittest.js');
  const saved = { layers: state.layers, items: state.items, grid: state.grid, cam: state.cam,
    playerView: state.playerView, activeLayerId: state.activeLayerId };
  state.grid = { show: true, size: 50, ink: '', weight: 1 };
  state.cam = { x: 0, y: 0, z: 1 };
  state.playerView = false;
  /* B4: one group a kind. A hidden group hides its items, and a Narrator-only
     item answers the Narrator and not the players' view. */
  const { makeDefaultLayers } = await import('../scripts/state.js');
  state.layers = makeDefaultLayers();
  const below = { id: 'a', kind: 'token', layerId: 'g-tokens', x: 100, y: 100, size: 1 };
  const above = { id: 'b', kind: 'token', layerId: 'g-tokens', x: 100, y: 100, size: 1 };
  state.items = [below, above];

  is(hitTest(100, 100, null), above, 'the later item is picked');
  above.narrator = true;
  is(hitTest(100, 100, null), above, 'a Narrator-only item answers the Narrator');
  state.playerView = true;
  is(hitTest(100, 100, null), below, 'and not player view, which does not draw it');
  is(pick(100, 100), below, 'pick agrees');
  state.playerView = false;
  state.layers[2].visible = false;
  is(pick(100, 100), null, 'with the Tokens group hidden, nothing is picked');
  is(hitTest(100, 100, 'g-tokens'), null, 'and asking for it by name finds nothing');
  state.layers[2].visible = true;

  state.layers[2].narrator = true;
  state.playerView = true;
  ok(!layerShown(state.layers[2]), 'layerShown agrees with the renderer about a narrator group in player view');
  ok(!layerShown(undefined), 'a missing group is not drawn, so it is not shown');
  state.playerView = false;

  state.items = [{ id: 'c', kind: 'token', layerId: 'nowhere', x: 100, y: 100, size: 1 }];
  state.layers = makeDefaultLayers();
  is(hitTest(100, 100, null)?.id, 'c', 'a stale layer id never makes an item unclickable: its kind finds its group');

  Object.assign(state, saved);
}

/* ---- the order, in the companion's shape ----

   A phone reads the turn order off the room document, and its End Turn
   button writes an index into the companion's GROUPED order. These hold
   Gaslight's order and the companion's grouping to the same list, so the
   index means the same creature on both screens. */

{
  const { readFileSync } = await import('node:fs');
  const { toEncounter, groupedOrder, turnFromRoom, roomTurn, combatantId } = await import('../scripts/encounter.js');

  // The companion's own function, read out of its file, so the copy cannot drift.
  const src = readFileSync(new URL('../../scripts/chat-cards.js', import.meta.url), 'utf8');
  const fnSrc = src.match(/function groupedTurnOrder\(encounter\) \{[\s\S]*?\r?\n\}/)?.[0];
  ok(fnSrc, 'the companion still has groupedTurnOrder() where encounter.js says it is');
  const companionOrder = new Function(`${fnSrc}; return groupedTurnOrder;`)();

  const chars = { pc1: { id: 'pc1', name: 'Vex', conditions: ['Prone'], res: { hp: { current: 5, max: 9 } } } };
  const items = {
    m1: { id: 'm1', monster: 'Brute', hpMax: 16, taken: 4, layerId: 'tok' },
    m2: { id: 'm2', monster: 'Brute', hpMax: 16, taken: 16, layerId: 'tok' },
    m3: { id: 'm3', stat: {}, hpMax: 9, taken: 0, layerId: 'gm' },
  };
  const look = {
    char: c => chars[c.charId] || null,
    item: c => items[c.itemId] || null,
    hidden: c => items[c.itemId]?.layerId === 'gm',
  };
  const list = [
    { name: 'Brute', val: 18, itemId: 'm1' },
    { name: 'Vex', val: 15, charId: 'pc1' },
    { name: 'Lair', val: 12 },
    { name: 'Brute', val: 9, itemId: 'm2' },
    { name: 'Shade', val: 4, itemId: 'm3' },
  ];
  const single = list.map(c => ({ group: false, val: c.val, members: [c] }));
  const foes = list.filter(c => c.itemId);
  const grouped = [
    { group: true, val: 18, members: foes },
    { group: false, val: 15, members: [list[1]] },
    { group: false, val: 12, members: [list[2]] },
  ];

  for (const [label, order] of [['each foe its own turn', single], ['the opposition as one', grouped]]) {
    for (let turn = 0; turn < order.length; turn++) {
      const { encounter, encounterTurnIndex } = toEncounter({ list, turn, round: 2 }, order, look);
      const theirs = companionOrder(encounter);
      is(theirs.length, order.length, `${label}: the phone plays the same number of turns`);
      const up = theirs[encounterTurnIndex];
      const mine = order[turn];
      if (mine.group) ok(up._isEnemyGroup, `${label}: turn ${turn} is the opposition on the phone too`);
      else is(up.id, combatantId(mine.members[0], list.indexOf(mine.members[0])), `${label}: turn ${turn} is the same combatant on the phone`);
    }
    is(groupedOrder(toEncounter({ list, turn: 0 }, order, look).encounter).map(e => e.id).join(),
      companionOrder(toEncounter({ list, turn: 0 }, order, look).encounter).map(e => e.id).join(),
      `${label}: encounter.js's copy of the grouping agrees with the companion's`);
  }

  const { encounter } = toEncounter({ list, turn: 0, round: 1 }, single, look);
  const vex = encounter.find(e => e.name === 'Vex');
  is(vex.type, 'player', 'a character is a player, which is what End Turn looks for');
  is(`${vex.hp}/${vex.maxHp}`, '5/9', 'and carries their wounds');
  is(vex.conditions.join(), 'Prone', 'and their conditions');
  ok(!('hp' in encounter[0]) && !('maxHp' in encounter[0]), 'a monster sends no wound numbers: its maxHp would give its PL away');
  is(encounter[0].defeated, false, 'only whether it is down');
  ok(encounter[3].defeated, 'one with nothing left is down');
  ok(encounter[4].hidden, 'a token the table cannot see is hidden on the phone too');
  is(encounter[2].type, 'event', 'a name typed into the order has no wounds to show');
  ok(encounter.every(e => Object.values(e).every(v => v !== undefined)), 'nothing undefined goes to Firestore');
  is(toEncounter({ list: [], turn: 3 }, [], look).encounterTurnIndex, 0, 'an empty order points at turn 0');

  // Reading a phone's End Turn back.
  is(turnFromRoom({ encounterTurnIndex: 2, encounterRound: 1 }, { turn: 1, round: 1 }, 5)?.turn, 2, 'a phone ending its turn moves the order on');
  is(turnFromRoom({ encounterTurnIndex: 1, encounterRound: 1 }, { turn: 1, round: 1 }, 5), null,
    "the room saying what it said last time is nobody's change, however far the table has moved");
  is(turnFromRoom({ encounterTurnIndex: 7, encounterRound: 3 }, null, 5)?.turn, 2, 'an index past the end wraps');
  is(turnFromRoom({ encounterRound: 3 }, null, 5), null, 'a room with no index says nothing');
  is(turnFromRoom({ encounterTurnIndex: 1, encounterRound: 2 }, null, 0), null, 'and nothing applies to an empty order');
  is(roomTurn({ encounterTurnIndex: 0, encounterRound: 1 })?.round, 1, 'roomTurn reads the pair');
}

/* ---- polls and the cast, in the companion's shapes ---- */

{
  const { pollTally, parsePoll } = await import('../scripts/polls.js');
  const poll = { type: 'poll', text: 'Rest here?', options: ['Yes', 'No'], votes: { u1: 'Yes', u2: 'Yes', u3: 'No', u4: 'Maybe' } };
  const t = pollTally(poll, 'u3');
  is(t.total, 3, 'a vote for an answer that is not on the poll does not count');
  is(t.options[0].count, 2, 'two said yes');
  is(t.options[0].pct, 67, 'which is two thirds of the votes');
  ok(t.options[1].mine && !t.options[0].mine, 'and the card knows which one is yours');
  is(pollTally({ options: ['A', 'B'] }, 'x').total, 0, 'a poll nobody has answered has no votes and does not throw');

  const made = parsePoll('/poll Which door? | Left | Right | Left');
  is(made?.text, 'Which door?', '/poll takes the question before the first bar');
  is(made?.options.join(), 'Left,Right', 'and the answers after it, once each');
  is(made?.votes && Object.keys(made.votes).length, 0, 'starting with no votes, as the companion does');
  is(parsePoll('/poll Only one | Yes'), null, 'one answer is not a question');
  is(parsePoll('/poll | A | B'), null, 'and neither is no question');
  is(parsePoll('hello'), null, 'and ordinary chat is not a poll');

  const { castOf, makeMinion, minionWounds } = await import('../scripts/party.js');
  const rat = makeMinion({ name: 'Rat', pl: 3 });
  const hawk = makeMinion({ name: 'Hawk', pl: 2 });
  const cast = castOf({ minions: [rat, hawk] }, [
    { kind: 'token', minionOf: rat.id, hpMax: 9, taken: 4, conditions: ['Bleeding'] },
  ]);
  is(cast.length, 2, 'every minion the party keeps is in the cast');
  ok(cast.every(c => c.role === 'minion'), 'as a minion, which is the role the phone draws a wound bar for');
  is(`${cast[0].hp}/${cast[0].maxHp}`, '5/9', 'one out on the map reports how that body is doing');
  is(cast[0].conditions.join(), 'Bleeding', 'and what is wrong with it');
  is(`${cast[1].hp}/${cast[1].maxHp}`, `${minionWounds(2)}/${minionWounds(2)}`, 'one still on the list is whole, at PL squared');
  is(castOf(null).length, 0, 'a table with no party has nobody in the cast');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);

