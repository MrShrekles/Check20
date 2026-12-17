/* The rulings of 2026-11-15 (ROADMAP 1.3), one block each as they are built.
 *
 *   node tests/rulings.test.mjs
 *
 * Pure logic only. R1 (opening steps) and R4 (diagonals) are in logic.test.mjs. */

import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const fails = [];
const ok = (cond, what) => { if (cond) pass++; else { fail++; fails.push(what); } };
const is = (got, want, what) => ok(JSON.stringify(got) === JSON.stringify(want), `${what} (got ${JSON.stringify(got)})`);
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/* ---- R4 on an isometric map (hand check 2026-11-27) ----
   A diagonal on a diamond grid is the cell touching only at a corner: straight
   left, right, up or down on screen. Two of them are 15 ft, as on a square
   grid. Two steps along the diamond edges are a straight line: 10 ft. */
{
  const { groundPath, pathFeet } = await import('../scripts/ranges.js');
  const g = 50, c = (col, row) => [(col - row) * g / 2, (col + row) * g / 4];
  const ft = pts => pathFeet(groundPath(pts, true), g, 5, 'alt');
  is(ft([c(0, 0), c(1, -1)]), 5, 'iso: one diagonal (one cell right on screen) is 5 ft');
  is(ft([c(0, 0), c(2, -2)]), 15, 'iso: two diagonals across the screen are 15 ft');
  is(ft([c(0, 0), c(2, 2)]), 15, 'iso: two diagonals down the screen are 15 ft');
  is(ft([c(0, 0), c(2, 0)]), 10, 'iso: two steps along a diamond edge are 10 ft');
}

/* ---- S6: one copy of the action list (rulings of 2026-11-21) ---- */
{
  const g = JSON.parse(read('data/glossary.json'));
  const cat = t => g.find(e => e.term === t)?.category;
  is(cat('Demoralize'), 'Off-Action', 'Demoralize is an Off-Action');
  ok(/^As an Off-Action/.test(g.find(e => e.term === 'Demoralize').definition), 'and says so');
  ok(/Action or Off-Action/.test(g.find(e => e.term === 'Unarmed Strike').definition), 'Unarmed Strike is an Action or Off-Action');
  is(['Stealth', 'Disarm', 'Pick up an Item', 'Use an Object', 'Provoke', 'Switch Weapons'].map(cat),
    ['Action', 'Half-Action', 'Half-Action', 'Half-Action', 'Off-Action', 'Off-Action'], 'the six missing actions are in the glossary');
  for (const [file, n] of [['reference.html', 3], ['components/sidebar.html', 3]]) {
    const s = read(file);
    is(['Action', 'Half-Action', 'Off-Action'].filter(c => s.includes(`<ul data-glossary="${c}"></ul>`)).length, n, `${file} fills its three lists from the glossary`);
    ok(!s.includes('<strong>Disarm:</strong>'), `${file} keeps no hand copy`);
  }
  ok(read('reference.html').includes('scripts/glossary-lists.js') && read('scripts/sidebar.js').includes('fillSidebarActions(target)'), 'both pages load the filler');
  const cc = read('scripts/chat-cards.js');
  const src = cc.slice(cc.indexOf('const GLOSSARY_GROUPS'), cc.indexOf('(() => {', cc.indexOf('function refActionsFrom')));
  const refActionsFrom = new Function(`${src}; return refActionsFrom;`)();
  const hand = [{ group: 'Actions' }, { name: 'Old', desc: 'x' }, { group: 'Stances (Half-Action)' }, { name: 'Guard Stance', desc: 'y' },
    { group: 'Off-Actions' }, { name: 'Gone', desc: 'z' }];
  const built = refActionsFrom([{ term: 'Attack', category: 'Action', definition: 'a' }, { term: 'Block', category: 'Off-Action', definition: 'b' }, { term: 'Cover', category: 'Combat', definition: 'c' }], hand);
  is(built.map(r => r.group || r.name), ['Actions', 'Attack', 'Stances (Half-Action)', 'Guard Stance', 'Off-Actions', 'Block'],
    "the chat's Rules list takes its action groups from the glossary and keeps the stances");
  is(refActionsFrom([{ term: 'Attack', category: 'Action', definition: 'a' }], built).filter(r => r.name === 'Attack').length, 1, 'and building twice adds nothing');
}

/* ---- R8: Provoke when a creature walks out of melee range ---- */
{
  const { leftMelee, provokeLine } = await import('../scripts/provoke.js');
  const g = 50;
  const tok = (id, c, r, more) => ({ id, kind: 'token', name: id, x: c * g + g / 2, y: r * g + g / 2, ...more });
  const opts = { gridSize: g, per: 5, diag: 'alt' };
  const was = t => [{ id: t.id, x: t.x, y: t.y }];

  const hero = tok('Aria', 0, 0, { charId: 'c1' });
  const goblin = tok('Goblin', 1, 0, { monster: true });
  const friend = tok('Bram', 0, 1, { charId: 'c2' });
  const pet = tok('Wolf', 1, 1, { minionOf: 'm1' });

  const before = was(hero);
  hero.x += 2 * g;   // now two cells past the goblin... on its far side, 10 ft away
  hero.x += g;
  const left = leftMelee(before, [hero, goblin, friend, pet], opts);
  is(left.map(p => p.foe.id), ['Goblin'], 'walking away from an enemy is noticed, once, and allies are not enemies');
  ok(provokeLine(left[0]).includes('Goblin may Provoke (Off-Action)'), 'the line names who may Provoke and what it costs');
  ok(!provokeLine(left[0]).includes('—'), 'and has no em dash');

  const g2 = tok('Goblin', 1, 0, { monster: true });
  const h2 = tok('Aria', 0, 0, { charId: 'c1' });
  const b2 = was(h2);
  h2.y += g;   // (0,1): still diagonal to the goblin at (1,0)
  is(leftMelee(b2, [h2, g2], opts).length, 0, 'moving but staying adjacent provokes nothing');

  const b3 = was(g2);
  g2.x += 3 * g;
  is(leftMelee(b3, [h2, g2], opts).map(p => p.foe.id), ['Aria'], 'an enemy walking away from a player is the same rule');
  is(leftMelee(b3, [h2, g2, pet], { ...opts, hidden: t => t.id === 'Goblin' }).length, 0, 'a hidden token is never given away');

  const h4 = tok('Aria', 0, 0, { charId: 'c1' }), g4 = tok('Goblin', 1, 0, { monster: true });
  const both = [...was(h4), ...was(g4)];
  h4.x += 5 * g; g4.x += 9 * g;
  is(leftMelee(both, [h4, g4], opts).length, 0, 'two things dragged together did not leave each other');

  const pet5 = tok('Wolf', 0, 0, { minionOf: 'm1' }), g5 = tok('Goblin', 1, 1, { monster: true });
  const b5 = was(pet5);
  pet5.x -= 2 * g;
  is(leftMelee(b5, [pet5, g5], opts).length, 1, 'a minion is on the party side, so an enemy may Provoke it');

  const tools = read('gaslight/scripts/tools.js');
  ok(tools.includes('if (drag.moved) sayProvokes(drag.before);'), 'a drag says it');
  ok(tools.includes('if (!state.init?.list?.length) return;'), 'only while a fight is running');

  /* Advantage is d20+4 and a d20, and the tray offers three ways to roll. */
  const dice = await import('../../scripts/check20/dice.js');
  is(dice.ADV_SHIFT, 4, 'Advantage shifts one die by 4');
  const tray = read('scripts/check20/tray.js');
  ok(tray.includes("['adv', 'dis'].includes(input.rollType) ? input.rollType : 'flat'"), 'the tray knows flat, Advantage and Disadvantage, nothing else');
}

/* ---- R7 and R3: what a rest gives each resource is written on the sheet ---- */
{
  const rec = await import('../../scripts/check20/recovery.js');
  const resrc = await import('../../scripts/check20/resources.js');
  is([rec.regained('', 1, 3), rec.regained('none', 1, 3), rec.regained('full', 1, 3), rec.regained('1', 1, 3), rec.regained('9', 1, 3), rec.regained('2', 5, 3)],
    [null, null, 3, 2, 3, 5], 'empty leaves it, full fills it, a number adds up to the maximum and never takes away');

  const fresh = () => ({
    name: 'Mara', checks: {}, conditions: [],
    res: { hp: { current: 1, max: 0, bonus: 0 }, armor: { current: 0, max: 0 }, mana: { current: 0, max: 0 },
      classRes: { current: 0, max: 3, label: 'Merchant Tokens' }, custom: [] },
  });

  const plain = fresh();
  const out = rec.longRest(plain);
  is(plain.res.classRes.current, 3, 'with nothing written, a Long Rest fills the class resource as before');
  ok(out.gains.includes('Merchant Tokens full'), 'and says so');

  const merchant = fresh();
  rec.recoveryOf(merchant).lrResource = '1';
  const got = rec.longRest(merchant);
  is(merchant.res.classRes.current, 1, 'a Merchant regains 1 token on a Long Rest, not all three (R3)');
  ok(got.gains.includes('1 Merchant Tokens') && !got.gains.includes('Merchant Tokens full'), 'and the chat line says 1');

  const ch = fresh();
  const rage = resrc.addCustomResource(ch, 'Rage', 4), ki = resrc.addCustomResource(ch, 'Ki', 5), luck = resrc.addCustomResource(ch, 'Charges', 2);
  rage.current = 0; ki.current = 0; luck.current = 0;
  resrc.editCustomResource(ch, rage.id, { po: '1', lr: 'full' });
  resrc.editCustomResource(ch, ki.id, { lr: '2' });
  const po = rec.pressOn(ch, { roll: () => 0 });
  is([rage.current, ki.current, luck.current], [1, 0, 0], 'Press On gives a resource what its row says, and nothing to the others');
  ok(po.gains.includes('1 Rage'), 'and lists it');
  const lr = rec.longRest(ch);
  is([rage.current, ki.current, luck.current], [4, 2, 0], 'Long Rest: full, a number, and left alone');
  ok(lr.gains.includes('Rage full') && lr.gains.includes('2 Ki'), 'each named in the chat line');

  const play = read('scripts/check20/sheet/sections/play.js');
  ok(play.includes('data-rec="lrResource"') && play.includes('data-cres-po') && play.includes('data-cres-lr'), 'the Play section has a place to write all three');
  const merchantText = JSON.parse(read('data/classes.json')).classes.find(c => c.name === 'Merchant').features[0].description;
  ok(/3 Merchant Tokens/.test(merchantText) && /Regain 1 on a long rest/i.test(merchantText), 'the Merchant text still says 3 tokens, 1 back on a long rest');
}

/* ---- R9: sight stops at the low-light distance, and its outer half is dim ---- */
{
  const sight = await import('../scripts/sight.js');
  const { lowLight } = await import('../../scripts/check20/character.js');
  is(lowLight({ checks: {} }), 30, 'low light is 30 ft with no Observation');
  const light = { cells: {}, walls: {}, doors: {} };
  const viewers = [{ cx: 0, cy: 0, r: sight.feetToCells(30) }];   // 6 cells
  const vis = sight.visibleCells(light, viewers, [], 6);
  ok(vis.has('6,0') && !vis.has('7,0'), 'a token sees 30 ft and no further');
  const clear = sight.clearCells(light, vis, viewers, [], 6);
  ok(clear.has('3,0') && !clear.has('4,0'), 'the nearer half is clear, the outer half is dim');
  ok([...clear].every(k => vis.has(k)), 'nothing is clear that is not seen');
  const lamps = [{ cx: 6, cy: 0 }];
  const vis2 = sight.visibleCells(light, viewers, lamps, 2);
  const clear2 = sight.clearCells(light, vis2, viewers, lamps, 2);
  ok(clear2.has('6,0') && clear2.has('5,0') && !clear2.has('4,1'), 'a lamp makes what it lights clear, and only that');
  ok(vis2.has('8,0') && clear2.has('8,0'), 'and a lit cell past the edge of sight is seen clearly');
  const lighting = read('gaslight/scripts/lighting.js');
  ok(lighting.includes('feetToCells(sightFeet(s), per)') && lighting.includes('return ch ? lowLight(ch) : BASE_SIGHT_FT;'), 'the table feeds each token its own low-light distance');
  ok(read('gaslight/scripts/render.js').includes('P.fogAlphaDim ?? .35'), 'and the darkness draws the dim cells part cut');
}

/* ---- R10: players see the party's health, and an enemy's only when ticked ---- */
{
  const th = await import('../../scripts/check20/tokenhealth.js');
  const { shareableItems } = await import('../scripts/tokennote.js');
  const tok = (id, more) => ({ id, kind: 'token', layerId: 'g', name: id, hpMax: 9, taken: 4, armor: 2, conditions: ['Prone'], ...more });
  const foe = tok('foe', { monster: 'Brute', note: 'secret' });
  const shownFoe = tok('boss', { monster: 'Boss', showHealth: true });
  const ally = tok('ally', { charId: 'c2' });
  const claimed = tok('mine', { playerUid: 'u1', charId: 'c1' });
  const pet = tok('pet', { minionOf: 'm1' });

  is([foe, shownFoe, ally, claimed, pet].map(th.healthToPlayers), [false, true, true, true, true],
    'health goes to players for the party, its minions and a ticked token; not for an enemy');
  ok(th.healthReadable(foe, false) && !th.healthReadable(foe, true), 'the Narrator always reads it; a player by the rule');

  const out = shareableItems([foe, shownFoe, ally, claimed, pet], [{ id: 'g', visible: true }], null);
  const sent = id => out.find(i => i.id === id);
  ok(!('hpMax' in sent('foe')) && !('taken' in sent('foe')) && !('armor' in sent('foe')), 'an enemy goes to players without its wounds, damage or armor');
  ok(!('note' in sent('foe')), 'and still without its note');
  is(sent('foe').conditions, ['Prone'], 'its conditions go: every token shows those');
  is(sent('foe').monster, 'Brute', 'and it is still known to be a foe');
  is([sent('boss').hpMax, sent('boss').taken], [9, 4], 'a ticked enemy goes whole');
  is([sent('ally').taken, sent('mine').taken, sent('pet').taken], [4, 4, 4], 'the party and its minions go whole');
  is([foe.hpMax, foe.taken, foe.armor, foe.note], [9, 4, 2, 'secret'], 'and the Narrator\'s own copy is untouched');

  const render = read('gaslight/scripts/render.js');
  ok(render.includes('if (ringMax > 0 && healthSeen)') && render.includes('const armour = healthSeen ? armourOf(it) : 0;'), 'the ring and the armor badge ask the rule, so Player view previews it');
  ok(read('gaslight/scripts/tokenedit.js').includes('data-te="showHealth"'), 'token settings has the box');
}

/* ---- R11: a hidden box on each journal entry that only the Narrator sees ---- */
{
  const { entryPayload } = await import('../scripts/journalshare.js');
  const entry = { id: 'j1', title: 'The Inn', body: 'A warm room.', secret: 'The innkeeper is the cultist.', notes: [], visibility: 'party' };
  const sent = entryPayload(entry, 0, 'narrator-uid');
  ok(!('secret' in sent) && !JSON.stringify(sent).includes('cultist'), 'the hidden box never goes to the room, even on a shared entry');
  is(sent.body, 'A warm room.', 'the body still does');
  const journal = read('gaslight/scripts/journal.js');
  ok(journal.includes('${narratorOnly ? `') && journal.includes('data-f="secret"'), 'the box is drawn for the Narrator only');
  ok(/const narratorOnly = [^;]*!asPlayer\(\)/.test(journal), 'and not in Player view');
}

/* ---- R12: the screen holds the last 300 messages; the rest go to the full log ---- */
{
  const log = await import('../../scripts/check20/chatlog.js');
  ok(log.CHAT_SHOW >= 200 && log.CHAT_SHOW <= 400 && log.CHAT_MAX <= 400, 'a screen shows between 200 and 400 messages');
  const chat = Array.from({ length: 400 }, (_, i) => ({ type: 'sys', text: 'm' + i }));
  is(log.trimChat(chat).length, 0, 'at the ceiling nothing moves');
  chat.push({ type: 'sys', text: 'm400' });
  const gone = log.trimChat(chat);
  is([gone.length, chat.length, gone[0].text, gone.at(-1).text, chat[0].text, chat.at(-1).text],
    [101, 300, 'm0', 'm100', 'm101', 'm400'], 'past it, the oldest move out in order and the last 300 stay');
  ok(log.chatLogText([...gone, ...chat]).includes('m0') && log.chatLogText([...gone, ...chat]).includes('m400'), 'the full log is the two put back together');
  const chatJs = read('gaslight/scripts/chat.js');
  ok(chatJs.includes('archiveLines(session.room, gone);') && chatJs.includes('trimLog();'), 'the table moves them to the archive as messages arrive');
  ok(read('gaslight/scripts/settings.js').includes('data-chatlog'), 'Settings has the download');
  const { tableKey } = await import('../scripts/chatarchive.js');
  is([tableKey('ABCD'), tableKey(''), tableKey(null)], ['ABCD', 'local', 'local'], 'the archive is kept per room, or as local');
}

/* ---- R3: choosing Merchant sets what a Long Rest gives back ---- */
{
  const id = await import('../../scripts/check20/identity.js');
  const ch = { progression: {} };
  id.chooseClass(ch, 'merchant');
  is(ch.recovery.lrResource, '1', 'a new Merchant regains 1 token on a Long Rest');
  id.chooseClass(ch, 'tank');
  is(ch.recovery.lrResource, '', 'leaving Merchant clears it');
  const own = { progression: {}, recovery: { lrResource: '2' } };
  id.chooseClass(own, 'merchant');
  is(own.recovery.lrResource, '2', 'what the player wrote is never overwritten');
}

/* ---- R23: a monster's two checks sum to its PL ---- */
{
  /* Skeleton and Ice Elemental broke it (PL 6, checks 6 and 6) until the user
     ruled 2026-12-01: checks 3 and 3. No exceptions now. */
  for (const file of ['data/monsterbook.json', 'data/monsterbase.json']) {
    const data = JSON.parse(read(file));
    const list = Array.isArray(data) ? data : Object.values(data).find(Array.isArray) || [];
    const bad = list.filter(m => m && typeof m.pl === 'number'
      && (m.check_physical || 0) + (m.check_mental || 0) !== m.pl).map(m => m.name);
    is(bad, [], `${file}: physical + mental = PL for every monster`);
  }
}

/* ---- Bulk: the limit is 1 + the Strength check, never below 1 (ruled 2026-11-17) ---- */
{
  const { bulkStatus } = await import('../../scripts/check20/character.js');
  const str = n => ({ checks: { str: { mod: n } } });
  is(bulkStatus(str(3)).limit, 4, 'Strength 3 carries 4');
  is(bulkStatus(str(0)).limit, 1, 'Strength 0 carries 1');
  is(bulkStatus(str(-4)).limit, 1, 'a negative Strength still carries 1');
  is(bulkStatus({}, 5).limit, 6, 'a caller passing its own Strength total gets 1 + it');
  is(bulkStatus({ ...str(2), equipment: [{ bulk: 3 }] }).over, false, 'carrying exactly the limit is not over');
  is(bulkStatus({ ...str(2), equipment: [{ bulk: 4 }] }).over, true, 'one past it is');
  is(bulkStatus({ ...str(2), equipment: [{ bulk: 7 }] }).exhausted, true, 'past twice the limit is Exhausted');
  ok(read('reference.html').includes('Bulk limit = 1 + Strength'), 'the reference page says so');
}

/* ---- Bulk: a bag adds to the limit instead of taking bulk off (ruled 2026-11-17) ---- */
{
  const { bulkStatus } = await import('../../scripts/check20/character.js');
  const items = JSON.parse(read('data/items.json'));
  const bags = ['Side Pack', 'Backpack', 'Hefty Pack', 'Demi-bag', 'Void-bag'].map(n => items.find(i => i.name === n));
  is(bags.map(b => b && b.bulk), [0, 0, 0, 0, 0], 'the five bags have no bulk of their own');
  is(bags.map(b => b && b.carry), [2, 5, 10, 20, 60], 'and add 2, 5, 10, 20 and 60 to the limit');
  const kit = bags.map(b => ({ name: b.name, bulk: b.bulk, carry: b.carry }));
  is(bulkStatus({ equipment: [kit[1]] }, 3).limit, 9, 'Strength 3 with a Backpack carries 9');
  is(bulkStatus({ equipment: [kit[1], { bulk: 7 }] }, 3).over, false, 'and 7 in it is not over');

  // One bag of each type (ruled 2026-11-28).
  is(bags.map(b => b && b.bagType), ['Side', 'Back', 'Back', 'Magic', 'Magic'], 'each bag names its type in the data');
  ok(bags.every(b => /You can only have 1 \w+ bag\./.test(b.effect)), 'and says so in its own text');
  const full = bags.map(b => ({ ...b }));
  is(bulkStatus({ equipment: [full[0], full[1]] }, 0).carry, 7, 'a Side Pack and a Backpack stack: 2 + 5');
  is(bulkStatus({ equipment: [full[1], full[1]] }, 0).carry, 5, 'two Backpacks do not: 5');
  is(bulkStatus({ equipment: [{ ...full[1], qty: 3 }] }, 0).carry, 5, 'nor three in one row');
  is(bulkStatus({ equipment: [full[1], full[2]] }, 0).carry, 10, 'a Backpack and a Hefty Pack: the bigger, 10');
  is(bulkStatus({ equipment: [full[0], full[1], full[3]] }, 0).carry, 27, 'one of each type: 2 + 5 + 20');
  is(bulkStatus({ equipment: [{ name: 'Old sack', carry: 3 }, { name: 'Old sack', carry: 3 }] }, 0).carry, 6, 'a bag with no type counts on its own');
  is(bulkStatus({ equipment: [{ name: 'Backpack', bulk: -5 }, { name: 'Backpack', carry: 5 }] }, 0).carry, 5, 'an old save\'s Backpack is still a Back bag');
  // Hefty: 2 before Pinned, 3 with a Hefty Pack.
  const axe = { name: 'Greataxe', properties: '2 hand, hefty', bulk: 0 };
  const two = bulkStatus({ equipment: [axe, axe] }, 0);
  ok(two.hefty === 2 && two.heftyLimit === 2 && !two.heftyOver, 'two Hefty items: at the limit, not Pinned');
  ok(bulkStatus({ equipment: [axe, axe, axe] }, 0).heftyOver, 'three: Pinned');
  ok(!bulkStatus({ equipment: [axe, axe, axe, full[2]] }, 0).heftyOver, 'three with a Hefty Pack: fine');
  ok(!bulkStatus({ equipment: [axe, axe, axe, { name: 'Hefty Pack', carry: 10 }] }, 0).heftyOver, 'an old save\'s Hefty Pack carries one more too');
  ok(bulkStatus({ equipment: [axe, axe, axe, full[2], full[2]] }, 0).heftyLimit === 3, 'two Hefty Packs still add only 1');
}

/* ---- Loyalty scenes (S16): the data and its one fill ---- */
{
  const { fillVars, worldLookups } = await import('../../scripts/check20/fill.js');
  const { rollScene, checksText, filledLine } = await import('../../scripts/check20/loyaltyscenes.js');
  is(fillVars('{person} at {location} {nope}', { person: () => 'Ann', location: () => 'the docks' }), 'Ann at the docks {nope}', 'known variables are filled, others stay');
  is(fillVars('{faction}', worldLookups({ affinities: ['Rogue'] })), 'Rogue', 'a faction is an affinity');
  is(fillVars('{object}', worldLookups({})), '???', 'an empty list shows as unknown');
  is(checksText(['Luck', { check: 'Strength', note: 'holding your drink' }, { any: 'physical' }]), 'Luck, Strength (holding your drink), any physical check', 'checks read as words');
  is(filledLine({ text: 'Plain', fill: '' }), 'Plain', 'no fill, the plain line');
  const data = JSON.parse(read('data/loyalty-scenes.json'));
  is(data.tiers.map(t => [t.id, t.scenes.length]), [['quick', 10], ['involved', 6], ['group', 4]], 'the three tiers of the draft');
  const group = data.tiers[2].scenes;
  ok(group.every(s => s.meet.length === 6 && s.consequences.length === 6), 'each event has two d6 tables');
  ok(group.flatMap(s => [...s.meet, ...s.consequences]).every(e => e.text && !e.text.includes('{') && typeof e.fill === 'string'), 'the printed lines hold no variables');
  const vars = new Set(['person', 'location', 'object', 'conflict', 'faction', 'gold', 'npc']);
  ok([...JSON.stringify(data).matchAll(/\{(\w+)\}/g)].every(m => vars.has(m[1])), 'every variable written is one the generator fills');
  const rolled = rollScene(data, 'group', {}, () => 0);
  is([rolled.scene.name, !!rolled.meet, !!rolled.consequence], ['Carousing', true, true], 'a group event rolls who you meet and a consequence');
  is(rollScene(data, 'none'), null, 'no such tier, no scene');
  ok(read('worldbuilding.html').includes('id="loyalty-scenes"'), 'the reference link has somewhere to land');
}

/* ---- Loyalty rules (S16, ruled 2026-11-28) ---- */
{
  const L = await import('../../scripts/check20/loyalty.js');
  const { longRest } = await import('../../scripts/check20/recovery.js');
  const { toCanonical } = await import('../../scripts/check20/shape.js');

  const ch = toCanonical({ shape: 1, npcs: [{ name: 'Ola', loyalty: 2, notes: '' }] });
  const ola = ch.npcs[0];
  ok(L.gainLoyalty(ch, ola) && ola.loyalty === 3, 'an old contact gains');
  ok(!L.gainLoyalty(ch, ola) && ola.loyalty === 3, 'only once per long rest');
  longRest(ch);
  is(ch.rests, 1, 'a long rest is counted');
  ok(L.gainLoyalty(ch, ola) && ola.loyalty === 4, 'and lets it gain again');
  is([L.loseLoyalty(ola, 1), L.loseLoyalty(ola, 20)], [3, -5], 'losses are not capped, and stop at Hostile');
  ok(!L.gainLoyalty(ch, { loyalty: 5 }), 'nothing passes Devoted');

  const rag = L.partyMember(ch, { id: 'p1', name: 'Ragnar' });
  is([rag.loyalty, ch.party.length], [0, 1], 'a party member starts at Neutral');
  ok(L.partyMember(ch, { id: 'p1', name: 'Ragnar the Red' }) === rag && rag.name === 'Ragnar the Red', 'matched by id, the name follows');
  const typed = L.partyMember(ch, { name: 'Vex' });
  ok(L.partyMember(ch, { id: 'p2', name: 'vex' }) === typed && typed.id === 'p2', 'a typed name is taken up by the room player');
  is(L.loseLoyalty(rag, 3, 'party'), 0, 'party loyalty never drops below Neutral');
  rag.loyalty = 3;
  ok(!L.spendLoyalty(rag, 4) && !L.spendLoyalty(rag, 0) && rag.loyalty === 3, 'no spending more than is held');
  ok(L.spendLoyalty(rag, 2) && rag.loyalty === 1, 'spending lowers the one number');
  ok(!L.spendLoyalty({ loyalty: -2 }, 1), 'nothing to spend below 0');
  is([L.rallyLoyalty(rag), rag.loyalty, L.rallyLoyalty(rag)], [1, 0, null], 'Rally costs 1');

  longRest(Object.assign(ch, { recovery: {} }));
  const quick = L.sceneResult(ch, rag, { total: 15, tier: 'quick' });
  is([quick.degrees, quick.change, quick.inSync], [1, 1, false], 'a success gains 1');
  const deep = L.sceneResult(ch, rag, { total: 20, tier: 'involved' });
  is([deep.degrees, deep.change, deep.inSync], [2, 0, true], 'a second scene gains nothing this rest, but 20+ is In Sync');
  is([L.rallyLoyalty(rag), rag.loyalty], [0, 1], 'In Sync: the next Rally is free');
  is(L.sceneResult(ch, rag, { total: 14 }).change, 0, 'a failure changes nothing');
  is(L.sceneResult(ch, rag, { total: 9, tier: 'involved', clearing: true }).change, -1, 'Clearing the Air loses 1 on a failure');
  is(L.sceneResult(ch, rag, { total: 9, tier: 'involved', clearing: true }).change, 0, 'and a party member stops at 0');
  L.addNpc(ch, 'Iron Spiders', 1, '', 'faction');
  is(ch.npcs.map(n => n.kind || 'npc'), ['npc', 'faction'], 'a faction is a contact');

  const room = { uid: 'me', peers: [{ uid: 'p1', name: 'Ragnar the Red' }, { uid: 'p9', name: 'Moss' }] };
  is(L.partyRows(ch, room).map(r => [r.name, r.index, r.here]), [['Ragnar the Red', 0, true], ['vex', 1, false], ['Moss', -1, true]],
    'party rows: the sheet\'s own, then the room\'s others');
  is(ch.party.length, 2, 'showing a row writes nothing');
  is([L.shiftParty({ loyalty: 5 }, 1), L.shiftParty({ loyalty: 0 }, -1)], [5, 0], 'a party number stays 0 to 5');
  ok(L.backLine('A', 'B', 2, 1).includes('adds +2'), 'Got Your Back says what they get');

  const card = L.sceneEntry({ id: 's1', tier: 'involved', scene: 'The Goal', total: 21, names: ['Bryn', 'Moss'] });
  is([card.takes.names.length, card.text.includes('2 degrees')], [2, true], 'a success carries a take for each named player');
  is(L.sceneEntry({ id: 's2', total: 9, names: ['A', 'B'] }).takes, undefined, 'a plain failure carries none');
  ok(L.sceneEntry({ id: 's3', total: 9, clearing: true, names: ['A', 'B'] }).takes, 'Clearing the Air does either way');
  const bryn = toCanonical({ shape: 1, name: 'Bryn' });
  is(L.takeScene(bryn, card.takes, 'Moss'), null, 'nobody takes another\'s');
  is(L.takeScene(bryn, card.takes, 'Bryn', room), [{ name: 'Moss', change: 1, inSync: true }], 'mine: +1 with the other, and In Sync');
  is([bryn.party[0].id, L.takeScene(bryn, card.takes, 'bryn')], ['p9', null], 'matched to the room player, and only once');
  const { paperModel, paperGroups } = await import('../../scripts/check20/sheet/paper.js');
  if (paperModel) {
    const page = paperGroups(paperModel(toCanonical({ shape: 1, party: [{ name: 'Ragnar', loyalty: 3 }], npcs: [{ name: 'Spiders', loyalty: 2, kind: 'faction' }] }), {})).find(g => g.id === 'npcs').html;
    ok(page.includes('Ragnar') && page.includes('Spiders') && page.includes('Faction') && page.includes('Friendly (+2)'), 'the paper sheet prints the party grid and the contacts with their bands');
  }
  is(L.loyaltyGrid([{ name: 'A' }, { name: 'B', party: [{ name: 'A', loyalty: 2 }] }]).map(r => [r.who, r.party.length]), [['B', 1]], 'the grid lists those with loyalty written');
}

/* ---- Items with no slot, shield actions, origins in Identity (user's notes of 2026-12-05) ----
   A `noSlot` item (or one that says "attached", the glossary's property) is
   equipped like any other but takes no hand and no slot. A shield gives the
   actions the glossary words for a shield. Identity shows each origin as the
   sheet's tag. */
{
  const inv = await import('../../scripts/check20/inventory.js');
  const sec = await import('../../scripts/check20/sheet/sections/inventory.js');
  const feat = await import('../../scripts/check20/sheet/sections/features.js');
  const sword = (n = 'Sword') => ({ name: n, category: 'melee', damage: '1d6', check: 'Strength', properties: '1 Hand' });
  const knuckles = { name: 'Iron Knuckles', category: 'melee', damage: '1d4', check: 'Strength', properties: '2 Hand, Light', noSlot: true };

  is([inv.noSlotOf(knuckles), inv.noSlotOf(sword()), inv.noSlotOf({ ...sword(), properties: '1 hand, light, attached' }), inv.noSlotOf(null)],
    [true, false, true, false], 'noSlot is the field, or the old word "attached"');
  is([inv.handsOf(knuckles), inv.handsOf({ ...sword(), properties: '2 hand, light, attached' }), inv.handsOf(sword())],
    [0, 0, 1], 'a no-slot weapon takes no hand, whatever its properties say');

  const ch = { equipment: [sword('A'), sword('B')] };
  inv.autoEquip(ch);
  const [a, b] = ch.equipment;
  is([a.equipped, b.equipped, inv.handsUsed(ch)], [true, true, 2], 'two swords fill both hands');
  const k = inv.addToPack(ch, knuckles, 1);
  const r = inv.equip(ch, k);
  is([r.ok, r.displaced.length, k.equipped, a.equipped, b.equipped, inv.handsUsed(ch)], [true, 0, true, true, true, 2],
    'equipping a no-slot weapon sends nothing back and takes no hand');
  ok(inv.equippedWeapons(ch).includes(k) && inv.activeGear(ch).includes(k), 'it counts as in hand and as active gear');
  const c = inv.addToPack(ch, sword('C'), 1);
  const r2 = inv.equip(ch, c);
  is([r2.displaced.map(d => d.name), k.equipped], [['A'], true], 'a third sword displaces a sword, never the no-slot item');
  const mail = { name: 'Plate', category: 'armor', armor: 5 };
  const rings = { name: 'Ward Ring', category: 'armor', armor: 1, noSlot: true };
  const ch2 = { equipment: [] };
  const m = inv.addToPack(ch2, mail, 1), g = inv.addToPack(ch2, rings, 1);
  inv.equip(ch2, m); inv.equip(ch2, g);
  is([m.equipped, g.equipped], [true, true], 'a no-slot armor piece shares the Armor slot');
  const fresh = { equipment: [{ ...mail }, { ...rings }, { ...knuckles }] };
  inv.autoEquip(fresh);
  is(fresh.equipment.map(x => x.equipped), [true, true, true], 'an old save equips no-slot items alongside');

  const flagged = { name: 'X' };
  sec.applyFlag(flagged, 'noSlot', true);
  is(flagged.noSlot, true, 'the editor box sets noSlot');
  sec.applyFlag(flagged, 'noSlot', false);
  ok(!('noSlot' in flagged), 'and clears it rather than storing false');
  ok(read('scripts/check20/sheet/sections/inventory.js').includes('data-gflag="noSlot"'), 'the item editor has a No slot box');
  const weapons = JSON.parse(read('data/weapons.json'));
  const set = weapons.filter(w => w.noSlot).map(w => w.name).sort();
  is(set, ['Iron Knuckles', 'Iron Knuckles (Pair)', 'Knuckle Dusters', 'Pirate Hook', 'Thundeknuckles'], 'the catalogue flags Iron Knuckles and the "attached" weapons');
  ok(weapons.filter(w => /\battached\b/i.test(w.properties || '')).every(w => w.noSlot), 'every "attached" weapon is flagged');

  const glossary = JSON.parse(read('data/glossary.json'));
  const shield = { name: 'Standard Shield', category: 'shield', armor: 7, equipped: true };
  const acts = sec.shieldActions(shield, glossary);
  is(acts.map(x => x.term), ['Block'], 'an equipped shield offers the glossary\'s shield action, Block');
  ok(acts[0].definition.includes('Off-Action'), 'with its rule as written');
  is(sec.shieldActions({ ...shield, equipped: false }, glossary), [], 'a packed shield offers none');
  is(sec.shieldActions({ ...shield, armor: 0 }, glossary), [], 'a shield with no Armor offers none');
  is(sec.shieldActions({ name: 'Sword', category: 'melee', equipped: true }, glossary), [], 'a sword offers none');
  is(sec.shieldActions(shield, null), [], 'no glossary, no actions');
  const note = sec.shieldActionEntry({ name: 'Vex' }, shield, acts[0]);
  is([note.label, note.tags, note.text === acts[0].definition], ['Block', ['Off-Action', 'Standard Shield'], true], 'using it posts the rule to the table');

  is([feat.originTagsOf('Pure'), feat.originTagsOf(''), feat.originTagsOf(undefined)], ['', '', ''], 'Pure and no origin show no tag');
  ok(feat.originTagsOf('Tech').includes('>Tech<') && feat.originTagsOf('Tech').includes('origintag'), 'an origin shows as the sheet\'s tag');
  is((feat.originTagsOf('nature, death').match(/origintag/g) || []).length, 2, 'two origins written "a, b" show two tags');
  ok(read('scripts/check20/sheet/sections/features.js').includes('${originTagsOf(origin)}'), 'the Identity rows draw it');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
