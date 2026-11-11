/* Progression, the shared sheet section (one-sheet S9).

   Top to bottom: **Experience** (the total, typed or moved by -5 -1 +1 +5,
   spent and available, check points, and the steps still waiting for a
   grant), then the **Path** and the **Talent** (each step taken, the next
   ones, the locked ones; take one for 20 XP, give one back), and **Custom
   Gains** (the same list as Features' Other Gains, `progression.otherGains`).

   Taking a step asks what it grants: +1 to a check (no check above 15), +1
   Mana, or +1 Class Resource. The question is asked inline, under the step,
   on both apps (the table's modal and the phone's dialog are both replaced):
   choose, or Decide later. The rules are scripts/check20/steps.js; the
   section only calls them, and the host saves and redraws (Mana, the class
   resource and the checks follow from the grants).

   Written once, mounted by both apps: the table's rail through
   gaslight/scripts/progression.js, the Companion's Progression panel by
   mountSheetSection('progression', ...) in scripts/active-sheet.js. Moved
   from the table's progression.js and stepgain.js; the Companion's
   renderProgression, renderProgStep, askStepGain, chooseStepGain,
   bindXpControls, bindProgressionPanel and its Custom Gains are replaced.
   Notes: gaslight/docs/notes/one-sheet-s9.md. */

import { registerSection } from '../mount.js';
import { redrawKeepingFocus } from '../redraw.js';
import { esc, safeColor, detemplate } from '../html.js';
import { originColor } from '../origins.js';
import { bindDragReorder, TABLE_DRAG } from '../reorder.js';
import { pathEntryIn, talentEntryIn } from '../lookups.js';
import { checkPointsTotal } from '../../character.js';
import { addOtherGain, removeOtherGain, MAX_GAIN_LEN } from '../../othergains.js';
import {
  XP_PER_STEP, xpSpent, xpTotal, setXp, addXp, stepRows, stepGroups, takeStep, giveBackStep,
  setStepGain, ungranted, gainLabel, gainChoices,
} from '../../steps.js';

/** The data files the section reads. */
export const PROGRESSION_DATA = ['class-new'];

/** The quick XP buttons. */
export const XP_STEPS = [-5, -1, 1, 5];

/* ---- what is open: per page, never saved ----

   `asking` is the grant chooser: a queue of { key, name }, the first shown.
   Here, not in the mount: the table draws the section again on every change. */
const ui = { asking: [] };

export function resetProgressionUi() { ui.asking = []; }

/** The step whose grant is being asked, or null. */
export const askingFor = () => ui.asking[0] || null;

/** Ask what these steps grant, one after the next. */
export function askGrants(list) { ui.asking = (list || []).filter(a => a?.key); }

/** The step's name for a key, from the entries. */
export function stepNameFor(entries, key) {
  for (const { entry, kind } of entries) {
    for (const r of stepRows({ progression: {} }, entry, kind)) if (r.key === key) return r.step?.name || 'Step';
  }
  return String(key).slice(0, String(key).lastIndexOf(':')) || 'Step';
}

/** Every step key the character holds, path and talent. */
export const heldKeys = ch => new Set(
  [ch?.progression?.pathChecked, ch?.progression?.talentChecked]
    .flatMap(m => Object.entries(m || {}).filter(([, on]) => on).map(([k]) => k)));

/* ---- drawing ---- */

const block = (title, body, cls = '') => `<div class="sblock${cls ? ' ' + cls : ''}"><h4>${title}</h4>${body}</div>`;

function xpHtml(ch) {
  const total = xpTotal(ch);
  const spent = xpSpent(ch);
  const avail = total - spent;
  const pct = total > 0 ? Math.min(100, spent / total * 100) : 0;
  const pending = ungranted(ch).length;
  const btn = n => `<button type="button" class="tbbtn xpquick" data-xp-add="${n}" aria-label="${n > 0 ? 'Add' : 'Take away'} ${Math.abs(n)} XP">${n > 0 ? '+' : '−'}${Math.abs(n)}</button>`;
  return block('Experience', `
    <div class="xprow xpstepper">
      ${XP_STEPS.filter(n => n < 0).map(btn).join('')}
      <input type="number" inputmode="numeric" min="0" data-xp-total value="${total}" aria-label="Total XP">
      ${XP_STEPS.filter(n => n > 0).map(btn).join('')}
    </div>
    <div class="xprow">
      <span class="xpstat">Total <b>${total}</b></span>
      <span class="xpstat">Spent <b>${spent}</b></span>
      <span class="xpstat${avail < 0 ? ' over' : avail >= XP_PER_STEP ? ' ready' : ''}">Available <b>${avail}</b></span>
    </div>
    <div class="woundbar xpbar"><i style="width:${pct}%"></i></div>
    <div class="xprow">
      <span class="xpstat">Check points <b>${checkPointsTotal(ch)}</b></span>
      ${pending ? `<button type="button" class="tbbtn gainchip none" data-prog-act="assign-all">${pending} step${pending === 1 ? '' : 's'} without a grant</button>` : ''}
    </div>
    <div class="hint">${XP_PER_STEP} XP per step. Each step also grants +1 to any
      check (no check above 15), +1 Mana, or +1 Class Resource.</div>`, 'xpblock');
}

function chooserHtml(ch, ask) {
  const g = gainChoices(ch);
  return `<div class="gainbox gaininline" data-gainbox>
    <div class="gainhead">
      <h4>${esc(ask.name || 'Step')}</h4>
      <button type="button" class="icobtn" data-gain-pick="cancel" title="Close" aria-label="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <p class="gainlede">Every step grants one of these. Choose now, or later from here.</p>
    <div class="gainsection">
      <div class="gainlabel">+1 to a check <span class="gaintot">no check above ${g.cap}</span></div>
      <div class="gainchecks">${g.checks.map(c => `
        <button type="button" class="gaincheck${c.full ? ' full' : ''}" data-gain-pick="check" data-gain-key="${c.key}"
          ${c.full ? 'disabled' : ''} title="${esc(c.full ? `${c.label} is already at ${g.cap}` : `Raise ${c.label} to ${c.total + 1}`)}">
          <span class="gcname">${esc(c.label)}</span>
          <span class="gcval">${c.total}${c.full ? '' : ` → ${c.total + 1}`}</span>
        </button>`).join('')}
      </div>
    </div>
    <div class="gainsection">
      <div class="gainlabel">or a resource</div>
      <div class="gainothers">
        <button type="button" class="gainother" data-gain-pick="mana" title="Raise maximum Mana to ${g.mana.to}">
          <b>+1 Mana</b><span>${g.mana.from} → ${g.mana.to}</span>
        </button>
        <button type="button" class="gainother" data-gain-pick="classRes" ${g.classRes.ok ? '' : 'disabled'}
          title="${esc(g.classRes.ok ? `Raise ${g.classRes.label} to ${g.classRes.to}` : 'This character has no class resource. Name one under Health in Play.')}">
          <b>+1 ${esc(g.classRes.label)}</b>
          <span>${g.classRes.ok ? `${g.classRes.from} → ${g.classRes.to}` : 'none set'}</span>
        </button>
      </div>
    </div>
    <button type="button" class="tbbtn gainlater" data-gain-pick="later">Decide later</button>
  </div>`;
}

function stepHtml(ch, r, kind, ask) {
  const on = r.state === 'taken';
  const linear = kind === 'path';
  const canAct = on ? r.refundable : r.state === 'next';
  const title = on
    ? (r.free ? 'Comes with the path: not bought, not given back'
      : r.refundable ? 'Give this step back' : 'Give back the later steps first')
    : r.state === 'next' ? `Take this step for ${XP_PER_STEP} XP` : 'Take the step before it first';
  const st = r.step || {};
  const gain = on && !r.free
    ? (r.gain
      ? `<button type="button" class="feattag gainchip" data-prog-act="gain" title="Change what this step grants">${esc(gainLabel(ch, r.gain))}</button>`
      : `<button type="button" class="feattag gainchip none" data-prog-act="gain" title="This step has not been given what it grants">Choose grant</button>`)
    : '';
  return `<div class="progstep${on ? ' on' : ''}${r.state === 'locked' ? ' locked' : ''}${r.free ? ' granted' : ''}"
      data-step-kind="${kind}" data-step-i="${r.i}">
    <button type="button" class="progtick" data-prog-act="tick" ${canAct ? '' : 'disabled'} title="${esc(title)}" aria-label="${esc(title)}">
      ${on ? '✓' : (linear ? esc(st.step ?? r.i) : '+')}
    </button>
    <div class="progbody">
      <b>${esc(st.name || 'Unnamed')}</b>
      ${r.free ? '<span class="feattag granted">Included</span>' : ''}
      ${gain}
      ${[st.action, st.check, st.range].filter(Boolean).map(t => `<span class="feattag">${esc(t)}</span>`).join('')}
      <p>${esc(detemplate(st.description))}</p>
    </div>
  </div>${ask && ask.key === r.key ? chooserHtml(ch, ask) : ''}`;
}

function entryHtml(ch, entry, kind, ask) {
  const rows = stepRows(ch, entry, kind);
  const g = stepGroups(rows);
  const pct = rows.length ? g.taken.length / rows.length * 100 : 0;
  const has = list => !!ask && list.some(r => r.key === ask.key);
  const group = (label, list, state, open) => !list.length ? '' : `
    <details class="unlockgroup ${state}"${open || has(list) ? ' open' : ''}>
      <summary>${label} <b>${list.length}</b></summary>
      ${list.map(r => stepHtml(ch, r, kind, ask)).join('')}
    </details>`;
  return `<div class="sblock unlockblock">
    <div class="unlockhead">
      <span class="opip" style="background:${safeColor(originColor(entry.origin))}"></span>
      <h4>${kind === 'path' ? 'Path' : 'Talent'} · ${esc(entry.name)}</h4>
      <span class="unlockcount">${g.taken.length}<small>/${rows.length}</small></span>
    </div>
    <div class="woundbar unlockbar"><i style="width:${pct}%"></i></div>
    <div class="hint">${kind === 'path' ? 'Unlocks in order: each step needs the one before it.' : 'Unlocks in any order.'}</div>
    ${group(kind === 'path' ? 'Next step' : 'Available', g.next, 'next', true)}
    ${group('Taken', g.taken, 'taken', false)}
    ${group('Locked', g.locked, 'locked', false)}
  </div>`;
}

const gainsHtml = ch => {
  const gains = Array.isArray(ch.progression?.otherGains) ? ch.progression.otherGains : [];
  return block('Custom Gains', `
    <div class="gainlist" data-gains>
      ${gains.length ? gains.map((g, i) => `
        <div class="gainrow" data-drag-idx="${i}">
          <span class="draghandle" title="Drag to reorder">
            <svg viewBox="0 0 24 24"><path d="M8 7h.01M8 12h.01M8 17h.01M16 7h.01M16 12h.01M16 17h.01"/></svg>
          </span>
          <span class="gaintext">${esc(g)}</span>
          <button type="button" class="gaindel" data-gain-del="${i}" title="Remove" aria-label="Remove ${esc(g)}">&times;</button>
        </div>`).join('')
      : '<div class="hint">Anything gained during play that is not a step or an item. The same list as Other Gains in Features.</div>'}
    </div>
    <div class="gainadd">
      <input type="text" maxlength="${MAX_GAIN_LEN}" placeholder="Ability, boon, title or note" aria-label="New gain" data-gain-new>
      <button type="button" class="tbbtn" data-gain-add>Add</button>
    </div>`);
};

/* ---- mounting ---- */

export const LOADING = 'Loading class data…';
export const FAILED = 'Class data could not be loaded.';

const haveData = host => PROGRESSION_DATA.every(n => host.data(n) != null);

/** The character's path and talent entries that exist, as { entry, kind }. */
export function entriesOf(classNew, ch) {
  const out = [];
  const p = pathEntryIn(classNew, ch);
  const t = talentEntryIn(classNew, ch);
  if (p) out.push({ entry: p, kind: 'path' });
  if (t) out.push({ entry: t, kind: 'talent' });
  return out;
}

function render(host, el) {
  if (el.classList) {
    el.classList.add('c20-prog');
    if (host.layout === 'touch') el.classList.add('c20-prog--touch');
  }
  if (haveData(host)) return mountInto(host, el);

  el.innerHTML = `<div class="sempty">${LOADING}</div>`;
  let live = true;
  let cleanup = null;
  const failed = () => { if (live) el.innerHTML = `<div class="sempty">${FAILED}</div>`; };
  let loading;
  try { loading = Promise.resolve(host.load(...PROGRESSION_DATA)); } catch (e) { loading = Promise.reject(e); }
  loading.then(() => {
    if (!live) return;
    if (haveData(host)) cleanup = mountInto(host, el);
    else failed();
  }, failed);
  return () => { live = false; if (cleanup) cleanup(); };
}

function mountInto(host, el) {
  const entries = () => entriesOf(host.data('class-new'), host.getChar());

  const draw = () => {
    const ch = host.getChar();
    const list = entries();
    // A step no longer held (given back, or another path chosen) is not asked about.
    const held = heldKeys(ch);
    ui.asking = ui.asking.filter(a => held.has(a.key));
    const ask = askingFor();
    el.innerHTML = xpHtml(ch)
      + (list.length
        ? list.map(({ entry, kind }) => entryHtml(ch, entry, kind, ask)).join('')
        : '<div class="sempty">Choose a class, path and talent in Features first.</div>')
      + gainsHtml(ch);
    const gl = el.querySelector?.('[data-gains]');
    if (gl) {
      bindDragReorder(gl, ch.progression?.otherGains || [], () => host.changed(host.getChar(), 'progression.otherGains'),
        host.layout === 'touch' ? { ...TABLE_DRAG, vibrate: true } : TABLE_DRAG);
    }
  };
  const repaint = () => redrawKeepingFocus(el, draw);
  const commit = what => host.changed(host.getChar(), what);
  /* The chooser opens under its step; bring it into view. After the host's
     redraw, which on the table is a fresh mount, so looked up by the page. */
  const showChooser = () => {
    if (typeof setTimeout !== 'function') return;
    setTimeout(() => {
      try {
        const root = el.isConnected ? el : el.ownerDocument;
        root?.querySelector?.('.c20-prog [data-gainbox], [data-gainbox]')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      } catch { /* not in a browser */ }
    }, 0);
  };

  const onClick = e => {
    const t = e.target;
    const ch = host.getChar();
    let b;
    if ((b = t.closest('[data-xp-add]'))) { addXp(ch, +b.dataset.xpAdd); return commit('progression.xp'); }
    if ((b = t.closest('[data-gain-pick]'))) {
      const ask = askingFor();
      const pick = b.dataset.gainPick;
      if (pick === 'cancel') { ui.asking = []; return repaint(); }
      ui.asking = ui.asking.slice(1);
      if (pick === 'later' || !ask) { repaint(); return showChooser(); }
      const gain = pick === 'check' ? { type: 'check', key: b.dataset.gainKey } : { type: pick };
      if (setStepGain(ch, ask.key, gain)) { commit('progression.gains'); return showChooser(); }
      return repaint();
    }
    if ((b = t.closest('[data-gain-add]'))) {
      const input = el.querySelector('[data-gain-new]');
      if (addOtherGain(ch, input?.value)) commit('progression.otherGains');
      return;
    }
    if ((b = t.closest('[data-gain-del]'))) {
      if (removeOtherGain(ch, +b.dataset.gainDel)) commit('progression.otherGains');
      return;
    }
    const act = t.closest('[data-prog-act]')?.dataset.progAct;
    if (act === 'assign-all') {
      const list = entries();
      askGrants(ungranted(ch).map(key => ({ key, name: stepNameFor(list, key) })));
      repaint();
      return showChooser();
    }
    const row = t.closest('[data-step-kind]');
    if (!row) return;
    const kind = row.dataset.stepKind;
    const i = +row.dataset.stepI;
    const found = entries().find(x => x.kind === kind);
    if (!found) return;
    const r = stepRows(ch, found.entry, kind)[i];
    if (!r) return;
    if (act === 'gain') {
      askGrants([{ key: r.key, name: r.step?.name || 'Step' }]);
      repaint();
      return showChooser();
    }
    if (act === 'tick') {
      if (r.state === 'taken') {
        if (giveBackStep(ch, found.entry, kind, i)) commit('progression');
        return;
      }
      const res = takeStep(ch, found.entry, kind, i);
      if (!res.ok) { host.toast(res.why); return; }
      askGrants([{ key: res.key, name: r.step?.name || 'Step' }]);
      commit('progression');
      return showChooser();
    }
  };

  const onChange = e => {
    if (!e.target.matches?.('[data-xp-total]')) return;
    const ch = host.getChar();
    setXp(ch, e.target.value);
    commit('progression.xp');
  };

  const onKey = e => {
    if (e.key !== 'Enter') return;
    if (e.target.matches?.('[data-gain-new]')) {
      e.preventDefault();
      el.querySelector('[data-gain-add]')?.click();
    } else if (e.target.matches?.('[data-xp-total]')) {
      e.preventDefault();
      e.target.blur?.();
    }
  };

  draw();
  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  el.addEventListener('keydown', onKey);
  return () => {
    el.removeEventListener('click', onClick);
    el.removeEventListener('change', onChange);
    el.removeEventListener('keydown', onKey);
  };
}

registerSection('progression', { render });
