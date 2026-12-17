/* print.html (Printables): pick a set, filter it, preview, Print.

   The sets are scripts/check20/print/ (pure: data in, markup out). This file
   only loads the data files, reads the address, draws the controls and puts
   the preview on the page.

   Address: ?set=<id>&<filter>=<value>, for example ?set=spells&origin=Fire.
   The codex pages will link here with their current filter.
   `set=spells&from=<source>` prints one character's favorite spells:
   from=active (open in the Companion), handoff (sent from an app), or
   from=save:<id> / save=<id> (a save on this device). Same places, same
   reading as charsheet.html. A character with no favorites, or one that
   is not found, prints every spell and says so. */

import { SETS, setById, DATA_FILES } from './check20/print/index.js';
import { toCanonical, shapeOf } from './check20/shape.js';

const $ = id => document.getElementById(id);
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const parse = raw => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };
const getJson = async f => {
  try { const r = await fetch(`data/${f}`); return r.ok ? await r.json() : null; } catch { return null; }
};

const state = { data: {}, set: SETS[0], params: {}, from: null, fromNote: '' };

/* ---- data ---- */

async function loadData() {
  const entries = Object.entries(DATA_FILES);
  const loaded = await Promise.all(entries.map(([, f]) => getJson(f)));
  const data = {};
  entries.forEach(([key], i) => { data[key] = loaded[i]; });
  // The Companion's action list lives in chat-cards.js as REF_ACTIONS; the glossary stands in without it.
  let actions = null;
  try { actions = typeof REF_ACTIONS !== 'undefined' ? REF_ACTIONS : null; } catch { actions = null; }
  data.actions = actions;
  state.data = data;
}

/* ---- a character's favorite spells (same places as charsheet.html) ---- */

function savedCharacter(id) {
  const raw = id === 'active' ? read('arc-active-sheet')
    : id === 'handoff' ? read('arc-print-handoff')
      : id.startsWith('save:') ? read(`arc-save-${id.slice(5)}`) : null;
  const obj = parse(raw);
  return obj && shapeOf(obj) ? toCanonical(obj) : null;
}

/** Fills `names` from the character named by `from`, or says why it could not. */
function resolveFrom() {
  state.fromNote = '';
  const from = state.from;
  if (!from) return;
  const ch = savedCharacter(from);
  const names = (Array.isArray(ch?.favoriteSpells) ? ch.favoriteSpells : [])
    .map(s => (s && typeof s === 'object' ? s.name : s)).filter(Boolean);
  if (names.length) {
    state.params.names = names.join('|');
    state.fromNote = `Showing ${ch.name || 'the character'}'s favorite spells.`;
  } else {
    delete state.params.names;
    state.fromNote = ch ? `${ch.name || 'That character'} has no favorite spells marked, so every spell is shown.`
      : 'That character was not found on this device, so every spell is shown.';
  }
}

/* ---- controls ---- */

function drawControls() {
  const set = state.set;
  $('pr-blurb').textContent = set.blurb;
  const box = $('pr-filters');
  box.textContent = '';
  for (const f of set.filters(state.data)) {
    const label = document.createElement('label');
    label.append(document.createTextNode(`${f.label} `));
    let input;
    if (f.type === 'text') {
      input = document.createElement('input');
      input.type = 'search';
    } else {
      input = document.createElement('select');
      const all = document.createElement('option');
      all.value = ''; all.textContent = f.all || 'All';
      input.appendChild(all);
      for (const [value, text] of f.options) {
        const o = document.createElement('option');
        o.value = value; o.textContent = text;
        input.appendChild(o);
      }
    }
    input.value = state.params[f.key] || '';
    input.addEventListener('input', () => { setParam(f.key, input.value); redraw(); });
    label.appendChild(input);
    box.appendChild(label);
  }
}

function setParam(key, value) {
  if (value) state.params[key] = value; else delete state.params[key];
}

function syncAddress() {
  const q = new URLSearchParams({ set: state.set.id });
  if (state.from) q.set('from', state.from);
  for (const [k, v] of Object.entries(state.params)) if (v && !(state.from && k === 'names')) q.set(k, v);
  try { history.replaceState(null, '', `${location.pathname}?${q}`); } catch { /* an address that cannot change is fine */ }
}

/* ---- the preview ---- */

function redraw() {
  const set = state.set;
  const r = set.render(state.data, state.params);
  const out = $('pr-out');
  out.innerHTML = r.html;
  out.dataset.layout = r.layout || set.layout;
  document.title = `${set.label} | Printables`;
  const hint = r.layout === 'landscape' ? 'Choose Landscape in the print dialog.' : '';
  $('pr-status').textContent = [state.fromNote, r.note, hint].filter(Boolean).join(' ');
  $('pr-showall').hidden = !(state.from && state.params.names);
  $('pr-print').disabled = r.count === 0;
  syncAddress();
}

function chooseSet(id, { keep = false } = {}) {
  state.set = setById(id);
  $('pr-set').value = state.set.id;
  if (!keep) { state.params = {}; state.from = null; state.fromNote = ''; }
  drawControls();
  redraw();
}

/* ---- boot ---- */

async function boot() {
  await loadData();
  const sel = $('pr-set');
  for (const s of SETS) {
    const o = document.createElement('option');
    o.value = s.id; o.textContent = s.label;
    sel.appendChild(o);
  }
  const q = new URLSearchParams(location.search);
  state.set = setById(q.get('set') || '');
  for (const [k, v] of q) if (k !== 'set' && k !== 'from' && k !== 'save') state.params[k] = v;
  state.from = q.get('save') ? `save:${q.get('save')}` : q.get('from');
  if (state.set.id === 'spells') resolveFrom(); else state.from = null;

  sel.addEventListener('change', () => chooseSet(sel.value));
  $('pr-print').addEventListener('click', () => window.print());
  $('pr-showall').addEventListener('click', () => { delete state.params.names; state.from = null; state.fromNote = ''; drawControls(); redraw(); });
  chooseSet(state.set.id, { keep: true });
}

boot();
