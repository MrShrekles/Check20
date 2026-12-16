/* The tray that opens before a roll.

   Rolls used to fire the instant you clicked: the modifier was whatever the
   sheet said, Advantage was whatever a condition had forced, and a temporary
   buff, a tweaked weapon or a narrator saying "take Advantage on this one" had
   nowhere to go. Damage was a second button you had to remember to press, and
   the spell's own text never reached the table at all.

   So every roll goes through here first. It carries:

     the modifier      the sheet's number, plus a temporary one you type
     Advantage         asked every time, not only when a condition forces it
     damage            editable, so a buffed weapon rolls what it actually does
     the text          the spell or feature's own words, sent with the roll

   A condition that forces Disadvantage still does, and the tray says which —
   but the narrator can overrule it, because they always could at a real table.

   What the tray asks is decided by the shared model in
   scripts/check20/tray.js, which the phone's tray reads too (G0.6), so a spell
   asks the same questions on both screens. This file is only the table's way
   of drawing it: a centred panel, a select for the check, Enter to roll.

   An attack or a spell also gets a Target row (B12): "Pick on map" hides the
   tray for one click on a token (targeting.js), and the tray comes back with
   the distance, the band and whether the written range reaches. Out of range
   is said, never refused. The card names the target.

   Enter rolls. Escape cancels. The narrator who wants none of this turns
   "Ask before rolling" off in settings and gets the old behaviour back. */

import { esc } from './dom.js';
import { state } from './state.js';
import { checkLabel } from './character.js';
import { trayModel, trayChoose, trayResult } from '../../scripts/check20/tray.js';
import { tokenFeet, writtenRange, targetReadout, targetTag, scaleOf, readoutLine } from './ranges.js';
import { rangeBands } from './ruler.js';
import { startTargetPick, cancelTargetPick } from './targeting.js';
import { warnDefense } from './defensenotice.js';

let el = null;
let pending = null;

/* Each document the tray has been shown in listens for its keys once. */
const keyed = new WeakSet();
function listenKeys(doc) {
  if (keyed.has(doc)) return;
  keyed.add(doc);
  doc.addEventListener('keydown', e => {
    if (el.hidden || el.ownerDocument !== doc) return;
    if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commit(); }
  });
}

/* The tray is one element. It sits in the document the roll came from: the
   table's, or the popped-out sheet's, where it centres on the sheet (S14). */
function ensure(doc = document) {
  if (!el) {
    el = doc.createElement('div');
    el.className = 'traymodal';
    el.hidden = true;
    el.addEventListener('click', e => { if (e.target === el) cancel(); });
  }
  if (el.ownerDocument !== doc || !el.parentNode) doc.body.appendChild(el);
  listenKeys(doc);
  return el;
}

function cancel() {
  if (el) el.hidden = true;
  pending = null;
}

function commit() {
  if (!pending) return;
  const typeEl = el.querySelector('[data-tray-dmgtype]');
  const out = trayResult(pending.model, pending.roll, {
    key: el.querySelector('[data-tray-check]')?.value || null,
    extra: +el.querySelector('[data-tray-mod]').value || 0,
    rollType: el.querySelector('[data-tray-adv].on')?.dataset.trayAdv || 'flat',
    formula: el.querySelector('[data-tray-dmg]')?.value ?? '',
    type: typeEl ? typeEl.value : undefined,
    // S9: a cast may go without its Mana, as the Companion's always could.
    spend: el.querySelector('[data-tray-spend]') ? el.querySelector('[data-tray-spend]').checked : undefined,
  });
  // B12: the card names the target, and carries how far it was.
  const aimed = aimNow();
  if (aimed) {
    out.target = aimed.name;
    const tag = targetTag(aimed.rd);
    if (tag) out.tags = [...(out.tags || []), tag];
  }
  // The Narrator is told when the damage type meets the target's defense (non-blocking).
  if (out.damage?.type) warnDefense(pending.target, out.damage.type);
  const done = pending.done;
  cancel();
  done(out);
}

const signed = v => `${v >= 0 ? '+' : ''}${v}`;

/* ---- the target (B12) ----

   `opts.aim` is { range, from }: the weapon's or spell's written range, and
   a function giving the token the roll is made from (or null when that
   character has none on this map). Read when the tray draws the row, not
   when it opened, so a token moved since is measured where it stands now. */

const tokenName = it => String(it?.name || '').trim() || 'a token';

/** A token measured from the one aiming, now: the readout targetReadout gives. */
function measureTo(tgt, aim) {
  const from = aim?.from?.() || null;
  const bands = rangeBands();
  const scale = scaleOf(state);
  const dist = from
    ? tokenFeet(from, tgt, { gridSize: state.grid?.size || 50, per: scale.per, iso: state.grid?.type === 'iso', diag: scale.diag })
    : NaN;
  return targetReadout(dist, writtenRange(aim?.range, bands), bands, scale);
}

/** The picked target, measured now, or null when none is picked. */
function aimNow() {
  const t = pending?.target;
  if (!t) return null;
  const tgt = state.items.find(i => i.id === t.id) || t;
  return { name: tokenName(tgt), rd: measureTo(tgt, pending.aim) };
}

function showTarget() {
  if (!el) return;
  const nameEl = el.querySelector('[data-tray-target]');
  const noteEl = el.querySelector('[data-tray-targetnote]');
  const clearEl = el.querySelector('[data-tray-unaim]');
  if (!nameEl || !noteEl) return;
  const a = aimNow();
  nameEl.textContent = a ? a.name : 'None';
  nameEl.classList.toggle('none', !a);
  if (clearEl) clearEl.hidden = !a;
  noteEl.hidden = !a;
  noteEl.classList.remove('in', 'out');
  if (!a) { noteEl.textContent = ''; return; }
  noteEl.textContent = readoutLine(a.rd);
  if (a.rd.verdict === 'in' || a.rd.verdict === 'out') noteEl.classList.add(a.rd.verdict);
}

function aimRow() {
  return `
      <div class="trayrow">
        <label>Target</label>
        <div class="traytargetbox">
          <span class="traytargetname none" data-tray-target>None</span>
          <button class="icobtn" data-tray-unaim title="No target" hidden>
            <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
          <button class="tbbtn" data-tray-aim title="Click a token on the map. Escape cancels.">Pick on map</button>
        </div>
      </div>
      <div class="traytargetnote" data-tray-targetnote hidden></div>`;
}

function wireAim() {
  const pickEl = el.querySelector('[data-tray-aim]');
  if (!pickEl) return;
  pickEl.onclick = () => {
    const mine = pending;
    if (!mine) return;
    el.hidden = true;
    startTargetPick(it => {
      if (pending !== mine) return;
      mine.target = it;
      el.hidden = false;
      showTarget();
      el.querySelector('[data-tray-roll]')?.focus();
    }, () => {
      if (pending !== mine) return;
      el.hidden = false;
    }, it => readoutLine(measureTo(it, mine.aim)));
  };
  el.querySelector('[data-tray-unaim]').onclick = () => {
    if (pending) pending.target = null;
    showTarget();
  };
}

/**
 * Ask about a roll, then hand the finished shape back.
 *
 * @param {object} roll   what rollCheck would have been given
 * @param {object} [opts] see trayModel() in scripts/check20/tray.js:
 *   `desc`, `forcedBy`, `costNote`, `warn` (shown in red; the roll is still
 *   offered, because it is the narrator's call and a greyed-out button that
 *   explains nothing reads as a broken app), `actionLabel`, `checks`,
 *   `modFor`, `disFor`
 * @param {(roll: object) => void} done  called with the roll to make
 */
export function askRoll(roll, opts, done) {
  // Turned off in settings: straight through, exactly as before.
  if (!state.settings?.askBeforeRoll) return done(roll);

  ensure(opts?.home?.ownerDocument || document);
  // A pick still open from an earlier tray is that tray's, not this one's.
  cancelTargetPick();
  const model = trayModel(roll, opts || {});
  pending = { roll, done, model, aim: opts?.aim || null, target: null };
  const c = model.checks;

  el.innerHTML = `
    <div class="traybox">
      <div class="trayhead">
        <h4>${esc(model.title)}</h4>
        <button class="icobtn" data-tray-close title="Cancel">
          <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      ${model.cost ? `<div class="traycost">${esc(model.cost)}</div>` : ''}
      ${model.warn ? `<div class="traywarn">${esc(model.warn)}</div>` : ''}
      ${model.desc ? `<p class="traydesc">${esc(model.desc)}</p>` : ''}

      ${c ? `
      <div class="trayrow">
        <label>Check</label>
        <select data-tray-check title="${esc(c.why || 'Which check this rolls against')}">
          ${c.suggested.length ? `<optgroup label="${esc(c.whyShort)}">
            ${c.suggested.map(x => `<option value="${x.key}"${x.key === c.key ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}
          </optgroup>` : ''}
          <optgroup label="Any other check">
            ${c.others.map(x => `<option value="${x.key}"${x.key === c.key ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}
          </optgroup>
        </select>
      </div>
      ${c.why ? `<div class="traywhy">${esc(c.why)}</div>` : ''}` : ''}
${pending.aim ? aimRow() : ''}

      <div class="trayrow">
        <label>Modifier</label>
        <span class="traybase" title="What the sheet says">${signed(model.base)}</span>
        <span class="trayplus">+</span>
        <input type="number" data-tray-mod value="0" step="1"
          title="A temporary bonus or penalty: a buff, a tweaked weapon, a narrator's call">
      </div>

      <div class="trayrow">
        <label>Roll</label>
        <div class="trayadv">
          <button data-tray-adv="adv"${model.rollType === 'adv' ? ' class="on"' : ''}>Advantage</button>
          <button data-tray-adv="flat"${model.rollType === 'flat' ? ' class="on"' : ''}>Normal</button>
          <button data-tray-adv="dis"${model.rollType === 'dis' ? ' class="on"' : ''}>Disadvantage</button>
        </div>
      </div>
      ${model.forcedText ? `<div class="trayforced">${esc(model.forcedText)}</div>` : ''}

      ${model.damage ? `
      <div class="trayrow">
        <label>Damage</label>
        <input type="text" data-tray-dmg value="${esc(model.damage.formula)}" placeholder="none"
          title="Rolled with the attack. Edit it for a buff or a different weapon.">
        <input type="text" data-tray-dmgtype value="${esc(model.damage.type)}"
          class="traytype" placeholder="type">
      </div>` : ''}

      ${model.spend?.optional ? `
      <div class="trayrow trayspend">
        <label>Mana</label>
        <div class="trayspendbox"><label><input type="checkbox" data-tray-spend checked> Spend ${model.spend.cost} Mana</label></div>
      </div>` : ''}

      <div class="trayacts">
        <button class="tbbtn ${model.warn ? 'tb-init' : 'tb-atk'}" data-tray-roll>${esc(model.actionLabel)}</button>
      </div>
      <div class="trayhint">Enter rolls · Escape cancels</div>
    </div>`;

  el.hidden = false;

  el.querySelector('[data-tray-close]').onclick = cancel;
  el.querySelector('[data-tray-roll]').onclick = commit;
  wireAim();
  el.querySelectorAll('[data-tray-adv]').forEach(b => b.addEventListener('click', () => {
    el.querySelectorAll('[data-tray-adv]').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
  }));

  const checkEl = el.querySelector('[data-tray-check]');
  if (checkEl) checkEl.addEventListener('change', () => {
    // The modifier shown follows the check, and so does anything forcing
    // Disadvantage: Blind hits some checks and not others.
    const now = el.querySelector('[data-tray-adv].on')?.dataset.trayAdv || 'flat';
    pending.model = trayChoose(pending.model, checkEl.value, now);
    const m = pending.model;
    el.querySelector('.traybase').textContent = signed(m.base);
    el.querySelector('.trayforced')?.remove();
    if (m.forcedText) {
      const d = document.createElement('div');
      d.className = 'trayforced';
      d.textContent = m.forcedText;
      el.querySelector('.trayadv').closest('.trayrow').after(d);
    }
    el.querySelectorAll('[data-tray-adv]').forEach(x => x.classList.toggle('on', x.dataset.trayAdv === m.rollType));
  });

  const modEl = el.querySelector('[data-tray-mod]');
  modEl.focus();
  modEl.select();
}

/** The label for the check a roll is using, for a tray title. */
export const castLabel = key => checkLabel(key);
