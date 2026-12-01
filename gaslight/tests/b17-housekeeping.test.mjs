/* B17, Housekeeping: the small code changes of the batch.
 *
 *   node tests/b17-housekeeping.test.mjs
 *
 * Loyalty is written once in scripts/check20/loyalty.js; the paper sheet's
 * "Friendly (+2)" line now comes from there (loyaltyText) rather than being
 * spelled out in sheetview.js. The Narrator page's damage-table roll posts the
 * shared 'table' card (rulesref.js tableRoll) instead of one 'dmg-table' card
 * per roll; the old type still draws, for messages already in a room's chat.
 * The README split (G6.3) is checked for its links and the hotkey tool's
 * target. Notes in docs/notes/B17-housekeeping.md.
 */

import * as loy from '../../scripts/check20/loyalty.js';
import { tableRoll } from '../../scripts/check20/rulesref.js';
import { cardModel, renderCard } from '../../scripts/check20/cards.js';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = p => { try { return readFileSync(join(here, '..', '..', p), 'utf8'); } catch { return ''; } };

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

/* ---- loyalty: one scale, one line ---- */
{
  is(loy.loyaltyText(2), 'Friendly (+2)', 'a number as words');
  is(loy.loyaltyText(0), 'Neutral (0)', 'the middle has no sign');
  is(loy.loyaltyText(-3), 'Suspicious (-3)', 'a negative keeps its sign');
  is(loy.loyaltyText(99), 'Devoted (+5)', 'clamped at the top');
  is(loy.loyaltyText('Ally'), 'Loyal (+3)', 'an old stored name reads as its number');
  is(loy.loyaltyText(undefined), 'Neutral (0)', 'nothing at all is Neutral');
  for (let n = -5; n <= 5; n++) {
    is(loy.loyaltyText(n), `${loy.loyaltyLabel(n)} (${loy.loyaltySigned(n)})`, `loyaltyText(${n}) is the label and the signed number`);
  }

  const sv = read('scripts/check20/sheetview.js');
  ok(sv.includes('loyaltyText(n.loyalty)'), 'the paper sheet uses the shared line');
  ok(!/loyaltyVal\(n\.loyalty\) > 0 \? '\+'/.test(sv), 'and no longer spells out the sign itself');

  /* The bands' names are written in loyalty.js and nowhere else in code. The
     Narrator page's NPC generator has its own attitude table ("Conflicted",
     "Opportunistic"), which is a different list on purpose. */
  for (const f of ['scripts/active-sheet.js', 'gaslight/scripts/party.js', 'gaslight/scripts/npcs.js',
    'gaslight/scripts/partypanel.js', 'scripts/check20/sheet/sections/bio.js', 'scripts/check20/sheet/sections/loyalty.js', 'scripts/check20/sheetview.js']) {
    ok(!/['"]Suspicious['"]/.test(read(f)), `${f} does not write a band name of its own`);
  }
}

/* ---- the Narrator page's damage-table roll ---- */
{
  const types = {
    Fire: { icon: '🔥', entries: ['Burning', 'Scorched', 'Smoke', 'Blinded', 'Melted', 'Ignite'] },
  };
  let i = 0;
  const rand = () => [0.0, 0.5, 0.99][i++ % 3];
  const msg = tableRoll(types, 'Fire', { times: 3, charName: 'Narrator', effectOf: r => (r === 'Burning' ? 'Take 1 damage a turn.' : ''), rand });
  is(msg.type, 'table', 'one shared table card');
  is(msg.charName, 'Narrator', 'said by the Narrator');
  is(msg.results.map(r => r.roll), [1, 4, 6], 'every roll on the one card');
  is(msg.results[0].effect, 'Take 1 damage a turn.', 'with the condition effect');
  is(tableRoll(types, 'Nope', { charName: 'Narrator' }), null, 'no such table posts nothing');

  const html = renderCard(cardModel({ ...msg, time: '2:00' }));
  ok(html.includes('Fire table') && html.includes('Burning') && html.includes('Ignite'), 'the card draws every roll');

  const old = renderCard(cardModel({ type: 'dmg-table', damageType: 'Fire', roll: 3, result: 'Smoke', time: '2:00' }));
  ok(old.includes('Fire Table') && old.includes('Smoke'), 'an old dmg-table message in the chat still draws');

  const nar = read('scripts/narrator.js');
  const fn = nar.slice(nar.indexOf('function rollNarDamageTable'), nar.indexOf('function rollNarDamageTable') + 600);
  ok(fn.includes('window.Check20?.tableRoll?.('), 'the Narrator page rolls through the shared rule');
  ok(!nar.includes("type: 'dmg-table'"), 'and no longer posts the old type');
}

/* ---- the README split (G6.3) ---- */
{
  const readme = read('gaslight/README.md');
  ok(readme.split('\n').length < 400, 'the README is an index now, not 5,200 lines');
  const docs = [...readme.matchAll(/\]\(docs\/([a-z-]+\.md)\)/g)].map(m => m[1]);
  ok(docs.length >= 10, 'it links the subsystem files');
  for (const d of new Set(docs)) ok(existsSync(join(here, '..', 'docs', d)), `docs/${d} exists`);
  for (const d of new Set(docs)) {
    const t = read('gaslight/docs/' + d);
    ok(!t.includes('](ROADMAP.md)') && !t.includes('](docs/notes/'), `docs/${d} has no link still relative to the README`);
  }
  ok(!read('gaslight/docs/testing.md').includes("Style's dead end"), 'the fixed Style dead end is off the Known to be missing list');
  const iface = read('gaslight/docs/interface.md');
  ok(iface.includes('<!-- keys:start -->') && iface.includes('<!-- keys:end -->'), 'the hotkey markers moved with Hotkeys');
  ok(read('gaslight/tools/keys.mjs').includes("const path = 'docs/interface.md'"), 'and npm run keys writes there');
}

/* ---- dead CSS, swept after batch 9 ----
   Each name had no rule-maker left: no .js or .html file names it, and none
   is built from a prefix (`equip-cat-${...}`, `loy-${...}` and the like were
   kept). A name coming back here means its markup came back too. */
{
  const swept = {
    'companion/styles/active-sheet.css': ['feat-roll-modal', 'weapon-modal', 'sp-overlay', 'dice-card-total', 'chat-dmg-table-row',
      'checks-group', 'check-row', 'item-detail-', 'spell-mn-', 'spell-card-row', 'step-card', 'cond-dur', 'npc-entry', 'npc-add-form'],
    'companion/styles/narrator.css': ['scard-author', 'scard-total', 'jrow-header', 'jrow-det-row', 'enc-peek-', 'gen-mon-section-head', 'nar-roll-num', 'nar-roll-sub', 'nar-settings-panel', 'gen-drawer'],
    'gaslight/styles/sheet.css': ['gainmodal', 'unlocktitle'],
    'gaslight/styles/sidebar.css': ['modalback', 'msgtext', 'pform', 'pstatlists', 'rcbtn'],
    'gaslight/styles/stage.css': ['bdhint', 'bdsize'],
    'gaslight/styles/scenes.css': ['scmapname', 'scmapwhere'],
    'gaslight/styles/topbar.css': ['rbsignin'],
  };
  for (const [f, names] of Object.entries(swept)) {
    const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    ok(css.length > 0, `${f} read`);
    for (const n of names) {
      const rx = new RegExp(`\\.${n.replace(/-/g, '\\-')}${n.endsWith('-') ? '' : '(?![\\w-])'}`);
      ok(!rx.test(css), `${f} has no .${n} rule left`);
    }
  }
  const as = read('companion/styles/active-sheet.css');
  ok(as.includes(':is(.c20-die, .c20-val, .c20-pip) { animation: none; }'), 'the live half of the top-card selector stays');
  ok(as.includes('.frm-btn-row') && as.includes('.equip-cat-badge'), 'classes the roll tray and the party pile still use stay');
}

/* ---- report ---- */

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
