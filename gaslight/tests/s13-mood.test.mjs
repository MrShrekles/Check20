/* One-sheet stage S13: table mood.

   The model (scripts/check20/mood.js: presets, custom pairs, the scene over
   the table, the variables with text clamped for both themes, the viewer's
   off switch, wearing it on an element), the table's side (gaslight/scripts/
   mood.js: the Narrator's table and scene moods, a player wearing the
   room's, a scene keeping its mood through a save), and the wiring: the Map
   window, the room document, Settings on both apps. Screens are on the
   check-by-hand list in docs/notes/one-sheet-s13.md. */

import * as mood from '../../scripts/check20/mood.js';
import { contrast, THEME_SURFACE } from '../../scripts/check20/accent.js';
import { state, migrateScene, makeScene, SETTING_DEFAULTS } from '../scripts/state.js';
import * as tableMood from '../scripts/mood.js';
import { readFileSync } from 'node:fs';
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
const ok = (cond, what) => is(!!cond, true, what);

/* ---- the model ---- */
{
  ok(mood.MOODS.length >= 6 && mood.MOODS.some(m => m.key === 'forest') && mood.MOODS.some(m => m.key === 'flame') && mood.MOODS.some(m => m.key === 'ice'),
    'presets include a spooky forest, a flame prison and an ice castle');
  const flame = mood.MOODS.find(m => m.key === 'flame');
  is(mood.normaliseMood({ key: 'flame', a1: '#000000' }), { key: 'flame', a1: flame.a1, a2: flame.a2 }, "a preset wears its own colours, whatever was stored");
  is(mood.normaliseMood({ key: 'custom', a1: '#AABBCC', a2: '#112233' }), { key: 'custom', a1: '#aabbcc', a2: '#112233' }, 'a custom pair');
  is([mood.normaliseMood({ key: 'custom', a1: '#aabbcc' }), mood.normaliseMood({ key: 'nope' }), mood.normaliseMood(null), mood.normaliseMood('flame')],
    [null, null, null, null], 'anything else is none');
  is([mood.moodName({ key: 'ice' }), mood.moodName({ key: 'custom', a1: '#111111', a2: '#222222' }), mood.moodName(null)], ['Ice castle', 'Custom', 'None'], 'names');
  is(mood.moodOnArrive({ key: 'ice' }, { key: 'flame' })?.key, 'ice', "arriving at a scene with its own mood: it becomes the table's");
  is(mood.moodOnArrive(null, { key: 'flame' })?.key, 'flame', 'a scene with none leaves the table mood as it is');
  is(mood.moodOnArrive({ key: 'bad' }, null), null, 'else none');
  ok(mood.sameMood({ key: 'ice', a1: '#000000' }, { key: 'ice' }) && !mood.sameMood({ key: 'ice' }, null), 'sameness by what is worn');

  const v = mood.moodVars({ key: 'crypt' });
  for (const k of ['--mood-a1', '--mood-a2', '--mood-a1-dim', '--mood-a2-text-dark', '--mood-a2-text-light', '--mood-veil']) ok(k in v, `sets ${k}`);
  ok(/^rgba\(\d+,\d+,\d+,0\.28\)$/.test(v['--mood-veil']), 'the veil is the frame colour, faint');
  for (const m of mood.MOODS) {
    const w = mood.moodVars(m);
    ok(contrast(w['--mood-a2-text-dark'], THEME_SURFACE.dark) >= 4.5 && contrast(w['--mood-a2-text-light'], THEME_SURFACE.light) >= 4.5,
      `${m.name}: its words read in both themes (the accent.js clamp)`);
  }
  is(mood.moodVars(null), null, 'no mood, no variables');

  const props = new Map();
  const root = {
    style: { setProperty: (k, x) => props.set(k, x), removeProperty: k => props.delete(k) },
    classList: { on: new Set(), toggle(c, b) { if (b) this.on.add(c); else this.on.delete(c); } },
    attrs: {}, setAttribute(k, x) { this.attrs[k] = x; }, removeAttribute(k) { delete this.attrs[k]; },
  };
  ok(mood.applyMoodVars(root, { key: 'sea' }, false) && root.classList.on.has('c20-mood') && root.attrs['data-mood'] === 'sea' && props.has('--mood-a1'), 'worn: variables, class and name');
  is([mood.applyMoodVars(root, { key: 'sea' }, true), root.classList.on.has('c20-mood'), props.size, root.attrs['data-mood']], [null, false, 0, undefined], 'switched off by this viewer: nothing worn');
  mood.applyMoodVars(root, { key: 'sea' }, false);
  mood.applyMoodVars(root, null, false);
  is([root.classList.on.has('c20-mood'), props.size], [false, 0], 'no mood: everything taken off');
  is(mood.moodOff(), false, 'no storage (Node): on');
  const store = {};
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, x) => { store[k] = String(x); }, removeItem: k => { delete store[k]; } };
  mood.setMoodOff(true);
  is([mood.moodOff(), store[mood.MOOD_OFF_KEY]], [true, '1'], 'the off switch is kept per device');
  mood.setMoodOff(false);
  is(mood.moodOff(), false, 'and switched back on');
  delete globalThis.localStorage;
}

/* ---- the table ---- */
{
  is(SETTING_DEFAULTS.mood, null, 'a table starts with no mood');
  const a = makeScene('Wood'); a.id = 'a';
  const b = makeScene('Pyre'); b.id = 'b';
  state.scenes = [a, b];
  state.sceneId = 'a';
  state.settings = { ...SETTING_DEFAULTS };
  is(tableMood.currentMood(), null, 'nothing set: none');
  tableMood.setMood({ key: 'forest' });
  is([a.mood?.key, tableMood.currentMood()?.key], ['forest', 'forest'], 'setting the mood while on a scene saves it to that scene');
  state.sceneId = 'b';
  tableMood.arriveMood();
  is([b.mood, tableMood.currentMood()?.key], [undefined, 'forest'], 'a scene with no mood leaves the table mood as it is');
  tableMood.setMood({ key: 'flame' });
  is([b.mood?.key, a.mood?.key, tableMood.currentMood()?.key], ['flame', 'forest', 'flame'], "the other scene keeps its own");
  state.sceneId = 'a';
  tableMood.arriveMood();
  is(tableMood.currentMood()?.key, 'forest', "switching to a scene with its own mood applies it for the table");
  state.sceneId = 'b';
  tableMood.arriveMood();
  is(tableMood.currentMood()?.key, 'flame', 'and back');
  tableMood.clearSceneMood();
  is(['mood' in b, tableMood.currentMood()?.key], [false, 'flame'], "clearing a scene's own: back to the table default, the mood as it is");
  state.sceneId = 'a';
  tableMood.arriveMood();
  state.sceneId = 'b';
  tableMood.arriveMood();
  is(tableMood.currentMood()?.key, 'forest', 'a scene with none now leaves what it came from');
  tableMood.setMood(null);
  is([tableMood.currentMood(), 'mood' in b], [null, false], 'none sets no mood and the scene keeps none');

  const saved = { ...makeScene('Ice'), id: 'c', mood: { key: 'ice' } };
  const back = migrateScene(JSON.parse(JSON.stringify(saved)), 'x');
  is(back.mood, { key: 'ice' }, 'a scene keeps its mood through a save and a load');
  is('mood' in migrateScene(JSON.parse(JSON.stringify({ ...makeScene('Plain'), id: 'd' })), 'x'), false, 'and one without has none');
}

/* ---- wiring ---- */
{
  const mp = read('gaslight/scripts/mappanel.js');
  ok(mp.includes('${moodBlock(sc)}') && mp.includes('data-mp="moodclear"') && mp.includes('data-mp-moodc'), 'the Map window: presets, custom colours, table default for this scene');
  ok(mp.includes('publishSoon()'), 'and tells the room');
  const sync = read('gaslight/scripts/sync.js');
  ok(sync.includes('roomFields.mood = currentMood() || null;'), "the Narrator's table publishes the mood on the room document");
  ok(sync.includes('takeRoomMood(snap.data()?.mood)'), "a player's table wears the room's");
  ok(read('gaslight/scripts/scenes.js').includes('refreshMood();') && read('gaslight/scripts/scenes.js').includes('arriveMood();') && read('gaslight/scripts/main.js').includes('refreshMood();'), 'worn on load, and applied from the scene on every scene switch');
  ok(read('gaslight/scripts/settings.js').includes('data-moodon'), 'the table: Settings switches it off for this viewer');
  ok(read('gaslight/table.html').includes('styles/mood.css'), 'the table links the styles');

  const as = read('scripts/active-sheet.js');
  ok(as.includes('wearRoomMood(data.mood);') && as.includes('C20().applyMoodVars?.(document.documentElement, _roomMood)'), 'the Companion wears the room document’s mood');
  ok(as.includes("getElementById('mood-on-toggle')") && read('companion/active-sheet.html').includes('id="mood-on-toggle"'), 'and has its own switch in Settings');
  ok(read('companion/active-sheet.html').includes('styles/mood.css'), 'and links the styles');
  ok(read('scripts/check20/bridge.js').includes('...mood }'), 'through the bridge');
  const sw = read('companion/service-worker.js');
  ok(sw.includes("'../styles/mood.css'") && sw.includes("'../scripts/check20/mood.js'") && !sw.includes("'arc20-v67'"), 'precached, cache moved on');

  const css = read('styles/mood.css');
  ok(css.includes('pointer-events: none') && css.includes('transparent 58%'), 'the veil never catches a click and leaves the middle clear');
  ok(!/c20-card|char-a|accent/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'it does not touch roll cards or character colours');
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
for (const f of fails) console.log('  FAIL  ' + f + '\n');
process.exit(fail ? 1 : 0);
