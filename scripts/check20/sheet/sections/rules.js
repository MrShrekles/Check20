/* Rules, the shared sheet section (one-sheet S10).

   One search box over four lists: the **Glossary** (with a type filter),
   **Damage** tables (roll one into the chat), **Conditions** (what each does,
   to rolls too, and how long), and **Actions** (send one to the chat). While
   a search is typed, every tab counts its hits, so a word found only in the
   conditions still says so from the glossary.

   Character-free: nothing here edits a character. Conditions are put on in
   Play. A roll or a Send goes out in the name `host.speaker()` gives (the
   table's chat speaker), else the character's.

   Written once, mounted by both apps: the table's sidebar Rules tab
   (gaslight/scripts/rulespane.js), which is now the table's only Rules (the
   rail's Rules section is gone), and the Companion's Rules panel. The model
   is scripts/check20/rulesref.js. Data through host.data: 'glossary',
   'damage', 'conditions' (loaded through host.load) and 'actions' (the
   REF_ACTIONS list both pages already have from chat-cards.js; never
   loaded). Notes: gaslight/docs/notes/one-sheet-s10.md. */

import { registerSection } from '../mount.js';
import { esc, detemplate } from '../html.js';
import { qpin } from '../pinbtn.js';
import { makePin } from '../../pins.js';
import {
  RULES_VIEWS, TABLE_GROUPS, glossaryHits, glossaryTypes, tablesOf, filterTables, groupTables, tableRoll,
  filterConditions, conditionEffect, rollEffect, actionRows, filterActions, groupRows, rulesCounts,
} from '../../rulesref.js';
import { MAJOR, conditionGroups } from './play.js';

/** The data files the section loads. 'actions' is not a file. */
export const RULES_DATA = ['glossary', 'damage', 'conditions'];

/* ---- what is open: per page, never saved ---- */
const ui = { view: 'glossary', q: '', type: '' };
const failed = new Set();

export function resetRulesUi() { ui.view = 'glossary'; ui.q = ''; ui.type = ''; }
export const rulesView = () => ui.view;
export function setRulesView(v) { if (RULES_VIEWS.some(([k]) => k === v)) ui.view = v; }

/* ---- the model: pure ---- */

export const dataOf = host => ({
  glossary: host.data('glossary'), damage: host.data('damage'),
  conditions: host.data('conditions'), actions: host.data('actions'),
});

/** Who a roll or a Send goes out as. */
export const speakerOf = host =>
  (typeof host.speaker === 'function' ? host.speaker() : '') || host.getChar?.()?.name || '';

/** The chat entry for sending action row `r`. */
export const actionNote = (who, r) => ({ type: 'note', charName: who, label: r.name, text: detemplate(r.desc || '') });

/* ---- drawing ---- */

const empty = text => `<div class="sempty">${esc(text)}</div>`;
const waiting = (name, what) => empty(failed.has(name) ? `${what} could not be loaded.` : `Loading ${what.toLowerCase()}…`);

function tabsHtml(data) {
  const q = ui.q.trim();
  const n = q ? rulesCounts(data, q, ui.type) : null;
  return `<div class="subtabs ruletabs">${RULES_VIEWS.map(([k, label]) =>
    `<button type="button" data-r-view="${k}" class="${k === ui.view ? 'on' : ''}" aria-pressed="${k === ui.view}">${label}${n ? `<b>${n[k]}</b>` : ''}</button>`).join('')}</div>`;
}

function glossaryHtml(data, ch) {
  if (!data.glossary) return waiting('glossary', 'The glossary');
  const hits = glossaryHits(data.glossary, ui.q, ui.type);
  if (!hits.length) return empty('No matching terms.');
  return hits.slice(0, 80).map(g =>
    `<div class="gcard">${g.category === 'Action Economy' ? '' : qpin(ch, makePin('rule', g.term, g.term))}<b>${esc(g.term)}</b><span class="gcat">${esc(g.type)} &middot; ${esc(g.category)}</span>
      <p>${esc(g.definition)}</p>${g.duration ? `<div class="gdur">${esc(g.duration)}</div>` : ''}</div>`).join('')
    + (hits.length > 80 ? `<div class="hint">${hits.length - 80} more: search to narrow them.</div>` : '');
}

function tablesHtml(data, ch) {
  if (!data.damage) return waiting('damage', 'The damage tables');
  const groups = groupTables(filterTables(tablesOf(data.damage), ui.q), TABLE_GROUPS);
  if (!groups.length) return empty('No table matches.');
  /* A search opens every table it matched, since the match is usually a row
     inside one; without a search they stay folded. */
  const open = ui.q.trim() ? ' open' : '';
  return (data.damage.rule ? `<p class="refrule">${esc(data.damage.rule)}</p>` : '') + groups.map(([cat, pairs]) =>
    `<div class="refgroup">${esc(cat)}</div>` + pairs.map(([name, t]) => `
      <details class="reftable"${open}>
        <summary>
          <span class="reficon">${esc(t.icon || '')}</span>
          <b>${esc(name)}</b>
          ${qpin(ch, makePin('table', name, `${name} table`))}
          <button type="button" class="tbbtn" data-r-table="${esc(name)}" title="Roll 1d${(t.entries || []).length || 6} on this table, into the chat">Roll</button>
        </summary>
        ${t.desc ? `<p class="refdesc">${esc(t.desc)}</p>` : ''}
        <ol>${(t.entries || []).map(e => `<li>${esc(e)}</li>`).join('')}</ol>
      </details>`).join('')).join('');
}

function conditionsHtml(data, ch) {
  if (!data.conditions) return waiting('conditions', 'The conditions');
  const hits = filterConditions(data.conditions, ui.q);
  if (!hits.length) return empty('No condition matches.');
  return [...conditionGroups(hits)].map(([cat, list]) =>
    `<div class="refgroup">${esc(cat)}</div>` + list.map(c => {
      const eff = rollEffect(c.name);
      return `<div class="refcond${MAJOR.has(c.name) ? ' major' : ''}">
        <div class="refcondhead"><b>${esc(c.name)}</b>${qpin(ch, makePin('condition', c.name, c.name))}</div>
        <p>${esc(detemplate(c.effect || ''))}</p>
        ${eff ? `<div class="refeff">${esc(eff)}</div>` : ''}
        ${c.duration ? `<div class="gdur">${esc(c.duration)}</div>` : ''}
      </div>`;
    }).join('')).join('')
    + '<div class="hint">To put a condition on a character, use Conditions in Play.</div>';
}

function actionsHtml(data, rowsOut, ch) {
  const { rows, source } = actionRows(data.actions, data.glossary || []);
  if (!rows.length) return data.glossary ? empty('The actions list has not loaded.') : waiting('glossary', 'The actions');
  const hits = filterActions(rows, ui.q);
  if (!hits.length) return empty('No action matches.');
  return (source === 'glossary' ? '<div class="hint">The actions list did not load, so these are the glossary’s.</div>' : '')
    + groupRows(hits).map(([group, rs]) =>
      `<div class="refgroup">${esc(group)}</div>` + rs.map(a => {
        rowsOut.push(a);
        return `<div class="srefcard ruleaction">
          <div class="refcondhead"><b>${esc(a.name)}</b>${qpin(ch, makePin('action', a.name, a.name))}
            <button type="button" class="tbbtn" data-r-action="${rowsOut.length - 1}" title="Post this to the chat">Send</button></div>
          <p>${esc(detemplate(a.desc))}</p>
        </div>`;
      }).join('')).join('');
}

/* ---- mounting ---- */

function render(host, el) {
  if (el.classList) {
    el.classList.add('c20-rules');
    if (host.layout === 'touch') el.classList.add('c20-rules--touch');
  }
  let live = true;
  let actionList = [];

  const listHtml = () => {
    const data = dataOf(host);
    const ch = host.getChar?.() || null;   // whose pins the buttons show (S11)
    actionList = [];
    return ui.view === 'tables' ? tablesHtml(data, ch)
      : ui.view === 'conditions' ? conditionsHtml(data, ch)
        : ui.view === 'actions' ? actionsHtml(data, actionList, ch)
          : glossaryHtml(data, ch);
  };
  const headHtml = () => {
    const types = glossaryTypes(host.data('glossary'));
    const ph = RULES_VIEWS.find(v => v[0] === ui.view)?.[2] || 'Search';
    /* The type filter is the glossary's own; it means nothing to the other
       three lists, so it shows only with the glossary. */
    return `<div class="rulesearch">
      <input type="search" data-r-search placeholder="${esc(ph)}" value="${esc(ui.q)}" aria-label="${esc(ph)}" autocomplete="off">
      ${ui.view === 'glossary' ? `<select data-r-type aria-label="Glossary type">
        <option value="">All types</option>
        ${types.map(t => `<option value="${esc(t)}"${t === ui.type ? ' selected' : ''}>${esc(t[0].toUpperCase() + t.slice(1))}</option>`).join('')}
      </select>` : ''}
    </div>`;
  };
  const draw = () => {
    if (!live) return;
    el.innerHTML = `<div data-r-tabs>${tabsHtml(dataOf(host))}</div>${headHtml()}`
      + `<div class="listpane rulelist" data-r-list>${listHtml()}</div>`;
  };
  /* Typing redraws the tabs (their counts) and the list only, so the field
     keeps the keyboard and the caret. */
  const drawBody = () => {
    const tabs = el.querySelector('[data-r-tabs]');
    const list = el.querySelector('[data-r-list]');
    if (!tabs || !list) return draw();
    tabs.innerHTML = tabsHtml(dataOf(host));
    list.innerHTML = listHtml();
  };

  /* Each missing file loaded once; one that fails is said in its own view. */
  const missing = RULES_DATA.filter(n => host.data(n) == null && !failed.has(n));
  for (const n of missing) {
    let p;
    try { p = Promise.resolve(host.load(n)); } catch (e) { p = Promise.reject(e); }
    p.then(() => { if (host.data(n) == null) failed.add(n); }, () => failed.add(n)).then(draw);
  }

  const onClick = e => {
    const t = e.target;
    let b;
    if ((b = t.closest('[data-r-view]'))) {
      setRulesView(b.dataset.rView);
      return draw();
    }
    if ((b = t.closest('[data-r-table]'))) {
      e.preventDefault?.();   // the button sits in a <summary>: do not fold
      const data = dataOf(host);
      const msg = tableRoll(tablesOf(data.damage), b.dataset.rTable, {
        charName: speakerOf(host), effectOf: r => conditionEffect(data.conditions, r),
      });
      if (msg) host.say(msg); else host.toast(`There is no ${b.dataset.rTable} table`);
      return;
    }
    if ((b = t.closest('[data-r-action]'))) {
      const r = actionList[+b.dataset.rAction];
      if (r) { host.say(actionNote(speakerOf(host), r)); host.toast(`${r.name} sent to the chat`); }
    }
  };
  const onInput = e => {
    if (!e.target.matches?.('[data-r-search]')) return;
    ui.q = e.target.value;
    drawBody();
  };
  const onChange = e => {
    if (!e.target.matches?.('[data-r-type]')) return;
    ui.type = e.target.value;
    drawBody();
  };

  draw();
  el.addEventListener('click', onClick);
  el.addEventListener('input', onInput);
  el.addEventListener('change', onChange);
  return () => {
    live = false;
    el.removeEventListener('click', onClick);
    el.removeEventListener('input', onInput);
    el.removeEventListener('change', onChange);
  };
}

registerSection('rules', { render });
