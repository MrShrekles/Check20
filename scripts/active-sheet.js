/* Active Sheet - mobile-first gameplay runner */

const DATA_BASE = window.location.pathname.includes('/companion/') ? '../data/' : 'data/';

// ── PWA INSTALL ───────────────────────────────────────────────────────────────
let _installPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    _installPrompt = e;
    // Reveal the install button if settings are already open
    _syncInstallUI();
});
window.addEventListener('appinstalled', () => {
    _installPrompt = null;
    _syncInstallUI();
});
function _syncInstallUI() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
        || window.navigator.standalone === true;
    document.getElementById('settings-app-installed')?.toggleAttribute('hidden', !isStandalone);
    document.getElementById('settings-app-installable')?.toggleAttribute('hidden', isStandalone || !_installPrompt);
    document.getElementById('settings-app-unavailable')?.toggleAttribute('hidden', isStandalone || !!_installPrompt);
}
const titleCase = s => s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/ \w/g, c => c.toUpperCase()) : '';

// ── CHECKS ────────────────────────────────────────────────────────────────────

const CHECKS = {
    physical: [
        { key: 'agi', label: 'Agility', mod: 0, bonus: 0, armorBonus: 0 },
        { key: 'cra', label: 'Crafting', mod: 0, bonus: 0, armorBonus: 0 },
        { key: 'ste', label: 'Stealth', mod: 0, bonus: 0, armorBonus: 0 },
        { key: 'str', label: 'Strength', mod: 0, bonus: 0, armorBonus: 0 },
        { key: 'sur', label: 'Survival', mod: 0, bonus: 0, armorBonus: 0 },
    ],
    mental: [
        { key: 'inf', label: 'Influence', mod: 0, bonus: 0, armorBonus: 0 },
        { key: 'int', label: 'Intellect', mod: 0, bonus: 0, armorBonus: 0 },
        { key: 'lck', label: 'Luck', mod: 0, bonus: 0, armorBonus: 0 },
        { key: 'obs', label: 'Observation', mod: 0, bonus: 0, armorBonus: 0 },
        { key: 'spi', label: 'Spirit', mod: 0, bonus: 0, armorBonus: 0 },
    ],
};

// Populated at runtime from conditions.json
let CONDITION_GROUPS    = {};
let CONDITION_EFFECTS   = {};
let CONDITION_DURATIONS = {};
let conditionsData = null;   // conditions.json as loaded, for the sheet host's data('conditions')

async function loadConditions() {
    try {
        const data = await (await fetch(DATA_BASE + 'conditions.json')).json();
        conditionsData = Array.isArray(data) ? data : null;
        CONDITION_GROUPS    = {};
        CONDITION_EFFECTS   = {};
        CONDITION_DURATIONS = {};
        data.forEach(c => {
            if (!CONDITION_GROUPS[c.category]) CONDITION_GROUPS[c.category] = [];
            CONDITION_GROUPS[c.category].push(c.name);
            CONDITION_EFFECTS[c.name]   = c.effect   || '';
            CONDITION_DURATIONS[c.name] = c.duration || '';
        });
        sheetStale();   // Play and Rules read the conditions (S12)
    } catch(e) { console.warn('[ARC] Could not load conditions:', e); }
}

// Which conditions force Disadvantage on which checks is the shared tray
// model's (scripts/check20/tray.js, CONDITION_DISADVANTAGE), read by the roll
// tray below; the copy that was here lacked Exhausted.

// ── STATE ─────────────────────────────────────────────────────────────────────

const state = {
    char: {
        name: '', level: 1,
        species: '', age: '', size: '', diet: '', language: '', motivation: '',
        classKey: '', pathName: '', talentName: '',
        speciesLineage: '',
        speciesOption: '',
        speciesFeature: null,  // { name, effect, action, check }
        speciesSubFeature: null,  // { name, effect }
        trinket: '',
        wealth: 0,
        featureOverrides: {},   // { [featureName]: { desc?: string, hideRoll?: bool } }
        theme: { a1: '', a2: '' }, // per-character dual accent colors
        notes: '',   // free-form session/character notes
        npcs: [],   // [{ name, loyalty, notes }]
        favoriteSpells: [],   // spell names marked as favorites
        pressOnUsed: 0,
        longRestUsed: false,
        poUsesMax: 2,
        poResource: 1,
        poMana: 1,
        poArmor: 'd6',
        poHealing: 'd6',
        poDesc: '',
        lrDesc: '',
    },
    resources: {
        hp: { current: 0, max: 0, bonus: 0 },
        armor: { current: 0, max: 0 },
        MN: { current: 0, max: 0 },
        classRes: { current: 0, max: 0, label: 'Resource' },
        custom: [],  // [{ id, label, current, max }]
    },
    checks: structuredClone(CHECKS),
    activeConditions: new Set(),
    equipment: [],
    progression: {
        pathChecked: {},
        talentChecked: {},
        otherGains: [],
        // What each bought step granted (D12): +1 to a check, +1 Mana or +1
        // Class Resource. Keyed the table's way, 'Entry Name:index' with the
        // index counting every step - not by pathChecked's own index - so the
        // table reads it as it is and G0.3 only has the steps to convert.
        //   gains['Boneclad:3'] = { type: 'check', key: 'agi' }
        gains: {},
        xp: 0,
    },
    chat: [],  // [{ type: 'roll'|'msg', text, time }]
};

// ── CHECK20 RULES ─────────────────────────────────────────────────────────────
// The rules are not written in this file any more. They live in
// scripts/check20/ at the site root, shared with Gaslight, and arrive as
// window.Check20 through check20/bridge.js (a module, loaded before this file).
// Advantage, successes, wounds, Mana, the spellcasting check, movement, low
// light, damage through armor, healing, the 15 cap and step grants are all
// theirs; this file only reads its own state into them and writes back.

const C20 = () => window.Check20;

// The bridge is a module and this is a defer script. Both run in document
// order before DOMContentLoaded, so the rules are normally here already - but
// boot waits for them rather than trusting that, and if they never come (the
// file failed to load), says so instead of half-working.
function whenCheck20(fn) {
    if (window.Check20) { fn(); return; }
    let done = false;
    const go = () => { if (done) return; done = true; fn(); };
    document.addEventListener('check20-ready', go, { once: true });
    setTimeout(() => {
        if (done || window.Check20) return go();
        console.error('[ARC] scripts/check20/bridge.js did not load - the sheet cannot work out its rules');
        const note = document.createElement('div');
        note.className = 'chat-toast is-open';
        note.setAttribute('role', 'alert');
        note.textContent = 'The rules failed to load. Check your connection and reload.';
        document.body.appendChild(note);
    }, 6000);
}

// The check total everything rolls with: mod + bonus + armor + step grants,
// capped at 15 (D12). One place, where the companion had nine copies of the
// sum without the cap or the grants.
function checkTotalOf(chk) {
    if (!chk) return 0;
    const C = C20();
    return C.capCheck((chk.mod || 0) + (chk.bonus || 0) + (chk.armorBonus || 0)
        + C.checkGainIn(tableProgression(), chk.key));
}

// This character's path and talent steps in the table's shape (D12, G0.3):
// steps keyed 'Entry Name:index' counting every step, opening ones held,
// grants under the same keys. The phone still stores its steps by its own
// index (pathChecked[j], j counting only bought steps); this translates them
// with the class data, so the grants - which are stored in the table's shape
// already - can be counted the same way the table counts them.
function tableProgression() {
    const C = C20();
    const entries = getClassEntries(state.char.classKey);
    const pathEntry = state.char.pathName ? entries.find(e => e.name === state.char.pathName) : null;
    const talentEntry = state.char.talentName ? entries.find(e => e.name === state.char.talentName) : null;
    return {
        pathChecked: C.heldFromIndexKeyed(pathEntry, 'path', state.progression.pathChecked),
        talentChecked: C.heldFromIndexKeyed(talentEntry, 'talent', state.progression.talentChecked),
        gains: state.progression.gains || {},
    };
}

// ── XP HELPERS ────────────────────────────────────────────────────────────────




// ── EQUIPMENT CATEGORY INFERENCE ─────────────────────────────────────────────

// ── ARMOR CHECK BONUSES ───────────────────────────────────────────────────────

// A worn armor row with no rating of its own takes it from the loaded armor
// catalogue, once, by name. That is filling in data; the arithmetic (which
// gear counts, rating fallbacks, check bonuses, the maximum) is the shared
// recalcGear() in scripts/check20/character.js, the same code the table runs.
function fillArmorRatings() {
    if (!armorData?.length) return;
    (state.equipment || []).forEach(item => {
        if (!C20().isArmor(item) || +item.armorRating || +item.armor) return;
        const found = armorData.find(a => a.name.toLowerCase() === (item.name || '').toLowerCase());
        if (found && +found.armor) item.armorRating = +found.armor;
    });
}

function recalcArmorBonuses() {
    const C = C20();
    fillArmorRatings();
    // phoneGearView maps the phone's own check objects and armor pool into the
    // table's shape, so recalcGear writes armorBonus and res.armor in place.
    // "Magic -1" on gear moves the check this character casts with (S9).
    C.recalcGear(C.phoneGearView(state), { noArmorPenalty: noArmorPenalty(), castKey: getSpellcastingStat() || 'spi' });

    saveState();
    syncUI();
}

// What the class text says about Mana and the spellcasting check (D13), read by
// the shared detector in scripts/check20/detect.js - the regexes that used to
// live here, tightened so "restore +3 Mana" and "give an ally +2 Mana" no
// longer count as a pool. Opening steps always count; later ones once bought.
function spellcasting() {
    return C20().detectSpellcasting(classTextSources());
}

// The class text that counts for this character: class features, opening
// steps, and later steps once bought. Mana, the casting check and armor's
// penalties (S6b A7) are all read from it.
function classTextSources() {
    const C = C20();
    if (!state.char.classKey) return [];
    const entries = getClassEntries(state.char.classKey);
    const held = { ...tableProgression().pathChecked, ...tableProgression().talentChecked };
    return C.spellcastingSources({
        className: state.char.classKey,
        classFeatures: classBaseData.find(c => c.name === state.char.classKey)?.features || [],
        path: state.char.pathName ? entries.find(e => e.name === state.char.pathName) : null,
        talent: state.char.talentName ? entries.find(e => e.name === state.char.talentName) : null,
        held: (name, i) => !!held[C.stepKey(name, i)],
    });
}

// "Suffer no penalties from wearing armor" (the Tank's Heavy), S6b A7.
const noArmorPenalty = () => !!C20().detectNoArmorPenalty?.(classTextSources());

// The check the class casts on, or null when it names none (Spirit, then).
function getSpellcastingStat() {
    // A casting check set by hand at the table wins, as it does there.
    return state.char.castingCheck || spellcasting().cast?.key || null;
}

// Mana max, and since G0.2 the class resource's too: both are where step
// grants land, and this already runs whenever checks, class or steps change.
function calcManaMax() {
    const C = C20();
    const all = [...state.checks.physical, ...state.checks.mental];
    const spirit = all.find(c => c.key === 'spi');
    const det = spellcasting();
    const statKey = det.mana.statBased ? (det.mana.statBased.check || det.cast?.key) : null;
    const mana = C.manaFrom({
        spirit: (spirit?.mod || 0) + (spirit?.bonus || 0),
        detected: det.mana,
        castTotal: statKey ? checkTotalOf(all.find(c => c.key === statKey)) : 0,
        castLabel: statKey ? C.checkLabel(statKey) : '',
        gain: C.manaGainIn(tableProgression()),
        // The table's Mana overrides, carried in the one shape (G0.3).
        flat: state.resources.MN.flat,
        bonus: state.resources.MN.bonus || 0,
    });
    const total = mana.max;
    applyClassResGrants();

    if (total > 0) {
        const oldMax = state.resources.MN.max;
        state.resources.MN.max = total;
        state.resources.MN.current = state.resources.MN.current >= oldMax
            ? total
            : Math.min(state.resources.MN.current, total);
        syncUI();
        saveState();
    }
}

// The class resource is a base the player sets plus what steps granted, kept
// apart the way the table keeps them: `baseMax` is captured once from the old
// maximum, so recomputing never adds the grants on top of themselves.
function applyClassResGrants() {
    const cr = state.resources.classRes;
    if (!Number.isFinite(cr.baseMax)) cr.baseMax = Number.isFinite(cr.max) ? cr.max : 0;
    const max = Math.max(0, cr.baseMax + C20().classResGainIn(tableProgression()));
    if (max === cr.max) return;
    cr.max = max;
    cr.current = Math.min(cr.current, max);
}



// ── CLASS DATA ────────────────────────────────────────────────────────────────

let classBaseData = [];
let classOptData = {};
let weaponsData = [];
let armorData = [];
let damageData = {};   // loaded from damage.json - keyed by damage type name
let damageJson = null; // damage.json whole, for the sheet host's data('damage')
let spellsData = [];   // loaded from spells.json
let spellFilter = 'All';
let spellSearch = '';
let spellSort = 'origin'; // 'name' | 'cost' | 'origin'

async function loadClassData() {
    try {
        const [baseRes, optRes] = await Promise.all([
            fetch(DATA_BASE + 'classes.json'),
            fetch(DATA_BASE + 'class-new.json'),
        ]);
        const baseJson = await baseRes.json();
        const optJson = await optRes.json();
        classBaseData = baseJson?.classes || [];
        classOptData = optJson?.classes || {};
        window.Check20?.noteFreeSteps?.(classOptData);   // which steps are opening ones (R1)
        onClassDataForShape();
        if (state.char.classKey) {
            calcManaMax();
            // The class text can free this character from armor's penalties
            // (S6b A7): worked out again now it is here.
            recalcArmorBonuses();
        }
        probeSheetHost();
        registerClassSources();
        mountPlayPanel();
        mountInventoryPanel();
        mountBioPanel();
        mountLoyaltyPanel();
        mountFeaturesPanel();
        mountSpellsPanel();
        mountProgressionPanel();
        mountRulesPanel();
        watchEditModeOnce();
    } catch (e) { console.warn('Could not load class data', e); }
}

async function loadWeapons() {
    try {
        const [wRes, aRes, dRes] = await Promise.all([
            fetch(DATA_BASE + 'weapons.json'),
            fetch(DATA_BASE + 'armor.json'),
            fetch(DATA_BASE + 'damage.json'),
        ]);
        weaponsData = await wRes.json();
        armorData = await aRes.json();
        const dj = await dRes.json();
        damageData = dj?.types || {};
        damageJson = dj || null;
        window.damageData = damageData; // chat-cards.js offers a card's damage table only when it is here
        recalcArmorBonuses(); // re-run now that armorData is available for rating lookups

        const datalist = document.createElement('datalist');
        datalist.id = 'items-datalist';
        weaponsData.filter(w => !w.npc).forEach(w => {   // no NPC gear in the suggestions
            const opt = document.createElement('option');
            opt.value = w.name;
            datalist.appendChild(opt);
        });
        armorData.forEach(a => {
            const opt = document.createElement('option');
            opt.value = a.name;
            datalist.appendChild(opt);
        });
        document.body.appendChild(datalist);
    } catch (e) { console.warn('Could not load equipment data', e); }
}

// Every entry of a class, drafts included. The phone stores the class as its
// display name ('Mage'); the data is keyed lower-case. The lookup is the shared
// one (scripts/check20/sheet/lookups.js); this adapter only lower-cases the key
// and keeps the drafts, which the shared classEntriesIn leaves out.
function getClassEntries(className) {
    return C20().allEntriesIn(classOptData, (className || '').toLowerCase());
}



// ── WEAPON MODAL ──────────────────────────────────────────────────────────────
// DAMAGE_TYPES / RANGES now live in chat-cards.js (shared with narrator.js).


let weaponModalItem = null;
let weaponModalIndex = -1;








// ── SPELLS PANEL ──────────────────────────────────────────────────────────────

async function loadSpells() {
    try {
        const res = await fetch(DATA_BASE + 'spells.json');
        spellsData = await res.json();
    } catch (e) { console.warn('Could not load spells', e); }
}






// ── ROLL TRAY ─────────────────────────────────────────────────────────────────
// One tray for every roll the sheet makes - a check, a feature, a spell, a
// weapon, Recover Mana - where there used to be three modals that each asked
// part of it (G0.6). What it asks is the shared model in
// scripts/check20/tray.js, the same one the Gaslight table's tray reads:
//
//   which check, and why   the item's own checks as chips, any other in a list
//   a temporary modifier   the sheet's number, plus whatever you type
//   Advantage              asked every time; a condition forcing Disadvantage
//                          still does, and is named, but can be overruled
//   damage                 editable, rolled with the check on one card
//   Mana                   what it costs and what you have; short is "Cast
//                          anyway", the narrator's call, never a dead button
//
// It lives in the roll drawer, the phone's bottom sheet, so it opens under the
// thumb. The roll it makes is the shared rollMessage(), so the card it posts is
// the same shape the table posts.

let _tray = null;   // { roll, model, input: { extra, formula, type, spend }, done }

const trayModFor = key => checkTotalOf(allChecks().find(c => c.key === key));
const trayDisFor = key => C20().disadvantageFrom([...state.activeConditions], key);

function openTray(roll, opts, done) {
    const C = C20();
    const base = { charName: state.char.name || '', conditions: [...state.activeConditions], ...roll };
    const model = C.trayModel(base, { modFor: trayModFor, disFor: trayDisFor, ...opts });
    // B14b: "Ask before rolling" off on this device (Settings): the roll goes
    // out as the tray would have sent it untouched, as at the table.
    if (C.askBeforeRolling && !C.askBeforeRolling()) return done(C.trayAsIs(model, base));
    _tray = {
        roll: base, model, done,
        input: { extra: 0, formula: model.damage?.formula || '', type: model.damage?.type || '', spend: true },
    };
    document.getElementById('drawer-title').textContent = model.title;
    renderTray();
    els.rollDrawer.inert = false;
    els.rollDrawer.removeAttribute('aria-hidden');
    els.rollDrawer.classList.add('is-open');
    // Never autofocus: on mobile it opens the keyboard on top of the roll buttons
}

function renderTray() {
    const body = document.getElementById('roll-tray-body');
    if (!body || !_tray) return;
    const m = _tray.model, inp = _tray.input, c = m.checks;
    const otherSel = c && !c.suggested.some(x => x.key === m.key) ? m.key : '';
    const active = [...state.activeConditions];

    body.innerHTML = `
        ${m.cost ? `<div class="tray-cost">${escHtml(m.cost)}</div>` : ''}
        ${m.warn ? `<div class="tray-warn">⚠ ${escHtml(m.warn)}</div>` : ''}
        ${m.desc ? `<p class="tray-desc">${escHtml(m.desc).replace(/\[\[([^\]]+)\]\]/g, '<b>$1</b>')}</p>` : ''}

        ${c ? `<div class="wm-section">
            <div class="wm-label">${escHtml(c.suggested.length ? c.whyShort : 'Check')}</div>
            ${c.suggested.length ? `<div class="drawer-check-chips">${c.suggested.map(x =>
                `<button class="drawer-check-chip${x.key === m.key ? ' is-sel' : ''}" type="button" data-tray-key="${x.key}">
                    ${escHtml(x.label)}<span class="dcc-val">${fmtSigned(x.mod)}</span></button>`).join('')}</div>` : ''}
            <select class="tray-other" data-tray-other aria-label="Any other check">
                <option value="">${c.suggested.length ? 'Any other check…' : 'Choose a check…'}</option>
                ${c.others.map(x => `<option value="${x.key}"${x.key === otherSel ? ' selected' : ''}>${escHtml(x.label)} ${fmtSigned(x.mod)}</option>`).join('')}
            </select>
            ${c.why ? `<p class="tray-why">${escHtml(c.why)}</p>` : ''}
        </div>` : ''}

        <div class="roll-compact-row">
            <div class="field tray-base-field">
                <span class="field-label">Sheet</span>
                <output class="tray-base" title="What the sheet says">${fmtSigned(m.base)}</output>
            </div>
            <label class="field roll-mod-field">
                <span class="field-label">Temporary</span>
                <input data-tray-extra type="number" inputmode="numeric" step="1" value="${inp.extra}"
                    title="A buff, a tweaked weapon, a narrator's call" />
            </label>
        </div>

        <div class="roll-seg" role="group" aria-label="Roll type">
            <button class="roll-seg-btn${m.rollType === 'adv' ? ' is-sel' : ''}" type="button" data-seg="adv">Advantage</button>
            <button class="roll-seg-btn${m.rollType === 'flat' ? ' is-sel' : ''}" type="button" data-seg="flat">Normal</button>
            <button class="roll-seg-btn${m.rollType === 'dis' ? ' is-sel' : ''}" type="button" data-seg="dis">Disadvantage</button>
        </div>
        ${m.forcedText ? `<div class="tray-forced">${escHtml(m.forcedText)}</div>` : ''}

        ${active.length ? `<div class="drawer-conditions">
            <div class="drawer-cond-label">⚠ Active Conditions</div>
            <div class="drawer-cond-list">${active.map(name => `<div class="drawer-cond-entry">
                <span class="drawer-cond-name">${escHtml(condChip(name))}</span>
                ${CONDITION_EFFECTS[name] ? `<span class="drawer-cond-effect">${escHtml(CONDITION_EFFECTS[name])}</span>` : ''}
            </div>`).join('')}</div>
        </div>` : ''}

        ${m.damage ? `<div class="wm-section">
            <div class="wm-label">Damage</div>
            <div class="frm-damage-inputs">
                <input class="frm-dmg-field" data-tray-dmg type="text" value="${escHtml(inp.formula)}" placeholder="none" autocomplete="off"
                    title="Rolled with the check. Edit it for a buff or a different weapon." />
                <input class="frm-dmg-field frm-dmg-type" data-tray-dmgtype type="text" value="${escHtml(inp.type)}" placeholder="Type" autocomplete="off" />
            </div>
        </div>` : ''}

        ${m.spend?.optional ? `<label class="tray-spend">
            <input type="checkbox" data-tray-spend${inp.spend ? ' checked' : ''} /> Spend ${m.spend.cost} Mana
        </label>` : ''}

        <div class="frm-btn-row">
            <button class="primary-btn${m.warn ? ' is-warn' : ''}" type="button" data-tray-roll>${escHtml(m.actionLabel)}</button>
            ${m.damageOnly && m.damage ? '<button class="frm-roll-btn frm-roll-btn--dmg" type="button" data-tray-dmgonly>Damage only</button>' : ''}
        </div>`;
}

function trayPick(key) {
    if (!_tray || !key) return;
    _tray.model = C20().trayChoose(_tray.model, key, _tray.model.rollType);
    renderTray();
}

function trayCommit() {
    if (!_tray) return;
    const t = _tray;
    const out = C20().trayResult(t.model, t.roll, {
        key: t.model.key, extra: t.input.extra, rollType: t.model.rollType,
        formula: t.input.formula, type: t.input.type, spend: t.input.spend,
    });
    closeDrawer();
    t.done(out);
}

// Damage without a check: a feature that only does something.
function trayDamageOnly() {
    if (!_tray) return;
    const t = _tray;
    const roll = C20().rollFormula(t.input.formula || '');
    if (!roll) return;
    closeDrawer();
    state.chat.unshift({
        type: 'feature', time: chatTimestamp(),
        charName: state.char.name || '',
        name: t.roll.labelBase || t.roll.label || 'Feature',
        tags: [...(t.roll.tags || []), `Dmg: ${roll.notation}${t.input.type ? ` (${t.input.type})` : ''}`],
        desc: t.roll.note || '',
        diceRolls: [{ notation: roll.notation, total: roll.total, faces: roll.faces, bonus: roll.bonus, type: t.input.type }],
    });
    if (state.chat.length > 100) state.chat.length = 100;
    saveState();
    setActivePanel('chat');
}

function bindTray() {
    const body = document.getElementById('roll-tray-body');
    if (!body) return;
    body.addEventListener('click', e => {
        const chip = e.target.closest('[data-tray-key]');
        if (chip) return trayPick(chip.dataset.trayKey);
        const seg = e.target.closest('[data-seg]');
        if (seg && _tray) {
            _tray.model = { ..._tray.model, rollType: seg.dataset.seg };
            body.querySelectorAll('[data-seg]').forEach(b => b.classList.toggle('is-sel', b === seg));
            return;
        }
        if (e.target.closest('[data-tray-roll]')) return trayCommit();
        if (e.target.closest('[data-tray-dmgonly]')) return trayDamageOnly();
    });
    body.addEventListener('change', e => {
        if (e.target.matches('[data-tray-other]')) trayPick(e.target.value);
        if (e.target.matches('[data-tray-spend]') && _tray) _tray.input.spend = e.target.checked;
    });
    body.addEventListener('input', e => {
        if (!_tray) return;
        if (e.target.matches('[data-tray-extra]')) _tray.input.extra = Number(e.target.value) || 0;
        if (e.target.matches('[data-tray-dmg]')) _tray.input.formula = e.target.value;
        if (e.target.matches('[data-tray-dmgtype]')) _tray.input.type = e.target.value;
    });
}

// Roll what the tray gave back and post it. `after` sees the message once the
// dice have landed and before it is posted - Recover Mana needs the total.
function postTrayRoll(out, after) {
    const msg = { ...C20().rollMessage(out), time: chatTimestamp() };
    after?.(msg);
    state.chat.unshift(msg);
    if (state.chat.length > 100) state.chat.length = 100;
    saveState();
    setActivePanel('chat');
    return msg;
}

const escHtml = s => C20().escHtml(s);







// ── REFERENCE PANEL ───────────────────────────────────────────────────────────

// REF_ACTIONS defined in chat-cards.js (shared)







// ── SETTINGS & THEME ──────────────────────────────────────────────────────────

const DEFAULT_A1 = '#4c6e6e';  // teal-light
const DEFAULT_A2 = '#b8860b';  // dark goldenrod

function applyTheme() {
    const t  = state.char.theme || {};
    const a1 = t.a1 || t.accent || DEFAULT_A1;
    const a2 = t.a2 || DEFAULT_A2;
    // One shared rule for what a pair means (scripts/check20/accent.js): the
    // raw colours, their fills, and text colours clamped to 4.5:1 per theme.
    C20().applyAccentVars(document.documentElement, { a1, a2 });
}

function buildThemeSliders(a1, a2) {
    const sl1 = hexToSL(a1), sl2 = hexToSL(a2);
    const row = (key, hex, sl) => `
        <div class="theme-slider-row">
            <span class="theme-slider-label">H</span>
            <input type="range" class="hue-slider" id="hue-${key}" min="0" max="359" value="${hexToHue(hex)}" />
        </div>
        <div class="theme-slider-row">
            <span class="theme-slider-label">S</span>
            <input type="range" class="hue-slider" id="sat-${key}" min="0" max="100" value="${sl.s}" />
        </div>
        <div class="theme-slider-row">
            <span class="theme-slider-label">L</span>
            <input type="range" class="hue-slider" id="lit-${key}" min="0" max="100" value="${sl.l}" />
            <span class="hue-preview" id="prev-${key}" style="background:${hex}"></span>
        </div>`;
    const presets = C20().PRESETS.map(p => `
        <button type="button" class="theme-preset" data-a1="${p.a1}" data-a2="${p.a2}" title="${p.name}" aria-label="${p.name}"
            style="background:linear-gradient(135deg, ${p.a1} 50%, ${p.a2} 50%)"></button>`).join('');
    return `
        <div class="wm-label">Presets</div>
        <div class="theme-presets">${presets}</div>
        <div class="wm-label u-mt-12">Primary</div>
        ${row('a1', a1, sl1)}
        <div class="wm-label u-mt-12">Secondary</div>
        ${row('a2', a2, sl2)}
        <button id="btn-reset-theme" class="settings-action-btn settings-action-btn--reset-theme">↺ Reset to Default Theme</button>`;
}

function wireThemeSliders(getA1, getA2, onSave) {
    function updateColor(key) {
        const h = parseInt(document.getElementById(`hue-${key}`)?.value || '210', 10);
        const s = parseInt(document.getElementById(`sat-${key}`)?.value || '65', 10);
        const l = parseInt(document.getElementById(`lit-${key}`)?.value || '60', 10);
        const hex = hslToHex(h, s, l);
        const prev = document.getElementById(`prev-${key}`);
        if (prev) prev.style.background = hex;
        onSave(key === 'a1' ? hex : getA1(), key === 'a2' ? hex : getA2());
    }
    ['a1', 'a2'].forEach(key => {
        ['hue','sat','lit'].forEach(prefix => {
            document.getElementById(`${prefix}-${key}`)?.addEventListener('input', () => updateColor(key));
        });
    });
    document.querySelectorAll('#theme-swatches .theme-preset').forEach(btn => btn.addEventListener('click', () => {
        const { a1, a2 } = btn.dataset;
        onSave(a1, a2);
        const container = document.getElementById('theme-swatches');
        if (container) {
            container.innerHTML = buildThemeSliders(a1, a2);
            wireThemeSliders(() => state.char.theme?.a1 || DEFAULT_A1, () => state.char.theme?.a2 || DEFAULT_A2, onSave);
        }
    }));
    document.getElementById('btn-reset-theme')?.addEventListener('click', () => {
        onSave(DEFAULT_A1, DEFAULT_A2);
        const container = document.getElementById('theme-swatches');
        if (container) {
            container.innerHTML = buildThemeSliders(DEFAULT_A1, DEFAULT_A2);
            wireThemeSliders(() => DEFAULT_A1, () => DEFAULT_A2, onSave);
        }
    });
}

function openSettings() {
    const container = document.getElementById('theme-swatches');
    if (container) {
        const t  = state.char.theme || {};
        const a1 = t.a1 || t.accent || DEFAULT_A1;
        const a2 = t.a2 || DEFAULT_A2;
        container.innerHTML = buildThemeSliders(a1, a2);
        wireThemeSliders(
            () => state.char.theme?.a1 || DEFAULT_A1,
            () => state.char.theme?.a2 || DEFAULT_A2,
            (na1, na2) => setTheme(na1, na2)
        );
    }
    document.getElementById('reset-confirm').hidden = true;
    document.getElementById('btn-reset-char').hidden = false;
    _syncInstallUI();
    document.getElementById('settings-modal').hidden = false;
}

// The save file Settings exports: the same contents the old Bio Export button
// wrote (it went with the old Bio markup, S12).
function exportSave() {
    const payload = JSON.stringify({
        char: state.char,
        resources: state.resources,
        checks: state.checks,
        activeConditions: [...state.activeConditions],
        equipment: state.equipment,
        progression: state.progression,
    }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.char.name || 'character'}-active-sheet.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function closeSettings() {
    document.getElementById('settings-modal').hidden = true;
}

function setTheme(a1, a2) {
    if (!state.char.theme) state.char.theme = {};
    state.char.theme.a1 = a1;
    state.char.theme.a2 = a2;
    applyTheme();
    saveState();
}

// ── TABLE MOOD (one-sheet S13) ────────────────────────────────────────────────
// The Narrator's colours for the scene, from the room document's `mood`: the
// frame and the edges of the screen (styles/mood.css). The character's own
// colours stay on their sheet. Each player can switch it off for this device
// (the same switch as the Gaslight table here). scripts/check20/mood.js.
let _roomMood = null;
function wearRoomMood(m) {
    _roomMood = m || null;
    C20().applyMoodVars?.(document.documentElement, _roomMood);
}

function bindSettings() {
    document.getElementById('btn-settings')?.addEventListener('click', openSettings);
    const moodToggle = document.getElementById('mood-on-toggle');
    if (moodToggle) {
        moodToggle.checked = !C20().moodOff?.();
        moodToggle.addEventListener('change', () => {
            C20().setMoodOff?.(!moodToggle.checked);
            wearRoomMood(_roomMood);
        });
    }
    // B14b: the table's "Ask before rolling", for this device.
    const askToggle = document.getElementById('ask-roll-toggle');
    if (askToggle) {
        askToggle.checked = C20().askBeforeRolling?.() !== false;
        askToggle.addEventListener('change', () => C20().setAskBeforeRolling?.(askToggle.checked));
    }
    document.getElementById('settings-close')?.addEventListener('click', closeSettings);
    document.getElementById('settings-scrim')?.addEventListener('click', closeSettings);

    document.getElementById('btn-install-app')?.addEventListener('click', async () => {
        if (!_installPrompt) return;
        _installPrompt.prompt();
        const { outcome } = await _installPrompt.userChoice;
        if (outcome === 'accepted') _installPrompt = null;
        _syncInstallUI();
    });

    document.getElementById('btn-export-settings')?.addEventListener('click', () => {
        closeSettings();
        exportSave();
    });

    document.getElementById('btn-reset-char')?.addEventListener('click', () => {
        document.getElementById('reset-confirm').hidden = false;
        document.getElementById('btn-reset-char').hidden = true;
    });

    document.getElementById('btn-reset-cancel')?.addEventListener('click', () => {
        document.getElementById('reset-confirm').hidden = true;
        document.getElementById('btn-reset-char').hidden = false;
    });

    document.getElementById('btn-reset-confirm')?.addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEY);
        location.reload();
    });
}

// ── SPECIES DATA & PICKER ─────────────────────────────────────────────────────

let allSpeciesData = [];

async function loadSpeciesData() {
    if (allSpeciesData.length) return;
    try {
        const res = await fetch(DATA_BASE + 'species.json');
        const json = await res.json();
        allSpeciesData = json?.species || [];
    } catch (e) { console.warn('Could not load species data', e); }
}

// Picker internal state
const sp = { level: 'lineage', lineage: '', option: '', selName: '', selObj: null };












// ── FEATURES PANEL TABS ───────────────────────────────────────────────────────

function setFeatTab(target) {
    document.querySelectorAll('.feat-tab').forEach(t =>
        t.classList.toggle('is-active', t.dataset.featTab === target));
    document.querySelectorAll('.feat-tab-content').forEach(c =>
        c.classList.toggle('is-active', c.id === `feat-tab-${target}`));
    if (target !== 'class') closeFeaturePicker();
    if (state.char) state.char.featTab = target;
}

function bindFeatTabs() {
    document.querySelectorAll('.feat-tab').forEach(tab => {
        tab.addEventListener('click', () => setFeatTab(tab.dataset.featTab));
    });
}

// ── SPECIES VIEW ──────────────────────────────────────────────────────────────


// ── CLASS VIEW (Features panel) ───────────────────────────────────────────────

const sectionCollapsed = {};


function esc(str) { return String(str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }



// ── PROGRESSION PANEL ─────────────────────────────────────────────────────────



// ── STEP GRANTS ───────────────────────────────────────────────────────────────
// Every path or talent step past the opening one grants +1 to a check (no check
// above 15), +1 Mana, or +1 Class Resource - the glossary's Progression rule,
// and D12. The table asks the same question with the same three answers.
// Resolves with the grant, or null for "decide later".
let _stepGainOpen = false;



// ── DRAG REORDER ──────────────────────────────────────────────────────────────



// ── EQUIPMENT ─────────────────────────────────────────────────────────────────

// ── ITEM DETAIL MODAL ───────────────────────────────────────
// Read-only look at an item without leaving the inventory list.




// What the last Equip / Unequip moved, shown as a line above the Equipped list
// until the next change (the phone has no toast).
let equipSaid = '';

// A weapon swap is an Off-Action. Worth a line in the log only while a fight runs.
const fightRunning = () => (_lastEncounterData?.encounter || []).length > 0;




// ── INVENTORY ─────────────────────────────────────────────────────────────────



// ── CHAT ──────────────────────────────────────────────────────────────────────

// chatTimestamp is in chat-cards.js

function pushChat(text, _unused = 'msg', stay = false) {
    state.chat.unshift({ type: 'msg', text, time: chatTimestamp() });
    if (state.chat.length > 100) state.chat.length = 100;
    saveState();
    if (!stay) setActivePanel('chat');
}


function pushChatFeature({ name, tags, desc, upgrades }) {
    state.chat.unshift({
        type: 'feature', time: chatTimestamp(),
        charName: state.char.name || '',
        name,
        tags: tags || [],
        desc: desc || '',
        diceRolls: parseDiceFromText(desc),
        upgrades: upgrades || [],
    });
    if (state.chat.length > 100) state.chat.length = 100;
    saveState();
    setActivePanel('chat');
}

// fmtSigned / chatTimestamp / rollDiceNotation / autoTableRolls are in
// chat-cards.js; every card is drawn by its renderChatCard().

// One die the size of the table, posted as the shared 'table' card: the same
// rule as the table's (scripts/check20/rulesref.js tableRoll, S10). It was a
// d6 posted as a feature card here.
function rollDamageTable(damageType, { times = 1 } = {}) {
    const msg = C20().tableRoll?.(damageData, damageType, {
        times, charName: state.char.name || '', effectOf: r => CONDITION_EFFECTS[r] || '',
    });
    if (!msg) return;
    hostPost({ ...msg, time: chatTimestamp() });
}


function renderChat() {
    if (localStorage.getItem('arc-room') && sharedChatMsgs.length) {
        renderSharedChat();
        return;
    }
    const el = document.getElementById('chat-log');
    if (!el) return;
    el.innerHTML = '';
    if (!state.chat.length) {
        const li = document.createElement('li');
        li.className = 'chat-empty';
        li.textContent = 'No messages yet. Rolls will appear here.';
        el.appendChild(li);
        return;
    }
    // Every type goes through the shared card (chat-cards.js renderChatCard,
    // drawn by scripts/check20/cards.js), the same one the table draws.
    state.chat.forEach(entry => {
        const li = document.createElement('li');
        if (chatIsPlain(entry)) li.className = 'chat-entry--msg';
        li.innerHTML = renderChatCard(entry);
        el.appendChild(li);
    });
}

// A plain message rather than a card keeps the page's bubble around it.
function chatIsPlain(m) {
    return !(window.Check20?.CARD_TYPES || []).includes(m?.type) || m.type === 'msg';
}

// ── PERSISTENCE ───────────────────────────────────────────────────────────────

const STORAGE_KEY = 'arc-active-sheet';

// ── ONE CHARACTER SHAPE (G0.3) ────────────────────────────────────────────────
// What is saved is the shape both apps share (scripts/check20/shape.js), not
// this page's own: Gaslight and the cloud read it as it is. The sheet still
// works in its own shape in memory - checks as two arrays, MN, steps by the
// index its Progression list uses - and converts at the edge, here.
//
// One wrinkle. The saved step keys count every step in an entry; this page's
// count only the steps it sells. For the three entries with two opening steps
// the conversion needs the class data, which arrives after the sheet has
// loaded. So until it does, the keys that were loaded are written back as
// they were (`_canonBase`), and loadClassData() redoes the conversion
// exactly. A save from before G0.3 has no such keys to hand back, so it stays
// in its old shape until the class data is here to convert it properly.
let _canonBase = null;      // the shared-shape character last loaded or saved
let _stepsExact = true;     // false while the step lists were converted without class data
let _adopting = false;      // applying the cloud copy: not a change of ours to send back
let _adoptSavedAt = 0;
// Who wrote a cloud copy: this page, this load. Not the device - the table and
// the phone can share a browser and must still hear each other.
const WRITER = `phone-${Math.random().toString(36).slice(2, 10)}`;
// The savedAt of the last copy this device knows the cloud has.
const PUSHED_AT_KEY = 'arc-cloud-pushed-at';

function classDataLoaded() { return Object.keys(classOptData || {}).length > 0; }

// An entry's steps by name, or null while the class data is still loading.
// The shared lookups (scripts/check20/sheet/lookups.js), the same the table uses.
function stepsOf(name, kind) {
    return C20().stepsOfIn(classDataLoaded() ? classOptData : null, name, kind);
}

function classFeaturesOf(key) {
    return C20().classFeaturesIn(classBaseData, key);
}

const shapeData = () => ({ stepsOf, classFeatures: classFeaturesOf });

// This page's state, in its own (pre-G0.3) save shape.
function phoneSave() {
    return {
        char: state.char,
        resources: state.resources,
        checks: state.checks,
        activeConditions: [...state.activeConditions],
        equipment: state.equipment,
        progression: state.progression,
        chat: state.chat.slice(0, 50),
    };
}

function currentCanonical() {
    return C20().canonicalFromPhone(phoneSave(), { ...shapeData(), base: _canonBase });
}

// A canonical character into this page's state.
function applyCanonical(canon) {
    const C = C20();
    const { save, exact } = C.phoneFromCanonical(canon, shapeData());
    applySave(save);
    _canonBase = C.toCanonical(canon);
    _stepsExact = exact;
}

// Called once the class data is in: step lists converted without it are
// converted again, exactly, and feature edits from before G0.3 are moved to
// their keys now that the names can be matched.
function onClassDataForShape() {
    const C = C20();
    if (_canonBase && !_stepsExact) {
        const { save, exact } = C.phoneFromCanonical(_canonBase, shapeData());
        state.progression.pathChecked = save.progression.pathChecked;
        state.progression.talentChecked = save.progression.talentChecked;
        _stepsExact = exact;
    }
    const view = {
        species: state.char.species, speciesFeature: state.char.speciesFeature,
        speciesSubFeature: state.char.speciesSubFeature,
        pathName: state.char.pathName, talentName: state.char.talentName,
        classKey: C.canonicalClassKey(state.char.classKey),
        featureOverrides: state.char.featureOverrides || {},
    };
    C.migrateOverrides(view, shapeData());
    state.char.featureOverrides = view.featureOverrides;
}

function localSavedAt() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')?.savedAt || 0; } catch { return 0; }
}
function pushedAt() { return Number(localStorage.getItem(PUSHED_AT_KEY) || 0); }
// Something here the cloud has not got. A save with no time on it (the old
// shape) is assumed to be.
function cloudDirty() { const at = localSavedAt(); return !at || at > pushedAt(); }

// ── CLOUD SAVE, LIVE (one-sheet S2) ───────────────────────────────────────────
// Every edit made here is stamped per unit (scripts/check20/charmerge.js) in
// saveState, and pushed 1.5 seconds after the last one: the table sees it
// within a couple of seconds. A push is never this copy alone but its merge
// with the newest cloud copy the listener holds, unit by unit, newer stamp
// winning, so a table edit made meanwhile is not undone. One write per burst
// of edits, not per tap.
//
// What counts as an edit: a save within EDIT_WINDOW of a tap or a key. The
// page also saves when it loads, when the class data arrives and converts the
// step keys, and when a cloud copy is adopted; those rewrite values without
// anybody changing anything, and stamping them would let a stale copy beat a
// newer edit at the table. They move the baseline instead.

const CLOUD_SAVE_INTERVAL = 120000;   // the old-shape fallback: 2 minutes
const LIVE_PUSH_MS = 1500;
const EDIT_WINDOW = 5000;
let _lastCloudSave = 0;
let _cloudTimer = null;
let _livePushTimer = null;
let _latestRemote = null;   // the newest cloud copy seen, canonical
let _lastTouch = 0;
['pointerdown', 'keydown', 'input', 'change'].forEach(t =>
    document.addEventListener(t, () => { _lastTouch = Date.now(); }, true));

// `force`: the live path, which already knows the cloud lacks something
// (a stamped edit, or a merge that kept a newer unit of ours).
/* A character played while signed in belongs to the account, Save pressed or
   not (2026-11-17): one made and played without ever pressing Save had no
   slot, so it never left this browser and was missing from the account on any
   other address or device. It gets the slot Home's Save would give it. */
function ensureSaveSlot(raw) {
    let id = localStorage.getItem('arc-active-save-id');
    if (id || !raw) return id;
    id = `save_${Date.now()}`;
    localStorage.setItem(`arc-save-${id}`, raw);
    localStorage.setItem('arc-active-save-id', id);
    let saves = [];
    try { saves = JSON.parse(localStorage.getItem('arc-saves') || '[]'); } catch { saves = []; }
    const cls = String(state.char?.classKey || '');
    saves = saves.filter(s => s.id !== id);
    saves.unshift({ id, name: state.char?.name || 'Unnamed', classKey: cls.charAt(0).toUpperCase() + cls.slice(1), savedAt: Date.now() });
    localStorage.setItem('arc-saves', JSON.stringify(saves));
    return id;
}

function pushCharacterToCloud(force = false) {
    if (!window.ArcCloud?.available()) return;
    let raw = localStorage.getItem(STORAGE_KEY);
    const hadSlot = !!localStorage.getItem('arc-active-save-id');
    const id  = ensureSaveSlot(raw);
    if (!id || !raw) return;
    if (!hadSlot) force = true;         // a new slot: the account has nothing yet
    if (!force && !cloudDirty()) return;
    _lastCloudSave = Date.now();
    const at = localSavedAt() || Date.now();
    const C = C20();
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch { parsed = null; }
    if (parsed?.shape === 1 && C?.mergeChars) {
        const m = C.mergeChars(parsed, _latestRemote);
        // The newest copy had something not yet applied here: take it first.
        if (m.tookRemote.length) adoptMerged(m.merged);
        raw = JSON.stringify(C.withoutLocal(m.merged));
        _latestRemote = m.merged;
    }
    window.ArcCloud.push(id, raw, at, { device: WRITER }).then(r => {
        if (r?.ok) localStorage.setItem(PUSHED_AT_KEY, String(at));
    });
}

function scheduleLivePush() {
    clearTimeout(_livePushTimer);
    _livePushTimer = setTimeout(() => { _livePushTimer = null; pushCharacterToCloud(true); }, LIVE_PUSH_MS);
}

// A trailing push, so the last change in a burst is not left waiting for the
// next one.
function throttledCloudSave() {
    const wait = CLOUD_SAVE_INTERVAL - (Date.now() - _lastCloudSave);
    if (wait <= 0) { pushCharacterToCloud(); return; }
    if (!_cloudTimer) _cloudTimer = setTimeout(() => { _cloudTimer = null; pushCharacterToCloud(); }, wait);
}

// Backgrounding the app is the last reliable moment to capture a session.
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') pushCharacterToCloud();
});

// ── THE CLOUD CHARACTER, LIVE (G2.2, S2) ──────────────────────────────────────
// The table writes any change to this character (S2), merged the same way.
// Listening to our own document costs one read when it starts and one per
// change somebody else makes; our own writes come back as local echoes,
// which are skipped.
let _charUnsub = null;

function followCloudCharacter() {
    const a = window.__arc;
    if (_charUnsub || !window.Check20 || !window.ArcCloud?.available()) return;
    const id = localStorage.getItem('arc-active-save-id');
    if (!id) return;
    _charUnsub = a.onSnapshot(a.doc(a.db, 'users', a.uid, 'characters', id), snap => {
        if (snap.metadata?.hasPendingWrites || !snap.exists()) return;
        const d = snap.data() || {};
        // A copy from before G2.2 carries no writer, and its time cannot be
        // trusted against a local save that may have none either. Only what
        // a table or another sheet wrote since is taken live; Home's download
        // still offers the old ones, and asks first.
        if (!d.device) return;
        let parsed = null;
        try { parsed = JSON.parse(d.data || 'null'); } catch { return; }
        const C = C20();
        const canon = C.toCanonical(parsed, shapeData());
        if (!canon) return;
        canon.savedAt = Number(d.savedAt) || 0;
        _latestRemote = canon;
        if (d.device === WRITER) return;
        if (!C.mergeChars || (!_canonBase && !classDataLoaded())) return;   // not settled yet
        // Unit by unit, newer stamp winning: an edit on each side both survive.
        const m = C.mergeChars(currentCanonical(), canon);
        if (m.tookRemote.length) adoptMerged(m.merged);
        if (m.keptLocal.length) scheduleLivePush();
        else localStorage.setItem(PUSHED_AT_KEY, String(Math.max(pushedAt(), canon.savedAt)));
    }, err => console.warn('[ARC] cloud character listener:', err?.code || err));
}

// Keys on `char` that are this page's own, never removed by a cloud copy.
const KEEP_CHAR = new Set(['featTab']);

// A merged copy becomes this page's state. Saved without stamping: what this
// page holds after the redraw is the new baseline, not an edit.
function adoptMerged(merged) {
    const C = C20();
    const next = JSON.parse(JSON.stringify(merged));
    next.chat = state.chat.slice(0, 50);
    // applySave merges `char` with Object.assign, so a field the other app
    // removed (a cleared colour, say) would survive it. Remove it first.
    const { save } = C.phoneFromCanonical(next, shapeData());
    const keep = save?.char || {};
    for (const k of Object.keys(state.char)) if (!(k in keep) && !KEEP_CHAR.has(k)) delete state.char[k];
    _adopting = true;
    _adoptSavedAt = Number(merged.savedAt) || Date.now();
    try {
        applyCanonical(next);
        saveState();
        rerenderSheet();
    } finally { _adopting = false; }
}

// Everything that shows the character, after it changed underneath the page.
// The field being typed in keeps its text and caret: the player's own edit
// is saved (and stamped) when they leave it, as it would have been anyway.
function rerenderSheet(keepHeld = false) {
    // The page may have adopted a cloud copy: the shared sections' character
    // is built again from state the next time one asks (sheet host, S4).
    if (!keepHeld) _hostChar = null;
    const f = document.activeElement;
    const typing = f?.id && /^(INPUT|TEXTAREA)$/.test(f.tagName)
        ? { id: f.id, v: f.value, s: f.selectionStart, e: f.selectionEnd } : null;
    for (const fn of [syncUI, syncTopbar, syncConditionsBar, applyTheme]) {
        try { fn(); } catch (e) { console.warn('[ARC] redraw after a cloud change:', e); }
    }
    for (const m of _sheetMounts) {
        try { m.redraw(); } catch (e) { console.warn('[ARC] redraw of a shared sheet section:', e); }
    }
    // The loop above drew every mount, so nothing queued needs to.
    _invStaleQueued = false;
    if (typing) {
        const el = document.getElementById(typing.id);
        if (el) {
            el.value = typing.v;
            if (document.activeElement !== el) el.focus();
            try { el.setSelectionRange(typing.s, typing.e); } catch { /* not a text field */ }
        }
    }
}


// ── THE SHARED SHEET'S HOST (one-sheet S4) ────────────────────────────────────
// What a shared sheet section asks of this page. The contract is
// scripts/check20/sheet/host.js; sections are mounted through
// window.Check20Sheet (scripts/check20/bridge.js). Nothing is mounted yet: S5
// mounts Inventory with mountSheetSection(). Notes:
// gaslight/docs/notes/one-sheet-s4.md.

// The character the sections edit, in the one shape. Held, because a section
// edits it in place and canonicalFromPhone makes a new object every call.
// Dropped by rerenderSheet (a cloud copy was adopted) and built again on the
// next getChar(). Without `chat`: the chat is this page's, and handing it back
// through applyCanonical would replace state.chat with an old copy.
let _hostChar = null;
const _sheetMounts = new Set();

function hostChar() {
    if (!_hostChar) {
        _hostChar = currentCanonical();
        delete _hostChar.chat;
    }
    return _hostChar;
}

// Derived numbers and stamps, written back into the held character in place,
// so a section holding it reads what the page now has.
function refreshHostChar(ch) {
    const fresh = currentCanonical();
    delete fresh.chat;
    for (const k of Object.keys(ch)) if (!(k in fresh)) delete ch[k];
    Object.assign(ch, fresh);
}

// A section edited `ch`. Into state without moving the baseline (saveState
// stamps an edit against the copy from before it, S2), then reconciled, saved
// and redrawn. 'text' is a text field mid-edit: saved, not redrawn.
// 'equipment' (S5) redraws only the Inventory mount and what gear moves:
// recalcArmorBonuses redraws the check tiles, the armor pill and the bulk
// line, calcDerived movement and Low Light. Anything else redraws the page.
function hostChanged(ch, what) {
    if (!ch || typeof ch !== 'object') return;
    const { chat: _ignored, ...rest } = ch;
    const before = _canonBase;
    applyCanonical(rest);
    _canonBase = before;
    saveState();
    if (what !== 'text') { recalcArmorBonuses(); calcDerived(); calcManaMax(); }
    refreshHostChar(ch);
    _hostChar = ch;
    // A Name typed in Bio shows in the topbar as it is typed (S6).
    if (what === 'text') { syncTopbar(); return; }
    if (what === 'equipment' && _invMount) { _invStaleQueued = false; _invMount.redraw(); return; }
    rerenderSheet(true);
}

// Posting to this page's chat, as every other card here is posted. The shared
// cards draw the table's 'note' and 'sys' entries too, so a section's entry
// goes in as it is, with this character's name and the time.
function hostPost(entry) {
    state.chat.unshift(entry);
    if (state.chat.length > 100) state.chat.length = 100;
    saveState();
    renderChat();
}

function hostSay(entry) {
    if (!entry || typeof entry !== 'object') return;
    const who = entry.type === 'sys' ? {} : { charName: state.char.name || '' };
    const msg = { ...who, ...entry, time: chatTimestamp() };
    hostPost(msg);
    // Loyalty lines name another player, so they go to the room too.
    if (entry.shared) broadcastChatEntry(msg);
}

// A loyalty scene's "take it": this character's own side of it.
function takeLoyalty(forName, takes) {
    const ch = _hostChar || hostChar();
    const done = C20().loyalty.takeScene(ch, takes, forName, hostRoom());
    if (!done) {
        const mine = String(ch?.name || '').trim().toLowerCase() === forName.trim().toLowerCase();
        return hostToast(mine ? 'You have already taken this scene.' : `${forName} takes this on their own sheet.`);
    }
    hostToast(C20().loyalty.takenText(done));
    hostChanged(ch, 'party');
}

function hostRollDice({ label = '', formula = '' } = {}) {
    const r = C20().diceMessage({ charName: state.char.name || '', label, formula });
    if (!r) {
        hostSay({ type: 'sys', text: `Could not read "${formula}". Try NdM+K, like 2d6+3.` });
        return null;
    }
    const msg = { ...r, time: chatTimestamp() };
    hostPost(msg);
    return msg;
}

// A plain toast that fades (S5): one line, no button. Styled in
// companion/styles/active-sheet.css (.sheet-toast).
let _toastTimer = 0;
function hostToast(text) {
    let el = document.getElementById('sheet-toast');
    if (!el) {
        el = document.createElement('div');
        el.id = 'sheet-toast';
        el.className = 'sheet-toast';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        document.body.appendChild(el);
    }
    el.textContent = String(text || '');
    el.classList.add('is-open');
    clearTimeout(_toastTimer);
    // By its length, as the table's toasts are (toasttime.js); 2.6 s if the rules have not loaded yet.
    _toastTimer = setTimeout(() => el.classList.remove('is-open'), window.Check20?.toastMs?.(text) ?? 2600);
}

function hostData(name) {
    const list = a => (Array.isArray(a) && a.length ? a : null);
    switch (name) {
        case 'class-new': return classDataLoaded() ? classOptData : null;
        case 'classes': return list(classBaseData);
        case 'species': return list(allSpeciesData);
        case 'weapons': return list(weaponsData);
        case 'armor': return list(armorData);
        case 'spells': return list(spellsData);
        case 'conditions': return list(conditionsData);
        case 'damage': return damageJson;
        case 'items': return _itemsData;
        case 'loyalty-scenes': return _loyaltyScenes;
        // S10, the Rules section: the glossary (loaded on demand) and the
        // actions list chat-cards.js defines for both pages.
        case 'glossary': return list(_glossaryData);
        case 'actions': return typeof REF_ACTIONS !== 'undefined' ? REF_ACTIONS : null;
        default: return null;
    }
}

let _glossaryData = null;
async function loadGlossaryData() {
    if (_glossaryData) return;
    try { _glossaryData = await (await fetch(DATA_BASE + 'glossary.json')).json(); }
    catch (e) { console.warn('Could not load the glossary', e); }
}

let _loyaltyScenes = null;
async function loadLoyaltyScenes() {
    if (_loyaltyScenes) return;
    try { _loyaltyScenes = await (await fetch(DATA_BASE + 'loyalty-scenes.json')).json(); }
    catch (e) { console.warn('Could not load the loyalty scenes', e); }
}

let _itemsData = null;
async function loadItemsData() {
    if (_itemsData) return;
    try { _itemsData = await (await fetch(DATA_BASE + 'items.json')).json(); }
    catch (e) { console.warn('Could not load items', e); }
}

// Each name onto this page's own loader. The loaders log a failure rather
// than throw, so afterwards any name whose data() is still null rejects the
// whole load, as the table's does (S5).
const HOST_LOADERS = {
    'class-new': loadClassData, classes: loadClassData, species: loadSpeciesData,
    weapons: loadWeapons, armor: loadWeapons, damage: loadWeapons,
    spells: loadSpells, conditions: loadConditions, items: loadItemsData, glossary: loadGlossaryData,
    'loyalty-scenes': loadLoyaltyScenes,
};
const _hostLoading = new Map();
function hostLoad(...names) {
    const fns = new Set(names.filter(n => hostData(n) === null).map(n => HOST_LOADERS[n]).filter(Boolean));
    return Promise.all([...fns].map(fn => {
        if (!_hostLoading.has(fn)) _hostLoading.set(fn, Promise.resolve(fn()).finally(() => _hostLoading.delete(fn)));
        return _hostLoading.get(fn);
    })).then(() => {
        const missing = names.filter(n => hostData(n) === null);
        if (missing.length) throw new Error('could not load ' + missing.join(', '));
    });
}

function hostRoom() {
    if (!localStorage.getItem('arc-room')) return null;
    const uid = window.__arc?.uid || '';
    return {
        uid,
        peers: roomPlayers.filter(p => p.id !== uid).map(p => ({ uid: p.id, name: p.name || 'Player', player: p.player || '' })),
    };
}

// Give `count` of `item` (an item of the held character) to the party pile or
// a player, as the give dialog does: sent first, off the sheet only once the
// write succeeded, the Off-Action line in a fight, the line in the room chat.
async function hostGive(item, count, to) {
    const C = C20();
    const ch = hostChar();
    if (!item || !(ch.equipment || []).includes(item)) { hostToast('That item is not on this sheet.'); return false; }
    if (!localStorage.getItem('arc-room') || !window.__arc?.db) { hostToast('Join a session to give items to your party.'); return false; }
    const have = C.qtyOf(item);
    const n = Math.min(have, Math.max(1, Math.floor(+count) || have));
    const from = state.char?.name || 'Player';
    const payload = await sendItemAway(item, n, to || { kind: 'party' });
    if (!payload) { hostToast('The item could not be sent. Try again.'); return false; }
    const gone = C.detach(ch, item, n, { name: from });
    equipSaid = gone.said;
    hostChanged(ch, 'equipment');
    if (gone.swap && fightRunning()) pushChat(gone.swap, 'msg', true);
    announceGift(payload, n, to || { kind: 'party' }, from);
    return true;
}

/** This page as a sheet host (scripts/check20/sheet/host.js). */
// ── THE SHOP (S25) ─────────────────────────────────────────────────────────────
// The Narrator opens a shop on the room document; the bar shows while it is
// open, and the panel is the shared counter (scripts/check20/sheet/sections/
// shop.js). Never forced: Leave closes the panel, the bar brings it back.
let _roomShop = null;
let _roomGold = 0;
let _shopMount = null;
let _shopSeen = false;   // the first snapshot is what was already so: no toast

function companionShopApi() {
    const room = localStorage.getItem('arc-room');
    const arc = window.__arc;
    const R = C20()?.shop;
    if (!_roomShop?.open || !room || !arc?.db || !R) return null;
    const visit = _roomShop.visit;
    return {
        shop: _roomShop, gold: _roomGold, uid: arc.uid || '',
        buy: (rowId, price, party) => R.buyFromShop(arc, room, { visit, rowId, price, party }),
        sell: item => R.sellToShop(arc, room, { visit, item }),
        haggle: (pct, total) => R.saveHaggle(arc, room, { visit, uid: arc.uid, pct, total, name: state.char.name || '' }),
    };
}

function shopPanelOpen() { return !document.getElementById('shop-panel')?.hidden; }

function openShopPanel() {
    if (!_roomShop?.open) return;
    const panel = document.getElementById('shop-panel');
    if (!panel) return;
    panel.hidden = false;
    // The roll tray and the toast sit above the panel while it is open (active-sheet.css).
    document.body.classList.add('shop-open');
    document.getElementById('shop-panel-title').textContent = _roomShop.name;
    if (!_shopMount) _shopMount = mountSheetSection('shop', document.getElementById('shop-mount'));
    else _shopMount.redraw();
}

function closeShopPanel() {
    const panel = document.getElementById('shop-panel');
    if (panel) panel.hidden = true;
    document.body.classList.remove('shop-open');
}

// The room document said something: the shop and the party gp.
function wearShop(data) {
    const R = C20()?.shop;
    if (!R) return;
    const before = _roomShop;
    _roomShop = R.shopFromRoom(data);
    _roomGold = Math.max(0, Math.round(+data.gold || 0));
    const open = !!_roomShop?.open;
    const bar = document.getElementById('shop-bar');
    if (bar) {
        bar.hidden = !open;
        bar.textContent = open ? `Shop open: ${_roomShop.name}. Tap to go in.` : '';
        syncShopBarVars();
    }
    if (open && (!before?.open || before.visit !== _roomShop.visit) && _shopSeen) hostToast(`${_roomShop.name} is open.`);
    if (!open && before?.open) {
        if (shopPanelOpen()) hostToast(`${before.name} closed.`);
        closeShopPanel();
    }
    if (open && shopPanelOpen()) {
        document.getElementById('shop-panel-title').textContent = _roomShop.name;
        _shopMount?.redraw();
    }
    _shopSeen = true;
}

// The Chat panel is fixed to the screen and would cover the bar; the bar sticks
// under the topbar instead, and the chat leaves room for both. The topbar is a
// second row tall in a room, so its height is measured, not assumed.
function syncShopBarVars() {
    const root = document.documentElement;
    const top = document.querySelector('.app-topbar');
    const bar = document.getElementById('shop-bar');
    if (top) root.style.setProperty('--topbar-live', top.offsetHeight + 'px');
    root.style.setProperty('--shopbar-live', bar && !bar.hidden ? bar.offsetHeight + 'px' : '0px');
}
if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(syncShopBarVars);
    document.querySelector('.app-topbar') && ro.observe(document.querySelector('.app-topbar'));
    document.getElementById('shop-bar') && ro.observe(document.getElementById('shop-bar'));
}

document.addEventListener('click', e => {
    if (e.target.closest?.('#shop-bar')) openShopPanel();
    else if (e.target.closest?.('#shop-leave')) closeShopPanel();
});

function companionHost() {
    return {
        getChar: hostChar,
        changed: hostChanged,
        // The phone's own tray, as openWeaponTray opens it: the damage rides
        // on the roll and the card offers its table. A Mana cost goes to the
        // tray as it is (S9: Spells), and the section takes the Mana in
        // `rolled`, which gets the tray's result with the posted roll.
        roll: (spec, opts) => {
            const { rolled, ...rest } = opts || {};
            openTray(spec || {}, rest, out => {
                const msg = postTrayRoll(out);
                rolled?.(msg, out);   // S7: Recover Mana takes the total
            });
        },
        rollDice: hostRollDice,
        say: hostSay,
        toast: hostToast,
        data: hostData,
        load: hostLoad,
        inFight: () => fightRunning(),
        isNarrator: () => false,
        layout: 'touch',
        room: hostRoom,
        give: hostGive,
        // Optional members (S6, Bio). Change takes the player to the Features
        // tab with the shared species drill open (S8: the table's card chooser,
        // not the old modal); the colour preview is applyTheme's path; Print
        // sheet hands over the save as the old Bio link did.
        // B11: the turn a stance is taken in, read off the room's order, so a
        // stance can be dropped as this character's next turn starts.
        turnKey: () => companionTurnKey(_lastEncounterData),
        // S25: the open shop and its room writes (the Shop panel).
        shop: companionShopApi,
        pickSpecies: () => showSpeciesDrill(),
        previewAccent: pair => C20().applyAccentVars(document.documentElement, pair),
        printSheet: () => {
            saveState();
            window.open('../charsheet.html?from=active', '_blank', 'noopener');
        },
    };
}

// Mounts a shared section into `el` and redraws it with the rest of the page
// (rerenderSheet). For S5 onwards.
function mountSheetSection(name, el) {
    const m = window.Check20Sheet.mountSection(name, el, companionHost());
    _sheetMounts.add(m);
    return {
        redraw: () => m.redraw(),
        unmount() { _sheetMounts.delete(m); m.unmount(); },
    };
}

// ── INVENTORY: THE SHARED SECTION (one-sheet S5) ──────────────────────────────
// The Inventory panel is scripts/check20/sheet/sections/inventory.js, the same
// section the table draws. Mounted once the class data is in (the character's
// step maps need it to round-trip). The page's own Equipped and Pack, the add
// gear drawer and the weapon modal were retired in S12. Notes:
// gaslight/docs/notes/one-sheet-s5.md, one-sheet-s12.md.
let _invMount = null;
let _invStaleQueued = false;

// State moved underneath the section (a gift, claimed loot, an old code path):
// drop the held character and draw it again, once per tick.
function inventoryStale() {
    if (_invStaleQueued) return;
    _invStaleQueued = true;
    queueMicrotask(() => {
        if (!_invStaleQueued || !_invMount) return;
        _invStaleQueued = false;
        _hostChar = null;
        _invMount.redraw();
    });
}

function mountInventoryPanel() {
    if (_invMount || !window.Check20Sheet?.sections?.().includes('inventory')) return;
    const tab = document.getElementById('feat-tab-equip');
    if (!tab) return;
    const el = document.createElement('div');
    el.id = 'inventory-mount';
    tab.appendChild(el);
    try {
        _invMount = mountSheetSection('inventory', el);
    } catch (e) {
        console.warn('[ARC] the shared Inventory did not mount:', e.message || e);
        el.innerHTML = '<p class="empty-hint">This part of the sheet could not load. Reload the page to try again.</p>';
        return;
    }
}

// ── BIO: THE SHARED SECTION (one-sheet S6) ────────────────────────────────────
// The Bio tab is scripts/check20/sheet/sections/bio.js, the same section the
// table draws: Name, Species (Change opens the Features chooser), Details,
// Colours, Notes, Loyalty & NPCs, the species lore and Print sheet. Mounted
// with the Inventory, once the class data is in. Settings' Character Colours
// is hidden: Bio has them. The page's own Bio was retired in S12.
// Notes: gaslight/docs/notes/one-sheet-s6.md.
let _bioMount = null;

// State moved underneath (a species chosen in the modal, a cloud copy): drop
// the held character and draw every mount again, so the Inventory is not left
// editing the old copy. Once per tick.
function sheetStale() {
    if (_sheetStaleQueued) return;
    _sheetStaleQueued = true;
    queueMicrotask(() => {
        _sheetStaleQueued = false;
        _hostChar = null;
        for (const m of _sheetMounts) {
            try { m.redraw(); } catch (e) { console.warn('[ARC] redraw of a shared sheet section:', e); }
        }
    });
}
let _sheetStaleQueued = false;


function mountBioPanel() {
    if (_bioMount || !window.Check20Sheet?.sections?.().includes('bio')) return;
    const tab = document.getElementById('play-tab-bio');
    if (!tab) return;
    const el = document.createElement('div');
    el.id = 'bio-mount';
    tab.appendChild(el);
    try {
        _bioMount = mountSheetSection('bio', el);
    } catch (e) {
        console.warn('[ARC] the shared Bio did not mount:', e.message || e);
        el.innerHTML = '<p class="empty-hint">This part of the sheet could not load. Reload the page to try again.</p>';
        return;
    }
    const colours = document.getElementById('theme-swatches')?.closest('.settings-section');
    if (colours) colours.hidden = true;
}

// Edit mode (shared with the table, scripts/check20/sheet/editmode.js): an Edit
// button reads as pressed while its editor is open, and an attack, roll or any
// other row action leaves edit mode first. Watches the whole panel stack, so
// it covers every mounted section. A module, so asked for by import().
let _editWatch = false;
function watchEditModeOnce() {
    const stack = document.getElementById('panel-stack');
    if (_editWatch || !stack) return;
    _editWatch = true;
    import('./check20/sheet/editmode.js')
        .then(m => m.watchEditMode(stack))
        .catch(e => console.warn('[ARC] edit mode could not be watched:', e.message || e));
}

// ── LOYALTY: THE SHARED SECTION (S18) ────────────────────────────────────────
// Party and Contacts, with Rally, Got Your Back and Scene, are
// scripts/check20/sheet/sections/loyalty.js, the same section the table draws.
let _loyaltyMount = null;

function mountLoyaltyPanel() {
    if (_loyaltyMount || !window.Check20Sheet?.sections?.().includes('loyalty')) return;
    const tab = document.getElementById('play-tab-loyalty');
    if (!tab) return;
    const el = document.createElement('div');
    el.id = 'loyalty-mount';
    tab.appendChild(el);
    try {
        _loyaltyMount = mountSheetSection('loyalty', el);
    } catch (e) {
        console.warn('[ARC] the shared Loyalty did not mount:', e.message || e);
        el.innerHTML = '<p class="empty-hint">This part of the sheet could not load. Reload the page to try again.</p>';
    }
}

// ── PLAY: THE SHARED SECTION (one-sheet S7) ──────────────────────────────────
// Checks, Health (with Mana, the class resource and your own resources, which
// lived under Features > Resources here), Recovery and Conditions are
// scripts/check20/sheet/sections/play.js, the same section the table draws.
// Mounted in the Play tab once the class data is in. The page's own checks,
// pills, recovery and conditions blocks and Features > Resources were retired
// in S12. The topbar's Initiative stays this page's own.
let _playMount = null;

function mountPlayPanel() {
    if (_playMount || !window.Check20Sheet?.sections?.().includes('play')) return;
    const tab = document.getElementById('play-tab-play');
    if (!tab) return;
    const el = document.createElement('div');
    el.id = 'play-mount';
    tab.prepend(el);
    try {
        _playMount = mountSheetSection('play', el);
    } catch (e) {
        console.warn('[ARC] the shared Play did not mount:', e.message || e);
        el.innerHTML = '<p class="empty-hint">This part of the sheet could not load. Reload the page to try again.</p>';
        return;
    }
}

// ── FEATURES: THE SHARED SECTION (one-sheet S8) ──────────────────────────────
// Identity (species, class, path, talent), the feature cards and Other Gains
// are scripts/check20/sheet/sections/features.js, the same section the table
// draws: the table's read-before-you-pick card chooser on both apps, sized for
// touch here. Mounted at the top of Features > Class once the class data is in.
// The page's own Class & Path selects, species view, step cards, Other Gains
// and species modal were retired in S12: Bio's Change opens the chooser's
// species drill.
// Choosing a class, path, talent or species is identity.js's rules, then this
// page's hostChanged (Mana, class resource, armor, save, redraw).
// Notes: gaslight/docs/notes/one-sheet-s8.md.
let _featMount = null;

function mountFeaturesPanel() {
    if (_featMount || !window.Check20Sheet?.sections?.().includes('features')) return;
    const tab = document.getElementById('feat-tab-class');
    if (!tab) return;
    const el = document.createElement('div');
    el.id = 'features-mount';
    tab.prepend(el);
    try {
        _featMount = mountSheetSection('features', el);
    } catch (e) {
        console.warn('[ARC] the shared Features did not mount:', e.message || e);
        el.innerHTML = '<p class="empty-hint">This part of the sheet could not load. Reload the page to try again.</p>';
        return;
    }
}

// ── SPELLS AND PROGRESSION: THE SHARED SECTIONS (one-sheet S9) ───────────────
// Features > Spells is scripts/check20/sheet/sections/spells.js and the
// Progression panel is sections/progression.js, the same sections the table
// draws: the Spellcasting check block (which check, where from, the
// override), Mana with Recover, Favourites and All with search, origin and
// sort, casting through this page's tray (the Mana is a choice, as it always
// was here); Experience with the quick buttons, the path and talent steps
// with the grant asked inline under the step, and Custom Gains. Mounted with
// the others once the class data is in. The page's own Spells and
// Progression, and the step-gain dialog, were retired in S12.
// Notes: gaslight/docs/notes/one-sheet-s9.md.
let _spellsMount = null;
let _progMount = null;

function mountSpellsPanel() {
    if (_spellsMount || !window.Check20Sheet?.sections?.().includes('spells')) return;
    const tab = document.getElementById('feat-tab-spells');
    if (!tab) return;
    const el = document.createElement('div');
    el.id = 'spells-mount';
    tab.prepend(el);
    try {
        _spellsMount = mountSheetSection('spells', el);
    } catch (e) {
        console.warn('[ARC] the shared Spells did not mount:', e.message || e);
        el.innerHTML = '<p class="empty-hint">This part of the sheet could not load. Reload the page to try again.</p>';
        return;
    }
}

function mountProgressionPanel() {
    if (_progMount || !window.Check20Sheet?.sections?.().includes('progression')) return;
    const panel = document.getElementById('panel-progression');
    if (!panel) return;
    const el = document.createElement('div');
    el.id = 'progression-mount';
    panel.prepend(el);
    try {
        _progMount = mountSheetSection('progression', el);
    } catch (e) {
        console.warn('[ARC] the shared Progression did not mount:', e.message || e);
        el.innerHTML = '<p class="empty-hint">This part of the sheet could not load. Reload the page to try again.</p>';
        return;
    }
}

// ── RULES: THE SHARED SECTION (one-sheet S10) ────────────────────────────────
// The Rules panel is scripts/check20/sheet/sections/rules.js, the same section
// the table's sidebar Rules tab draws: the glossary (new here), the damage
// tables, the conditions and the actions under one search box that counts
// its hits in each. Rolling a table and sending an action go to the chat
// through the host. The page's own Damage Tables / Conditions / Actions tabs
// were retired in S12.
// Notes: gaslight/docs/notes/one-sheet-s10.md.
let _rulesMount = null;

function mountRulesPanel() {
    if (_rulesMount || !window.Check20Sheet?.sections?.().includes('rules')) return;
    const panel = document.getElementById('panel-ref');
    if (!panel) return;
    const el = document.createElement('div');
    el.id = 'rules-mount';
    panel.prepend(el);
    try {
        _rulesMount = mountSheetSection('rules', el);
    } catch (e) {
        console.warn('[ARC] the shared Rules did not mount:', e.message || e);
        el.innerHTML = '<p class="empty-hint">This part of the sheet could not load. Reload the page to try again.</p>';
        return;
    }
}

// Bio's Change: the Features tab, the species drill from its start.
function showSpeciesDrill() {
    setActivePanel('actions');
    setFeatTab('class');
    window.Check20Sheet?.features?.openSpeciesDrill?.();
    _featMount?.redraw();
    document.getElementById('features-mount')?.scrollIntoView?.({ block: 'start' });
}

// Leaving the Features tab closes an open chooser, as the table's does.
function closeFeaturePicker() {
    const f = window.Check20Sheet?.features;
    if (!f?.pickerOpen?.()) return;
    f.resetFeaturePicker();
    _featMount?.redraw();
}

// The shared rules read a character's class text (Mana, the casting check,
// armor without its penalties) through setClassSources, which only the table
// registered. Null until the class data is in, which the rules read as "not
// known yet" rather than "says nothing" (S7).
function registerClassSources() {
    C20().setClassSources?.(() => (classBaseData.length ? classTextSources() : null));
}

// Once, when the class data is in: does this page meet the host contract?
// Changes nothing; a warning in the console if it does not.
let _hostProbed = false;
function probeSheetHost() {
    if (_hostProbed) return;
    _hostProbed = true;
    try {
        if (!window.Check20Sheet) throw new Error('window.Check20Sheet is not loaded');
        window.Check20Sheet.checkHost(companionHost());
    } catch (e) { console.warn('[ARC] the sheet host is incomplete:', e.message || e); }
}


function saveState() {
    try {
        // A pre-G0.3 save, before the class data can convert its steps: leave it
        // in its own shape for now rather than guess (see ONE CHARACTER SHAPE).
        if (!_canonBase && !classDataLoaded()) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(phoneSave()));
        } else {
            const canon = currentCanonical();
            // An edit: stamp the units that changed since the last save (S2).
            const C = C20();
            const isEdit = !_adopting && !!_canonBase && Date.now() - _lastTouch < EDIT_WINDOW;
            const changed = isEdit && C?.stampChanges ? C.stampChanges(_canonBase, canon) : [];
            if (changed.length) state.char.stamps = { ...canon.stamps };
            canon.savedAt = _adopting ? _adoptSavedAt : Date.now();
            localStorage.setItem(STORAGE_KEY, JSON.stringify(canon));
            _canonBase = canon;
            if (changed.length) scheduleLivePush();
        }
    } catch (_) { }
    debouncedRoomSync();
    // The old shape (before the class data converts it) keeps the slow push.
    if (!_adopting && !_canonBase) throttledCloudSave();
}


// ── FIREBASE: PARTY SESSION ───────────────────────────────────────────────────

let _partyUnsub    = null;
let _lootUnsub     = null;
let _handoutsUnsub = null;
let _roomUnsub     = null;

let sharedChatMsgs = [];
let _chatUnsub     = null;

// The room this page joined and listens to. Sending goes to the same room, so
// what the phone posts and what it reads can never be two rooms. Every page
// on this origin shares localStorage: joining a room in another tab (the
// table, Home) used to leave this page reading the old room's chat while
// posting to the new one, so its own rolls showed on the table and never
// here (S6b follow-up). A changed room now reloads this page instead.
let _joinedRoom = '';
window.addEventListener('storage', e => {
    if (e.key !== 'arc-room') return;
    if ((e.newValue || '') === _joinedRoom) return;   // also: a room joined while this page had none
    try { saveState(); } catch (_) { }
    location.reload();
});
const roomNow = () => _joinedRoom || localStorage.getItem('arc-room');

/* The party panel's room code follows the top bar's eye (kept on this device). */
function paintPartyBadge(room) {
    const badge = document.getElementById('player-room-badge');
    if (!badge || !room) return;
    let hidden = false;
    try { hidden = localStorage.getItem('arc-room-code-hidden') === '1'; } catch (_) { }
    badge.textContent = hidden ? '\u2022'.repeat(room.length) : room;
}

/* Settings > Session names the room, masked like the top bar when the eye hides it. */
function paintSessionLabel(room) {
    const label = document.getElementById('settings-session-label');
    if (!label || !room) return;
    let hidden = false;
    try { hidden = localStorage.getItem('arc-room-code-hidden') === '1'; } catch (_) { }
    label.textContent = `Room: ${hidden ? '\u2022'.repeat(room.length) : room}`;
}

/* The room strip in the top bar: the code (tap copies it), live or offline,
   and Invite, like the table's header. Live means the room document answered
   from the server; the phone's own copy, or no connection, is not live. */
function showRoomStrip(room) {
    const el = document.getElementById('topbar-room');
    if (!el || !room) return;
    const link = { online: navigator.onLine, heard: false, fromCache: true };
    // Hiding the code (a stream, a shared screen) is kept on this device only.
    const HIDE_KEY = 'arc-room-code-hidden';
    const isHidden = () => { try { return localStorage.getItem(HIDE_KEY) === '1'; } catch (_) { return false; } };
    const EYE_PATH = '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>';
    const eye = el.querySelector('[data-room="eye"]');
    const paintEye = () => {
        const h = isHidden();
        el.querySelector('[data-room-text]').textContent = h ? '\u2022'.repeat(room.length) : room;
        paintPartyBadge(room);
        paintSessionLabel(room);
        if (eye) {
            eye.querySelector('svg').innerHTML = EYE_PATH + (h ? '<path d="M4 4l16 16"/>' : '');
            eye.setAttribute('aria-pressed', String(h));
            eye.title = h ? 'Show the room code' : 'Hide the room code (for streaming or a shared screen)';
            eye.setAttribute('aria-label', eye.title);
        }
    };
    const paint = () => {
        const r = C20()?.roomLink?.(link) || { state: link.online ? 'connecting' : 'offline', label: '', title: '' };
        el.dataset.state = r.state;
        const code = el.querySelector('[data-room="code"]');
        code.title = `${r.label ? r.label + '. ' : ''}${r.title ? r.title + '. ' : ''}Tap to copy the room code`;
        code.setAttribute('aria-label', `${isHidden() ? 'Room code hidden' : `Room ${room}`}, ${r.label || r.state}`);
    };
    el.hidden = false;
    paintEye();
    paint();
    window.addEventListener('online', () => { link.online = true; paint(); });
    window.addEventListener('offline', () => { link.online = false; paint(); });

    el.addEventListener('click', async e => {
        const what = e.target.closest('[data-room]')?.dataset.room;
        if (what === 'code') {
            try { await navigator.clipboard.writeText(room); hostToast('Room code copied'); }
            catch (_) { hostToast(isHidden() ? 'Could not copy the room code' : `Room ${room}`); }
        } else if (what === 'eye') {
            try { localStorage.setItem(HIDE_KEY, isHidden() ? '0' : '1'); } catch (_) { }
            paintEye();
            paint();
        } else if (what === 'invite') {
            // The table's address, so a local copy builds a working long link too.
            const url = C20()?.inviteUrl?.(room, new URL('../gaslight/table.html', location.href).href);
            if (!url) return hostToast(`Room ${room}`);
            if (navigator.share) {
                try { await navigator.share({ title: 'Join the room', url }); return; }
                catch (err) { if (err?.name === 'AbortError') return; }
            }
            try { await navigator.clipboard.writeText(url); hostToast('Invite link copied'); }
            catch (_) { window.prompt('Copy this link:', url); }
        }
    });

    const arc = window.__arc;
    if (!arc?.db) return;
    try {
        arc.onSnapshot(arc.doc(arc.db, 'rooms', room), { includeMetadataChanges: true }, snap => {
            link.heard = true;
            link.fromCache = !!snap.metadata?.fromCache;
            paint();
        }, () => { link.heard = false; paint(); });
    } catch (_) { /* the strip still shows the code and the browser's word */ }
}

/* ---- the X-card (S20, ruled 2026-12-01; rule in scripts/check20/safety.js) ----
   X in the top bar raises it for every screen in the room, this one at once.
   OK hides it on this phone only; the Narrator clears it for everyone. */
let _xRoom = null, _xDismissed = 0, _xLocal = 0, _xCode = '', _xRead = false;

function wireXCard(room) {
    const btn = document.getElementById('btn-xcard');
    if (!btn || btn.dataset.wired) return;
    btn.dataset.wired = '1';
    btn.hidden = false;
    _xCode = room;
    btn.addEventListener('click', () => whenCheck20(async () => {
        const arc = window.__arc, S = C20().safety;
        if (!arc?.db) return;
        _xRoom = { safety: { at: Date.now() } };
        _xLocal = S.xAt(_xRoom);
        _xDismissed = 0;
        paintXCard();
        try { await arc.updateDoc(arc.doc(arc.db, 'rooms', room), S.xRaise(arc.serverTimestamp())); }
        catch (err) { console.warn('[ARC] X-card:', err); hostToast('The X-card did not reach the room. Say it out loud.'); }
    }));
}

function wearXCard(safety) {
    whenCheck20(() => {
        // A press from this phone reads back with no time until the server stamps it.
        const S = C20().safety;
        if (!_xRead && _xCode) { _xRead = true; _xDismissed = _xDismissed || S.readXOk(_xCode); }
        if (safety && safety.at == null && S.xAt(_xRoom)) return;
        const next = { safety: safety || null };
        if (_xLocal) { _xDismissed = S.keepDismissal(_xDismissed, _xLocal, next); _xLocal = 0; }
        _xRoom = next;
        paintXCard();
    });
}

function paintXCard() {
    const S = C20()?.safety;
    if (!S) return;
    const showing = S.xShowing(_xRoom, _xDismissed);
    let el = document.getElementById('xcard-banner');
    if (!el && !showing) return;
    if (!el) {
        el = document.createElement('div');
        el.id = 'xcard-banner';
        el.className = 'xcard-banner';
        el.setAttribute('role', 'alert');
        document.body.appendChild(el);
        el.addEventListener('click', e => {
            if (!e.target.closest('[data-x="ok"]')) return;
            _xDismissed = C20().safety.xAt(_xRoom);
            C20().safety.saveXOk(_xCode, _xDismissed);
            paintXCard();
        });
    }
    el.hidden = !showing;
    if (showing) el.innerHTML = `<span class="xcard-mark" aria-hidden="true">X</span>
        <span class="xcard-text">${S.X_TEXT}</span>
        <button type="button" class="xcard-btn" data-x="ok">OK</button>`;
}

/* ---- the raised hand (2026-12-01; rule in scripts/check20/safety.js) ----
   Beside the X: press to raise your hand, press again to lower it. The
   Narrator sees who and lowers them all. */
let _hands = null;

function wireHand(room) {
    const btn = document.getElementById('btn-hand');
    if (!btn || btn.dataset.wired) return;
    btn.dataset.wired = '1';
    btn.hidden = false;
    btn.addEventListener('click', () => whenCheck20(async () => {
        const arc = window.__arc, S = C20().safety;
        if (!arc?.db || !arc.uid) return;
        const change = S.handIsUp(_hands, arc.uid)
            ? S.handLower(arc.uid)
            : S.handRaise(arc.uid, state.char?.name || 'A player', arc.serverTimestamp());
        try { await arc.updateDoc(arc.doc(arc.db, 'rooms', room), change); }
        catch (err) { console.warn('[ARC] hand:', err); hostToast('That did not reach the room. Are you still connected?'); }
    }));
}

function wearHands(hands) {
    _hands = { hands: hands || null };
    whenCheck20(() => {
        const btn = document.getElementById('btn-hand');
        const S = C20().safety;
        if (!btn) return;
        const up = S.handsUp(_hands);
        const mine = S.handIsUp(_hands, window.__arc?.uid);
        btn.classList.toggle('on', mine);
        btn.setAttribute('aria-pressed', String(mine));
        btn.innerHTML = `&#9995;${up.length ? `<small>${up.length}</small>` : ''}`;
        btn.title = (mine ? 'Lower your hand' : 'Raise your hand to be heard next') + (up.length ? `. Up: ${S.handsLine(up)}` : '');
    });
}

// True when the player is already looking at chat - no toast needed then.
function chatPanelActive() {
    return !!document.getElementById('panel-chat')?.classList.contains('is-active');
}

function listenToSharedChat(code) {
    if (_chatUnsub) _chatUnsub();
    _chatUnsub = null;
    const arc = window.__arc;
    const q   = arc.roomChatQuery(code, 60);   // scripts/firebase.js
    // The query keeps only the newest 60, so once a room passes 60 messages
    // snap.docs.length stops growing and a count comparison never fires again -
    // which silently killed the badge, the toast and the OS notification.
    // Gate on "have we seen the first snapshot yet" instead.
    let primed = false;
    _chatUnsub = arc.onSnapshot(q, snap => {
        sharedChatMsgs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        renderSharedChat();

        // The disk cache answers first with whatever this phone last saw, so the
        // backlog is the first snapshot from the server, not from the cache.
        const wasPrimed = primed;
        if (!snap.metadata.fromCache) primed = true;
        if (!wasPrimed) return;   // first snapshot is the backlog, not news

        // Only notify for incoming messages (not own sends, not system/turn types)
        const incoming = snap.docChanges()
            .filter(c => c.type === 'added')
            .map(c => c.doc.data())
            .filter(m => !['system', 'turn'].includes(m.type) && !m.removed
                && m.uid !== window.__arc?.uid);
        if (!incoming.length) return;

        if (!chatPanelActive()) {
            const notif = document.getElementById('chat-notif');
            if (notif) notif.hidden = false;
        }

        const room = localStorage.getItem('arc-room');
        incoming.forEach(m => ArcNotify.show(
            m.author ? `${m.author} - ${room || 'ARC20'}` : (room || 'ARC20'),
            chatNotifyBody(m)));

        // ArcNotify no-ops while the page is focused; the toast covers that.
        // Only the newest gets a toast - there is one toast element to share.
        if (!chatPanelActive()) {
            const last = incoming[incoming.length - 1];
            showChatToast(last.author || 'New message', chatNotifyBody(last),
                () => setActivePanel('chat'));
        }
    }, err => {
        console.error('[ARC] shared chat:', err);
        // Started again rather than left frozen on the last messages it had.
        _chatUnsub = null;
        setTimeout(() => { if (!_chatUnsub && roomNow() === code) listenToSharedChat(code); }, 5000);
    });
}

async function broadcastChatEntry(entry) {
    if (entry.type !== 'msg' && !arcRateLimitOk()) { console.warn('[ARC] rate-limited, not broadcasting:', entry.type); return; }
    const arc  = window.__arc;
    const room = roomNow();
    if (!arc?.db || !arc?.uid || !room) return;
    try {
        // Firestore refuses a field set to undefined, and a custom weapon with
        // no damage type or range has several; the send failed silently.
        // Plain objects only, so a Firestore marker is never rebuilt into a map.
        const clean = v => (Array.isArray(v) ? v.map(clean)
            : v && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v))
                ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clean(x)]))
                : v);
        await arc.setDoc(arc.doc(arc.db, 'rooms', room, 'chat', crypto.randomUUID()), {
            ...clean(entry),
            author:   state.char?.name || 'Player',
            uid:      arc.uid,
            postedAt: arc.serverTimestamp(),
        });
    } catch(e) { console.error('[ARC] broadcastChat:', e); }
}

function renderSharedChat() {
    const el       = document.getElementById('chat-log');
    const scroller = document.getElementById('chat-sub-messages');
    if (!el || !localStorage.getItem('arc-room')) return;

    const wasAtTop = !scroller || scroller.scrollTop <= 60;
    el.innerHTML = '';

    if (!sharedChatMsgs.length) {
        const li = document.createElement('li');
        li.className = 'chat-empty';
        li.textContent = 'No messages yet. Rolls will appear here.';
        el.appendChild(li);
        return;
    }

    sharedChatMsgs.forEach(m => {
        const li    = document.createElement('li');
        if (m.id) li.dataset.chatId = m.id;

        if (m.removed) {
            li.className = 'chat-msg--removed';
            li.innerHTML = '<span class="chat-removed-text">- removed -</span>';
            el.appendChild(li);
            return;
        }

        const isMe  = m.uid === window.__arc?.uid;
        const isNar = m.isNarrator;

        // Author badge - shown for other players and narrator
        const badge = isNar ? authorBadge(m) : (!isMe ? `<div class="shared-author">${m.author || 'Player'}</div>` : '');
        if (isNar) {
            const isRoll = ['roll','dice','weapon-attack'].includes(m.type);
            li.classList.add('nar-msg', isRoll ? 'nar-msg--roll' : 'nar-msg--text');
        }

        // One renderer for every type either app posts (G0.6): a table note,
        // damage-table card or round reads here exactly as it does there.
        if (m.type === 'system' || m.type === 'sys') {
            li.className = 'chat-system-msg';
            li.innerHTML = `<span class="chat-sys-text">- ${parseInline(m.text)} -</span>`;
        } else if (m.type === 'poll') {
            li.innerHTML = `<div class="shared-author shared-author--nar">◆ Poll</div>${renderChatCard(m)}`;
        } else if (['turn', 'round', 'initiative-call'].includes(m.type)) {
            li.innerHTML = renderChatCard(m);
        } else {
            if (chatIsPlain(m)) li.className = 'chat-entry--msg';
            li.innerHTML = badge + renderChatCard(m);
        }

        // Append reaction bar to all substantive message types
        if (m.id && window.Check20?.reactable(m) && !m.removed) {
            li.insertAdjacentHTML('beforeend', buildReactionBar(m, window.__arc?.uid));
        }
        el.appendChild(li);
    });

    if (wasAtTop && scroller) scroller.scrollTop = 0;
}

async function togglePlayerReaction(msgId, emoji) {
    const arc  = window.__arc;
    const room = localStorage.getItem('arc-room');
    const uid  = arc?.uid;
    if (!arc?.db || !room || !uid || !msgId) return;
    const msg  = sharedChatMsgs.find(m => m.id === msgId);
    const uids = msg?.reactions?.[emoji] || [];
    const op   = uids.includes(uid) ? arc.arrayRemove(uid) : arc.arrayUnion(uid);
    try {
        await arc.updateDoc(arc.doc(arc.db, 'rooms', room, 'chat', msgId), { [`reactions.${emoji}`]: op });
    } catch(e) { console.error('[ARC] toggleReaction:', e); }
}


document.addEventListener('arc:firebase-ready', () => {
    const room = localStorage.getItem('arc-room');
    if (!room) return;

    // Rooms need an account. A signed-out player holding a room code is a
    // leftover from the old anonymous sessions - drop the pointer rather than
    // attaching listeners that can only fail. isSignedIn() reads the local
    // flag, so this stays correct offline.
    if (!window.ArcAuth?.isSignedIn()) {
        localStorage.removeItem('arc-room');
        localStorage.removeItem('arc-room-name');
        return;
    }

    const arc = window.__arc;
    _joinedRoom = room;
    paintPartyBadge(room);
    showRoomStrip(room);
    document.getElementById('journal-empty').hidden = true;
    document.getElementById('journal-session').hidden = false;

    // Intercept every chat push to broadcast to Firestore + inject target if set
    const _origUnshift = state.chat.unshift.bind(state.chat);
    state.chat.unshift = function(entry) {
        if (playerTarget && ['roll', 'weapon-attack', 'feature'].includes(entry.type)) {
            entry.target = playerTarget;
        }
        _origUnshift(entry);
        broadcastChatEntry(entry);
    };

    // Request notification permission and register token (Option B stub)
    ArcNotify.requestPermission().then(() => ArcNotify.registerPushToken(room));

    // Start shared chat listener
    listenToSharedChat(room);

    // Broadcast emoji reactions - stored on room doc (reuses existing listener above)
    document.addEventListener('emoji-react', async ({ detail }) => {
        try {
            await arc.updateDoc(arc.doc(arc.db, 'rooms', room), {
                lastReaction: { chatMsgId: detail.chatMsgId, anim: detail.anim, by: arc.uid, at: arc.serverTimestamp() },
            });
        } catch(e) { console.error('[ARC] emoji-react write failed:', e); }
    });

    // Message reporting - write a denormalized snapshot for The Seven to review
    document.addEventListener('chat-report', async ({ detail }) => {
        const { chatMsgId, reason, reasonNote } = detail;
        const msg = sharedChatMsgs.find(m => m.id === chatMsgId);
        if (msg) await arcSubmitReport(room, msg, reason, reasonNote);
    });

    // Show session section in settings
    const sessSection = document.getElementById('settings-session-section');
    const sessLabel   = document.getElementById('settings-session-label');
    if (sessSection) sessSection.hidden = false;
    if (sessLabel)   paintSessionLabel(room);

    // Leave session from settings
    document.getElementById('btn-leave-session-sheet')?.addEventListener('click', async () => {
        const arc = window.__arc;
        if (arc?.db && arc?.uid) {
            try { await arc.deleteDoc(arc.doc(arc.db, 'rooms', room, 'players', arc.uid)); } catch {}
            try { _sheetPub?.reset(); await arc.deleteDoc(arc.doc(arc.db, 'rooms', room, 'sheets', arc.uid)); } catch {}
        }
        localStorage.removeItem('arc-room');
        closeSettings();
        window.location.href = 'home.html';
    });

    // Listen to party members
    _partyUnsub = arc.onSnapshot(
        arc.collection(arc.db, 'rooms', room, 'players'),
        snap => {
            const players = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            takeNarratorSet(players.find(p => p.id === arc.uid), room);
            renderPlayerParty(players);
        },
    );

    // Listen to loot
    _lootUnsub = arc.onSnapshot(
        arc.collection(arc.db, 'rooms', room, 'loot'),
        snap => {
            _pile = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderPlayerLoot(_pile);
        },
    );

    // Listen for items other players send directly to us
    listenToGifts(room);

    // Listen to handouts - only the ones the narrator has revealed
    _handoutsUnsub = arc.onSnapshot(
        arc.query(
            arc.collection(arc.db, 'rooms', room, 'handouts'),
            arc.where('revealed', '==', true),
        ),
        snap => renderPlayerHandouts(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
    );

    // The Narrator's journal entries shared with the party or with me (batch 7).
    whenCheck20(() => startRoomJournal(room));

    // The X-card (S20): the button shows while this phone is in a room.
    wireXCard(room);
    wireHand(room);

    // Listen to room doc for gold + emoji reactions
    _roomUnsub = arc.onSnapshot(
        arc.doc(arc.db, 'rooms', room),
        snap => {
            const data = snap.data() || {};
            const gold = data.gold ?? 0;
            const el = document.getElementById('player-gold-val');
            if (el) el.textContent = gold;

            const r = data.lastReaction;
            if (r?.at && r?.chatMsgId && r?.anim && r.by !== arc.uid) {
                const ageMs = Date.now() - r.at.toMillis();
                if (ageMs <= 4000) triggerEmojiReaction(r.chatMsgId, r.anim);
            }

            maybeShowHandoutPopup(data.handoutPopup);

            // The X-card (S20).
            wearXCard(data.safety);
            wearHands(data.hands);

            // The Narrator's table mood (S13).
            wearRoomMood(data.mood);

            // The shop, if one is open (S25).
            wearShop(data);

            // Narrator can pull the provoke button when the table gets silly
            const locked = !!data.provokeLocked;
            if (locked !== provokeLocked) { provokeLocked = locked; renderChat(); }

            const typingEl = document.getElementById('typing-indicator');
            if (typingEl) {
                const tn = data.typingNar;
                typingEl.hidden = !(tn?.toMillis && Date.now() - tn.toMillis() < 5000);
            }

            renderEncounterReadonly(data);
            renderPlayerCast(data.characters || []);
        },
    );

    /* Presence. Joining always writes, so the table sees you arrive at once;
       after that the beat checks every 30s and writes only when a number has
       moved or the five-minute liveness write is due. Checking more often than
       it writes is free and makes a real change show up faster than it used
       to, not slower. */
    syncToRoom({ force: true });
    const _heartbeat = setInterval(syncToRoom, 30000);
    window.addEventListener('beforeunload', () => clearInterval(_heartbeat));
});

// Set from the room doc by the narrator; chat cards render a static "Can Provoke"
// tag instead of a live button while it is on.
let provokeLocked = false;
window.arcProvokeLocked = () => provokeLocked;

let playerTarget = null;
let _lastEncounterData = null;

function updatePlayerContextBar() {
    const bar   = document.getElementById('player-context-bar');
    const chip  = document.getElementById('player-target-chip');
    const label = document.getElementById('player-target-chip-label');
    if (!bar) return;
    if (chip && label) {
        chip.hidden = !playerTarget;
        label.textContent = playerTarget ? `🎯 ${playerTarget}` : '';
    }
    bar.hidden = !playerTarget;
}

function buildPlayerTargetPanel() {
    const list = document.getElementById('player-target-list');
    if (!list) return;
    const enc = _lastEncounterData?.encounter || [];
    const targets = enc.filter(e => !e.hidden && e.type !== 'player').map(e => e.name);
    if (!targets.length) { list.innerHTML = '<p class="empty-hint empty-hint--pad8">No targets yet.</p>'; return; }
    list.innerHTML = targets.map(t =>
        `<button class="voice-pick-btn${playerTarget === t ? ' is-active' : ''}" data-target="${t}" type="button">🎯 ${t}</button>`
    ).join('');
    list.querySelectorAll('.voice-pick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            playerTarget = btn.dataset.target;
            document.getElementById('player-target-panel').hidden = true;
            updatePlayerContextBar();
        });
    });
}

// B11: a stance lasts until the start of your next turn. The room's order is
// read on every snapshot; settleStances (scripts/check20/stances.js) drops only
// what was taken before the turn that is running, so reading it twice does
// nothing more. With no fight, a stance taken in one ends with it.
function companionTurnKey(data) {
    const C = C20();
    if (!C?.turnKey || !(data?.encounter || []).length) return '';
    return C.turnKey(data.encounterRound || 1, data.encounterTurnIndex ?? 0);
}

function settleMyStances(data, mine) {
    const C = C20();
    if (!C?.settleStances || !state.char) return;
    try {
        const ch = hostChar();
        const r = C.settleStances(ch, companionTurnKey(data), { mine, who: state.char.name || 'Someone' });
        if (!r.dropped.length) return;
        hostToast(r.line);
        hostChanged(ch, 'stances');
    } catch (e) { console.warn('[ARC] stances not settled:', e); }
}

// B14b: a player's note on their own token ("holding the door"). The board
// is the Narrator's; a player writes only their own rooms/{CODE}/moves/{uid},
// so the note is merged into it (scripts/check20/tokennotes.js noteMove) and
// the table puts it on the token, in its order strip and its group card. The
// phone keeps its own copy per room to show on its own card in the order.
const tokenNoteKey = room => `arc-token-note:${room}`;

function myTokenNote() {
    const room = localStorage.getItem('arc-room');
    if (!room) return '';
    try { return localStorage.getItem(tokenNoteKey(room)) || ''; } catch { return ''; }
}

function syncTokenNoteField() {
    const wrap = document.getElementById('player-token-note-wrap');
    const box = document.getElementById('player-token-note');
    if (!wrap || !box) return;
    wrap.hidden = !localStorage.getItem('arc-room');
    if (document.activeElement !== box) box.value = myTokenNote();
    const iw = document.getElementById('player-init-wrap');
    if (iw) iw.hidden = wrap.hidden;
}

/* A player sets their own initiative (2026-12-23; rule in scripts/check20/initclaim.js).
   It goes into this account's moves document; the table puts it in the order. */
async function sendInitiative(val) {
    const arc  = window.__arc;
    const room = localStorage.getItem('arc-room');
    const I = C20()?.initclaim;
    if (!room || !I || val === '' || val == null || !Number.isFinite(+val)) return;
    if (!arc?.db || !arc.uid) return hostToast('Initiative reaches the table once you are online');
    try {
        await arc.setDoc(arc.doc(arc.db, 'rooms', room, 'moves', arc.uid), I.initMove(+val, state.char?.name || ''), { merge: true });
        hostToast(`Initiative ${I.clampInit(+val)} sent to the table`);
    } catch (e) {
        console.warn('[ARC] initiative not sent:', e);
        hostToast('Your initiative did not reach the table');
    }
}

document.getElementById('player-init-val')?.addEventListener('change', e => sendInitiative(e.target.value));
document.getElementById('player-init-val')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
});

async function sendTokenNote(text) {
    const arc  = window.__arc;
    const room = localStorage.getItem('arc-room');
    const C = C20();
    if (!room || !C?.noteMove) return;
    const fields = C.noteMove(text);
    try { localStorage.setItem(tokenNoteKey(room), fields.playerNote); } catch {}
    renderEncounterReadonly(_lastEncounterData || {});
    if (!arc?.db || !arc.uid) return hostToast('Saved here; it reaches the table once you are online');
    try {
        await arc.setDoc(arc.doc(arc.db, 'rooms', room, 'moves', arc.uid), fields, { merge: true });
        hostToast(fields.playerNote ? 'Note sent to the table' : 'Note cleared');
    } catch (e) {
        console.warn('[ARC] token note not sent:', e);
        hostToast('The note did not reach the table');
    }
}

document.getElementById('player-token-note')?.addEventListener('change', e => sendTokenNote(e.target.value));
document.getElementById('player-token-note')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
});

function renderEncounterReadonly(data) {
    _lastEncounterData = data;
    const listEl  = document.getElementById('player-encounter-list');
    const roundEl = document.getElementById('player-enc-round');
    const timeEl  = document.getElementById('player-enc-time');
    const turnBar = document.getElementById('player-enc-turn-bar');
    const nameEl  = document.getElementById('player-enc-active-name');
    const nextBtn = document.getElementById('player-next-turn-btn');
    if (!listEl) return;

    const enc = data.encounter || [];
    const round = data.encounterRound || 1;
    const turnIndex = data.encounterTurnIndex ?? 0;

    if (roundEl) roundEl.textContent = round;
    if (timeEl)  timeEl.textContent  = encTime(round);
    syncTokenNoteField();

    if (!enc.length) {
        listEl.innerHTML = '<p class="empty-hint">No encounter in progress.</p>';
        if (turnBar) turnBar.hidden = true;
        if (nextBtn) nextBtn.hidden = true;
        settleMyStances(data, false);
        return;
    }

    // Visual order keeps every individual card (incl. enemies); turn order
    // groups all enemies into one "Enemy Turn" entry, matching the narrator's view.
    const visualSorted = [...enc].sort((a, b) => (b.initiative || 0) - (a.initiative || 0));
    const grouped = groupedTurnOrder(enc);
    const activeIdx = grouped.length ? turnIndex % grouped.length : 0;
    const active = grouped[activeIdx];
    const activeName = active?.hidden ? '???' : (active?._isEnemyGroup ? 'Enemy Turn' : (active?.name || '-'));
    const activeType = active?._isEnemyGroup ? 'enemy' : active?._isNpcGroup ? 'npc' : (active?.type || 'enemy');

    if (turnBar) {
        turnBar.hidden = false;
        turnBar.className = `enc-turn-bar enc-turn-bar--${activeType}`;
    }
    if (nameEl) nameEl.textContent = activeName;

    const myTurn = active?.type === 'player' && active.name === state.char?.name;
    const initBox = document.getElementById('player-init-val');
    const mine = enc.find(c => c.type === 'player' && c.name === state.char?.name);
    if (initBox && mine && document.activeElement !== initBox) initBox.value = mine.initiative ?? '';
    if (nextBtn) nextBtn.hidden = !myTurn;
    settleMyStances(data, myTurn);

    // The same test groupedTurnOrder() uses to build the group: a 'foe' takes
    // its own turn, so it must not light up with the opposition's.
    const isActiveCard = c => active?._isEnemyGroup
        ? (c.type === 'enemy' || !c.type)
        : active?._isNpcGroup
            ? c.type === 'npc'
            : active?.id === c.id;

    // Match the narrator: whose turn it is sits at the top, order cycles under it
    const firstActive = visualSorted.findIndex(isActiveCard);
    const visualOrder = firstActive > 0
        ? [...visualSorted.slice(firstActive), ...visualSorted.slice(0, firstActive)]
        : visualSorted;

    listEl.innerHTML = visualOrder.map(c => {
        if (c.hidden) return '';
        const isActive = isActiveCard(c);
        const hp    = c.hp ?? c.maxHp ?? 0;
        const maxHp = c.maxHp || 1;
        const pct   = maxHp > 0 ? Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100))) : 0;
        const barClr = pct > 60 ? 'var(--hp-ok,#4caf50)' : pct > 25 ? 'var(--hp-warn,#ff9800)' : 'var(--hp-crit,#f44336)';
        // B14b: rounds beside a counted condition, "Bleeding · 3r", as the table's pips.
        const conds = (C20()?.durationLabels ? C20().durationLabels(c) : (c.conditions || [])).join(', ');
        const isPlayer = c.type === 'player';
        const myNote = isPlayer && c.name === state.char?.name ? myTokenNote() : '';
        // The Narrator's note on this player's own token: the table sends it
        // only on a token a player has claimed (gaslight/scripts/encounter.js).
        const narNote = isPlayer && c.name === state.char?.name ? String(c.note || '').replace(/\s+/g, ' ').trim() : '';
        const isEvent  = c.type === 'event';
        const isNpc    = c.type === 'npc';
        const isTargeted = playerTarget === c.name;
        return `<div class="enc-card${isActive ? ' enc-card--active' : ''}${isPlayer ? ' enc-card--player' : ''}${isEvent ? ' enc-card--event' : ''}${isNpc ? ' enc-card--npc' : ''}${isTargeted ? ' enc-card--targeted' : ''}${c.defeated ? ' enc-card--defeated' : ''} enc-card--clickable" data-set-target="${c.name}">
            <div class="enc-card-row">
                <span class="enc-init-badge${isPlayer ? ' enc-init-badge--player' : ''}${isNpc ? ' enc-init-badge--npc' : ''}">${c.initiative || 0}</span>
                <div class="enc-mon-info">
                    <span class="enc-name">${c.name}</span>
                    ${conds ? `<span class="enc-readonly-conds">${escHtml(conds)}</span>` : ''}
                    ${narNote ? `<span class="enc-readonly-note" title="The Narrator's note on your token">&#9998; Narrator: ${escHtml(narNote)}</span>` : ''}
                    ${myNote ? `<span class="enc-readonly-note" title="Your note on your token">&#9998; ${escHtml(myNote)}</span>` : ''}
                </div>
                ${isTargeted ? '<span class="enc-readonly-active-tag enc-readonly-active-tag--targeted">🎯</span>' : isActive ? '<span class="enc-readonly-active-tag">▶</span>' : ''}
            </div>
            ${isPlayer && c.maxHp > 0
                ? `<div class="enc-hp-controls enc-hp-controls--readonly">
                <span class="enc-hp">${hp}<span class="enc-hp-max">/${maxHp}</span></span>
                <div class="enc-hp-bar-track enc-hp-bar-inline"><div class="enc-hp-bar-fill" style="width:${pct}%;background:${barClr}"></div></div>
            </div>`
                // Anything that is not a player gets no bar and no word for how
                // hurt it is - that is the narrator's to describe - only Down once
                // it is down. The bar was a percentage of PL squared, and Gaslight
                // no longer sends the numbers for it at all.
                : !isPlayer && !isEvent && c.defeated
                    ? `<div class="enc-hp-controls enc-hp-controls--readonly"><span class="enc-hp-vague">Down</span></div>`
                    : ''}
        </div>`;
    }).join('');

    // Tap encounter card to set/toggle target
    listEl.querySelectorAll('[data-set-target]').forEach(card => {
        card.addEventListener('click', () => {
            const name = card.dataset.setTarget;
            playerTarget = playerTarget === name ? null : name;
            updatePlayerContextBar();
            renderEncounterReadonly(_lastEncounterData || {});
        });
    });
}

// Player-gated "End My Turn" - only enabled when it's this player's turn (see renderEncounterReadonly)
document.getElementById('player-next-turn-btn')?.addEventListener('click', async () => {
    const arc  = window.__arc;
    const room = localStorage.getItem('arc-room');
    if (!arc?.db || !room) return;

    const data = _lastEncounterData || {};
    const enc  = data.encounter || [];
    const sorted = groupedTurnOrder(enc);
    if (!sorted.length) return;

    let turnIndex = (data.encounterTurnIndex ?? 0) + 1;
    let round     = data.encounterRound || 1;
    if (turnIndex >= sorted.length) { turnIndex = 0; round++; }

    try {
        await arc.updateDoc(arc.doc(arc.db, 'rooms', room), {
            encounterTurnIndex: turnIndex, encounterRound: round,
        });
    } catch(e) { console.error('[ARC] advance turn failed:', e); return; }

    const next = sorted[turnIndex % sorted.length];
    if (next && !next.hidden) {
        broadcastChatEntry({
            // A group has no name of its own; Firestore would refuse undefined.
            type: 'turn', name: next._isEnemyGroup ? 'Enemy Turn' : next._isNpcGroup ? 'NPC Turn' : next.name,
            round, time: chatTimestamp(),
        });
    }
});

// ── GIVING ITEMS (player → player, player → party inventory) ──────────────────

let roomPlayers = [];
// The party pile as last seen, so an identical item stacks onto its entry
// (S6b B4, the shared pileMatch) instead of becoming a second one.
let _pile = [];

// Into the party pile: onto an identical entry's count, else a new entry.
async function putInPile(arc, room, entry) {
    const same = C20().pileMatch?.(_pile, entry);
    if (same) {
        await arc.updateDoc(arc.doc(arc.db, 'rooms', room, 'loot', same.id),
            { amount: (+same.amount || 1) + Math.max(1, +entry.amount || 1) });
        return;
    }
    await arc.setDoc(arc.doc(arc.db, 'rooms', room, 'loot', crypto.randomUUID()), {
        ...entry, addedAt: arc.serverTimestamp(),
    });
}       // kept fresh by the players listener, used by the give dialog
let giveItemRef = null;     // the actual item object, so an incoming gift can't shift an index

// What goes on the wire for a gift or a pile entry, and how it lands, is one
// rule shared with the table: C20().transferPayload / receiveTransfer
// (scripts/check20/inventory.js). Firestore rejects undefined, so every field
// there has a concrete fallback.



// Writes the gift or pile entry for `count` of `item`. Resolves with what was
// sent, or null (no room, or the write failed). The item is not touched.
async function sendItemAway(item, count, target) {
    const arc  = window.__arc;
    const room = localStorage.getItem('arc-room');
    if (!arc?.db || !room) return null;

    const from    = state.char?.name || 'Player';
    const payload = C20().transferPayload(
        { ...item, category: item.category || inferEquipCategory(item.name, item.notes) }, count,
        { via: target.kind === 'party' ? 'party' : 'gift', fromName: from, fromUid: arc.uid || '',
          toName: target.kind === 'party' ? 'the party' : target.name });

    try {
        if (target.kind === 'party') {
            await putInPile(arc, room, payload);
        } else {
            await arc.setDoc(arc.doc(arc.db, 'rooms', room, 'gifts', crypto.randomUUID()), {
                ...payload,
                toUid:    target.uid,
                fromUid:  arc.uid || '',
                fromName: from,
                sentAt:   arc.serverTimestamp(),
            });
        }
    } catch(e) {
        console.error('[ARC] give item failed:', e);
        return null;
    }
    return payload;
}

// The line in the room chat that says where it went.
function announceGift(payload, count, target, from) {
    broadcastChatEntry({
        type: 'feature',
        name: count > 1 ? `${payload.name} ×${count}` : payload.name,
        tags: [target.kind === 'party' ? `${from} → Party Inventory` : `${from} → ${target.name}`],
        desc: payload.desc,
        time: chatTimestamp(),
        diceRolls: [],
    });
}


// Items sent straight to this player land here and wait for an answer, one at
// a time. Taking one puts it on the sheet; leaving it puts it in the party's
// loot, because somebody still owns it and the pile is where a thing with no
// owner lives. Either way the gift doc is then deleted so it can't be applied
// twice. The table (Gaslight's giftcard.js) asks the same question: an item
// appearing on your sheet unannounced is a nice surprise when it is a sword
// and a bad one when it is cursed, or meant for somebody else.
let _giftsUnsub = null;
const _giftQueue = [];
let _giftAsking = false;

function applyGift(p) {
    C20().receiveTransfer(state, p, { shape: 'phone', toName: state.char?.name || '' });
    saveState();
    recalcArmorBonuses(); calcDerived(); inventoryStale();

    const from = p.fromName || 'Someone';
    const what = p.name || 'an item';
    // A gift is worth a line in the log - it changed the sheet
    state.chat.unshift({
        type: 'feature', time: chatTimestamp(),
        name: `🎁 Received ${what}`,
        tags: [`From ${from}`, p.category || 'gear'].filter(Boolean),
        desc: p.desc || '',
        diceRolls: [],
    });
    if (state.chat.length > 100) state.chat.length = 100;
    saveState();
    renderChat();
}

async function askNextGift(room) {
    if (_giftAsking) return;
    const next = _giftQueue.shift();
    if (!next) return;
    _giftAsking = true;
    const arc = window.__arc;
    const p = next.data;
    const from = p.fromName || 'Someone';
    const what = p.name || 'an item';

    const dlg = document.getElementById('gift-ask-dialog');
    let choice = 'take';
    if (dlg) {
        document.getElementById('gift-ask-from').textContent = `${from} sent you`;
        document.getElementById('gift-ask-name').textContent = what;
        document.getElementById('gift-ask-hint').textContent =
            `Take it and it goes on your sheet${p.category === 'weapon' ? ' with your weapons' : p.category === 'armor' ? ' with your armor' : ''}. `
            + `Leave it and it goes in the party's loot, where anyone can claim it.`;
        choice = await new Promise(resolve => {
            document.getElementById('gift-ask-take').onclick  = () => resolve('take');
            document.getElementById('gift-ask-leave').onclick = () => resolve('leave');
            // Escape is not an answer; the question stays until one is given.
            dlg.oncancel = e => e.preventDefault();
            if (!dlg.open) dlg.showModal();
        });
        dlg.close();
    }

    if (choice === 'leave') {
        const { toUid, fromUid, fromName, sentAt, ...item } = p;
        try {
            await putInPile(arc, room, { ...item, amount: Math.max(1, +p.amount || 1) });
        } catch (e) {
            // Not into the pile, so not out of the gifts either: it asks again next load.
            console.error('[ARC] gift to loot failed:', e);
            _giftAsking = false;
            return askNextGift(room);
        }
    } else {
        applyGift(p);
        showChatToast(`${from} gave you ${what}`, 'Added to your sheet', () => setActivePanel('play'), 'Open sheet');
    }

    try {
        await arc.deleteDoc(arc.doc(arc.db, 'rooms', room, 'gifts', next.id));
    } catch(e) { console.error('[ARC] gift cleanup failed:', e); }
    _giftAsking = false;
    askNextGift(room);
}

function listenToGifts(room) {
    const arc = window.__arc;
    if (!arc?.db || !arc?.uid) return;
    if (_giftsUnsub) _giftsUnsub();
    _giftsUnsub = arc.onSnapshot(
        arc.query(arc.collection(arc.db, 'rooms', room, 'gifts'), arc.where('toUid', '==', arc.uid)),
        snap => {
            snap.docChanges().forEach(change => {
                if (change.type !== 'added') return;
                if (_giftQueue.some(g => g.id === change.doc.id)) return;
                const p = change.doc.data();
                // ArcNotify no-ops while the page is focused, which is fine here:
                // the question itself is on screen.
                ArcNotify.show(`${p.fromName || 'Someone'} sent you an item`, p.name || 'an item');
                _giftQueue.push({ id: change.doc.id, data: p });
            });
            askNextGift(room);
        },
        err => console.error('[ARC] gifts listener error:', err)
    );
}


// The Narrator stepped this player's wounds or armor, or dealt damage, from
// the token on their map (S6b A2): written onto our own players document as
// `narratorSet`, absolute values. Taken once (the last `at` is kept per room),
// then the summary goes back to the room as usual.
function takeNarratorSet(mine, room) {
    const C = C20();
    if (!mine || !C.pendingSet) return;
    const KEY = 'arc-narrator-set-at:' + room;
    const lastAt = Number(localStorage.getItem(KEY)) || 0;
    const set = C.pendingSet(mine, lastAt);
    if (!set) return;
    localStorage.setItem(KEY, String(set.at));
    const r = state.resources;
    const out = C.takeSet({
        wounds: r.hp.current, woundsMax: r.hp.max,
        armor: r.armor.current, armorMax: r.armor.max,
    }, set);
    r.hp.current = out.wounds;
    r.armor.current = out.armor;
    if (out.injured === true) state.activeConditions.add('Injured');
    if (out.injured === false) state.activeConditions.delete('Injured');
    if (out.injured !== null) { syncConditionsBar(); sheetStale(); }
    syncUI(); saveState();
    syncToRoom({ force: true });
}

function renderPlayerParty(players) {
    roomPlayers = players;
    const el = document.getElementById('player-party-list');
    if (!el) return;
    if (!players.length) { el.innerHTML = '<p class="empty-hint">No other players yet.</p>'; return; }
    const myUid = window.__arc?.uid;
    el.innerHTML = players.map(p => {
        const pct = p.woundsMax > 0 ? Math.round((p.woundsCur / p.woundsMax) * 100) : 0;
        const isMe = p.id === myUid;
        return `<div class="pparty-row${isMe ? ' pparty-row--me' : ''}">
            <span class="pparty-name">${p.name}${isMe ? ' (you)' : ''}</span>
            <div class="pparty-bars">
                <div class="pparty-bar-track"><div class="pparty-bar-fill pparty-bar--hp" style="width:${pct}%"></div></div>
                <span class="pparty-val">${p.woundsCur}/${p.woundsMax}</span>
            </div>
        </div>`;
    }).join('');
}

// Read-only roster of NPCs/Minions the narrator has revealed (nar.characters,
// synced minus any entry the narrator has marked hidden).
function renderPlayerCast(characters) {
    const el = document.getElementById('player-cast-list');
    if (!el) return;
    if (!characters.length) { el.innerHTML = '<p class="empty-hint">No one else around right now.</p>'; return; }
    el.innerHTML = characters.map(c => {
        const conds = (c.conditions || []).map(cd => `<span class="cast-cond-tag">${condChip(cd)}</span>`).join('');
        const hasHp = c.role === 'minion' && (c.maxHp || 0) > 0;
        const pct   = hasHp ? Math.max(0, Math.min(100, Math.round((c.hp / c.maxHp) * 100))) : 0;
        return `<div class="cast-card">
            <div class="cast-card-row">
                <span class="cast-name">${c.name}</span>
                <span class="cast-role-badge cast-role-badge--${c.role}">${c.role}</span>
            </div>
            ${hasHp ? `<div class="cast-hp-row">
                <div class="cast-hp-bar-track"><div class="cast-hp-bar-fill" style="width:${pct}%"></div></div>
                <span class="cast-hp-val">${c.hp}/${c.maxHp}</span>
            </div>` : ''}
            ${conds ? `<div class="cast-cond-tags">${conds}</div>` : ''}
        </div>`;
    }).join('');
}

// The narrator writes rooms/{code}.handoutPopup when they tap "Show All".
// Pop it once per broadcast, and only if it's fresh - so a reload or a late
// join doesn't replay an old reveal.
let _lastHandoutPopupKey = null;
// "First" is the first room snapshot, not the first handout. Keyed on the
// handout, a room that had never had one skipped the first ever shown.
let _handoutPopupPrimed = false;

function maybeShowHandoutPopup(hp) {
    const first = !_handoutPopupPrimed;
    _handoutPopupPrimed = true;
    if (!hp?.id || !hp?.at) return;
    const at  = hp.at.toMillis ? hp.at.toMillis() : hp.at;
    const key = `${hp.id}:${at}`;
    if (key === _lastHandoutPopupKey) return;
    _lastHandoutPopupKey = key;
    if (first || Date.now() - at > 30000) return;   // stale / initial sync
    openHandoutPopup(hp.title, hp.body);
    ArcNotify.show(hp.title || 'Handout', 'The narrator shared a handout');
}

function renderPlayerHandouts(items) {
    const el = document.getElementById('player-handouts-list');
    if (!el) return;
    // Players only see handouts the narrator has explicitly revealed
    const visible = items.filter(h => h.revealed === true);
    if (!visible.length) { el.innerHTML = '<p class="empty-hint">No handouts yet.</p>'; return; }
    const sorted = [...visible].sort((a, b) => (b.postedAt?.toMillis?.() || 0) - (a.postedAt?.toMillis?.() || 0));
    el.innerHTML = sorted.map(h => `
        <div class="handout-card">
            <div class="handout-head">
                <div class="handout-title">${h.title}</div>
                <button class="handout-toggle" data-cid="handout-${h.id}" type="button">▾</button>
            </div>
            <div class="handout-body" id="handout-${h.id}-exp" hidden>${parseHandoutMarkdown(h.body || '')}</div>
        </div>`).join('');

    el.querySelectorAll('.handout-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
            const exp = document.getElementById(btn.dataset.cid + '-exp');
            if (!exp) return;
            exp.hidden = !exp.hidden;
            btn.textContent = exp.hidden ? '▾' : '▴';
        });
    });
}

// ── ROOM JOURNAL (batch 7) ────────────────────────────────────────────────────
// The Narrator's journal entries shared with the party or with this player,
// read and written through window.Check20.journal (scripts/check20/journalvis.js,
// journalroom.js, journalthread.js): the same rule and the same room shape the
// table uses, so who may read what is written once. Each entry shows its body,
// everyone's notes (read here; written at the table) and the thread, where the
// phone posts short lines under its own uid.
//
// Offline: the entries are kept in this browser (journalroom.js, cacheKey) and
// drawn from there until the room answers. The server's first answer replaces
// the copy whole, so an entry the Narrator deleted or took back while this
// phone was away leaves it then.
let _journalUnsub = null;
let _journalDocs  = new Map();          // id -> room document data
const _journalOpen  = new Set();        // ids whose card is open, for this visit
const _journalShown = new Map();        // id -> the last Show popped for it
const JR = () => C20()?.journal;

function startRoomJournal(room) {
    const J = JR(), arc = window.__arc, uid = arc?.uid;
    if (!J || !arc?.db || !uid || !room) return;
    const key = J.cacheKey(room, uid);
    try { _journalDocs = J.unpackCache(localStorage.getItem(key), { room, uid }); } catch (_) { _journalDocs = new Map(); }
    renderRoomJournal();
    try { _journalUnsub?.(); } catch (_) { }
    _journalUnsub = J.listenPlayerJournal(arc, room, uid, {
        start: _journalDocs,
        onDocs: (docs, { changes, first, heard }) => {
            _journalDocs = docs;
            // Only the server's word is kept: an offline answer may know nothing yet.
            if (heard) { try { localStorage.setItem(key, J.packCache(docs, { room, uid, at: Date.now() })); } catch (_) { } }
            // A Show to me alone: pop it when the stamp is new and fresh, never on arrival.
            for (const ch of changes) {
                if (ch.type === 'removed') continue;
                const r = J.showDue(ch.id, ch.data, { seen: _journalShown.get(ch.id) || '', first });
                _journalShown.set(ch.id, r.key);
                if (r.pop) {
                    // A whisper (S20) says so, and can be answered on its thread.
                    const whisper = C20()?.safety?.isWhisper(ch.data);
                    const id = ch.id;
                    openHandoutPopup(String(ch.data.title || ''), String(ch.data.body || ''), whisper ? {
                        kicker: 'Whisper',
                        reply: text => {
                            const line = J.makeLine(text, { id: crypto.randomUUID(), who: state.char?.name || 'Player', at: Date.now() });
                            if (!line) return false;
                            // The pop-up says Sent only when this resolves true.
                            return J.postThread(arc, room, id, uid, _journalDocs.get(id)?.thread?.[uid], line).then(() => true, err => {
                                console.warn('[ARC] whisper reply:', err);
                                return false;
                            });
                        },
                    } : {});
                    ArcNotify.show(ch.data.title || 'Journal', 'The Narrator showed you a journal entry');
                }
            }
            renderRoomJournal();
        },
        onError: err => console.warn('[ARC] room journal:', err),
    });
}

function renderRoomJournal() {
    const el = document.getElementById('player-journal-list');
    const J = JR();
    if (!el || !J) return;
    const uid = window.__arc?.uid || '';
    const me = { narrator: false, uid };
    const entries = [..._journalDocs]
        .map(([id, d]) => J.roomEntry(id, d))
        .filter(e => J.canSee(e, me))
        .sort((a, b) => a.order - b.order);
    if (!entries.length) {
        el.innerHTML = '<p class="empty-hint">Nothing in the journal has been shared with you yet.</p>';
        return;
    }

    // A line half-typed survives a snapshot landing.
    const act = document.activeElement;
    const typing = act && el.contains(act) && act.dataset.jline ? { id: act.dataset.jline, value: act.value } : null;

    el.innerHTML = entries.map(e => {
        const open = _journalOpen.has(e.id);
        const mine = !!J.playerOf(e.visibility);
        const notes = e.notes.map(n => `
            <div class="rj-note"><b>${escHtml(n.who)}</b> ${escHtml(n.text)}</div>`).join('');
        const lines = e.thread.map(l => `
            <div class="rj-line"><b>${escHtml(l.who)}</b> <span>${escHtml(l.text)}</span>
                ${J.mayRemoveLine(l, me) ? `<button class="rj-del" type="button" data-jdel="${escHtml(e.id)}" data-lid="${escHtml(l.id)}" aria-label="Remove this line">✕</button>` : ''}
            </div>`).join('');
        return `
        <div class="handout-card rj-card" data-jid="${escHtml(e.id)}">
            <div class="handout-head">
                <div class="handout-title">${escHtml(e.title || 'Untitled')}</div>
                ${mine ? '<span class="rj-tag">For you</span>' : ''}
                ${e.thread.length ? `<span class="rj-count" title="Lines in the thread">${e.thread.length}</span>` : ''}
                <button class="handout-toggle" data-jtoggle="${escHtml(e.id)}" type="button" aria-expanded="${open}">${open ? '▴' : '▾'}</button>
            </div>
            <div class="handout-body"${open ? '' : ' hidden'}>
                ${e.body ? `<div class="rj-body">${escHtml(e.body)}</div>` : ''}
                ${notes ? `<div class="rj-label">Notes</div>${notes}` : ''}
                <div class="rj-label">Thread</div>
                <div class="rj-lines">${lines || '<p class="rj-empty">Nobody has said anything yet.</p>'}</div>
                ${J.mayPost(e, me) ? `
                <div class="rj-add">
                    <input type="text" data-jline="${escHtml(e.id)}" maxlength="${J.THREAD_MAX_TEXT}" placeholder="Say something to the table" aria-label="Post to the thread">
                    <button class="rj-post" type="button" data-jpost="${escHtml(e.id)}">Post</button>
                </div>` : ''}
            </div>
        </div>`;
    }).join('');

    el.querySelectorAll('[data-jtoggle]').forEach(btn => btn.addEventListener('click', () => {
        const id = btn.dataset.jtoggle;
        if (_journalOpen.has(id)) _journalOpen.delete(id); else _journalOpen.add(id);
        renderRoomJournal();
    }));
    el.querySelectorAll('[data-jpost]').forEach(btn => btn.addEventListener('click', () => postJournalLine(btn.dataset.jpost)));
    el.querySelectorAll('[data-jline]').forEach(inp => inp.addEventListener('keydown', ev => {
        if (ev.key === 'Enter') postJournalLine(inp.dataset.jline);
    }));
    el.querySelectorAll('[data-jdel]').forEach(btn => btn.addEventListener('click', () => removeJournalLine(btn.dataset.jdel, btn.dataset.lid)));

    if (typing) {
        const inp = [...el.querySelectorAll('[data-jline]')].find(x => x.dataset.jline === typing.id);
        if (inp) { inp.value = typing.value; inp.focus(); }
    }
}

/* A line goes up under my own key only, which is all the rules let a player
   write. Offline, Firestore holds the write and the snapshot shows it at once;
   it reaches the room when the phone is back. */
function postJournalLine(id) {
    const J = JR(), arc = window.__arc, room = roomNow(), uid = arc?.uid;
    const inp = [...document.querySelectorAll('#player-journal-list [data-jline]')].find(x => x.dataset.jline === id);
    if (!J || !arc?.db || !uid || !room || !inp) return;
    const data = _journalDocs.get(id);
    if (!data || !J.mayPost(J.roomEntry(id, data), { narrator: false, uid })) return;
    const text = inp.value;
    const line = J.makeLine(text, { id: crypto.randomUUID(), who: state.char?.name || 'Player', at: Date.now() });
    if (!line) return;
    inp.value = '';
    _journalOpen.add(id);
    J.postThread(arc, room, id, uid, data.thread?.[uid], line).catch(err => {
        console.warn('[ARC] journal thread:', err);
        hostToast('That line did not reach the room.');
    });
}

function removeJournalLine(id, lineId) {
    const J = JR(), arc = window.__arc, room = roomNow(), uid = arc?.uid;
    const data = _journalDocs.get(id);
    if (!J || !arc?.db || !uid || !room || !data) return;
    J.unpostThread(arc, room, id, uid, data.thread?.[uid], lineId).catch(err => {
        console.warn('[ARC] journal thread:', err);
        hostToast('That line could not be removed.');
    });
}

function renderPlayerLoot(items) {
    const el = document.getElementById('player-loot-list');
    if (!el) return;
    if (!items.length) { el.innerHTML = '<p class="empty-hint">No items in party inventory.</p>'; return; }
    el.innerHTML = items.map(item => {
        const cat = item.category && item.category !== 'gear'
            ? `<span class="equip-cat-badge equip-cat-${item.category}">${item.category}</span>` : '';
        return `
        <div class="inv-row">
            <div class="inv-name-col">
                <span class="inv-name">${item.name}${cat}${C20().fromLabel(item) ? ` <span class="equip-cat-badge equip-from">${esc(C20().fromLabel(item))}</span>` : ''}</span>
                ${item.desc ? `<span class="inv-desc">${item.desc}</span>` : ''}
            </div>
            <span class="inv-amount">×${item.amount}</span>
            <span class="inv-bulk">${((item.bulk||0)*(item.amount||1)).toFixed(1).replace(/\.0$/,'')} bulk</span>
            ${(item.amount || 1) > 1 ? `<input type="number" class="inv-take-qty" min="1" max="${item.amount}" value="${item.amount}" title="How many" aria-label="How many">` : ''}
            <button class="inv-claim-btn" data-loot-id="${item.id}">Take</button>
        </div>`;
    }).join('');

    el.querySelectorAll('[data-loot-id]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const arc  = window.__arc;
            const room = localStorage.getItem('arc-room');
            if (!arc?.db || !room) return;
            // A fast double-tap used to run this twice before the snapshot came
            // back, claiming the same item into the sheet two or more times.
            if (btn.disabled) return;
            btn.disabled = true;

            const id   = btn.dataset.lootId;
            const item = items.find(x => x.id === id);
            if (!item) { btn.disabled = false; return; }

            // 1. Take it out of party loot FIRST - if that write fails, nothing
            //    lands on the sheet, so the item can never be duplicated.
            //    How many: the box beside the button, all by default.
            const have = Math.max(1, +item.amount || 1);
            const qtyIn = btn.parentElement?.querySelector('.inv-take-qty');
            const want = Math.min(have, Math.max(1, Math.floor(+qtyIn?.value) || have));
            try {
                if (want >= have) {
                    await arc.deleteDoc(arc.doc(arc.db, 'rooms', room, 'loot', id));
                } else {
                    await arc.updateDoc(arc.doc(arc.db, 'rooms', room, 'loot', id), { amount: have - want });
                }
            } catch(e) {
                console.error('[ARC] claim loot failed:', e);
                btn.disabled = false;
                return;
            }

            // 2. Add to the sheet, sorted into the right equipment category
            const category = item.category || inferEquipCategory(item.name, item.desc);
            C20().receiveTransfer(state, { ...item, category }, { shape: 'phone', via: 'party', count: want, toName: state.char?.name || '' });
            saveState();
            recalcArmorBonuses(); // slotless kit with a check bonus counts at once
            calcDerived(); inventoryStale();   // the Inventory mount draws the claimed gear

            // 3. Announce in shared chat
            broadcastChatEntry({
                type:      'feature',
                name:      want > 1 ? `${item.name} ×${want}` : item.name,
                tags:      [`Taken by ${state.char?.name || 'Player'}`],
                desc:      item.desc || '',
                time:      chatTimestamp(),
                diceRolls: [],
            });
        });
    });
}

// ── FIREBASE: CHARACTER SYNC ──────────────────────────────────────────────────

let _syncTimer = null;
function debouncedRoomSync() {
    clearTimeout(_syncTimer);
    _syncTimer = setTimeout(syncToRoom, 2000);
}

// ── PRESENCE ─────────────────────────────────────────────────────────────────
// What was last written, and when. The beat used to write unconditionally once
// a minute, and because `updatedAt` is a server timestamp every beat was a real
// document change - delivered to the narrator's screen and to every other
// player's. Five phones idle for four hours came to roughly 1,200 writes and
// 7,200 reads on a table where nobody had moved a token or said a word.
//
// So a beat only writes when something actually changed, plus a slow one to say
// "still here". Presence is accurate to LIVENESS_MS instead of to the minute,
// which is the whole cost of this.
let _lastPresence = '';
let _lastPresenceAt = 0;
const LIVENESS_MS = 5 * 60 * 1000;

// The read-only copy of this sheet the Narrator can open (check20/sheetview.js).
// The publisher decides: only a changed sheet is written, ten seconds after the
// last change, and once on the first sync in a room. Nobody listens to it.
let _sheetPub = null;
let _sheetRoom = '';
function publishSheetCopy(arc, room) {
    try {
        const C = C20();
        if (!C.sheetPublisher) return;
        if (!_sheetPub || _sheetRoom !== room) {
            _sheetRoom = room;
            _sheetPub = C.sheetPublisher({
                write: snap => arc.setDoc(arc.doc(arc.db, 'rooms', room, 'sheets', arc.uid),
                    { ...snap, updatedAt: arc.serverTimestamp() }),
                data: () => C.sheetDataFrom ? C.sheetDataFrom(hostData) : null,
            });
            _sheetPub.publishNow(phoneSave());
            return;
        }
        _sheetPub.note(phoneSave());
    } catch (e) { console.warn('[ARC] sheet copy failed:', e); }
}

async function syncToRoom({ force = false } = {}) {
    const arc  = window.__arc;
    const room = localStorage.getItem('arc-room');
    if (!arc?.db || !arc?.uid || !room) return;

    try {
        /* The summary every writer of this document writes the same way
           (check20/shape.js). It names the cloud character this is, so a
           table on another device loads the same one (G2.2). */
        const body = C20().playerSummary(phoneSave(),
            { charId: localStorage.getItem('arc-active-save-id') || '', player: window.__arc?.user?.displayName || window.ArcAuth?.displayName?.() || '' });

        publishSheetCopy(arc, room);

        /* The fingerprint is of what was SAID, not of the timestamp - which is
           the whole trick, since a server timestamp differs every time and
           would make every beat look like news. */
        const print = JSON.stringify(body);
        const now   = Date.now();
        const due   = now - _lastPresenceAt >= LIVENESS_MS;
        if (!force && print === _lastPresence && !due) return;

        _lastPresence   = print;
        _lastPresenceAt = now;
        await arc.setDoc(arc.doc(arc.db, 'rooms', room, 'players', arc.uid), {
            ...body,
            updatedAt: arc.serverTimestamp(),
        }, { merge: true });
    } catch(e) { console.error('[ARC] room sync failed:', e); }
}

// Any saved character: this page's old shape as it is, the shared shape
// through phoneFromCanonical (G0.3). A save that cannot be read is copied
// aside before anything can overwrite it - the next save would otherwise
// replace it with a blank sheet two seconds later.
function loadState() {
    let raw = null;
    try {
        raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const d = JSON.parse(raw);
        const C = C20();
        if (C.shapeOf(d) === 'phone') { applySave(d); _canonBase = null; _stepsExact = true; return; }
        const canon = C.toCanonical(d, shapeData());
        if (canon) applyCanonical(canon);
    } catch (e) {
        console.error('[ARC] the saved character could not be read; kept as arc-active-sheet.broken', e);
        try { if (raw) localStorage.setItem(STORAGE_KEY + '.broken', raw); } catch (_) { }
    }
}

// This page's own save shape into its state.
function applySave(d) {
    // A loaded save that says nothing about hands means the default two.
    delete state.char.hands; delete state.hands;
    if (d.char) Object.assign(state.char, d.char);
    if (d.resources) {
        Object.keys(d.resources).forEach(k => {
            if (k === 'custom') {
                if (Array.isArray(d.resources.custom)) state.resources.custom = d.resources.custom;
            } else if (state.resources[k] && typeof d.resources[k] === 'object') {
                Object.assign(state.resources[k], d.resources[k]);
            } else {
                state.resources[k] = d.resources[k];
            }
        });
    }
    if (d.checks) {
        ['physical', 'mental'].forEach(g => {
            if (!d.checks[g]) return;
            d.checks[g].forEach(saved => {
                const live = state.checks[g].find(c => c.key === saved.key);
                if (live) {
                    live.mod = saved.mod ?? 0;
                    live.bonus = saved.bonus ?? 0;
                    live.armorBonus = saved.armorBonus ?? 0;
                }
            });
        });
    }
    if (Array.isArray(d.activeConditions)) state.activeConditions = new Set(d.activeConditions);
    // Drop nameless entries - older saves picked up a blank starting item from classes.json
    if (Array.isArray(d.equipment)) state.equipment = d.equipment.filter(e => e?.name?.trim());
    window.Check20?.autoEquip?.(state); // old saves: equipped / fav, once (check20/inventory.js)
    if (d.progression) Object.assign(state.progression, d.progression);
    // Refilled in place, never replaced: joining a room hooks this array's
    // unshift to send each post to the room. A new array (every cloud adopt
    // since S2) dropped the hook, and the phone's posts stopped reaching the
    // room chat (S6b A1).
    if (Array.isArray(d.chat) && d.chat !== state.chat) state.chat.splice(0, state.chat.length, ...d.chat);
}

// ── DOM CACHE ─────────────────────────────────────────────────────────────────

const els = {};

function cacheEls() {
    els.panels = {
        play: document.getElementById('panel-play'),
        actions: document.getElementById('panel-actions'),
        journal: document.getElementById('panel-journal'),
        ref: document.getElementById('panel-ref'),
        progression: document.getElementById('panel-progression'),
        chat: document.getElementById('panel-chat'),
    };
    els.navBtns = Array.from(document.querySelectorAll('.nav-btn'));

    els.rollDrawer = document.getElementById('roll-drawer');

    // MN-max-input removed - mana max is now auto-calculated from class features

    els.topbarName = document.getElementById('topbar-name');
}

// ── NAV ───────────────────────────────────────────────────────────────────────

function bindNav() {
    els.navBtns.forEach(btn =>
        btn.addEventListener('click', () => setActivePanel(btn.dataset.nav))
    );
}

function bindPlayTabs() {
    document.querySelectorAll('.play-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.playTab;
            document.querySelectorAll('.play-tab').forEach(t =>
                t.classList.toggle('is-active', t.dataset.playTab === target));
            document.querySelectorAll('.play-tab-content').forEach(c =>
                c.classList.toggle('is-active', c.id === `play-tab-${target}`));
        });
    });
}

function syncConditionsBar() {
    const bar = document.getElementById('conditions-bar');
    if (!bar) return;
    const active = [...state.activeConditions];
    const left = name => (C20()?.roundsLeft ? C20().roundsLeft(condHolder(), name) : 0);
    bar.innerHTML = active.map(c => {
        const n = left(c);
        return `<span class="cond-bar-pill">${c}${n ? ` · ${n}r` : ''}</span>`;
    }).join('');
}

/* ── Condition durations ──────────────────────────────────────────────────
   The table's rule, shared (scripts/check20/durations.js): rounds sit beside
   the names in char.condRounds / char.condClears, and ride to the table and
   back in the character. The table counts them down with its turn order; the
   phone does not, or a fight run at the table would count twice. The shared
   Play section shows and edits them (its Round passed is for a game with no
   table); the conditions bar here shows rounds left. */

// The shared functions take a holder with `conditions` as an array.
function condHolder() {
    return { conditions: [...state.activeConditions], condRounds: state.char.condRounds, condClears: state.char.condClears };
}


function setActivePanel(key) {
    // On desktop (≥1100px) chat is always pinned to the left column - don't clear the right panel
    if (key === 'chat' && window.innerWidth >= 1100) {
        renderChat();
        const notif = document.getElementById('chat-notif');
        if (notif) notif.hidden = true;
        return;
    }
    if (key !== 'actions') closeFeaturePicker();
    Object.entries(els.panels).forEach(([k, el]) => el?.classList.toggle('is-active', k === key));
    els.navBtns.forEach(b => b.classList.toggle('is-active', b.dataset.nav === key));
    if (key === 'chat') {
        renderChat();
        const notif = document.getElementById('chat-notif');
        if (notif) notif.hidden = true;
        const scroller = document.getElementById('chat-sub-messages');
        if (scroller) scroller.scrollTop = 0;
    }
}

// ── RESOURCES ─────────────────────────────────────────────────────────────────


function rollInitiative() {
    const agiCheck = [...state.checks.physical, ...state.checks.mental].find(c => c.key === 'agi');
    const agiMod = checkTotalOf(agiCheck);
    const mod    = agiMod;
    const r      = C20().checkRoll(mod, 'flat');
    const entry = {
        type: 'roll', label: 'Initiative', charName: state.char?.name || 'Player',
        mod, rollNote: r.rollNote, total: r.total, rollType: 'flat', kept: r.kept, dropped: null, keptAdj: 0,
        conditions: [...state.activeConditions], time: chatTimestamp(),
    };
    state.chat.unshift(entry);
    if (state.chat.length > 100) state.chat.length = 100;
    saveState(); renderChat();   // the room hook on unshift sends it; a second send posted it twice
    const box = document.getElementById('player-init-val');
    if (box) box.value = r.total;
    sendInitiative(r.total);
    // Land on the initiative list, not the message log - that is what you rolled for
    setActivePanel('chat');
    document.querySelector('.chat-sub-tab[data-chat-sub="initiative"]')?.click();
    return r.total;
}

function bindInitiative() {
    // Two entry points share one roll: the topbar and the initiative sub-tab.
    document.querySelectorAll('.js-roll-initiative').forEach(btn => {
        btn.addEventListener('click', rollInitiative);
    });
}





// ── CONDITIONS ────────────────────────────────────────────────────────────────


// ── CHECKS ────────────────────────────────────────────────────────────────────

function allChecks() { return [...state.checks.physical, ...state.checks.mental]; }



// ── ROLL DRAWER ───────────────────────────────────────────────────────────────

function bindDrawer() {
    // The roll drawer holds the roll tray (see ROLL TRAY); it opens from a roll.

    els.rollDrawer.addEventListener('click', e => {
        if (e.target.matches('[data-drawer-close]')) closeDrawer();
    });

    bindTray();

    // Chat
    // Expand/collapse long descriptions in chat
    document.getElementById('chat-log')?.addEventListener('click', async e => {
        // Reaction add button (open/close picker)
        const reactionAddBtn = e.target.closest('.reaction-add-btn');
        if (reactionAddBtn) {
            e.stopPropagation();
            const picker = reactionAddBtn.closest('.chat-reactions')?.querySelector('.reaction-picker');
            if (picker) picker.hidden = !picker.hidden;
            return;
        }
        // Reaction picker button (select emoji)
        const reactionPickBtn = e.target.closest('.reaction-pick-btn');
        if (reactionPickBtn) {
            const bar = reactionPickBtn.closest('.chat-reactions');
            if (bar) { togglePlayerReaction(bar.dataset.msgId, reactionPickBtn.dataset.emoji); bar.querySelector('.reaction-picker').hidden = true; }
            return;
        }
        // Reaction chip (toggle existing reaction)
        const reactionChip = e.target.closest('.reaction-chip');
        if (reactionChip) {
            const bar = reactionChip.closest('.chat-reactions');
            if (bar) togglePlayerReaction(bar.dataset.msgId, reactionChip.dataset.emoji);
            return;
        }
        // Poll vote
        const pollOptBtn = e.target.closest('[data-c20="vote"]');
        if (pollOptBtn) {
            const arc    = window.__arc;
            const room   = localStorage.getItem('arc-room');
            const pollId = pollOptBtn.dataset.pollId;
            const choice = pollOptBtn.dataset.choice;
            if (arc?.db && room && pollId) {
                await arc.updateDoc(arc.doc(arc.db, 'rooms', room, 'chat', pollId), { [`votes.${arc.uid}`]: choice }).catch(() => {});
            }
            return;
        }
        const provoke = e.target.closest('[data-c20="provoke"]');
        if (provoke) {
            pushChatFeature({
                name: 'Provoke!',
                tags: ['Off-Action', 'Attack'],
                desc: 'Use an Off-Action to make an attack against the target that caused this miss.',
            });
            return;
        }
        const take = e.target.closest('[data-c20="loytake"]');
        if (take) { takeLoyalty(take.dataset.for, JSON.parse(take.dataset.take)); return; }
        // Show more is chat-cards.js's own document-wide handler.
        // A formula a table note sent along is rollable here too.
        const formulaBtn = e.target.closest('[data-c20="roll"]');
        if (formulaBtn) {
            const msg = C20().diceMessage({ charName: state.char.name || '', label: formulaBtn.dataset.label || 'Effect', formula: formulaBtn.dataset.formula });
            if (!msg) return;
            state.chat.unshift({ ...msg, time: chatTimestamp() });
            if (state.chat.length > 100) state.chat.length = 100;
            saveState();
            setActivePanel('chat');
            return;
        }
        const tableBtn = e.target.closest('[data-c20="dmgtable"]');
        if (tableBtn) {
            const type = tableBtn.dataset.type;
            const rolls = parseInt(tableBtn.dataset.rolls, 10) || 1;
            rollDamageTable(type, { times: rolls });   // one card with every roll, as the table posts it
            setActivePanel('chat');
        }
        const initBtn = e.target.closest('[data-c20="initiative"]');
        if (initBtn) {
            // This read CHECKS, the blank template, so it always rolled +0;
            // it is the character's Agility now, as the other Initiative is.
            const agiCheck = allChecks().find(c => c.key === 'agi');
            const mod   = checkTotalOf(agiCheck);
            const r     = C20().checkRoll(mod, 'flat');
            state.chat.unshift({
                type: 'roll', label: 'Initiative', charName: state.char?.name || 'Player',
                mod, rollNote: r.rollNote, total: r.total, rollType: 'flat', kept: r.kept, dropped: null, keptAdj: 0,
                conditions: [], time: chatTimestamp(),
            });
            saveState(); renderChat();
            setActivePanel('chat');
        }
    });

    document.getElementById('btn-send-msg')?.addEventListener('click', sendChatMsg);
    document.getElementById('chat-msg-input')?.addEventListener('keydown', e => {
        if (e.key === 'Enter') sendChatMsg();
    });
    arcInitBanNotice('chat-input-row');

    // Emoji picker
    const emojiBtn = document.getElementById('emoji-btn');
    const emojiPanel = document.getElementById('emoji-panel');
    if (emojiBtn && emojiPanel) {
        emojiPanel.innerHTML = buildEmojiPanel();
        emojiBtn.addEventListener('click', e => {
            e.stopPropagation();
            emojiPanel.hidden = !emojiPanel.hidden;
        });
        emojiPanel.addEventListener('click', e => {
            const em = e.target.closest('.emoji-pick');
            if (!em) return;
            const input = document.getElementById('chat-msg-input');
            if (input) {
                const pos = input.selectionStart || input.value.length;
                input.value = input.value.slice(0, pos) + em.textContent + input.value.slice(pos);
                input.focus();
                input.setSelectionRange(pos + em.textContent.length, pos + em.textContent.length);
            }
            emojiPanel.hidden = true;
        });
        document.addEventListener('click', e => {
            if (!emojiPanel.hidden && !emojiPanel.contains(e.target) && e.target !== emojiBtn) {
                emojiPanel.hidden = true;
            }
        });
    }
}

async function sendChatMsg() {
    const input = document.getElementById('chat-msg-input');
    const text = input?.value.trim();
    if (!text) return;
    if (!arcCanSendChat()) return;
    const room = localStorage.getItem('arc-room');
    if (!(await arcAutomodGate(text, room, state.char.name || ''))) { input.value = ''; return; }
    if (!arcRateLimitOk()) { alert('You are sending messages too fast - wait a few seconds and try again.'); return; }
    pushChat(text, 'msg');
    if (input) input.value = '';
    // The line shows in the log only once the room has stamped it, so offline it would just vanish.
    if (room && navigator.onLine === false) hostToast('Offline. Your message is kept on this phone and goes out when you are back.');
}

function bindDiceRoller() {
    const roller = document.getElementById('dice-roller');
    if (!roller) return;

    // Dice roll button
    document.getElementById('btn-dice-roll')?.addEventListener('click', () => {
        const sides = parseInt(document.getElementById('dice-type')?.value || '20', 10);
        const count = Math.max(1, parseInt(document.getElementById('dice-count')?.value || '1', 10));
        const bonus = parseInt(document.getElementById('dice-bonus')?.value || '0', 10);
        const rolls  = Array.from({ length: count }, () => Math.ceil(Math.random() * sides));
        const total  = rolls.reduce((s, r) => s + r, 0) + bonus;
        const sidesLabel = sides === 100 ? '%' : sides;
        const notation   = `${count}d${sidesLabel}${bonus !== 0 ? fmtSigned(bonus) : ''}`;
        state.chat.unshift({
            type: 'dice',
            time: chatTimestamp(),
            charName: state.char.name || '',
            notation, rolls, bonus, total,
        });
        if (state.chat.length > 100) state.chat.length = 100;
        saveState();
        renderChat();
    });
}

function closeDrawer() {
    if (els.rollDrawer.contains(document.activeElement)) document.activeElement.blur();
    els.rollDrawer.classList.remove('is-open');
    els.rollDrawer.setAttribute('aria-hidden', 'true');
    els.rollDrawer.inert = true;
}

// ── SECTION EDITORS ───────────────────────────────────────────────────────────

// ── ADD EQUIPMENT DRAWER ──────────────────────────────────────────────────────





// ── BIO ───────────────────────────────────────────────────────────────────────







function syncTopbar() {
    if (els.topbarName) els.topbarName.textContent = state.char.name || '';
}

// ── PROGRESSION INTERACTIONS ──────────────────────────────────────────────────



// ── SYNC ──────────────────────────────────────────────────────────────────────

function calcDerived() {
    const get = key => {
        const all = [...state.checks.physical, ...state.checks.mental];
        return all.find(c => c.key === key)?.mod || 0;
    };
    const agi = get('agi');
    const str = get('str');
    const obs = get('obs');
    const sur = get('sur');

    // Wounds, movement and low light are the shared rules (scripts/check20/rules.js).
    // Wounds max = Agility + Strength + Survival + manual bonus, floored at 1.
    const C = C20();
    const wounds = C.woundsFrom({ agi, str, sur, bonus: state.resources.hp.bonus || 0 });
    const wasBlank = state.resources.hp.max === 0 && state.resources.hp.current === 0;
    state.resources.hp.max = wounds;
    state.resources.hp.current = wasBlank
        ? wounds
        : Math.min(state.resources.hp.current, wounds);

    // 30 ft + 5 per 2 Agility / Observation, plus the manual mod and item bonuses.
    // What worn gear adds (moveMod, armor's movePenalty, lowlightMod) is the
    // shared equipMoveBonus / equipLowlightBonus, the sums movement() uses.
    const speed = C.movementFrom(agi, (state.resources.moveMod || 0) + C.equipMoveBonus(state, { noArmorPenalty: noArmorPenalty() }));
    const lowlight = C.lowLightFrom(obs, (state.resources.lowlightMod || 0) + C.equipLowlightBonus(state));

    return { speed, lowlight };
}



// The derived numbers, worked out again. The shared sections draw them; the
// old pills this used to fill went with the old sheet (S12).
function syncUI() {
    calcDerived();
}

// ── TAKE DAMAGE ───────────────────────────────────────────────────────────────
// Armor absorbs first, the remainder cuts into wounds. Doing this by hand across
// two pills was the easiest thing on the sheet to get wrong mid-combat.




// ── DICE UTILITIES ────────────────────────────────────────────────────────────
// rollDiceNotation is defined in chat-cards.js

function parseDiceFromText(text) {
    if (!text) return [];
    const cleaned = text.replace(/\[\[|\]\]/g, '');
    const results = [];
    const re = /\b(\d*d\d+!?(?:\s*[+-]\s*\d*d?\d+!?)*)\b/gi;
    let m;
    while ((m = re.exec(cleaned)) !== null) {
        const r = rollDiceNotation(m[1]);
        if (r) results.push(r);
    }
    return results;
}


// ── BOOT ─────────────────────────────────────────────────────────────────────

// Boot waits for the shared rules (see whenCheck20): nearly everything below
// works something out with them.
document.addEventListener('DOMContentLoaded', () => whenCheck20(() => {
    loadState();
    // The cloud copy of this character, live: the table writes to it (G2.2).
    if (window.__arc?.uid) followCloudCharacter();
    document.addEventListener('arc:firebase-ready', followCloudCharacter);
    document.addEventListener('arc:auth-changed', followCloudCharacter);

    // Fire after Firebase auth resolves so uid is available
    function _trackSession() {
        if (typeof arcTrack === 'function') {
            arcTrack('session_open', {
                charName:  state.char?.name  || '',
                charClass: state.char?.classKey || '',
                charLevel: state.char?.level  || 1,
            });
        }
    }
    if (window.__arc?.uid) {
        _trackSession();
    } else {
        document.addEventListener('arc:firebase-ready', _trackSession, { once: true });
    }

    cacheEls();
    bindNav();
    bindDrawer();
    bindSettings();
    bindInitiative();
    applyTheme();
    bindPlayTabs();
    syncConditionsBar();
    bindFeatTabs();
    if (state.char?.featTab) setFeatTab(state.char.featTab);

    // Backfill speciesOption for characters saved before it existed
    if (state.char?.species && !state.char.speciesOption) {
        loadSpeciesData().then(() => {
            const match = allSpeciesData.find(s => s.name === state.char.species && s.lineage === state.char.speciesLineage);
            if (match?.option) {
                state.char.speciesOption = match.option;
                saveState();
                sheetStale();
            }
        });
    }
    syncUI();
    syncTopbar();
    renderChat();
    bindDiceRoller();
    loadClassData();
    loadSpells();
    loadWeapons();     // calls recalcArmorBonuses() internally after armorData loads
    loadConditions();
    recalcArmorBonuses(); // initial pass with cached armorRating fields (before fetch)
    // Close drawer cleanly on boot (ensure inert state matches)
    closeDrawer();

    // active-sheet.html#chat - the "Go to chat" button on the toast other pages show
    if (location.hash === '#chat') {
        setActivePanel('chat');
        history.replaceState(null, '', location.pathname + location.search);
    }

    // Chat sub-tabs (Messages / Initiative)
    document.querySelectorAll('.chat-sub-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            const key = btn.dataset.chatSub;
            document.querySelectorAll('.chat-sub-tab').forEach(b => b.classList.toggle('is-active', b.dataset.chatSub === key));
            document.querySelectorAll('.chat-sub-content').forEach(el => { el.hidden = el.id !== `chat-sub-${key}`; });
        });
    });

    // Player dice button (toggleable panel)
    const playerDicePanel = document.getElementById('player-dice-panel');
    document.getElementById('player-dice-btn')?.addEventListener('click', e => {
        e.stopPropagation();
        if (!playerDicePanel) return;
        playerDicePanel.hidden = !playerDicePanel.hidden;
    });
    document.addEventListener('click', e => {
        if (!playerDicePanel?.contains(e.target) && e.target.id !== 'player-dice-btn') {
            if (playerDicePanel) playerDicePanel.hidden = true;
        }
    });

    // Player target button
    const playerTargetPanel = document.getElementById('player-target-panel');
    document.getElementById('player-target-btn')?.addEventListener('click', e => {
        e.stopPropagation();
        if (!playerTargetPanel) return;
        const opening = playerTargetPanel.hidden;
        playerTargetPanel.hidden = true;
        if (opening) { buildPlayerTargetPanel(); playerTargetPanel.hidden = false; }
    });
    document.getElementById('player-target-dismiss')?.addEventListener('click', () => { playerTarget = null; updatePlayerContextBar(); });
    document.addEventListener('click', e => {
        if (!playerTargetPanel?.contains(e.target) && e.target.id !== 'player-target-btn') {
            if (playerTargetPanel) playerTargetPanel.hidden = true;
        }
    });

    // Mobile swipe left/right to cycle panels (or sub-tabs, when the active panel has them)
    (function () {
        const ORDER = ['chat', 'play', 'actions', 'journal', 'ref', 'progression'];
        const FEAT_TABS = ['class', 'equip', 'spells'];
        let sx = 0, sy = 0, live = false;
        document.addEventListener('touchstart', e => {
            if (e.target.closest('input, select, textarea, button, [role="slider"]')) { live = false; return; }
            sx = e.touches[0].clientX; sy = e.touches[0].clientY; live = true;
        }, { passive: true });
        document.addEventListener('touchend', e => {
            if (!live) return; live = false;
            const dx = e.changedTouches[0].clientX - sx;
            const dy = e.changedTouches[0].clientY - sy;
            if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx)) return;
            const cur = els.navBtns.find(b => b.classList.contains('is-active'))?.dataset.nav;

            if (cur === 'actions') {
                const curTab = document.querySelector('.feat-tab.is-active')?.dataset.featTab;
                const tabIdx = FEAT_TABS.indexOf(curTab);
                const nextTab = tabIdx === -1 ? null : FEAT_TABS[tabIdx + (dx < 0 ? 1 : -1)];
                if (nextTab) setFeatTab(nextTab);
                return;
            }

            const idx = ORDER.indexOf(cur);
            if (idx === -1) return;
            const next = ORDER[idx + (dx < 0 ? 1 : -1)];
            if (next) setActivePanel(next);
        }, { passive: true });
    })();
}));
