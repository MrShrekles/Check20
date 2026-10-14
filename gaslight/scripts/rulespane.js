/* The sidebar's Rules tab: the glossary, and the three lists from the
   phone's Ref panel — damage tables, conditions, actions.

   The character rail has had its own Reference section with the same three
   for a while, but that one is about a character: Apply puts a condition on
   them, a table rolls in their name. A narrator looking up what Bleeding does
   mid-fight has no character set, and the phone's players look it up in one
   place. So the lists live here too, character-free, under one search box.

   Read from the same sources the phone reads: `damage.json`,
   `conditions.json`, and `REF_ACTIONS` in the companion's `chat-cards.js`,
   which the table already loads for the chat rules. */

import { $, esc, detemplate } from './dom.js';
import { get } from './data.js';
import { renderRules, glossaryHits, glossaryEntries } from './glossary.js';
import { damageTables, damageRule, ensureTableData, rollDamageTable, TABLE_GROUPS } from './tables.js';
import { allConditions, MAJOR } from './conditions.js';
import { rollEffect } from './reference.js';
import { postNote } from './chat.js';
import {
  filterTables, groupTables, filterConditions, actionRows, filterActions, groupRows,
} from './rulesref.js';

const VIEWS = [
  ['glossary', 'Glossary', 'Search the glossary'],
  ['tables', 'Damage', 'Search the damage tables'],
  ['conditions', 'Conditions', 'Search the conditions'],
  ['actions', 'Actions', 'Search the actions'],
];

let view = 'glossary';

/* A bare name, because REF_ACTIONS is a top-level `const` in a classic
   script: it lives in the page's shared global scope, not on `window`. The
   typeof guard covers the file not having loaded. */
const phoneActions = () => (typeof REF_ACTIONS !== 'undefined' ? REF_ACTIONS : null);

/* Who a roll or a Send goes out as: whoever the chat box is speaking as, so
   a player rolling a table from here rolls it in their own name. */
const speaker = () => $('speaker')?.value || '';

const query = () => $('ruleSearch').value;

function counts(q) {
  return {
    glossary: glossaryHits(q, $('ruleType').value).length,
    tables: filterTables(damageTables(), q).length,
    conditions: filterConditions(allConditions(), q).length,
    actions: filterActions(actionRows(phoneActions(), glossaryEntries()).rows, q).length,
  };
}

function renderTabs() {
  const bar = $('ruleTabs');
  const q = query().trim();
  /* Counts only while searching. Without a query they are just the sizes of
     the lists, which nobody asked for; with one, they say where else the
     word turned up. */
  const n = q ? counts(q) : null;
  bar.innerHTML = VIEWS.map(([k, label]) =>
    `<button type="button" data-rview="${k}" class="${k === view ? 'on' : ''}">${label}${n ? `<b>${n[k]}</b>` : ''}</button>`).join('');
}

const empty = text => `<div class="hint" style="text-align:center;padding:16px 0">${esc(text)}</div>`;

/* ---- damage tables ---- */

function renderTables(list, q) {
  if (!get('damage')) {
    list.innerHTML = empty('Loading the damage tables…');
    ensureTableData().then(renderRulesPane)
      .catch(() => { list.innerHTML = empty('The damage tables could not be loaded.'); });
    return;
  }
  const groups = groupTables(filterTables(damageTables(), q), TABLE_GROUPS);
  if (!groups.length) { list.innerHTML = empty('No table matches.'); return; }
  /* A search opens every table it matched, since the match is usually a row
     inside one; without a search they stay folded, as on the phone. */
  const open = q.trim() ? ' open' : '';
  list.innerHTML = `<p class="refrule">${esc(damageRule())}</p>` + groups.map(([cat, pairs]) =>
    `<div class="refgroup">${esc(cat)}</div>` + pairs.map(([name, t]) => `
      <details class="reftable"${open}>
        <summary>
          <span class="reficon">${esc(t.icon || '')}</span>
          <b>${esc(name)}</b>
          <button class="tbbtn" data-rtable="${esc(name)}" title="Roll 1d${(t.entries || []).length || 6} on this table, into the chat">Roll</button>
        </summary>
        ${t.desc ? `<p class="refdesc">${esc(t.desc)}</p>` : ''}
        <ol>${(t.entries || []).map(e => `<li>${esc(e)}</li>`).join('')}</ol>
      </details>`).join('')).join('');
}

/* ---- conditions ---- */

function renderConditions(list, q) {
  const all = allConditions();
  if (!all.length) { list.innerHTML = empty('The conditions have not loaded.'); return; }
  const hits = filterConditions(all, q);
  if (!hits.length) { list.innerHTML = empty('No condition matches.'); return; }
  const groups = groupRows(hits.map(c => ({ ...c, group: c.category || 'Other' })));
  list.innerHTML = groups.map(([cat, rows]) =>
    `<div class="refgroup">${esc(cat)}</div>` + rows.map(c => {
      const eff = rollEffect(c.name);
      return `<div class="refcond${MAJOR.has(c.name) ? ' major' : ''}">
        <div class="refcondhead"><b>${esc(c.name)}</b></div>
        <p>${esc(detemplate(c.effect || ''))}</p>
        ${eff ? `<div class="refeff">${esc(eff)}</div>` : ''}
        ${c.duration ? `<div class="gdur">${esc(c.duration)}</div>` : ''}
      </div>`;
    }).join('')).join('') +
    '<div class="hint">To put one on a character, use their Checks or Reference panel.</div>';
}

/* ---- actions ---- */

function renderActions(list, q) {
  const { rows, source } = actionRows(phoneActions(), glossaryEntries());
  if (!rows.length) { list.innerHTML = empty('The actions list has not loaded.'); return; }
  const hits = filterActions(rows, q);
  if (!hits.length) { list.innerHTML = empty('No action matches.'); return; }
  list.innerHTML = (source === 'glossary'
    ? '<div class="hint">The phone’s actions list did not load, so these are the glossary’s.</div>' : '') +
    groupRows(hits).map(([group, rs]) =>
      `<div class="refgroup">${esc(group)}</div>` + rs.map(a => `
        <div class="srefcard ruleaction">
          <div class="refcondhead"><b>${esc(a.name)}</b>
            <button class="tbbtn" data-raction="${esc(a.name)}" data-desc="${esc(a.desc)}"
              title="Post this to the chat, the way the phone's chat button does">Send</button></div>
          <p>${esc(detemplate(a.desc))}</p>
        </div>`).join('')).join('');
}

/* ---- the pane ---- */

export function renderRulesPane() {
  if (!$('ruleTabs')) return;
  renderTabs();
  const entry = VIEWS.find(v => v[0] === view);
  $('ruleSearch').placeholder = entry[2];
  /* The type filter is the glossary's own — "condition", "range", "action".
     It means nothing to the other three lists, so it goes away with them
     rather than sitting there doing nothing. */
  $('ruleType').hidden = view !== 'glossary';
  const list = $('ruleList');
  const q = query();
  if (view === 'tables') renderTables(list, q);
  else if (view === 'conditions') renderConditions(list, q);
  else if (view === 'actions') renderActions(list, q);
  else renderRules();
}

export function initRulesPane() {
  $('ruleTabs').addEventListener('click', e => {
    const b = e.target.closest('[data-rview]');
    if (!b || b.dataset.rview === view) return;
    view = b.dataset.rview;
    renderRulesPane();
  });
  $('ruleSearch').addEventListener('input', renderRulesPane);
  $('ruleType').addEventListener('change', renderRulesPane);

  $('ruleList').addEventListener('click', e => {
    const roll = e.target.closest('[data-rtable]');
    if (roll) {
      e.preventDefault();            // the button sits in a <summary>: do not fold
      rollDamageTable(roll.dataset.rtable, { charName: speaker() });
      return;
    }
    const send = e.target.closest('[data-raction]');
    if (send) postNote({ charName: speaker(), label: send.dataset.raction, text: send.dataset.desc || '' });
  });

  renderRulesPane();
}
