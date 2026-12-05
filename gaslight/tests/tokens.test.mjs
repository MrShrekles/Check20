/* Tokens, finished: notes, condition looks and height on the ruler.
 *
 *   node tests/tokens.test.mjs
 *
 * Its own file so it can be added to without colliding with logic.test.mjs;
 * tests/run.mjs runs every *.test.mjs in its own process. Only DOM-free
 * modules are imported: condfx.js and tokennote.js have no imports at all,
 * and ranges.js has none either.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  CONDITION_FX, PRONE, GHOST_ALPHA, GHOST_DASH, fxFor, hasFx, fxMoves, drops, ghostCrawl,
  condFxEnabled, setCondFxEnabled, reducedMotion,
} from '../scripts/condfx.js';
import {
  noteOf, hasNote, noteReadable, setNote, shareableItems, noteLines, noteHTML,
} from '../scripts/tokennote.js';
import {
  legFeet, pathFeet, measureLabel, heightNote, bandFor, parseBands,
} from '../scripts/ranges.js';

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

const here = dirname(fileURLToPath(import.meta.url));
const CONDITIONS = JSON.parse(readFileSync(join(here, '../../data/conditions.json'), 'utf8'));
const byName = new Map(CONDITIONS.map(c => [c.name, c]));

/* ---- G3.4: what a condition looks like on the token ----

   The table is keyed by the data's own names. A look for a condition the
   rules do not have would be a look nobody can ever trigger — or, worse, a
   reason to invent the condition. */

{
  for (const name of Object.keys(CONDITION_FX)) {
    ok(byName.has(name), `${name} has a look, so it must be a condition in data/conditions.json`);
  }
  ok(!byName.has('Burning') && !('Burning' in CONDITION_FX),
    'Burning is not a Check20 condition, so it has no look — fire is a damage type');

  // The four looks sit where the pips already say they do.
  is(byName.get('Bleeding')?.category, 'Corpus', 'Bleeding is the body');
  is(byName.get('Prone')?.category, 'Corpus', 'and so is Prone');
  is(byName.get('Invisible')?.category, 'Special', 'Invisible is one of the Special states');
  is(byName.get('Intangible')?.category, 'Special', 'and so is Intangible');

  is(fxFor([]), { drip: false, flat: false, ghost: '' }, 'no conditions, no look');
  ok(!hasFx(fxFor([])), 'and nothing to draw');
  is(fxFor(['Broken', 'Deaf', 'Death']), { drip: false, flat: false, ghost: '' },
    'conditions without a look change nothing — the pips carry them');
  is(fxFor(['Bleeding']), { drip: true, flat: false, ghost: '' }, 'Bleeding drips');
  is(fxFor(['Prone']), { drip: false, flat: true, ghost: '' }, 'Prone lies flat');
  is(fxFor(['Invisible']).ghost, 'faint', 'Invisible is a faint ghost');
  is(fxFor(['Intangible']).ghost, 'phase', 'Intangible is a fuller one');
  is(fxFor(['Intangible', 'Invisible']).ghost, 'faint', 'both at once is the fainter, in either order');
  is(fxFor(['Invisible', 'Intangible']).ghost, 'faint', 'either order');
  is(fxFor(['Bleeding', 'Prone', 'Invisible']), { drip: true, flat: true, ghost: 'faint' },
    'looks stack: a bleeding, prone, invisible thing is all three');
  is(fxFor(null), { drip: false, flat: false, ghost: '' }, 'no list at all is no look');

  ok(fxMoves(fxFor(['Bleeding'])), 'drops move, so they need the frame loop');
  ok(fxMoves(fxFor(['Invisible'])), 'and so does a crawling outline');
  ok(!fxMoves(fxFor(['Prone'])), 'lying down does not move, so a prone token costs no frames');
  ok(!fxMoves(null), 'nothing does not move');

  ok(PRONE.squash > 0 && PRONE.squash < 1, 'prone squashes, it does not flatten to a line');
  ok(GHOST_ALPHA.faint < GHOST_ALPHA.phase, 'Invisible is harder to see than Intangible');
  is(GHOST_ALPHA.phase, 0.5, 'Intangible is half see-through (user, 2026-11-28)');
  ok(GHOST_ALPHA.faint > 0, 'but never gone — a narrator still has to find it');
  ok(Array.isArray(GHOST_DASH.faint) && Array.isArray(GHOST_DASH.phase), 'each ghost has its dash');
}

/* The drops. In units of the token's radius, so they read the same at any
   zoom, and periodic so they never run off. */
{
  const d0 = drops(0);
  is(d0.length, 3, 'three drops');
  ok(d0.every(d => d.y >= 0.6 && d.y <= 1.5), 'starting inside the lower half and falling under a radius');
  ok(d0.every(d => d.alpha >= 0 && d.alpha <= 1), 'alpha stays a fraction');
  ok(d0.every(d => d.size > 0), 'every drop has a size');
  ok(new Set(d0.map(d => d.y.toFixed(3))).size === 3, 'a third of a cycle apart, so one is always falling');

  const round = ds => ds.map(d => [d.x, +d.y.toFixed(6), +d.alpha.toFixed(6)]);
  is(round(drops(1.5)), round(drops(0)), 'one period later they are back where they started');
  is(round(drops(4.5)), round(drops(0)), 'and three periods later');
  ok(drops(0.7)[0].y > drops(0.2)[0].y, 'a drop falls as time passes');
  ok(drops(0.7)[0].alpha < drops(0.2)[0].alpha, 'and fades as it goes');
  is(round(drops(-0.3)).length, 3, 'a negative clock does not break the wrap');
  ok(drops(-0.3).every(d => d.y >= 0.6 && d.y <= 1.5), 'and keeps them in range');

  is(round(drops(0, true)), round(drops(99, true)), 'held still, the drops do not move whatever the clock says');
  ok(drops(0, true).every(d => d.alpha > 0), 'and are still there to be seen');

  is(ghostCrawl(5, true), 0, 'a still ghost outline does not crawl');
  ok(ghostCrawl(1) !== ghostCrawl(2), 'a moving one does');
}

/* The viewer's say. Node has no localStorage and no matchMedia, which is the
   same as a private window: on by default, and no reduced motion. */
{
  ok(condFxEnabled(), 'condition looks are on by default');
  setCondFxEnabled(false);
  ok(!condFxEnabled(), 'they can be turned off');
  setCondFxEnabled(true);
  ok(condFxEnabled(), 'and on again, even with nowhere to store it');
  ok(!reducedMotion(), 'no matchMedia means nobody asked for less motion');
}

/* ---- G3.1: a note on a token ---- */

{
  is(noteOf({}), '', 'no note is the empty string');
  is(noteOf({ note: '  doppelganger  ' }), 'doppelganger', 'a note is trimmed for reading');
  ok(!hasNote({ note: '   ' }), 'whitespace is not a note');
  ok(hasNote({ note: 'x' }), 'a letter is');
  ok(!hasNote(null), 'and nothing is nothing');

  const brute = { kind: 'token', name: 'Brute', monster: 'Brute' };
  const mine = { kind: 'token', charId: 'player' };
  const theirs = { kind: 'token', charId: 'c7' };

  ok(noteReadable(brute, false, 'player'), 'the narrator reads every note');
  ok(noteReadable(theirs, false, 'player'), 'including on a character token');
  ok(!noteReadable(brute, true, 'player'), "a player does not read the Brute's");
  ok(!noteReadable(theirs, true, 'player'), "nor another character's");
  ok(noteReadable(mine, true, 'player'), 'but does read the one on their own token');
  ok(!noteReadable({ kind: 'token' }, true, undefined),
    'a token with no character is not "mine" just because both ids are missing');

  const it = { kind: 'token' };
  setNote(it, 'trapped: Obs 12   ');
  is(it.note, 'trapped: Obs 12', 'trailing space is dropped on the way in');
  setNote(it, '  \n ');
  ok(!('note' in it), 'an emptied note comes off the item rather than staying as ""');
  setNote(it, 'line one\nline two');
  is(it.note, 'line one\nline two', 'line breaks the narrator typed are kept');
}

/* What leaves the narrator's machine. The board is one document every player
   downloads, so hiding a note on screen is not enough. */
{
  const owned = { id: 'a', kind: 'token', playerUid: 'u1', note: 'marked by the cult' };
  const npc = { id: 'b', kind: 'token', note: 'secretly the mayor', name: 'Clerk' };
  const plain = { id: 'c', kind: 'token' };
  const items = [owned, npc, plain];
  const out = shareableItems(items);

  is(out[0].note, 'marked by the cult', "a player's own token keeps its note: it is theirs to read");
  ok(!('note' in out[1]), "a note on a token nobody plays never leaves the narrator's machine");
  is(out[1].name, 'Clerk', 'and everything else about that token still goes');
  ok(out[2] === plain, 'a token with no note is passed through untouched, not copied');
  ok(out[0] === owned, 'and so is an owned one');
  is(npc.note, 'secretly the mayor', "the narrator's own copy keeps its note");
  is(shareableItems([]).length, 0, 'an empty board is empty');
  is(shareableItems(undefined).length, 0, 'and no board is too');
}

/* The hover plate is a canvas and does not wrap. */
{
  is(noteLines(''), [], 'no note, no lines');
  is(noteLines('short'), ['short'], 'a short note is one line');
  const long = 'the clerk is secretly the mayor and has been since the fire at the mill last winter, and the party has no idea at all';
  const lines = noteLines(long, 38, 3);
  ok(lines.length <= 3, 'never more than three lines');
  ok(lines.every(l => l.length <= 40), 'each near the width it was given');
  ok(lines[lines.length - 1].endsWith('…'), 'and a note cut short says so');
  is(noteLines('one\ntwo'), ['one', 'two'], "the writer's own line breaks are kept");
  is(noteLines('a b c', 38, 3), ['a b c'], 'words that fit stay together');
  ok(noteLines('x'.repeat(80), 38, 3)[0].length <= 38, 'one huge word is cut rather than overflowing');
  is(noteLines('one\ntwo\nthree', 38, 3), ['one', 'two', 'three'], 'exactly three lines is not cut');
}

/* The box on the card. */
{
  const it = { kind: 'token', note: '<b>"x"</b>' };
  is(noteHTML(it, { editable: true, readable: false }), '', 'unreadable is nothing at all, not an empty box');
  const ro = noteHTML(it, { editable: false, readable: true });
  ok(ro.includes('tcnote ro') && !ro.includes('<textarea'), 'a player gets the note read-only');
  ok(ro.includes('&lt;b&gt;&quot;x&quot;&lt;/b&gt;') && !ro.includes('<b>'), 'and it is escaped');
  is(noteHTML({ kind: 'token' }, { editable: false, readable: true }), '',
    'with nothing written, a player sees no box');
  const ed = noteHTML(it, { editable: true, readable: true });
  ok(ed.includes('<textarea data-note'), 'the narrator gets a box to write in');
  ok(ed.includes('&lt;b&gt;'), 'with the note escaped inside it');
  ok(ed.includes('Only you can read it'), 'saying a loose token\'s note is private');
  ok(noteHTML({ kind: 'token', playerUid: 'u1' }, { editable: true, readable: true }).includes('Its player can read it'),
    'and saying when it is not');
}

/* ---- S17: the menu on a token ---- */
{
  const { tokenMenuParts, stepHeight } = await import('../scripts/itemflags.js');
  const hero = { kind: 'token', charId: 'me' };
  is(tokenMenuParts(hero, {}), { flip: true, style: true, height: true, narratorOnly: true }, 'the Narrator gets everything');
  is(tokenMenuParts({ kind: 'token', playerUid: 'u1' }, {}).narratorOnly, false, "no eye on a Companion player's token");
  is(tokenMenuParts(hero, { playerView: true }).narratorOnly, false, 'nor in Player view');
  is(tokenMenuParts(hero, { playerMode: true, ownCharId: 'me' }), { flip: true, style: true, height: false, narratorOnly: false },
    'a player on their own token: Flip and Style, no eye');
  is(tokenMenuParts(hero, { playerMode: true, ownCharId: 'other' }), null, "a player has no menu on anyone else's");
  is(tokenMenuParts({ kind: 'token' }, { playerMode: true, ownCharId: '' }), null, 'nor on a loose one');
  is(tokenMenuParts({ kind: 'lamp' }, {}), null, 'only tokens have one');

  const it = {};
  is(stepHeight(it, 1, 5).elev, 5, 'a step up is one cell');
  is('elev' in stepHeight(it, -1, 5), false, 'back on the ground, no field');
  is(stepHeight(it, -1, 0).elev, -5, 'five feet when the scale says nothing');

  const read = p => readFileSync(join(here, '../..', p), 'utf8');
  for (const f of ['tokencard', 'monstercard', 'statcard']) {
    const src = read(`gaslight/scripts/${f}.js`);
    ok(src.includes('menuButtonsHTML(it)') && src.includes('wireMenuButtons(card, it, hide'), `${f}.js has the note mark and the menu button`);
    ok(!/fly\+|data-\w\w="mark"|noteHTML|narratorOnlyHTML/.test(src), `${f}.js keeps no Height, Style, note or eye`);
  }
  // The card's ⋯ toggles: the menu's own ⋯ puts the card back (player feedback 2026-12-05).
  const tmSrc = read('gaslight/scripts/tokenmenu.js');
  ok(tmSrc.includes('data-tm="back"') && tmSrc.includes("if (a === 'back')") && tmSrc.includes('back: reopen && (() => reopen(it))'),
    "the menu's ⋯ shuts it and shows the card again");
  for (const [f, show] of [['tokencard', 'showTokenCard'], ['monstercard', 'showMonsterCard'], ['statcard', 'showStatCard']]) {
    ok(read(`gaslight/scripts/${f}.js`).includes(`, ${show});`), `${f}.js says which card to put back`);
  }
  ok(read('gaslight/scripts/statcard.js').includes("if (a === 'hit') { dmg.open = !dmg.open; return refreshStatCard(); }"),
    "the stat card's damage button opens the box");
  // A placed object has the Narrator's menu: note, eye, Style; no Flip, no Height; nobody else's.
  const chest = { kind: 'fixture' };
  is(tokenMenuParts(chest, {}), { flip: false, style: true, height: false, narratorOnly: true }, 'a chest: the eye, Style and its note');
  is(tokenMenuParts(chest, { playerMode: true }), null, 'a player has no menu on an object');
  is(tokenMenuParts(chest, { playerView: true }), null, 'nor does Player view');
  ok(noteHTML(chest, { editable: true, readable: true }).includes('What is in it'), 'its note box asks what is in it');
  is(shareableItems([{ id: 'c', kind: 'fixture', layerId: 'L', note: 'a ring' }]).map(i => 'note' in i), [false], 'and the note never goes to the players');
  const tools = read('gaslight/scripts/tools.js');
  ok(tools.includes("menu: e.button === 2") && tools.includes('drag.menu = false'), 'a right click opens the menu, a right drag pans');
  ok(tools.includes("e.pointerType !== 'touch'") && tools.includes('LONG_PRESS_MS'), 'a long press opens it on touch');
}

/* ---- G3.6: the ruler measures height ----

   A point's third number is its height in the scene's unit. Twenty feet
   across and thirty up is the hypotenuse. */
{
  const g = 50;   // 50px to a cell, five feet each
  is(+legFeet([0, 0, 0], [200, 0, 30], g).toFixed(2), 36.06, '20 ft across and 30 ft up is about 36 ft');
  is(+legFeet([0, 0], [200, 0, 30], g).toFixed(2), 36.06, 'a point with no height is on the ground');
  is(+legFeet([200, 0, 30], [0, 0], g).toFixed(2), 36.06, 'and it is the same distance coming down');
  is(legFeet([0, 0, 30], [200, 0, 30], g), 20, 'two things at the same height are measured flat');
  is(legFeet([0, 0], [0, 0, 30], g), 30, 'straight up is just the height');
  is(legFeet([0, 0], [0, 0, -15], g), 15, 'and below the ground counts the same way');
  is(legFeet([0, 0], [200, 0], g), 20, 'with no height anywhere nothing changes');

  // A path adds its legs, each in three dimensions.
  is(pathFeet([[0, 0], [0, 0, 30], [200, 0, 30]], g), 50, 'up thirty then across twenty is fifty walked');
  ok(pathFeet([[0, 0], [200, 0, 30]], g) < 50, 'which is longer than the straight line');

  // The label rounds to the cell like every other distance, so 36.06 reads
  // as seven cells, 35 ft, and is Short.
  const bands = parseBands([
    { term: 'Melee Range', category: 'Range', definition: '5ft or touching.' },
    { term: 'Reach Range', category: 'Range', definition: '10ft.' },
    { term: 'Short Range', category: 'Range', definition: 'Within 50ft.' },
  ]);
  const d = legFeet([0, 0], [200, 0, 30], g);
  is(measureLabel(d, bands), '35 ft · 7 cells · Short', 'the label reads to the nearest cell, as always');
  is(measureLabel(legFeet([0, 0], [50, 0, 10], g), bands), '10 ft · 2 cells · Reach',
    'one cell across and ten up is out of Melee: height can change the band');
  is(measureLabel(legFeet([0, 0], [50, 0], g), bands), '5 ft · 1 cell · Melee',
    'where the same cell on the ground is Melee');
  is(bandFor(legFeet([0, 0], [0, 0, 50], g), bands), 'Short', 'fifty feet straight up is Short');

  is(heightNote([[0, 0], [200, 0]], g), '', 'a flat path explains nothing');
  is(heightNote([[0, 0], [200, 0, 30]], g), '20 ft across · 30 ft up', 'up to a flying token');
  is(heightNote([[0, 0, 30], [200, 0]], g), '20 ft across · 30 ft down', 'down from one');
  is(heightNote([[0, 0, 10], [200, 0, 10]], g), '', 'two fliers at the same height are a flat path');
  is(heightNote([[0, 0], [100, 0, 20], [200, 0]], g), '20 ft across · 20 ft up, 20 ft down',
    'over something and back down');
  is(heightNote([[0, 0], [500, 0, 20]], 50, 10, 'm'), '100 m across · 20 m up', 'in the scene\'s own unit');
  is(heightNote([], g), '', 'no path, no note');
}

/* ---- one card top for every token (hand check 2026-11-30) ---- */
{
  const { damageToken, tokenWounds, vitalsHTML, damageBox } = await import('../scripts/cardtop.js');
  const read = p => readFileSync(join(here, '../..', p), 'utf8');
  const brute = { armor: 3, taken: 0, hpMax: 10 };
  const r = damageToken(brute, 5);
  ok(r.toArmor === 3 && r.toWounds === 2 && brute.armor === 0 && brute.taken === 2, 'damage on a monster hits its Armor first, then Wounds');
  is(damageToken(brute, 0), null, 'nothing typed: nothing happens');
  damageToken(brute, 50);
  ok(brute.taken === 10 && damageToken(brute, 1).down, 'Wounds stop at the most, and it reads as down');
  const tally = { taken: 4 };
  damageToken(tally, 3);
  is(tally.taken, 7, 'with no most it keeps counting');
  ok(!('armor' in tally), 'and no Armor is made up for it');
  is(tokenWounds({ taken: 3, hpMax: 10 }).wounds, '7/10', 'with a most, Wounds read what is left');
  is(tokenWounds({ taken: 3 }).wounds, '3', 'without, what was taken');
  ok(vitalsHTML('data-mc', { armor: 2, wounds: '7/10' }).includes('data-mc="ar-"'), "the pair carries the card's own actions");
  const box = damageBox('data-sc');
  is(box.row(), '', 'the damage box is shut until the icon opens it');
  box.open = true;
  ok(box.row().includes('tcapply') && box.row().includes('data-sc="dmg"'), "open, its Apply is the red one, on the card's action");
  for (const f of ['tokencard', 'monstercard', 'statcard']) {
    const src = read(`gaslight/scripts/${f}.js`);
    ok(src.includes('vitalsHTML(') && src.includes('.hit()') && src.includes('.row()'), `${f}.js wears the shared head, pair and damage box`);
  }
  ok(!/data-(mc|sc)-max|data-(mc|sc)-dmg/.test(read('gaslight/scripts/monstercard.js') + read('gaslight/scripts/statcard.js')),
    'no standing Damage row or Wounds most box on the monster and stat cards');
  ok(read('gaslight/scripts/tokenmenu.js').includes('data-tm-max'), "Wounds' most is in the token's menu");
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
