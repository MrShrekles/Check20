/* One chat card and one roll tray, checked for both apps (G0.6).
 *
 *   node tests/cards.test.mjs
 *
 * Every message type either app posts is built the way its own posting code
 * builds it, then drawn twice: by the table (rollcards.js drawCard) and by
 * the phone (chat-cards.js renderChatCard, run here in a sandbox the way a
 * page runs it, with window.Check20 set as the bridge sets it). Each must say
 * the same key facts - the total, the kept die, the successes, the damage,
 * the target, the text - because a card that came out blank or wrong on one
 * screen is what this task fixed.
 *
 * The tray model is checked on its own: which checks, why, what forces
 * Disadvantage, what a short Mana pool says, and the roll it hands back.
 */

import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import * as dice from '../../scripts/check20/dice.js';
import * as rules from '../../scripts/check20/rules.js';
import * as cards from '../../scripts/check20/cards.js';
import * as tray from '../../scripts/check20/tray.js';
import { drawCard } from '../scripts/rollcards.js';
import { parsePoll } from '../scripts/polls.js';
import { CONDITION_DISADVANTAGE, disadvantageFor } from '../scripts/conditions.js';
import { isEmojiOnly, chipsOf } from '../scripts/reactions.js';

let pass = 0, fail = 0;
const fails = [];
function ok(cond, what) {
  if (cond) { pass++; return; }
  fail++; fails.push(what);
}
const is = (a, e, what) => ok(JSON.stringify(a) === JSON.stringify(e), `${what}\n    expected ${JSON.stringify(e)}\n    got      ${JSON.stringify(a)}`);

/* ---- the phone's renderer, run as the page runs it ---- */

const src = readFileSync(new URL('../../scripts/chat-cards.js', import.meta.url), 'utf8');
const noop = () => {};
const sandbox = {
  window: {
    Check20: Object.freeze({ ...dice, ...rules, ...cards, ...tray }),
    damageData: { Fire: { entries: ['Burning', 'Singed', '-', '-', '-', '-'] }, Slashing: { entries: [] } },
    __arc: { uid: 'me' },
  },
  document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, body: { dataset: {} } },
  localStorage: { getItem: () => null, setItem: noop },
  console,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(`${src}\n;globalThis.__render = renderChatCard; globalThis.__report = buildReportControl;`, sandbox);
const phone = (m, o) => sandbox.__render(m, o);
const table = m => drawCard(m, { uid: 'me' }).html;

/* Both screens, one sample: every fact must be on each. */
function both(name, m, facts, { not = [] } = {}) {
  for (const [who, html] of [['table', table(m)], ['phone', phone(m)]]) {
    for (const f of facts) ok(html.includes(f), `${name} on the ${who}: says ${JSON.stringify(f)}`);
    for (const f of not) ok(!html.includes(f), `${name} on the ${who}: does not say ${JSON.stringify(f)}`);
  }
}

// Fixed dice, so a card's numbers can be asserted. Math.random is restored after.
// Each face is given with its die, as [face, sides]; a bare number is a d20.
function withRolls(faces, fn) {
  const real = Math.random;
  let i = 0;
  Math.random = () => {
    const f = faces[i++ % faces.length];
    const [face, sides] = Array.isArray(f) ? f : [f, 20];
    return (face - 1) / sides + 0.001;
  };
  try { return fn(); } finally { Math.random = real; }
}

/* ---- roll: the table's rollCheck and the phone's tray, one function ---- */

{
  // An attack with Advantage: d20 14 (+4) against 17, so the 14 is kept.
  const roll = tray.trayResult(
    tray.trayModel({ charName: 'Vex', labelBase: 'Lantern Mace', label: 'Lantern Mace', mod: 0, attack: true, damage: { formula: '1d6+2', type: 'Fire' } },
      { checks: { key: 'agi', suggested: ['agi', 'lck'] }, modFor: k => (k === 'lck' ? 5 : 3) }),
    { charName: 'Vex', labelBase: 'Lantern Mace', label: 'Lantern Mace', attack: true, conditions: ['Prone'] },
    { key: 'lck', extra: 1, rollType: 'adv', formula: '1d6+2', type: 'Fire' });
  is(roll.label, 'Lantern Mace (Luck)', 'the label follows the chosen check');
  is(roll.mod, 6, 'the sheet\'s Luck plus the temporary modifier');
  const msg = withRolls([14, 17, [4, 6]], () => ({ ...tray.rollMessage(roll), time: '12:01', target: 'Brute' }));
  is([msg.kept, msg.dropped, msg.keptAdj, msg.total], [14, 17, 4, 24], 'd20+4 keeps the shifted 14 over a plain 17');
  ok(!Object.values(msg).includes(undefined), 'no undefined field reaches Firestore');
  both('an attack roll', msg, ['Lantern Mace (Luck)', '>24<', 'c20-die--d20', '>17<', 'Advantage', '2 Successes',
    'Brute', 'Prone', '1d6 + 2', 'Fire']);
  // The table offers its damage table once damage.json has loaded, which it
  // has not here; the phone's page has it, and the model says it is earned.
  ok(phone(msg).includes('Roll Fire table'), 'the phone offers the Fire table two successes earned');
  is(cards.cardModel(msg).tableOffer, { type: 'Fire', rolls: 1 }, 'one roll on it, for the success past the first');
  // A miss can be Provoked; the phone's is a button, the table's a line.
  const miss = { ...msg, total: 9, kept: 5, dropped: 3, keptAdj: 0 };
  ok(table(miss).includes('can be Provoked'), 'a missed attack at the table says it can be Provoked');
  ok(phone(miss).includes('data-c20="provoke"'), 'and the phone offers its Provoke button');
  // A natural 20 doubles the damage, on both screens.
  const crit = { ...msg, kept: 20, total: 26, damage: { ...msg.damage, total: 7 } };
  both('a critical', crit, ['Critical', '>14<', '×2']);
}

{
  // A plain check, as the table's quick check and the phone's check tile post it.
  const msg = withRolls([11], () => ({ ...tray.rollMessage({ charName: 'Ash', label: 'Survival', mod: 2, checkKey: 'sur' }), time: '9:00' }));
  both('a plain check', msg, ['Survival', '>13<', 'No Success'], { not: ['Provoke'] });
  const init = { ...msg, label: 'Initiative' };
  both('Initiative', init, ['Initiative', '>13<'], { not: ['Success'] });
  const rec = { ...msg, label: 'Mana Recovery (Spirit)', noOutcome: true, note: 'Recovered 3 Mana - now 5/9' };
  both('Recover Mana', rec, ['Recovered 3 Mana'], { not: ['Success'] });
}

/* ---- the phone's older shapes, still in logs and still posted by the narrator ---- */

both('a phone weapon attack', {
  type: 'weapon-attack', charName: 'Vex', weaponName: 'Shiv', checkLabel: 'Agility', checkMod: 3, attackBonus: 1,
  rollNote: 'adv(14,17)', d20Total: 22, kept: 14, dropped: 17, keptAdj: 4,
  damageRoll: { notation: '1d4', rolls: [4], bonus: 0, total: 4 }, damageType: 'Slashing', range: 'Melee', properties: 'Light',
  rollType: 'adv', tableRolls: [{ roll: 2, result: 'Bleeding' }], desc: 'A <b>rusty</b> blade', target: 'Rat', time: '1:00',
}, ['Shiv', '>22<', 'Agility', '>4<', 'Melee · Light', 'Bleeding', 'Rat', 'A &lt;b&gt;rusty&lt;/b&gt; blade', 'is-max'], { not: ['<b>rusty'] });

both('an old phone weapon roll without kept', {
  type: 'weapon-attack', weaponName: 'Club', checkLabel: 'Strength', d20Total: 12, rollNote: 'adv(9,4)', rollType: 'adv', damage: '1d6',
}, ['Club', '>12<', '>9<', '1d6'], { not: ['undefined'] });

both('a phone feature roll (featureContext)', {
  type: 'roll', charName: 'Ash', label: 'Spirit', total: 18, rollNote: 'd20(15)', kept: 15, mod: 3, rollType: 'flat',
  featureContext: { name: '✨ Ember · Spark', tags: ['Range: Short', 'Check: Spirit', 'Dmg: 2d6 (Fire)', '3 MN spent'], desc: 'Deals [[2d6]] fire.',
    diceRolls: [{ notation: '2d6', rolls: [3, 6], bonus: 0, total: 9 }] },
}, ['Ember · Spark', 'Spirit', '>18<', '1 Success', '>9<', 'Range: Short', '3 MN spent', 'c20-dice'], { not: ['Check: Spirit'] });

both('a phone feature card', {
  type: 'feature', charName: 'Ash', name: 'Second Wind', tags: ['Check: Survival', 'Half-Action'], desc: 'Catch your breath.\n\nThen go again.',
  diceRolls: [{ notation: '1d8', rolls: [8], bonus: 1, total: 9 }], upgrades: [{ name: 'Deep Breath', desc: 'Heal 2 more.', tags: ['Passive'] }],
}, ['Second Wind', 'Half-Action', 'Catch your breath.', 'Then go again.', 'Deep Breath', 'Heal 2 more.', '>9<']);

both('the phone\'s dice roller', { type: 'dice', charName: 'Ash', notation: '2d6+1', rolls: [2, 6], bonus: 1, total: 9 },
  ['2d6+1', '>9<', '>6<', '+1', 'is-max']);
both('the narrator page\'s dice roller (bonus sent)', { type: 'dice', label: '1d20+2', notation: '1d20+2', rolls: [20], bonus: 2, total: 22 },
  ['>22<', 'Natural 20']);
both('a recovery', { type: 'recovery', charName: 'Ash', title: 'Long Rest', gains: [{ label: 'Wounds', value: '+6', rolled: true }] },
  ['Long Rest', 'Wounds', '+6', 'is-rolled']);
both('a narrator damage-table roll', { type: 'dmg-table', damageType: 'Fire', roll: 3, result: 'Burning', time: '2:00' },
  ['Fire Table', 'Burning', '>3<']);
ok(phone({ type: 'initiative-call', time: '2:01' }).includes('data-c20="initiative"'), 'the phone offers Roll on an initiative call');
ok(table({ type: 'initiative-call' }).includes('Roll initiative'), 'the table at least says it');
both('a narrator turn', { type: 'turn', name: 'Enemy Turn', round: 3 }, ['Enemy Turn', 'Round 3', 'c20-turn--enemy']);
both('a narrator system line', { type: 'system', text: 'The Brute has been defeated!' }, ['The Brute has been defeated!']);

{
  // The narrator page's monster roll: it sent d20Total and no total, so the card had no number.
  const m = withRolls([7], () => ({ ...tray.rollMessage({ charName: 'Brute', label: 'Physical', mod: 4 }), time: '1:00' }));
  is(m.total, 11, 'the narrator monster roll now sends a total');
  both('a narrator monster roll', m, ['Brute', 'Physical', '>11<']);
}

/* ---- the table's shapes, which the phone used to drop ---- */

{
  const d = withRolls([[6, 6], [1, 6]], () => tray.diceMessage({ charName: 'Vex', label: 'Effect', formula: '2d6' }));
  both('a table dice roll', { ...d, time: '3:00' }, ['Effect', '>7<', 'is-max']);
  is(tray.diceMessage({ formula: 'two dice' }), null, 'an unreadable formula is null');
}
both('a table note with parts, tags and formulas', {
  type: 'note', charName: 'Narrator', label: 'The fight is over', tags: ['3 rounds', '0:30'],
  parts: [{ label: 'Down', text: 'Brute ×2' }, { label: 'Hurt', text: 'Vex, 4 wounds' }], rolls: ['1d6', '2d4+1'], time: '4:00',
}, ['The fight is over', '3 rounds', 'Down', 'Brute ×2', 'Vex, 4 wounds', 'data-c20="roll"', 'data-formula="2d4+1"']);
both('a table damage-table card', {
  type: 'table', charName: 'Vex', label: 'Fire table', icon: '🔥', results: [{ roll: 5, sides: 6, result: 'Burning', effect: 'Take 1 damage a turn.' }],
}, ['🔥', 'Fire table', 'Burning', 'Take 1 damage a turn.']);
both('a table round', { type: 'round', round: 4, elapsed: '0:40' }, ['Round 4', '0:40']);
both('a table turn', { type: 'turn', who: 'Vex', side: 'party', color: '#c0392b' }, ['Vex', 'Your turn', '#c0392b']);
ok(!table({ type: 'turn', who: 'x', color: 'red;background:url(x)' }).includes('url('), 'a turn colour cannot carry anything else into the style');
both('a table system line', { type: 'sys', text: 'Welcome back.' }, ['Welcome back.']);
both('a table message', { type: 'msg', charName: 'Vex', text: 'Hold the <door>', time: '5:00' }, ['Hold the &lt;door&gt;'], { not: ['<door>'] });
both('an emoji-only message', { type: 'msg', charName: 'Vex', text: '💀' }, ['c20-bigemoji', '💀']);
ok(phone({ type: 'msg', text: 'x'.repeat(300) }).includes('data-c20="expand"'), 'a long message folds on the phone');
ok(phone({ type: 'msg', text: '**loud**' }).includes('<strong>loud</strong>'), 'the phone keeps its *bold*');

{
  const p = { ...parsePoll('/poll Which door? | Left | Right'), id: 'p1', votes: { me: 'Left', u2: 'Left', u3: 'Right' }, time: '6:00' };
  both('a poll', p, ['Which door?', 'Left', 'Right', '3 votes', 'data-c20="vote"', 'is-mine', 'width:67%']);
}

// Something nobody has heard of is a line of text, not a blank.
both('an unknown type', { type: 'mystery', text: 'Still readable' }, ['Still readable']);

/* ---- the model, directly ---- */

{
  const m = cards.cardModel({ type: 'weapon-attack', rollNote: 'dis(5,18)', d20Total: 5, damageRoll: { notation: '1d6', rolls: [6], total: 6 } });
  is([m.kind, m.check.kept, m.check.dropped, m.successes, m.provoke], ['check', 5, 18, 0, true], 'an old Disadvantage note keeps the lower die');
  is(m.damage.faces[0], { face: 6, sides: 6, boom: false, neg: false, max: true }, 'bare phone faces get their die back from the formula');
  ok(cards.CARD_TYPES.includes('weapon-attack') && cards.CARD_TYPES.includes('round'), 'every type either app posts is known');
  is(cards.reactable({ type: 'turn' }), false, 'a turn takes no reactions');
  is(cards.reactable({ type: 'note' }), true, 'a note does');
  is(isEmojiOnly('123'), false, 'digits are not emoji');
  is(isEmojiOnly('👍🏽'), true, 'a skin-toned thumb is');
  is(chipsOf({ reactions: { '👍': ['a', 'b'], '🔥': [] } }), [{ emoji: '👍', count: 2, uids: ['a', 'b'] }], 'empty reactions are not chips');
}

/* ---- Report, the companion's control, at the table ---- */

{
  const r = sandbox.__report('rid-1');
  ok(r.includes('data-report-id="rid-1"') && r.includes('chat-report-btn') && r.includes('data-reason="spam"'), 'the Report control carries its message id and reasons');
  const chat = readFileSync(new URL('../scripts/chat.js', import.meta.url), 'utf8');
  ok(/buildReportControl\(m\.rid\)/.test(chat) && /!isPlayerMode\(\)/.test(chat), 'the table\'s log offers it, to the narrator, on room messages');
  const mod = readFileSync(new URL('../scripts/moderation.js', import.meta.url), 'utf8');
  ok(/chat-report/.test(mod) && /arcSubmitReport/.test(mod), 'and files it through the companion\'s report write');
}

/* ---- the tray model ---- */

{
  const roll = { label: 'Shiv', labelBase: 'Shiv', mod: 2, conditions: ['Broken'], damage: { formula: '1d4', type: '' } };
  const m = tray.trayModel(roll, { checks: { key: 'agi', suggested: ['agi', 'lck'], why: 'Shiv lists Agility, Luck.' }, modFor: k => ({ agi: 3, lck: 1 }[k] ?? 0) });
  is(m.checks.suggested.map(x => x.key), ['agi', 'lck'], 'the item\'s own checks first');
  is(m.checks.others.length, 8, 'and the other eight after');
  is([m.base, m.rollType, m.forcedBy], [3, 'dis', 'Broken'], 'Broken drags Agility to Disadvantage, and says so');
  ok(m.forcedText.includes('Broken forces Disadvantage'), 'in words');
  const lck = tray.trayChoose(m, 'lck', 'adv');
  is([lck.base, lck.rollType, lck.forcedBy], [1, 'adv', null], 'Luck is mental, so the player\'s Advantage stands');
  const blind = tray.trayModel({ ...roll, conditions: ['Blind'] }, { checks: { key: 'lck' } });
  is(blind.rollType, 'dis', 'Blind forces every check');
  is(tray.disadvantageFrom(['Deaf'], 'ste'), 'Deaf', 'Deaf hits Stealth');
  is(tray.disadvantageFrom(['Deaf'], 'agi'), null, 'and not Agility');
  is(disadvantageFor({ conditions: ['Exhaustion'] }, 'agi'), 'Exhaustion', 'the table reads the shared table, Exhaustion included');
  ok(CONDITION_DISADVANTAGE === tray.CONDITION_DISADVANTAGE, 'one table, not two');
  const out = tray.trayResult(m, roll, { key: 'lck', extra: 2, rollType: 'flat', formula: ' ', type: '' });
  is([out.label, out.mod, out.damage, out.rollType], ['Shiv (Luck)', 3, null, 'flat'], 'an emptied damage field rolls no damage');
  const plan = tray.manaPlan(3, 1, 'Ash');
  is([plan.short, plan.actionLabel], [true, 'Cast anyway'], 'a short pool is Cast anyway, not a dead button');
  ok(plan.warn.includes('Ash has 1'), 'and says why');
  const spend = tray.trayModel(roll, { spend: { cost: 3, optional: true } });
  is(tray.trayResult(spend, roll, { spend: false }).spend, false, 'the phone may cast without spending');
  is(tray.trayResult(tray.trayModel(roll, { spend: { cost: 3 } }), roll, { spend: false }).spend, true, 'the table always spends');
}

/* ---- the companion uses it ---- */

{
  const as = readFileSync(new URL('../../scripts/active-sheet.js', import.meta.url), 'utf8');
  /* One-sheet S12: the phone's own openCheckTray, openFeatureTray,
     openSpellTray, openWeaponTray and recoverMN went with its old sheet. Every
     roll now comes from a shared section through the host, whose roll() opens
     this page's one tray. */
  for (const f of ['openCheckTray', 'openFeatureTray', 'openSpellTray', 'openWeaponTray', 'recoverMN']) ok(!as.includes(`function ${f}(`), `the phone's old ${f} is retired`);
  ok(/roll: \(spec, opts\) => \{[\s\S]{0,200}openTray\(/.test(as), "the host's roll goes through the phone's tray");
  ok(!/render(WeaponAttack|Roll|Feature|Dice)Entry/.test(as), 'the phone has no per-type card renderer left');
  ok(/\.\.\.clean\(entry\)/.test(as), 'a room write drops undefined fields');
  const nar = readFileSync(new URL('../../scripts/narrator.js', import.meta.url), 'utf8');
  ok(/renderChatCard\(m/.test(nar) && !/render(WeaponAttack|Roll|Feature)Entry/.test(nar), 'the narrator page draws with the shared card');
  const html = readFileSync(new URL('../../companion/active-sheet.html', import.meta.url), 'utf8');
  ok(!/feat-roll-modal|spell-roll-modal/.test(html) && html.includes('id="roll-tray-body"'), 'one tray in the page, no roll modals');
  const sync = readFileSync(new URL('../scripts/chatsync.js', import.meta.url), 'utf8');
  ok(/CARD_TYPES\.includes\(type\)/.test(sync), 'the table keeps every type it can draw instead of blanking it');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
