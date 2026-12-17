/* charsheet.html: pick a character, draw the paper sheet.

   The sheet itself is scripts/check20/sheet/paper.js. This file only finds
   characters, loads the data files the sheet reads, and wires the picker.

   Where characters come from (all on this device; the page is on the same
   origin as the Companion and the table):
     arc-active-sheet     the character open in the Companion right now
     arc-saves            the Companion's list of saved slots, each in
                          arc-save-<id>
     arc-print-handoff    a character an app handed over with "Print sheet"
                          (the table does this; it keeps no save in
                          localStorage)
     check20Character     the old paper sheet's own autosave, if this browser
                          ever had one
   A character that is only in the cloud shows here once an app has opened it,
   because the app writes it to one of the above.

   URL: ?from=active | handoff | blank, or ?save=<id>. */

import { toCanonical, shapeOf } from './check20/shape.js';
import { fromOldSheet, isOldSheet } from './check20/sheet/oldsheet.js';
import { paperHtml, defaultOff, refIds } from './check20/sheet/paper.js';

const $ = id => document.getElementById(id);
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const parse = raw => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };
const getJson = async f => {
  try { const r = await fetch(`data/${f}`); return r.ok ? await r.json() : null; } catch { return null; }
};

/* `off` starts as the paper's own defaults the first time the groups are
   known (S6b B7: Spells, Progression, Loyalty & NPCs). References are one
   box, `withRefs`, off by default. */
const state = { data: {}, refs: {}, source: null, ch: null, blank: true, old: false, off: null, withRefs: false };

/* ---- data the sheet reads ---- */

async function loadData() {
  const [classes, classNew, species, spells, conditions, damage, glossary] = await Promise.all(
    ['classes.json', 'class-new.json', 'species.json', 'spells.json', 'conditions.json', 'damage.json', 'glossary.json'].map(getJson));
  state.data = {
    classes: classes?.classes || [], classOpt: classNew?.classes || {}, species: species?.species || [],
    spells: Array.isArray(spells) ? spells : [], conditions: Array.isArray(conditions) ? conditions : [],
  };
  // The Companion's action list lives in chat-cards.js as REF_ACTIONS; the glossary stands in without it.
  let actions = null;
  try { actions = typeof REF_ACTIONS !== 'undefined' ? REF_ACTIONS : null; } catch { actions = null; }
  state.refs = { conditions: state.data.conditions, damage: damage || {}, actions, glossary: Array.isArray(glossary) ? glossary : [] };
}

/* A phone save needs the class data to turn its step numbers into the shape's keys. */
const shapeData = () => ({
  stepsOf: (name, kind) => {
    for (const list of Object.values(state.data.classOpt || {})) {
      for (const e of Array.isArray(list) ? list : []) if (e?.name === name) return e?.[kind]?.steps || null;
    }
    return null;
  },
  classFeatures: key => state.data.classes?.find(c => String(c.name).toLowerCase() === key)?.features || null,
});

/** Any save the apps or the old sheet kept, as a character; null if it is neither. */
function toChar(obj) {
  if (isOldSheet(obj)) return { ch: fromOldSheet(obj), old: true };
  if (shapeOf(obj)) return { ch: toCanonical(obj, shapeData()), old: false };
  return null;
}

/* ---- finding characters ---- */

function findSources() {
  const out = [];
  const add = (id, label, obj) => {
    const r = toChar(obj);
    if (r?.ch) out.push({ id, label: `${label}: ${r.ch.name || 'Unnamed'}`, ch: r.ch, old: r.old });
  };
  add('active', 'Open in the Companion', parse(read('arc-active-sheet')));
  add('handoff', 'Sent from the app', parse(read('arc-print-handoff')));
  const saves = parse(read('arc-saves'));
  for (const s of Array.isArray(saves) ? saves : []) {
    if (s?.id) add(`save:${s.id}`, 'Saved on this device', parse(read(`arc-save-${s.id}`)));
  }
  add('oldsheet', 'Old paper sheet in this browser', parse(read('check20Character')));
  return out;
}

/* ---- drawing ---- */

function render() {
  const draw = off => paperHtml(state.blank ? null : state.ch, { blank: state.blank, data: state.data, refs: state.refs, off });
  if (!state.off) state.off = new Set(defaultOff(draw([]).groups).filter(id => !id.startsWith('ref-')));
  const all = draw([]).groups;
  const r = draw([...state.off, ...(state.withRefs ? [] : refIds(all))]);
  const sheet = $('ps-sheet');
  sheet.innerHTML = r.html;
  sheet.setAttribute('style', r.style);
  sheet.classList.toggle('ps-bw', $('ps-bw').checked);
  document.title = state.blank ? 'Blank Character Sheet' : `${r.model.name || 'Character'} - Character Sheet`;
  buildPageToggles(r.groups);
  $('ps-save').hidden = !(state.old && state.ch && !state.blank);
  // Print my spell cards: the printables page reads the same source by id.
  const cards = $('ps-spellcards');
  const src = !state.blank && !state.old && state.sources.some(s => s.id === state.sourceId) ? state.sourceId : '';
  cards.hidden = !src || state.off.has('spells');
  if (src) cards.href = `print.html?set=spells&from=${encodeURIComponent(src)}`;
}

function buildPageToggles(groups) {
  const box = $('ps-pages');
  box.querySelectorAll('label').forEach(l => l.remove());
  for (const g of groups) {
    if (!g.optional || g.ref) continue;
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !state.off.has(g.id);
    cb.addEventListener('change', () => { if (cb.checked) state.off.delete(g.id); else state.off.add(g.id); render(); });
    label.append(cb, document.createTextNode(` ${g.title}`));
    box.appendChild(label);
  }
  // One box for the rules reference pages (Conditions, Damage tables, Actions).
  if (groups.some(g => g.ref)) {
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = state.withRefs;
    cb.addEventListener('change', () => { state.withRefs = cb.checked; render(); });
    label.append(cb, document.createTextNode(' Include references'));
    box.appendChild(label);
  }
}

function choose(id) {
  $('ps-import-wrap').hidden = id !== 'import';
  state.old = false;
  state.sourceId = id;
  if (id === 'blank') { state.blank = true; state.ch = null; say('Blank sheet: empty boxes and lines to fill in by hand.'); }
  else if (id === 'import') {
    state.blank = true; state.ch = null;
    say('Choose the .json file the old sheet saved. Level and Specialization are left behind.');
  } else {
    const s = state.sources.find(x => x.id === id);
    state.blank = !s; state.ch = s?.ch || null; state.old = !!s?.old;
    say(s?.old ? 'Converted from the old sheet. Nothing is changed on this device until you press Save to this device.' : '');
  }
  render();
}

const say = t => { $('ps-status').textContent = t; };

/* ---- saving an imported character in the apps' own format ----

   The Companion keeps a saved slot as arc-save-<id> (the character in the
   shape, as its own autosave writes it) and lists it in arc-saves. This adds
   a slot and touches nothing else: not the open character, not the active id. */
function saveToDevice() {
  if (!state.ch) return;
  try {
    const id = `save_${Date.now()}`;
    const ch = { ...state.ch, savedAt: Date.now() };
    localStorage.setItem(`arc-save-${id}`, JSON.stringify(ch));
    const saves = parse(read('arc-saves'));
    const list = Array.isArray(saves) ? saves : [];
    const key = ch.classKey ? ch.classKey[0].toUpperCase() + ch.classKey.slice(1) : '';
    list.unshift({ id, name: ch.name || 'Unnamed', classKey: key, savedAt: ch.savedAt });
    localStorage.setItem('arc-saves', JSON.stringify(list));
    say(`Saved "${ch.name || 'Unnamed'}" on this device. Open the Companion's home page to load it.`);
  } catch {
    say('This browser would not let the page save. The sheet can still be printed.');
  }
}

async function importFile(file) {
  if (!file) return;
  let obj = null;
  try { obj = JSON.parse(await file.text()); } catch { obj = null; }
  const r = obj ? toChar(obj) : null;
  if (!r?.ch) { say('That file is not a character sheet this page can read.'); return; }
  state.blank = false; state.ch = r.ch; state.old = r.old; state.sourceId = 'import';
  say(r.old ? 'Converted from the old sheet. Press Save to this device to keep it in the apps.' : 'Opened.');
  render();
}

/* ---- boot ---- */

async function boot() {
  await loadData();
  state.sources = findSources();
  const sel = $('ps-source');
  const opt = (value, text) => { const o = document.createElement('option'); o.value = value; o.textContent = text; sel.appendChild(o); };
  for (const s of state.sources) opt(s.id, s.label);
  opt('blank', 'Blank sheet');
  opt('import', 'Import old sheet...');

  const q = new URLSearchParams(location.search);
  const want = q.get('save') ? `save:${q.get('save')}` : q.get('from') || '';
  const pick = want === 'blank' ? 'blank'
    : state.sources.find(s => s.id === want) ? want
      : state.sources.find(s => s.id === 'active') ? 'active' : 'blank';
  sel.value = pick;
  sel.addEventListener('change', () => choose(sel.value));
  $('ps-import').addEventListener('change', e => importFile(e.target.files[0]));
  $('ps-bw').addEventListener('change', () => $('ps-sheet').classList.toggle('ps-bw', $('ps-bw').checked));
  $('ps-print').addEventListener('click', () => window.print());
  $('ps-save').addEventListener('click', saveToDevice);
  choose(pick);
}

boot();
