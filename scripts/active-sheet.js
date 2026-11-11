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
        renderConditions();
        renderRefConditions();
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

function getXpSpent() {
    const p = Object.values(state.progression.pathChecked || {}).filter(Boolean).length;
    const t = Object.values(state.progression.talentChecked || {}).filter(Boolean).length;
    return (p + t) * 20;
}

function getXpAvailable() {
    return Math.max(0, (state.progression.xp || 0) - getXpSpent());
}

function updateXpDisplay() {
    const total = state.progression.xp || 0;
    const spent = getXpSpent();
    const avail = total - spent;

    const totalEl = document.getElementById('xp-total-el');
    const spentEl = document.getElementById('xp-spent-el');
    const availEl = document.getElementById('xp-avail-el');
    const fillEl = document.getElementById('xp-fill');
    const inputEl = document.getElementById('xp-total-input');

    if (totalEl) totalEl.textContent = total;
    if (spentEl) spentEl.textContent = spent;
    if (availEl) {
        availEl.textContent = avail;
        availEl.className = `xp-num xp-num--avail${avail >= 20 ? ' xp-num--ready' : ''}${avail < 0 ? ' xp-num--over' : ''}`;
    }
    if (fillEl) fillEl.style.width = total > 0 ? `${Math.min(100, (spent / total) * 100)}%` : '0%';
    // Sync input field (skip if it currently has focus to avoid clobbering typing)
    if (inputEl && document.activeElement !== inputEl) inputEl.value = total;
}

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

    renderQuickChecks();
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
    // Show the default and say where it came from: the pill says how its
    // maximum was reached, and which check spells roll.
    if (els.MNPill) {
        els.MNPill.title = `${C.partsLine(mana.parts)}`
            + (det.cast ? ` · casts on ${det.cast.label}, ${det.cast.from}` : '');
    }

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

    // Show Recover button only when a spellcasting stat is detected
    const recoverBtn = document.getElementById('btn-recover-mn');
    if (recoverBtn) recoverBtn.hidden = !getSpellcastingStat();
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

// Roll the casting check and get that much Mana back. Through the tray, so it
// takes Advantage and a temporary modifier like every other roll, and the
// check is shown and swappable. Not a success-or-fail roll: the total is the
// amount, so the card carries what it bought instead of successes.
function recoverMN() {
    const statKey = getSpellcastingStat();
    if (!statKey) return;
    const MN = state.resources.MN;
    openTray({ labelBase: 'Mana Recovery', label: 'Mana Recovery', noOutcome: true }, {
        costNote: `Mana ${MN.current} / ${MN.max}`,
        actionLabel: 'Recover',
        checks: { key: statKey, suggested: [statKey], whyShort: 'You cast on', why: castWhy(statKey) },
    }, out => postTrayRoll(out, msg => {
        // The shared rule, as the table's Recover Mana: capped at the maximum,
        // and a roll under zero recovers nothing rather than draining Mana.
        const rec = C20().recoverManaTo(MN.current, MN.max, msg.total);
        const gained = rec.gained;
        MN.current = rec.current;
        msg.note = gained > 0
            ? `Recovered ${gained} Mana - now ${MN.current}/${MN.max}`
            : 'Mana already at maximum.';
        syncUI();
    }));
}

function showProgError(msg) {
    const el = document.getElementById('xp-error');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 2500);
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
        onClassDataForShape();
        populateClassSelect();
        if (state.char.classKey) {
            populatePathTalentSelects(state.char.classKey);
            renderClassView();
            renderProgression();
            calcManaMax();
            // The class text can free this character from armor's penalties
            // (S6b A7): worked out again now it is here. Draws the check tiles.
            recalcArmorBonuses();
        }
        probeSheetHost();
        registerClassSources();
        mountPlayPanel();
        mountInventoryPanel();
        mountBioPanel();
        mountFeaturesPanel();
        mountSpellsPanel();
        mountProgressionPanel();
        mountRulesPanel();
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
        weaponsData.forEach(w => {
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
        // Autocomplete the drawer's item-name field (the old equip-name-input is gone)
        document.getElementById('ae-g-name')?.setAttribute('list', 'items-datalist');
    } catch (e) { console.warn('Could not load equipment data', e); }
}

// Every entry of a class, drafts included. The phone stores the class as its
// display name ('Mage'); the data is keyed lower-case. The lookup is the shared
// one (scripts/check20/sheet/lookups.js); this adapter only lower-cases the key
// and keeps the drafts, which the shared classEntriesIn leaves out.
function getClassEntries(className) {
    return C20().allEntriesIn(classOptData, (className || '').toLowerCase());
}

function populateClassSelect() {
    const sel = document.getElementById('class-select');
    if (!sel) return;
    sel.innerHTML = '<option value="">- Select Class -</option>' +
        classBaseData.map(c =>
            `<option value="${c.name}"${c.name === state.char.classKey ? ' selected' : ''}>${c.name}</option>`
        ).join('');
}

function populatePathTalentSelects(className) {
    const entries = getClassEntries(className);
    const pathSel = document.getElementById('path-select');
    const talentSel = document.getElementById('talent-select');

    // draft:true entries are unwritten scaffolds; their steps exist but are blank.
    const live = entries.filter(e => !e.draft);
    if (pathSel) {
        const paths = live.filter(e => Array.isArray(e?.path?.steps) && e.path.steps.length);
        pathSel.innerHTML = '<option value="">- Select Path -</option>' +
            paths.map(e =>
                `<option value="${e.name}"${e.name === state.char.pathName ? ' selected' : ''}>${e.name}</option>`
            ).join('');
    }
    if (talentSel) {
        const talents = live.filter(e => Array.isArray(e?.talent?.steps) && e.talent.steps.length);
        talentSel.innerHTML = '<option value="">- Select Talent -</option>' +
            talents.map(e =>
                `<option value="${e.name}"${e.name === state.char.talentName ? ' selected' : ''}>${e.name}</option>`
            ).join('');
    }
}

// ── WEAPON MODAL ──────────────────────────────────────────────────────────────
// DAMAGE_TYPES / RANGES now live in chat-cards.js (shared with narrator.js).

function parseWeaponData(item) {
    if (item.damage !== undefined) return item; // already structured
    const notes = item.notes || '';
    const dmgMatch = notes.match(/(\d*d\d+!?(?:\s*[+-]\s*\d*d?\d+!?)*)/i);
    const damage = dmgMatch ? dmgMatch[1] : '';
    const damageType = DAMAGE_TYPES.find(t => notes.includes(t)) || '';
    const range = RANGES.find(r => notes.includes(r)) || '';
    const foundChecks = ['Agility', 'Crafting', 'Influence', 'Intellect', 'Luck', 'Observation', 'Spirit', 'Stealth', 'Strength', 'Survival'].filter(c => notes.includes(c));
    const check = foundChecks.join(', ');
    const isHefty = /hefty|heavy/i.test(notes);
    const isLight = /\blight\b/i.test(notes);
    const properties = isHefty ? 'Hefty' : isLight ? 'Light' : '-';
    return { ...item, damage, damageType, range, check, properties, desc: item.desc || item.notes || '' };
}

let weaponModalItem = null;
let weaponModalIndex = -1;

function populateWmSelects() {
    const typeEl  = document.getElementById('wm-dmg-type-input');
    const rangeEl = document.getElementById('wm-range-input');
    if (typeEl && !typeEl.options.length) {
        typeEl.innerHTML = `<option value="">-</option>` +
            DAMAGE_TYPES.map(t => `<option value="${t}">${t}</option>`).join('');
    }
    if (rangeEl && !rangeEl.options.length) {
        rangeEl.innerHTML = RANGES.map(r => `<option value="${r}">${r}</option>`).join('');
    }
}

function populateWmCheckSelect(selectedCheck) {
    const el = document.getElementById('wm-check-stat-input');
    if (!el) return;
    const allChecks = [...state.checks.physical, ...state.checks.mental];
    el.innerHTML = `<option value="">- any -</option>` +
        allChecks.map(c => `<option value="${c.label}"${c.label === selectedCheck ? ' selected' : ''}>${c.label}</option>`).join('');
}

// Brief "Saved ✓" confirmation on a button, then optionally run a follow-up.
function flashSaved(btn, then) {
    if (!btn) { then?.(); return; }
    const original = btn.textContent;
    btn.textContent = 'Saved ✓';
    btn.disabled = true;
    setTimeout(() => {
        btn.textContent = original;
        btn.disabled = false;
        then?.();
    }, 450);
}

function saveWeaponToState() {
    if (weaponModalIndex < 0) return;
    const item = state.equipment[weaponModalIndex];
    if (!item) return;
    item.name        = document.getElementById('wm-name-input')?.value.trim()     || item.name;
    item.damage      = document.getElementById('wm-damage-input')?.value.trim()   || '';
    item.damageType  = document.getElementById('wm-dmg-type-input')?.value        || '';
    item.range       = document.getElementById('wm-range-input')?.value           || '';
    item.properties  = document.getElementById('wm-weight-input')?.value          || '-';
    item.check       = document.getElementById('wm-check-stat-input')?.value      || '';
    item.critRange   = parseInt(document.getElementById('wm-crit')?.value  || '20', 10);
    item.attackBonus = parseInt(document.getElementById('wm-bonus')?.value || '0',  10);
    item.flavor      = document.getElementById('wm-flavor-input')?.value.trim()   || '';
    weaponModalItem  = item;
    saveState();
    syncUI();
}

function openWeaponModal(itemIndex) {
    const raw = state.equipment[itemIndex];
    if (!raw) return;
    const w = parseWeaponData(raw);
    weaponModalItem  = w;
    weaponModalIndex = itemIndex;

    populateWmSelects();

    document.getElementById('wm-name-input').value            = w.name || '';
    document.getElementById('wm-damage-input').value          = w.damage || '';
    document.getElementById('wm-dmg-type-input').value        = w.damageType || '';
    document.getElementById('wm-range-input').value           = w.range || '';
    document.getElementById('wm-weight-input').value          = w.properties || '-';
    document.getElementById('wm-crit').value                  = w.critRange || 20;
    document.getElementById('wm-bonus').value                 = w.attackBonus || 0;
    document.getElementById('wm-flavor-input').value          = w.flavor || '';

    const checkLabel = w.check ? w.check.split(',')[0].trim() : '';
    populateWmCheckSelect(checkLabel);

    const giveBtn = document.getElementById('wm-give');
    if (giveBtn) giveBtn.hidden = itemIndex < 0;

    document.getElementById('weapon-modal').hidden = false;
}

function closeWeaponModal() {
    if (weaponModalIndex >= 0) saveWeaponToState();
    document.getElementById('weapon-modal').hidden = true;
    weaponModalItem = null;
    weaponModalIndex = -1;
}

function bindWeaponModal() {
    document.getElementById('wm-close')?.addEventListener('click', closeWeaponModal);
    // Giving is only reachable from here and the item detail view, not the list row
    document.getElementById('wm-give')?.addEventListener('click', () => {
        const idx = weaponModalIndex;
        closeWeaponModal();
        if (idx >= 0) openGiveDialog(idx);
    });
    document.getElementById('wm-scrim')?.addEventListener('click', closeWeaponModal);

    // Explicit save - edits already persist on change, but the button makes that
    // visible and gives a way out of the modal that isn't "Roll".
    document.getElementById('wm-save')?.addEventListener('click', () => {
        saveWeaponToState();
        renderEquipment();
        flashSaved(document.getElementById('wm-save'), closeWeaponModal);
    });

    // Auto-save all edit inputs on change
    ['wm-name-input','wm-damage-input','wm-dmg-type-input','wm-range-input',
     'wm-weight-input','wm-crit','wm-bonus'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', saveWeaponToState);
    });

    document.getElementById('wm-check-stat-input')?.addEventListener('change', saveWeaponToState);

    // Roll saves the edits and hands the weapon to the roll tray, which asks
    // which check, Advantage and the damage - the same as at the table.
    document.getElementById('wm-roll')?.addEventListener('click', () => {
        if (weaponModalIndex < 0) return;
        saveWeaponToState();
        const w = parseWeaponData(state.equipment[weaponModalIndex]);
        closeWeaponModal();
        openWeaponTray(w);
    });
}

// ── SPELLS PANEL ──────────────────────────────────────────────────────────────

async function loadSpells() {
    try {
        const res = await fetch(DATA_BASE + 'spells.json');
        spellsData = await res.json();
        renderSpellsPanel();
        renderSpellFilters();
    } catch (e) { console.warn('Could not load spells', e); }
}

function isFavorite(name) { return (state.char.favoriteSpells || []).includes(name); }
function toggleFavorite(name) {
    if (!state.char.favoriteSpells) state.char.favoriteSpells = [];
    const idx = state.char.favoriteSpells.indexOf(name);
    if (idx === -1) state.char.favoriteSpells.push(name);
    else state.char.favoriteSpells.splice(idx, 1);
    saveState();
}

function renderSpellFilters() {
    const el = document.getElementById('spell-filters');
    if (!el) return;
    const origins = ['All', ...new Set(spellsData.map(s => s.origin).filter(Boolean))].sort();
    el.innerHTML = `
        <div class="spell-filter-row">
            <button class="spell-filter-btn spell-filter-btn--fav${spellFilter === '⭐' ? ' is-active' : ''}"
                type="button" data-origin="⭐">⭐ Favs</button>
            ${origins.map(o =>
        `<button class="spell-filter-btn${o === spellFilter ? ' is-active' : ''}"
                    type="button" data-origin="${o}">${o}</button>`
    ).join('')}
        </div>
        <div class="spell-sort-row">
            <span class="spell-sort-label">Sort</span>
            <button class="spell-sort-btn${spellSort === 'name' ? ' is-active' : ''}" type="button" data-sort="name">A–Z</button>
            <button class="spell-sort-btn${spellSort === 'cost' ? ' is-active' : ''}" type="button" data-sort="cost">Cost</button>
            <button class="spell-sort-btn${spellSort === 'origin' ? ' is-active' : ''}" type="button" data-sort="origin">Origin</button>
        </div>`;
}

function renderSpellCard(spell) {
    const fav = isFavorite(spell.name);
    const mnNow = state.resources.MN.current;
    const intents = (spell.effects || []).map(ef => {
        const hasDice = /\[\[/.test(ef.effect || '');
        const cost = ef.cost || 0;
        const canAfford = mnNow >= cost;
        const costTag = cost > 0
            ? `<span class="spell-cost${canAfford ? '' : ' spell-cost--low'}">${cost} MN</span>`
            : `<span class="spell-cost spell-cost--free">Free</span>`;

        return `<div class="spell-intent">
            <div class="spell-intent-head">
                <span class="spell-intent-name">${ef.intent}</span>
                <div class="spell-intent-tags">
                    ${costTag}
                    ${ef.range ? `<span class="step-tag">${ef.range}</span>` : ''}
                    ${ef.duration ? `<span class="step-tag">${ef.duration.trim()}</span>` : ''}
                </div>
                <button class="spell-cast-btn${canAfford || cost === 0 ? '' : ' spell-cast-btn--low'}"
                    type="button"
                    data-srm-spell="${esc(spell.name)}"
                    data-srm-intent="${esc(ef.intent)}">✨ Cast</button>
            </div>
            <p class="spell-intent-effect">${ef.effect || ''}</p>
        </div>`;
    }).join('');

    return `<div class="spell-card-row">
        <button class="spell-fav-btn${fav ? ' is-fav' : ''}" type="button"
            data-fav-spell="${esc(spell.name)}" title="${fav ? 'Unfavourite' : 'Favourite'}">${fav ? '★' : '☆'}</button>
        <details class="spell-card">
            <summary class="spell-card-head">
                <span class="spell-name">${spell.name}</span>
                <div class="spell-meta-tags">
                    ${spell.origin ? `<span class="equip-cat-badge">${spell.origin}</span>` : ''}
                    ${spell.transmission ? `<span class="equip-cat-badge">${spell.transmission}</span>` : ''}
                </div>
            </summary>
            <div class="spell-intents">${intents}</div>
        </details>
    </div>`;
}

function renderSpellsPanel() {
    const el = document.getElementById('spell-list');
    if (!el) return;
    const q = spellSearch.toLowerCase();
    const favs = state.char.favoriteSpells || [];

    let visible = spellsData.filter(s => {
        if (spellFilter === '⭐' && !favs.includes(s.name)) return false;
        if (spellFilter !== '⭐' && spellFilter !== 'All' && s.origin !== spellFilter) return false;
        if (q && !s.name.toLowerCase().includes(q) &&
            !(s.origin || '').toLowerCase().includes(q) &&
            !(s.effects || []).some(e => e.effect?.toLowerCase().includes(q))) return false;
        return true;
    });

    // Sort
    const minCost = s => Math.min(...(s.effects || [{ cost: 0 }]).map(e => e.cost || 0));
    if (spellSort === 'name') visible = [...visible].sort((a, b) => a.name.localeCompare(b.name));
    if (spellSort === 'cost') visible = [...visible].sort((a, b) => minCost(a) - minCost(b) || a.name.localeCompare(b.name));
    if (spellSort === 'origin') visible = [...visible].sort((a, b) => (a.origin || '').localeCompare(b.origin || '') || a.name.localeCompare(b.name));

    if (!visible.length) { el.innerHTML = '<p class="empty-hint">No spells found.</p>'; return; }

    if (spellSort === 'origin') {
        // Group by origin with headers
        const groups = {};
        visible.forEach(s => { const k = s.origin || 'Other'; (groups[k] = groups[k] || []).push(s); });
        el.innerHTML = Object.entries(groups).map(([origin, spells]) =>
            `<div class="spell-origin-header">${origin}</div>${spells.map(renderSpellCard).join('')}`
        ).join('');
    } else {
        el.innerHTML = visible.map(renderSpellCard).join('');
    }
}

function bindSpellsPanel() {
    document.getElementById('spell-search')?.addEventListener('input', e => {
        spellSearch = e.target.value.trim();
        renderSpellsPanel();
    });

    document.getElementById('spell-filters')?.addEventListener('click', e => {
        // Filter buttons
        const filterBtn = e.target.closest('.spell-filter-btn');
        if (filterBtn) {
            spellFilter = filterBtn.dataset.origin;
            renderSpellFilters();
            renderSpellsPanel();
            return;
        }
        // Sort buttons
        const sortBtn = e.target.closest('.spell-sort-btn');
        if (sortBtn) {
            spellSort = sortBtn.dataset.sort;
            renderSpellFilters();
            renderSpellsPanel();
        }
    });

    // Favourite toggle + spell cast modal delegation
    document.getElementById('feat-tab-spells')?.addEventListener('click', e => {
        // Favourite star
        const favBtn = e.target.closest('[data-fav-spell]');
        if (favBtn) {
            const name = favBtn.dataset.favSpell;
            toggleFavorite(name);
            const fav = isFavorite(name);
            favBtn.textContent = fav ? '★' : '☆';
            favBtn.classList.toggle('is-fav', fav);
            favBtn.title = fav ? 'Unfavourite' : 'Favourite';
            if (spellFilter === '⭐') renderSpellsPanel();
            return;
        }

        // ✨ Cast button → the roll tray
        const castBtn = e.target.closest('[data-srm-spell][data-srm-intent]');
        if (castBtn) {
            const spell = spellsData.find(s => s.name === castBtn.dataset.srmSpell);
            const intent = spell?.effects?.find(ef => ef.intent === castBtn.dataset.srmIntent);
            if (spell && intent) openSpellTray(spell, intent);
        }
    });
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

// The keys a "Agility, Luck" list names, in its order.
function checkKeysIn(list) {
    return String(list || '').split(',').map(s => C20().checkKey(s.trim())).filter(Boolean);
}

// A check tile: the check is the one tapped, but the narrator asking for
// "the same thing on Luck" can still swap it.
function openCheckTray(chk) {
    openTray({ label: chk.label, labelBase: '' }, {
        checks: { key: chk.key, suggested: [chk.key], whyShort: 'You picked' },
    }, postTrayRoll);
}

// A feature's roll button. Its checks come from the feature, its damage from a
// Dmg tag or the first dice in its text, and its text goes to the table.
function openFeatureTray({ name, desc, check, extraTags = [] }) {
    const keys = checkKeysIn(check);
    const dmgTag = extraTags.find(t => /^Dmg:/i.test(t));
    let formula = '', type = '';
    if (dmgTag) {
        const dmgStr = dmgTag.slice(4).trim();
        formula = dmgStr.match(/(\d*d\d+!?(?:\s*[+-]\s*\d*d?\d+!?)*)/i)?.[1] || '';
        type = DAMAGE_TYPES.find(t => dmgStr.toLowerCase().includes(t.toLowerCase())) || '';
    }
    if (!formula) formula = parseDiceFromText(desc)[0]?.notation || '';
    const tags = extraTags.filter(t => !/^(Check|Dmg):/i.test(t));
    openTray({
        labelBase: name, label: name, attack: !!formula,
        damage: { formula, type }, note: desc || '', tags,
    }, {
        desc: desc || '',
        damageOnly: true,
        checks: {
            key: keys[0] || null,
            suggested: keys,
            whyShort: `${name} uses`,
            why: keys.length ? `${name} is written against ${check}.` : `${name} names no check. Roll the one the narrator asks for.`,
        },
    }, postTrayRoll);
}

// The casting check, said with where it came from (D13).
function castWhy(cast) {
    const det = spellcasting().cast;
    const label = C20().checkLabel(cast);
    return det ? `${det.from} says ${label} is the spellcasting check.`
        : `Spells cast on ${label} unless the class says otherwise, and this one does not.`;
}

function openSpellTray(spell, intent) {
    const C = C20();
    const cost = intent.cost || 0;
    const cast = spellcasting().cast?.key || 'spi';
    const plan = C.manaPlan(cost, state.resources.MN.current, state.char.name || 'this character');
    const formula = effectDiceNotation(intent.effect);
    const name = `${spell.name} · ${intent.intent}`;
    openTray({
        labelBase: name, label: name, attack: !!formula,
        damage: { formula, type: intent.damageType || spell.origin || '' },
        note: intent.effect || '',
        tags: [spell.manner, spell.transmission,
            intent.range ? `Range: ${intent.range}` : null,
            intent.duration ? `Duration: ${String(intent.duration).trim()}` : null].filter(Boolean),
    }, {
        desc: intent.effect || '',
        costNote: plan.costNote, warn: plan.warn, actionLabel: plan.actionLabel,
        // The phone always let a cast go without Mana - a scroll, a free cast
        // the narrator allows - so the spend stays a choice here.
        spend: { cost, optional: true },
        checks: { key: cast, suggested: [cast], whyShort: 'You cast on', why: castWhy(cast) },
    }, out => {
        const MN = state.resources.MN;
        let costTag = cost ? 'Without Mana' : 'Free';
        if (cost && out.spend) {
            // Never below zero: allowing an overcast is allowing the spell,
            // not inventing a debt.
            const spent = Math.min(cost, MN.current);
            MN.current -= spent;
            costTag = spent < cost ? `${cost} MN, ${cost - spent} short` : `${cost} MN spent`;
            syncUI();
        }
        postTrayRoll({ ...out, tags: [...(out.tags || []), costTag] });
    });
}

function openWeaponTray(w) {
    const listed = String(w.check || '').split(',').map(s => s.trim()).filter(Boolean);
    const keys = checkKeysIn(w.check);
    const atk = Number(w.attackBonus) || 0;
    openTray({
        labelBase: w.name, label: w.name, attack: true,
        damage: { formula: w.damage || '', type: w.damageType || '' },
        note: w.flavor || '',
        tags: [w.range, w.properties && w.properties !== '-' ? w.properties : null].filter(Boolean),
    }, {
        desc: w.flavor || '',
        // The weapon's attack bonus rides on whichever check it is used with.
        modFor: key => trayModFor(key) + atk,
        checks: {
            key: keys[0] || null,
            suggested: keys,
            whyShort: `${w.name} lists`,
            why: keys.length > 1 ? `${w.name} can be used with ${listed.join(', ')}. Any other check is the narrator's call.`
                : keys.length ? `${w.name} lists ${listed[0]}. Any other check is the narrator's call.`
                    : `${w.name} names no check. Roll the one the narrator asks for.`,
        },
    }, postTrayRoll);
}

// ── REFERENCE PANEL ───────────────────────────────────────────────────────────

// REF_ACTIONS defined in chat-cards.js (shared)

function renderRefTables() {
    const grid = document.getElementById('ref-tables-grid');
    if (!grid || !damageData) return;

    // Group by category preserving JSON order
    const groups = {};
    Object.entries(damageData).forEach(([type, table]) => {
        const cat = table.category || 'Other';
        (groups[cat] = groups[cat] || []).push([type, table]);
    });

    const CAT_ORDER = ['Physical', 'Elemental', 'Realm', 'Other'];

    grid.innerHTML = CAT_ORDER.filter(c => groups[c]).map(cat =>
        `<div class="spell-origin-header">${cat}</div>` +
        groups[cat].map(([type, table]) => {
            const rows = (table.entries || []).map((e, i) =>
                `<div class="ref-table-row">
                    <span class="ref-table-num">${i + 1}</span>
                    <span class="ref-table-entry">${e}</span>
                </div>`).join('');
            return `<div class="ref-table-card">
                <div class="ref-table-head" data-roll-table="${type}" role="button" tabindex="0" aria-label="Roll ${type} table">
                    <span class="ref-table-title">${table.icon || ''} ${type}</span>
                    <button class="ref-expand-btn" type="button" data-expand-table="${type}" aria-label="Show entries">▾</button>
                </div>
                <div class="ref-table-entries" id="ref-entries-${type}" hidden>${rows}</div>
            </div>`;
        }).join('')
    ).join('');
}

function renderRefConditions() {
    const el = document.getElementById('ref-conditions-list');
    if (!el) return;
    el.innerHTML = Object.entries(CONDITION_GROUPS).map(([group, names]) => `
        <div class="spell-origin-header">${group}</div>
        ${names.map(name => `
            <div class="ref-condition-row">
                <span class="ref-condition-name">${condChip(name)}</span>
                <span class="ref-condition-effect">${CONDITION_EFFECTS[name] || ''}</span>
                ${CONDITION_DURATIONS[name] ? `<span class="ref-condition-duration">${CONDITION_DURATIONS[name]}</span>` : ''}
            </div>`).join('')}
    `).join('');
}

function renderRefActions() {
    const el = document.getElementById('ref-actions-list');
    if (!el) return;
    el.innerHTML = REF_ACTIONS.map(a => {
        if (a.group) return `<div class="spell-origin-header">${a.group}</div>`;
        return `<div class="ref-action-card">
            <div class="ref-action-head">
                <span class="ref-action-name">${a.name}</span>
                <button class="step-action-btn" type="button" data-action="chat"
                    data-name="${esc(a.name)}" data-desc="${esc(a.desc)}" data-check=""><img src="../assets/icons/chat.png" class="btn-icon" alt="chat"></button>
            </div>
            <div class="ref-action-desc">${a.desc}</div>
        </div>`;
    }).join('');
}

function renderRefPanel() {
    renderRefTables();
    renderRefConditions();
    renderRefActions();
}

function bindRefPanel() {
    // Sub-tab switching
    document.querySelector('.ref-tab-row')?.addEventListener('click', e => {
        const tab = e.target.closest('.ref-tab');
        if (!tab) return;
        const target = tab.dataset.refTab;
        document.querySelectorAll('.ref-tab').forEach(t => t.classList.toggle('is-active', t === tab));
        document.querySelectorAll('.ref-tab-content').forEach(c =>
            c.classList.toggle('is-active', c.id === `ref-tab-${target}`));
    });


    // Whole card header rolls; expand button toggles entries
    document.getElementById('ref-tables-grid')?.addEventListener('click', e => {
        const expandBtn = e.target.closest('[data-expand-table]');
        if (expandBtn) {
            e.stopPropagation();
            const entriesEl = document.getElementById(`ref-entries-${expandBtn.dataset.expandTable}`);
            if (entriesEl) {
                entriesEl.hidden = !entriesEl.hidden;
                expandBtn.textContent = entriesEl.hidden ? '▾' : '▴';
            }
            return;
        }
        const head = e.target.closest('[data-roll-table]');
        if (!head) return;
        rollDamageTable(head.dataset.rollTable);
        setActivePanel('chat');
    });
}

function rollAndShowRefTable(type, resultElId) {
    const table = damageData[type];
    if (!table) return;
    const roll = Math.ceil(Math.random() * 6);
    const result = table.entries[roll - 1] || '-';

    const el = document.getElementById(resultElId);
    if (el) {
        el.hidden = false;
        el.innerHTML = `<div class="ref-quick-res-inner">
            <span class="ref-quick-num">d6 → ${roll}</span>
            <span class="ref-quick-entry">${table.icon || ''} ${type}: <strong>${result}</strong></span>
            <button class="ghost-btn u-mt-6" data-post-result="${type}|${roll}|${result}" type="button">→ Chat</button>
        </div>`;

        el.querySelector('[data-post-result]')?.addEventListener('click', () => {
            rollDamageTable(type);
        });
    }
}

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

function bindSettings() {
    document.getElementById('btn-settings')?.addEventListener('click', openSettings);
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
        document.getElementById('btn-export')?.click();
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

function spShowLevel(level) {
    ['lineage', 'option', 'species'].forEach(l =>
        document.getElementById(`sp-lv-${l}`).hidden = l !== level
    );
    sp.level = level;
    const backBtn = document.getElementById('sp-back');
    const titleEl = document.getElementById('sp-title');
    const confirm_ = document.getElementById('sp-confirm');
    backBtn.hidden = level === 'lineage';
    titleEl.textContent =
        level === 'lineage' ? 'Choose Lineage' :
            level === 'option' ? sp.lineage :
                sp.option || sp.lineage;
    confirm_.disabled = !sp.selObj;
}

function spBuildLineageGrid() {
    const lineages = [...new Set(allSpeciesData.map(s => s.lineage))].sort();
    document.getElementById('sp-lineage-grid').innerHTML = lineages.map(l => {
        const count = allSpeciesData.filter(s => s.lineage === l).length;
        const options = [...new Set(allSpeciesData.filter(s => s.lineage === l).map(s => s.option))];
        const sub = options.length > 1 ? `${options.length} types` : (options[0] || '');
        return `<button class="sp-card${l === sp.lineage ? ' is-sel' : ''}"
                    type="button" data-sp-lineage="${l}">
                    <div class="sp-card-name">${l}</div>
                    <div class="sp-card-meta">${sub} · ${count} species</div>
                </button>`;
    }).join('');
}

function spEnterLineage(lineage) {
    sp.lineage = lineage;
    sp.option = '';
    document.querySelectorAll('[data-sp-lineage]').forEach(c =>
        c.classList.toggle('is-sel', c.dataset.spLineage === lineage));
    const options = [...new Set(allSpeciesData.filter(s => s.lineage === lineage).map(s => s.option))].sort();
    if (options.length > 1) {
        document.getElementById('sp-option-grid').innerHTML = options.map(o => {
            const count = allSpeciesData.filter(s => s.lineage === lineage && s.option === o).length;
            return `<button class="sp-card${o === sp.option ? ' is-sel' : ''}"
                        type="button" data-sp-option="${o}">
                        <div class="sp-card-name">${o}</div>
                        <div class="sp-card-meta">${count} species</div>
                    </button>`;
        }).join('');
        spShowLevel('option');
    } else {
        sp.option = options[0] || '';
        spBuildSpeciesGrid();
        spShowLevel('species');
    }
}

function spEnterOption(option) {
    sp.option = option;
    document.querySelectorAll('[data-sp-option]').forEach(c =>
        c.classList.toggle('is-sel', c.dataset.spOption === option));
    spBuildSpeciesGrid();
    spShowLevel('species');
}

function spBuildSpeciesGrid() {
    const visible = allSpeciesData.filter(s =>
        s.lineage === sp.lineage && (!sp.option || s.option === sp.option));
    document.getElementById('sp-species-grid').innerHTML = visible.map(s => `
        <button class="sp-species-card${s.name === sp.selName ? ' is-sel' : ''}"
                type="button" data-sp-species="${s.name}">
            <div class="sp-species-head">
                <span class="sp-species-name">${titleCase(s.name)}</span>
                <span class="sp-species-rarity">${s.rarity || ''}</span>
            </div>
            ${s.feature_name ? `<div class="sp-species-trait">${s.feature_name}</div>` : ''}
        </button>`).join('');
    spRenderDetail();
}

function spRenderDetail() {
    const el = document.getElementById('sp-species-detail');
    const s = sp.selObj;
    if (!el) return;
    if (!s) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `
        <div class="sp-detail-name">${titleCase(s.name)}</div>
        <p class="sp-detail-desc">${s.description.slice(0, 200)}…</p>
        <div class="sp-detail-facts">
            ${s.size ? `<span>Size: ${s.size}</span>` : ''}
            ${s.diet ? `<span>Diet: ${s.diet}</span>` : ''}
            ${s.language ? `<span>Language: ${s.language}</span>` : ''}
        </div>
        ${s.feature_name ? `<div class="sp-detail-feat">
            <span class="sp-feat-action">${s.fetAction || 'Passive'}</span>
            <strong>${s.feature_name}</strong>
            <p>${s.feature_effect}</p>
        </div>` : ''}
        ${s['sub-fet-name'] ? `<div class="sp-detail-feat sp-detail-feat--sub">
            <strong>${s['sub-fet-name']}</strong>
            <p>${s['sub-fet-effect']}</p>
        </div>` : ''}`;
}

function openSpeciesPicker() {
    loadSpeciesData().then(() => {
        sp.lineage = ''; sp.option = ''; sp.selName = ''; sp.selObj = null;
        spBuildLineageGrid();
        spShowLevel('lineage');
        document.getElementById('sp-confirm').disabled = true;
        const overlay = document.getElementById('species-picker');
        overlay.hidden = false;
    });
}

function closeSpeciesPicker() {
    document.getElementById('species-picker').hidden = true;
}

function applySpeciesSelection() {
    const s = sp.selObj;
    if (!s) return;
    state.char.species = s.name;
    state.char.speciesLineage = s.lineage || '';
    state.char.speciesOption = s.option || '';
    state.char.size = s.size || state.char.size;
    state.char.diet = s.diet || state.char.diet;
    state.char.language = s.language || state.char.language;
    state.char.speciesFeature = s.feature_name ? {
        name: s.feature_name,
        effect: s.feature_effect || '',
        action: s.fetAction || 'Passive',
        check: s.fetCheck || '',
    } : null;
    state.char.speciesSubFeature = s['sub-fet-name'] ? {
        name: s['sub-fet-name'],
        effect: s['sub-fet-effect'] || '',
    } : null;
    saveState();
    syncSpeciesDisplay();
    syncBioInputs();
    renderSpeciesView();
    closeSpeciesPicker();
}

function syncSpeciesDisplay() {
    const species = [titleCase(state.char.species), titleCase(state.char.speciesOption)].filter(Boolean).join(' ') || '-';
    const sub     = state.char.speciesLineage || '';
    const nameEl  = document.getElementById('bio-species-name');
    const subEl   = document.getElementById('bio-species-sub');
    if (nameEl) nameEl.textContent = species;
    if (subEl)  subEl.textContent  = sub;
    const editNameEl = document.getElementById('bio-species-name-edit');
    const editSubEl  = document.getElementById('bio-species-sub-edit');
    if (editNameEl) editNameEl.textContent = species;
    if (editSubEl)  editSubEl.textContent  = sub;
}

function bindSpeciesPicker() {
    document.getElementById('btn-species-edit')?.addEventListener('click', openSpeciesPicker);
    document.getElementById('sp-close')?.addEventListener('click', closeSpeciesPicker);
    document.getElementById('sp-scrim')?.addEventListener('click', closeSpeciesPicker);

    document.getElementById('sp-back')?.addEventListener('click', () => {
        const options = [...new Set(allSpeciesData.filter(s => s.lineage === sp.lineage).map(s => s.option))];
        spShowLevel(options.length > 1 && sp.level === 'species' ? 'option' : 'lineage');
    });

    document.getElementById('sp-lineage-grid')?.addEventListener('click', e => {
        const card = e.target.closest('[data-sp-lineage]');
        if (card) spEnterLineage(card.dataset.spLineage);
    });
    document.getElementById('sp-option-grid')?.addEventListener('click', e => {
        const card = e.target.closest('[data-sp-option]');
        if (card) spEnterOption(card.dataset.spOption);
    });
    document.getElementById('sp-species-grid')?.addEventListener('click', e => {
        const card = e.target.closest('[data-sp-species]');
        if (!card) return;
        sp.selName = card.dataset.spSpecies;
        sp.selObj = allSpeciesData.find(s => s.name === sp.selName) || null;
        document.querySelectorAll('.sp-species-card').forEach(c =>
            c.classList.toggle('is-sel', c.dataset.spSpecies === sp.selName));
        spRenderDetail();
        document.getElementById('sp-confirm').disabled = false;
    });

    document.getElementById('sp-confirm')?.addEventListener('click', applySpeciesSelection);
}

// ── FEATURES PANEL TABS ───────────────────────────────────────────────────────

function setFeatTab(target) {
    document.querySelectorAll('.feat-tab').forEach(t =>
        t.classList.toggle('is-active', t.dataset.featTab === target));
    document.querySelectorAll('.feat-tab-content').forEach(c =>
        c.classList.toggle('is-active', c.id === `feat-tab-${target}`));
    if (target === 'class') renderSpeciesView();
    else closeFeaturePicker();
    if (target === 'spells') renderSpellsPanel();
    if (state.char) state.char.featTab = target;
}

function bindFeatTabs() {
    document.querySelectorAll('.feat-tab').forEach(tab => {
        tab.addEventListener('click', () => setFeatTab(tab.dataset.featTab));
    });
}

// ── SPECIES VIEW ──────────────────────────────────────────────────────────────

function renderSpeciesView() {
    const el = document.getElementById('species-view');
    if (!el) return;
    if (!state.char.species) {
        el.innerHTML = '<p class="empty-hint">Species features appear here after character creation.</p>';
        return;
    }
    const sf = state.char.speciesFeature;
    const ssf = state.char.speciesSubFeature;
    el.innerHTML = `
        <div class="species-display-head">
            <span class="species-display-name">${[titleCase(state.char.species), titleCase(state.char.speciesOption)].filter(Boolean).join(' ')}</span>
            <span class="species-display-meta">${state.char.size ? `Size ${state.char.size}` : ''}</span>
        </div>
        ${sf ? renderStepCard({ name: sf.name, description: sf.effect, action: sf.action, check: sf.check },
            C20().speciesFeatureKey(state.char.species)) : ''}
        ${ssf ? renderStepCard({ name: ssf.name, description: ssf.effect, action: 'Passive' },
            C20().speciesSubKey(state.char.species)) : ''}`;
}

// ── CLASS VIEW (Features panel) ───────────────────────────────────────────────

const sectionCollapsed = {};

function renderClassView() {
    const el = document.getElementById('class-view');
    if (!el) return;
    if (!state.char.classKey) {
        el.innerHTML = '<p class="empty-hint">Tap ⚙ to select your class, path & talent</p>';
        return;
    }
    const base = classBaseData.find(c => c.name === state.char.classKey) || {};
    const entries = getClassEntries(state.char.classKey);
    const pathEntry = state.char.pathName ? entries.find(e => e.name === state.char.pathName) : null;
    const talentEntry = state.char.talentName ? entries.find(e => e.name === state.char.talentName) : null;

    const pathInit = pathEntry?.path?.steps?.filter(s => Number(s.step) === 0) || [];
    const talentInit = talentEntry?.talent?.steps?.filter(s => Number(s.step) === 0) || [];

    // Progression non-zero steps - unlocked ones appear under their own section
    const pathProgSteps = pathEntry?.path?.steps?.filter(s => Number(s.step) !== 0) || [];
    const talentProgSteps = talentEntry?.talent?.steps?.filter(s => Number(s.step) !== 0) || [];

    // Strip Roman numeral suffix to find upgrade family (e.g. "Relentless II" → "Relentless")
    // "Storm Stance: Resolve" upgrades "Storm Stance" - strip the ": Variant" suffix along with roman numerals
    const featFamily = name => (name || '').split(':')[0].replace(/\s+(II|III|IV|V|VI|VII|VIII)\s*$/i, '').trim();

    // Group unlocked progression steps under their base feature. `entry` and
    // `kind` give each card its feature key (G0.3): the step's index in the
    // entry's full list, which is the table's key for the same step.
    function buildGroupedCards(initSteps, progSteps, checkedArr, entry, kind) {
        const baseCards = new Map();
        const romanRx = /\s+(II|III|IV|V|VI|VII|VIII)\s*$/i;
        const all = entry?.[kind]?.steps || [];
        const card = s => renderStepCard(s, entry ? C20().stepKey(entry.name, all.indexOf(s)) : null);

        // Step-0 features are always bases
        initSteps.forEach(s => {
            baseCards.set(featFamily(s.name), { baseHtml: card(s), upgrades: [] });
        });

        // Pass 1: register unlocked steps that are clearly base features
        // Skip anything with action="Upgrade" OR a roman-numeral suffix - those are upgrades
        progSteps.forEach((s, i) => {
            if (!checkedArr[i]) return;
            if ((s.action || '').toLowerCase() === 'upgrade') return;
            if (romanRx.test(s.name)) return;
            const fam = featFamily(s.name);
            if (!baseCards.has(fam)) {
                baseCards.set(fam, { baseHtml: card(s), upgrades: [] });
            }
        });

        // Pass 2: attach upgrades - caught by action="Upgrade" OR roman-numeral name suffix
        progSteps.forEach((s, i) => {
            if (!checkedArr[i]) return;
            const isUpgrade = (s.action || '').toLowerCase() === 'upgrade' || romanRx.test(s.name);
            if (!isUpgrade) return;
            const fam = featFamily(s.name);
            if (baseCards.has(fam)) {
                baseCards.get(fam).upgrades.push(card(s));
            } else {
                // Orphan - base not found or not yet unlocked, show standalone
                baseCards.set(fam + '__' + i, { baseHtml: card(s), upgrades: [] });
            }
        });

        return [...baseCards.values()].map(({ baseHtml, upgrades }) =>
            upgrades.length
                ? `<div class="feat-upgrade-group">${baseHtml}<div class="feat-upgrades">${upgrades.join('')}</div></div>`
                : baseHtml
        ).join('');
    }

    function sectionBlock(key, label, cardsHtml) {
        if (!cardsHtml.trim()) return '';
        const collapsed = sectionCollapsed[key];
        return `<div class="step-group-label" data-section-toggle="${key}">
            <span>${label}</span><span class="section-chevron">${collapsed ? '▶' : '▼'}</span>
        </div>
        <div class="step-group-body${collapsed ? ' is-collapsed' : ''}" data-section-body="${key}">${cardsHtml}</div>`;
    }

    // The list itself is shared with the table (scripts/check20/featurelist.js).
    const classCards = C20().classFeatureList(state.char.classKey, base.features)
        .map(f => renderStepCard({ name: f.name, description: f.effect, action: null, check: '' }, f.key)).join('');

    const pathCards = (pathInit.length || pathProgSteps.length)
        ? buildGroupedCards(pathInit, pathProgSteps, state.progression.pathChecked, pathEntry, 'path')
        : '';

    const talentCards = (talentInit.length || talentProgSteps.length)
        ? buildGroupedCards(talentInit, talentProgSteps, state.progression.talentChecked, talentEntry, 'talent')
        : '';

    el.innerHTML = `
        <div class="class-badges">
            ${state.char.classKey ? `<span class="feature-badge">${state.char.classKey}</span>` : ''}
            ${state.char.pathName ? `<span class="feature-badge">${state.char.pathName}</span>` : ''}
            ${state.char.talentName ? `<span class="feature-badge">${state.char.talentName}</span>` : ''}
        </div>
        ${sectionBlock('class', `Class - ${state.char.classKey}`, classCards)}
        ${sectionBlock('path', `Path - ${state.char.pathName}`, pathCards)}
        ${sectionBlock('talent', `Talent - ${state.char.talentName}`, talentCards)}`;
}

function esc(str) { return String(str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

// A feature's edits for this character (G0.3): the table's per-field form,
// under a key both apps work out the same way, so an edit made on either
// shows on the other. An edit from before G0.3 was keyed by the feature's
// name as { desc, hideRoll }; it is read as a fallback until the class data
// is here to place it under its key (migrateMyOverrides).
function featureAsEdited(s, key) {
    const C = C20();
    const written = {
        key, name: s?.name || '', effect: s?.description || '', action: s?.action || '',
        check: s?.check || '', range: s?.range || '', damage: s?.damage, damageType: s?.damageType || '',
        duration: s?.duration || '',
    };
    const f = key ? C.withOverride(state.char, written) : { ...written };
    const legacy = state.char.featureOverrides?.[written.name];
    if (!f.edited && C.isLegacyOverride(legacy)) {
        if (legacy.desc !== undefined) f.effect = legacy.desc;
        if (legacy.hideRoll) f.hideRoll = true;
    }
    return f;
}

function renderStepCard(s, key = null) {
    const written = s?.description || '';
    const f = featureAsEdited(s, key);
    const name = f.name;
    const desc = f.effect || '';
    const hideRoll = !!f.hideRoll;
    const check = f.check || '';
    s = { ...s, name: f.name, action: f.action, check: f.check, range: f.range, damage: f.damage, damageType: f.damageType };
    const tags = [];
    if (s?.action) tags.push(s.action);
    if (s?.check) tags.push(`Check: ${s.check}`);
    if (s?.range) tags.push(`Range: ${s.range}`);
    if (s?.damage !== undefined && s.damage !== '') tags.push(`Dmg: ${s.damage}${s.damageType ? ` (${s.damageType})` : ''}`);

    const isPassive = (s?.action || '').toLowerCase() === 'passive' || (!s?.action && !check);
    const extraTags = tags.filter(t => !t.startsWith('Check:')).join('|');

    return `<div class="step-card" data-feat-name="${esc(name)}">
        <div class="step-card-head">
            <div class="step-card-title">
                <strong>${name}</strong>
                ${tags.length ? `<div class="step-tags">${tags.map(t => `<span class="step-tag">${t}</span>`).join('')}</div>` : ''}
            </div>
            <div class="step-card-btns">
                ${!isPassive && !hideRoll ? `<button class="step-action-btn" type="button" title="Roll"
                    data-action="roll"
                    data-name="${esc(name)}"
                    data-desc="${esc(desc)}"
                    data-extra-tags="${esc(extraTags)}"
                    data-check="${esc(check)}"><img src="../assets/icons/roll.png" class="btn-icon" alt="roll"></button>` : ''}
                <button class="step-action-btn" type="button" title="Send to chat"
                    data-action="chat"
                    data-name="${esc(name)}"
                    data-desc="${esc(desc)}"><img src="../assets/icons/chat.png" class="btn-icon" alt="chat"></button>
                <button class="step-action-btn step-edit-trigger" type="button" title="Edit"
                    data-action="edit"
                    data-feat-key="${esc(key || '')}"
                    data-written="${esc(written)}"
                    data-feat-name="${esc(name)}">✎</button>
            </div>
        </div>
        ${desc ? `<p class="step-desc">${desc}</p>` : ''}
    </div>`;
}

// ── PROGRESSION PANEL ─────────────────────────────────────────────────────────

function renderProgression() {
    const pathEl = document.getElementById('path-progression-list');
    const talentEl = document.getElementById('talent-progression-list');
    if (!pathEl || !talentEl) return;

    const entries = getClassEntries(state.char.classKey);
    const pathEntry = state.char.pathName ? entries.find(e => e.name === state.char.pathName) : null;
    const talentEntry = state.char.talentName ? entries.find(e => e.name === state.char.talentName) : null;

    const pathSteps = pathEntry?.path?.steps?.filter(s => Number(s.step) !== 0) || [];
    const talentSteps = talentEntry?.talent?.steps?.filter(s => Number(s.step) !== 0) || [];

    pathEl.innerHTML = pathSteps.length
        ? pathSteps.map((s, i) => renderProgStep(s, i, 'path')).join('')
        : '<p class="empty-hint">Select a path in Features</p>';

    talentEl.innerHTML = talentSteps.length
        ? talentSteps.map((s, i) => renderProgStep(s, i, 'talent')).join('')
        : '<p class="empty-hint">Select a talent in Features</p>';

    updateXpDisplay();
}

// The chosen path or talent entry, for turning a step's index into its key.
function progEntry(type) {
    const name = type === 'path' ? state.char.pathName : state.char.talentName;
    return name ? getClassEntries(state.char.classKey).find(e => e.name === name) || null : null;
}

// ── STEP GRANTS ───────────────────────────────────────────────────────────────
// Every path or talent step past the opening one grants +1 to a check (no check
// above 15), +1 Mana, or +1 Class Resource - the glossary's Progression rule,
// and D12. The table asks the same question with the same three answers.
// Resolves with the grant, or null for "decide later".
let _stepGainOpen = false;
function askStepGain(stepName) {
    const dlg = document.getElementById('step-gain-dialog');
    if (!dlg || _stepGainOpen) return Promise.resolve(null);
    _stepGainOpen = true;
    const C = C20();
    const list = document.getElementById('step-gain-list');
    document.getElementById('step-gain-name').textContent = stepName || 'Step';

    const cr = state.resources.classRes;
    // Offered only when there is a resource to raise; a point granted to a
    // resource the character does not have would vanish.
    const hasRes = (cr.label && cr.label !== 'Resource') || (cr.baseMax || 0) > 0 || (cr.max || 0) > 0;
    const row = (attrs, name, sub, disabled) =>
        `<button class="give-target" type="button" ${attrs}${disabled ? ' disabled' : ''}>
            <span class="give-target-name">${name}</span>
            <span class="give-target-sub">${sub}</span>
        </button>`;
    list.innerHTML = [
        row('data-gain="mana"', '+1 Mana', `Maximum ${state.resources.MN.max} → ${state.resources.MN.max + 1}`),
        row('data-gain="classRes"', `+1 ${hasRes ? cr.label : 'Class Resource'}`,
            hasRes ? `Maximum ${cr.max} → ${cr.max + 1}` : 'None set - name one under Resources first', !hasRes),
        ...allChecks().map(c => {
            const t = checkTotalOf(c);
            const full = t >= C.CHECK_CAP;
            return row(`data-gain="check" data-key="${c.key}"`, `+1 ${c.label}`,
                full ? `Already at the cap of ${C.CHECK_CAP}` : `${fmtSigned(t)} → ${fmtSigned(t + 1)}`, full);
        }),
    ].join('');

    return new Promise(resolve => {
        const finish = gain => {
            _stepGainOpen = false;
            dlg.oncancel = null;
            if (dlg.open) dlg.close();
            resolve(gain);
        };
        list.onclick = e => {
            const b = e.target.closest('[data-gain]');
            if (!b || b.disabled) return;
            finish(b.dataset.gain === 'check' ? { type: 'check', key: b.dataset.key } : { type: b.dataset.gain });
        };
        document.getElementById('step-gain-later').onclick = () => finish(null);
        document.getElementById('step-gain-close').onclick = () => finish(null);
        dlg.oncancel = e => { e.preventDefault(); finish(null); };
        if (!dlg.open) dlg.showModal();
    });
}

// Ask, and keep the answer against the step in the table's key shape.
async function chooseStepGain(type, index) {
    const entry = progEntry(type);
    if (!entry) return;
    const C = C20();
    const key = C.keyFromPhone(entry, type, index);
    const step = (entry[type]?.steps || [])[C.indexFromPhone(entry[type]?.steps, index)];
    const gain = await askStepGain(step?.name);
    if (!gain) return;
    (state.progression.gains ||= {})[key] = gain;
    calcManaMax();
    saveState();
    renderProgression();
    renderQuickChecks();
    syncUI();
}

function renderProgStep(s, index, type) {
    const checked = type === 'path'
        ? !!state.progression.pathChecked[index]
        : !!state.progression.talentChecked[index];
    const canAfford = getXpAvailable() >= 20;

    // Path: previous step must be unlocked first
    const prevOk = type !== 'path' || index === 0 || !!state.progression.pathChecked[index - 1];
    const outOfOrder = type === 'path' && !checked && !prevOk;
    const locked = !checked && (!canAfford || outOfOrder);

    let badge;
    if (checked) badge = '<span class="prog-badge prog-badge--done">✓ Unlocked</span>';
    else if (outOfOrder) badge = '<span class="prog-badge prog-badge--locked">🔒 Unlock previous first</span>';
    else if (!canAfford) badge = '<span class="prog-badge prog-badge--locked">🔒 20 XP</span>';
    else badge = '<span class="prog-badge prog-badge--cost">20 XP</span>';

    // Path steps are permanent once checked
    const permanent = checked && type === 'path';

    // What this step granted (D12), or a way to choose if it was left for later.
    let gainBtn = '';
    if (checked) {
        const entry = progEntry(type);
        const key = entry ? C20().keyFromPhone(entry, type, index) : null;
        const gain = key ? (state.progression.gains || {})[key] : null;
        if (key) {
            gainBtn = `<button type="button" class="prog-badge ${gain ? 'prog-badge--gain' : 'prog-badge--cost'}"
                data-gain-type="${type}" data-gain-index="${index}"
                title="${gain ? 'Change what this step grants' : 'Every step grants +1 to a check, +1 Mana or +1 Class Resource'}">
                ${gain ? C20().gainText(gain, state.resources.classRes.label) : 'Choose what it grants'}</button>`;
        }
    }

    return `<div class="prog-step${checked ? ' prog-step--done' : ''}${locked ? ' prog-step--locked' : ''}">
        <label class="prog-check-label">
            <input type="checkbox" class="prog-checkbox"
                data-prog-type="${type}" data-prog-index="${index}"
                ${checked ? 'checked' : ''} ${locked || permanent ? 'disabled' : ''}>
        </label>
        <div class="prog-step-body">
            <div class="prog-step-name-row">
                <span class="prog-step-name">${s?.name || 'Unnamed'}</span>
                ${badge}
            </div>
            ${gainBtn}
            ${s?.description ? `<p class="step-desc">${s.description}</p>` : ''}
        </div>
    </div>`;
}

// ── DRAG REORDER ──────────────────────────────────────────────────────────────

// One copy for both apps: scripts/check20/sheet/reorder.js, through the bridge,
// with this page's class names (.drag-handle, .drag-drop-line,
// .drag-row--dragging) and the buzz on pick-up and drop. Bound once per
// container; a redraw only swaps the array and callback.
function bindDragReorder(container, array, onDrop) {
    const S = window.Check20Sheet;
    if (!S) { console.warn('[ARC] Check20Sheet is not loaded - rows cannot be dragged'); return; }
    S.bindDragReorder(container, array, onDrop, S.COMPANION_DRAG);
}

function renderOtherGains() {
    const html = state.progression.otherGains.length
        ? state.progression.otherGains.map((g, i) => `
            <div class="row drag-row" data-drag-idx="${i}">
                <span class="drag-handle" title="Drag to reorder">⠿</span>
                <span class="check-row-label">${g}</span>
                <button class="check-adj check-adj--remove" data-remove-gain="${i}" aria-label="Remove">✕</button>
            </div>`).join('')
        : '<p class="empty-hint">Items gained during play</p>';
    const el1 = document.getElementById('other-gains-list');
    const el2 = document.getElementById('prog-other-gains-list');
    if (el1) { el1.innerHTML = html; bindDragReorder(el1, state.progression.otherGains, () => { saveState(); renderOtherGains(); }); }
    if (el2) { el2.innerHTML = html; bindDragReorder(el2, state.progression.otherGains, () => { saveState(); renderOtherGains(); }); }
}

// ── EQUIPMENT ─────────────────────────────────────────────────────────────────

// ── ITEM DETAIL MODAL ───────────────────────────────────────
// Read-only look at an item without leaving the inventory list.

function itemDetailRows(item) {
    const cat = item.category || 'gear';
    const row = (l, v) => (v === '' || v == null ? '' : [l, v]);
    const rows = [];
    if (cat === 'weapon') {
        rows.push(row('Damage', [item.damage, item.damageType].filter(Boolean).join(' ')));
        rows.push(row('Range', item.range));
        rows.push(row('Check', item.check));
        rows.push(row('Properties', item.properties && item.properties !== '-' ? item.properties : ''));
        rows.push(row('Attack Bonus', item.attackBonus ? (item.attackBonus > 0 ? '+' + item.attackBonus : item.attackBonus) : ''));
        rows.push(row('Crit Range', item.critRange && item.critRange !== 20 ? item.critRange : ''));
    } else if (cat === 'armor') {
        const rating = C20().armorRating(item);
        rows.push(row('Armor Rating', rating ? '+' + rating : ''));
        rows.push(row('Check Penalties', item.notes));
    } else {
        rows.push(row('Notes', item.notes));
    }
    const qty = C20().qtyOf(item);
    rows.push(row('Bulk', item.bulk && qty > 1 ? `${item.bulk} each, ${Math.round(item.bulk * qty * 10) / 10} for ${qty}` : item.bulk));
    if (item.moveMod)     rows.push(['Move', (item.moveMod > 0 ? '+' : '') + item.moveMod + ' ft']);
    if (item.lowlightMod) rows.push(['Low Light', (item.lowlightMod > 0 ? '+' : '') + item.lowlightMod + ' ft']);
    return rows.filter(Boolean);
}

function resetDetailDelete(dlg) {
    const b = dlg?.querySelector('[data-detail-del]');
    if (!b) return;
    clearTimeout(dlg._delTimer);
    b.classList.remove('is-confirming');
    b.textContent = '🗑 Delete';
}

function openItemDetail(idx) {
    const item = state.equipment[idx];
    if (!item) return;
    let dlg = document.getElementById('item-detail-dialog');
    if (!dlg) {
        dlg = document.createElement('dialog');
        dlg.id = 'item-detail-dialog';
        dlg.className = 'arc-modal item-detail';
        dlg.innerHTML = `
            <div class="arc-modal-inner item-detail-inner">
                <div class="item-detail-head">
                    <span class="item-detail-cat"></span>
                    <button class="item-detail-x" type="button" aria-label="Close">✕</button>
                </div>
                <p class="item-detail-name"></p>
                <div class="item-detail-rows"></div>
                <div class="item-detail-desc"></div>
                <div class="item-detail-hist" hidden></div>
                <div class="item-detail-actions">
                    <button class="item-detail-btn" data-detail-equip type="button">Equip</button>
                    <button class="item-detail-btn" data-detail-fav type="button">☆ Favourite</button>
                    <button class="item-detail-btn" data-detail-edit type="button">✎ Edit</button>
                    <button class="item-detail-btn" data-detail-give type="button">📤 Give</button>
                    <button class="item-detail-btn item-detail-btn--danger" data-detail-del type="button">🗑 Delete</button>
                    <button class="item-detail-btn item-detail-btn--close" data-detail-close type="button">Close</button>
                </div>
            </div>`;
        document.body.appendChild(dlg);
        dlg.querySelector('.item-detail-x').addEventListener('click', () => dlg.close());
        dlg.querySelector('[data-detail-close]').addEventListener('click', () => dlg.close());
        dlg.querySelector('[data-detail-equip]').addEventListener('click', () => {
            const i = dlg._idx; dlg.close();
            changeEquipped(i, state.equipment[i]?.equipped !== true);
        });
        dlg.querySelector('[data-detail-fav]').addEventListener('click', () => {
            const it = state.equipment[dlg._idx];
            if (!it) return;
            if (it.fav) delete it.fav; else it.fav = true;
            dlg.querySelector('[data-detail-fav]').textContent = it.fav ? '★ Favourite' : '☆ Favourite';
            equipSaid = '';
            saveState(); renderEquipment(); renderInventory();
        });
        dlg.querySelector('[data-detail-edit]').addEventListener('click', () => {
            const i = dlg._idx; dlg.close();
            const it = state.equipment[i];
            if ((it?.category || '') === 'weapon') openWeaponModal(i); else openAeDrawerForEdit(i);
        });
        dlg.querySelector('[data-detail-give]').addEventListener('click', () => {
            const i = dlg._idx; dlg.close(); openGiveDialog(i);
        });
        // Two taps, in place - no inline confirm row to hunt for after the modal closes
        dlg.querySelector('[data-detail-del]').addEventListener('click', function () {
            const i = dlg._idx;
            if (!this.classList.contains('is-confirming')) {
                this.classList.add('is-confirming');
                this.textContent = 'Delete for good?';
                clearTimeout(dlg._delTimer);
                dlg._delTimer = setTimeout(() => resetDetailDelete(dlg), 4000);
                return;
            }
            const removed = state.equipment.splice(i, 1)[0];
            dlg.close();
            // Anything worn or slotless may have moved armor or a check (S3).
            if (removed) recalcArmorBonuses();
            else saveState();
            renderEquipment(); renderInventory(); calcDerived();
        });
    }
    dlg._idx = idx;
    resetDetailDelete(dlg);
    const eqBtn = dlg.querySelector('[data-detail-equip]');
    eqBtn.hidden = !C20().isEquippable(item);
    eqBtn.textContent = item.equipped === true ? 'Unequip' : 'Equip';
    dlg.querySelector('[data-detail-fav]').textContent = item.fav ? '★ Favourite' : '☆ Favourite';
    const cat = item.category || 'gear';
    dlg.querySelector('.item-detail-cat').textContent  = cat;
    dlg.querySelector('.item-detail-name').textContent = item.name || 'Item';
    dlg.querySelector('.item-detail-rows').innerHTML = itemDetailRows(item).map(([l, v]) =>
        `<div class="item-detail-row"><span class="item-detail-label">${l}</span><span>${v}</span></div>`).join('');
    const desc = item.flavor || '';
    const descEl = dlg.querySelector('.item-detail-desc');
    descEl.innerHTML = desc ? parseHandoutMarkdown(desc) : '';
    descEl.hidden = !desc;
    // Where it came from, read-only: the player cannot edit or clear this.
    const lines = C20().historyLines(item);
    const histEl = dlg.querySelector('.item-detail-hist');
    histEl.innerHTML = lines.length
        ? `<span class="item-detail-label">History</span><ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
    histEl.hidden = !lines.length;
    dlg.showModal();
}

// What the last Equip / Unequip moved, shown as a line above the Equipped list
// until the next change (the phone has no toast).
let equipSaid = '';

// A weapon swap is an Off-Action. Worth a line in the log only while a fight runs.
const fightRunning = () => (_lastEncounterData?.encounter || []).length > 0;

// Equip or put away one item, by index. The rules are check20/inventory.js; this
// only says what moved, posts the Off-Action line in a fight, and redraws.
function changeEquipped(idx, on) {
    const C = C20();
    const item = state.equipment[idx];
    if (!item) return;
    const r = (on ? C.equip : C.unequip)(state, item, { name: state.char.name || 'Someone' });
    if (!r.ok) return;
    equipSaid = r.said;
    if (r.swap && fightRunning()) pushChat(r.swap, 'msg', true);
    recalcArmorBonuses(); // saves, and re-derives armor and check bonuses from what is worn
    renderEquipment(); renderInventory(); calcDerived();
}

function equipRowHtml(item, i, section) {
    const C = C20();
    const cat = item.category || 'gear';
    const slot = C.slotOf(item);
    const on = item.equipped === true;
    const qty = C.qtyOf(item);
    const catLabel = `<span class="equip-cat-badge equip-cat-${cat}">${cat}</span>`;
    const rollImg = '<img src="../assets/icons/roll.png" class="btn-icon" alt="roll">';

    // Only a weapon in hand can attack; one in the Pack offers Equip instead.
    const rollBtn = item.hideRoll ? '' : slot === 'weapon'
        ? (on ? `<button class="step-action-btn" type="button" title="Attack"
                data-action="weapon-roll" data-equip-index="${i}">${rollImg}</button>` : '')
        : `<button class="step-action-btn" type="button" title="Roll"
                data-action="roll" data-name="${esc(item.name)}"
                data-desc="${esc(item.notes || '')}" data-tag="${esc(cat)}" data-check="">${rollImg}</button>`;
    const equipBtn = slot
        ? `<button class="step-action-btn equip-toggle" type="button"
                data-action="equip-toggle" data-equip-index="${i}">${on ? 'Unequip' : 'Equip'}</button>` : '';
    const favBtn = `<button class="step-action-btn fav-btn${item.fav ? ' is-on' : ''}" type="button"
            title="${item.fav ? 'Favourite' : 'Make a favourite'}" aria-pressed="${item.fav ? 'true' : 'false'}"
            data-action="fav-equip" data-equip-index="${i}">${item.fav ? '★' : '☆'}</button>`;
    const qtyCtl = section === 'pack'
        ? `<span class="qty-ctl"><button class="step-action-btn" type="button" title="One fewer" aria-label="One fewer"
                data-action="qty-dn" data-equip-index="${i}">&minus;</button><button class="step-action-btn" type="button"
                title="One more" aria-label="One more" data-action="qty-up" data-equip-index="${i}">+</button></span>` : '';

    const modTags = [
        item.moveMod     ? `Move ${item.moveMod > 0 ? '+' : ''}${item.moveMod} ft`              : '',
        item.lowlightMod ? `Low Light ${item.lowlightMod > 0 ? '+' : ''}${item.lowlightMod} ft` : '',
    ].filter(Boolean).join(' · ');
    // A favourite sorts to the top whatever its place in the list, so dragging it
    // (or dropping on it) would change nothing you could see: no handle, no target.
    return `<div class="row${item.fav ? '' : ' drag-row'}" data-equip-row="${i}"${item.fav ? '' : ` data-drag-idx="${i}"`}>
        ${item.fav ? '<span class="drag-handle drag-handle--off" aria-hidden="true"></span>' : '<span class="drag-handle" title="Drag to reorder">⠿</span>'}
        <div class="equip-info">
            <div class="equip-row-name">${item.name}${qty > 1 ? ` <span class="equip-qty">×${qty}</span>` : ''} ${catLabel}${C20().fromLabel(item) ? ` <span class="equip-cat-badge equip-from">${esc(C20().fromLabel(item))}</span>` : ''}</div>
            ${item.notes ? `<div class="equip-row-notes">${item.notes}</div>` : ''}
            ${item.flavor ? `<div class="equip-row-notes">${item.flavor}</div>` : ''}
            ${modTags ? `<div class="equip-row-notes equip-row-notes--accent">${modTags}</div>` : ''}
        </div>
        <div class="equip-row-actions">
            ${qtyCtl}${favBtn}${equipBtn}${rollBtn}
            <button class="step-action-btn" type="button" title="Send to chat"
                data-action="chat" data-name="${esc(item.name)}"
                data-desc="${esc(item.flavor || item.notes || '')}"><img src="../assets/icons/chat.png" class="btn-icon" alt="chat"></button>
            <button class="step-action-btn" type="button" title="View item"
                data-action="view-equip" data-equip-index="${i}">🔍</button>
        </div>
    </div>`;
}

// Equipped: what is in hand and worn, grouped Weapons / Armor / Shield / Fashion,
// favourites first. The grouping and the order are inventory.js, shared with the table.
function renderEquipment() {
    // Inventory is the shared section once mounted (S5): every old caller
    // (a gift landing, loot claimed, a cloud copy) redraws that instead.
    if (_invMount) { inventoryStale(); return; }
    const el = document.getElementById('equip-list');
    if (!el) return;
    const handsIn = document.getElementById('hands-input');
    if (handsIn && document.activeElement !== handsIn) handsIn.value = C20().handsAvailable(state);
    const groups = C20().equippedGroups(state);
    const said = equipSaid ? `<p class="equip-said">${esc(equipSaid)}</p>` : '';
    if (!groups.length) {
        el.innerHTML = said + '<p class="empty-hint">Nothing in hand or worn. Equip something from the Pack.</p>';
        return;
    }
    el.innerHTML = said + groups.map(([label, items]) =>
        `<div class="equip-group">${label}</div>` +
        items.map(item => equipRowHtml(item, state.equipment.indexOf(item), 'equipped')).join('')).join('');
    bindDragReorder(el, state.equipment, () => { saveState(); renderEquipment(); renderInventory(); });
}

// ── INVENTORY ─────────────────────────────────────────────────────────────────

// Bulk carried against the Strength check, above Equipped and Pack. The rule
// is the shared bulkStatus(), the same line the table shows on its Pack.
function renderBulkLine() {
    const el = document.getElementById('bulk-line');
    if (!el || !C20()) return;
    const C = C20();
    const b = C.bulkStatus(state, checkTotalOf(allChecks().find(c => c.key === 'str')));
    const fmt = n => String(Math.round(n * 10) / 10);
    el.className = `bulk-line${b.exhausted ? ' bulk-line--bad' : b.over ? ' bulk-line--warn' : ''}`;
    el.innerHTML = `Bulk <b>${fmt(b.carried)}</b> / <span title="Your Strength check">${b.limit}</span>`
        + (b.exhausted ? ' <span class="bulk-warn">Over twice your Strength check: Pinned and Exhaustion</span>'
            : b.over ? ' <span class="bulk-warn">Over your Strength check: Pinned</span>' : '');
}

// Pack: everything not equipped, including unequipped weapons and armor.
function renderInventory() {
    if (_invMount) { inventoryStale(); return; }
    renderBulkLine();
    const el = document.getElementById('inventory-list');
    if (!el) return;
    const pack = C20().packOf(state);
    if (!pack.length) {
        el.innerHTML = '<p class="empty-hint">The Pack is empty</p>';
        return;
    }
    el.innerHTML = pack.map(item => equipRowHtml(item, state.equipment.indexOf(item), 'pack')).join('');
    bindDragReorder(el, state.equipment, () => { saveState(); renderEquipment(); renderInventory(); });
}

// ── CHAT ──────────────────────────────────────────────────────────────────────

// chatTimestamp is in chat-cards.js

function pushChat(text, _unused = 'msg', stay = false) {
    state.chat.unshift({ type: 'msg', text, time: chatTimestamp() });
    if (state.chat.length > 100) state.chat.length = 100;
    saveState();
    if (!stay) setActivePanel('chat');
}

function pushChatRecovery({ title, gains }) {
    state.chat.unshift({
        type: 'recovery', time: chatTimestamp(),
        charName: state.char.name || '',
        title, gains,
    });
    if (state.chat.length > 100) state.chat.length = 100;
    saveState();
    renderChat();
    setActivePanel('chat');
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
function pushCharacterToCloud(force = false) {
    if (!window.ArcCloud?.available()) return;
    const id  = localStorage.getItem('arc-active-save-id');
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!id || !raw) return;            // unsaved character has no slot to sync to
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
    for (const fn of [syncUI, syncBioInputs, syncTopbar, renderConditions, syncConditionsBar,
        renderQuickChecks, renderEquipment, renderInventory, renderSpeciesView, renderClassView,
        renderProgression, renderOtherGains, applyTheme, updateXpDisplay, syncRecoveryInputs,
        syncRecoveryUI, renderCustomResEditorList, renderSpellsPanel]) {
        try { fn(); } catch (e) { console.warn('[ARC] redraw after a cloud change:', e); }
    }
    for (const m of _sheetMounts) {
        try { m.redraw(); } catch (e) { console.warn('[ARC] redraw of a shared sheet section:', e); }
    }
    _invStaleQueued = false; // renderEquipment above asked; the loop just did it
    _bioStaleQueued = false; // and syncBioInputs for Bio
    if (typing) {
        const el = document.getElementById(typing.id);
        if (el) {
            el.value = typing.v;
            if (document.activeElement !== el) el.focus();
            try { el.setSelectionRange(typing.s, typing.e); } catch { /* not a text field */ }
        }
    }
}

// The Press On and Long Rest settings, from state (bindRecovery fills them
// once on load; a cloud copy can change them later).
function syncRecoveryInputs() {
    const setInput = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setInput('po-uses-max', state.char.poUsesMax ?? 2);
    setInput('po-resource', state.char.poResource ?? 1);
    setInput('po-mana', state.char.poMana ?? 1);
    setInput('po-armor', state.char.poArmor ?? 'd6');
    setInput('po-healing', state.char.poHealing ?? 'd6');
    // Empty means the sheet's default wording, which lives in the HTML.
    if (state.char.poDesc) setInput('po-desc', state.char.poDesc);
    if (state.char.lrDesc) setInput('lr-desc', state.char.lrDesc);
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
    hostPost({ ...who, ...entry, time: chatTimestamp() });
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
    _toastTimer = setTimeout(() => el.classList.remove('is-open'), 2600);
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
        peers: roomPlayers.filter(p => p.id !== uid).map(p => ({ uid: p.id, name: p.name || 'Player' })),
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
// step maps need it to round-trip); until then, or if the bridge never came,
// the old Equipped and Pack stay. The old markup is hidden, not removed, and
// renderEquipment / renderInventory / bindAddEquipDrawer / the weapon modal
// stay for S12 to retire. Notes: gaslight/docs/notes/one-sheet-s5.md.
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
        console.warn('[ARC] the shared Inventory did not mount; keeping the old one:', e.message || e);
        el.remove();
        return;
    }
    for (const child of tab.children) if (child !== el) child.hidden = true;
}

// ── BIO: THE SHARED SECTION (one-sheet S6) ────────────────────────────────────
// The Bio tab is scripts/check20/sheet/sections/bio.js, the same section the
// table draws: Name, Species (Change opens this page's species modal),
// Details with Wealth, Colours, Notes, Loyalty & NPCs, the species lore and
// Print sheet. Mounted with the Inventory, once the class data is in. The old
// Bio, Notes, lore and NPC markup is hidden, not removed (S12 retires it), and
// syncBioInputs / syncBioDisplay / renderSpeciesLore / renderNpcList now just
// redraw the mount. Settings' Character Colours is hidden too: Bio has them.
// Notes: gaslight/docs/notes/one-sheet-s6.md.
let _bioMount = null;
let _bioStaleQueued = false;

// State moved underneath (a species chosen in the modal, a cloud copy): drop
// the held character and draw every mount again, so the Inventory is not left
// editing the old copy. Once per tick.
function bioStale() {
    if (_bioStaleQueued) return;
    _bioStaleQueued = true;
    queueMicrotask(() => {
        if (!_bioStaleQueued || !_bioMount) return;
        _bioStaleQueued = false;
        _hostChar = null;
        for (const m of _sheetMounts) {
            try { m.redraw(); } catch (e) { console.warn('[ARC] redraw of a shared sheet section:', e); }
        }
    });
}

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
        console.warn('[ARC] the shared Bio did not mount; keeping the old one:', e.message || e);
        el.remove();
        return;
    }
    for (const child of tab.children) if (child !== el) child.hidden = true;
    const colours = document.getElementById('theme-swatches')?.closest('.settings-section');
    if (colours) colours.hidden = true;
}

// ── PLAY: THE SHARED SECTION (one-sheet S7) ──────────────────────────────────
// Checks, Health (with Mana, the class resource and your own resources, which
// lived under Features > Resources here), Recovery and Conditions are
// scripts/check20/sheet/sections/play.js, the same section the table draws.
// Mounted at the top of the Play tab once the class data is in; the old
// blocks and Features > Resources are hidden, not removed (S12 retires them).
// The topbar's Initiative stays this page's own.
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
        console.warn('[ARC] the shared Play did not mount; keeping the old one:', e.message || e);
        el.remove();
        return;
    }
    for (const child of tab.children) if (child !== el) child.hidden = true;
    const resources = document.getElementById('res-editor')?.closest('.section');
    if (resources) resources.hidden = true;
}

// ── FEATURES: THE SHARED SECTION (one-sheet S8) ──────────────────────────────
// Identity (species, class, path, talent), the feature cards and Other Gains
// are scripts/check20/sheet/sections/features.js, the same section the table
// draws: the table's read-before-you-pick card chooser on both apps, sized for
// touch here. Mounted at the top of Features > Class once the class data is in.
// The old Class & Path (its three selects), the species view, the step cards
// and the Other Gains block are hidden, not removed (S12 retires them), and so
// is the species modal: Bio's Change now opens the chooser's species drill.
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
        console.warn('[ARC] the shared Features did not mount; keeping the old one:', e.message || e);
        el.remove();
        return;
    }
    for (const child of tab.children) if (child !== el) child.hidden = true;
}

// ── SPELLS AND PROGRESSION: THE SHARED SECTIONS (one-sheet S9) ───────────────
// Features > Spells is scripts/check20/sheet/sections/spells.js and the
// Progression panel is sections/progression.js, the same sections the table
// draws: the Spellcasting check block (which check, where from, the
// override), Mana with Recover, Favourites and All with search, origin and
// sort, casting through this page's tray (the Mana is a choice, as it always
// was here); Experience with the quick buttons, the path and talent steps
// with the grant asked inline under the step, and Custom Gains. Mounted with
// the others once the class data is in. The old Spells and Progression
// markup is hidden, not removed (S12 retires renderSpellsPanel,
// renderSpellFilters, openSpellTray, renderProgression, renderProgStep,
// askStepGain and the step-gain dialog). Notes: gaslight/docs/notes/one-sheet-s9.md.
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
        console.warn('[ARC] the shared Spells did not mount; keeping the old one:', e.message || e);
        el.remove();
        return;
    }
    for (const child of tab.children) if (child !== el) child.hidden = true;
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
        console.warn('[ARC] the shared Progression did not mount; keeping the old one:', e.message || e);
        el.remove();
        return;
    }
    for (const child of panel.children) if (child !== el) child.hidden = true;
}

// ── RULES: THE SHARED SECTION (one-sheet S10) ────────────────────────────────
// The Rules panel is scripts/check20/sheet/sections/rules.js, the same section
// the table's sidebar Rules tab draws: the glossary (new here), the damage
// tables, the conditions and the actions under one search box that counts
// its hits in each. Rolling a table and sending an action go to the chat
// through the host. The old Damage Tables / Conditions / Actions tabs are
// hidden, not removed (S12 retires renderRefPanel and bindRefPanel).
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
        console.warn('[ARC] the shared Rules did not mount; keeping the old one:', e.message || e);
        el.remove();
        return;
    }
    for (const child of panel.children) if (child !== el) child.hidden = true;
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

// True when the player is already looking at chat - no toast needed then.
function chatPanelActive() {
    return !!document.getElementById('panel-chat')?.classList.contains('is-active');
}

function listenToSharedChat(code) {
    if (_chatUnsub) _chatUnsub();
    _chatUnsub = null;
    const arc = window.__arc;
    const q   = arc.query(
        arc.collection(arc.db, 'rooms', code, 'chat'),
        arc.orderBy('postedAt', 'desc'),
        arc.limit(60)
    );
    // The query keeps only the newest 60, so once a room passes 60 messages
    // snap.docs.length stops growing and a count comparison never fires again -
    // which silently killed the badge, the toast and the OS notification.
    // Gate on "have we seen the first snapshot yet" instead.
    let primed = false;
    _chatUnsub = arc.onSnapshot(q, snap => {
        sharedChatMsgs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        renderSharedChat();

        const wasPrimed = primed;
        primed = true;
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
        const clean = v => (Array.isArray(v) ? v.map(clean)
            : v && typeof v === 'object'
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
    const badgeEl = document.getElementById('player-room-badge');
    if (badgeEl) badgeEl.textContent = room;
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
    if (sessLabel)   sessLabel.textContent = `Room: ${room}`;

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

    if (!enc.length) {
        listEl.innerHTML = '<p class="empty-hint">No encounter in progress.</p>';
        if (turnBar) turnBar.hidden = true;
        if (nextBtn) nextBtn.hidden = true;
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
    if (nextBtn) nextBtn.hidden = !myTurn;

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
        const conds = (c.conditions || []).join(' · ');
        const isPlayer = c.type === 'player';
        const isEvent  = c.type === 'event';
        const isNpc    = c.type === 'npc';
        const isTargeted = playerTarget === c.name;
        return `<div class="enc-card${isActive ? ' enc-card--active' : ''}${isPlayer ? ' enc-card--player' : ''}${isEvent ? ' enc-card--event' : ''}${isNpc ? ' enc-card--npc' : ''}${isTargeted ? ' enc-card--targeted' : ''}${c.defeated ? ' enc-card--defeated' : ''} enc-card--clickable" data-set-target="${c.name}">
            <div class="enc-card-row">
                <span class="enc-init-badge${isPlayer ? ' enc-init-badge--player' : ''}${isNpc ? ' enc-init-badge--npc' : ''}">${c.initiative || 0}</span>
                <div class="enc-mon-info">
                    <span class="enc-name">${c.name}</span>
                    ${conds ? `<span class="enc-readonly-conds">${conds}</span>` : ''}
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

function openGiveDialog(idx) {
    const item = state.equipment[idx];
    if (!item) return;
    const dlg  = document.getElementById('give-item-dialog');
    const list = document.getElementById('give-target-list');
    if (!dlg || !list) return;

    giveItemRef = item;
    document.getElementById('give-item-name').textContent = item.name;
    // From a stack, ask how many (all, by default); giving part leaves the rest.
    const have = C20().qtyOf(item);
    const qtyRow = document.getElementById('give-qty-row');
    const qtyIn = document.getElementById('give-qty');
    if (qtyRow && qtyIn) {
        qtyRow.hidden = have <= 1;
        qtyIn.max = have;
        qtyIn.value = have;
    }

    const room  = localStorage.getItem('arc-room');
    const myUid = window.__arc?.uid;
    const hint  = document.getElementById('give-hint');

    if (!room) {
        hint.textContent = 'Join a session to give items to your party.';
        list.innerHTML = '';
        dlg.showModal();
        return;
    }

    const others = roomPlayers.filter(p => p.id !== myUid);
    hint.textContent = 'Choose where it goes. The item leaves your sheet.';
    list.innerHTML = `
        <button class="give-target give-target--party" type="button" data-give-party>
            <span class="give-target-name">Party Inventory</span>
            <span class="give-target-sub">Anyone can claim it</span>
        </button>
        ${others.length
            ? others.map(p => `
                <button class="give-target" type="button" data-give-uid="${esc(p.id)}" data-give-name="${esc(p.name || 'Player')}">
                    <span class="give-target-name">${p.name || 'Player'}</span>
                    <span class="give-target-sub">Send directly</span>
                </button>`).join('')
            : '<p class="empty-hint">No other players in the session yet.</p>'}`;

    dlg.showModal();
}

function closeGiveDialog() {
    document.getElementById('give-item-dialog')?.close();
    giveItemRef = null;
}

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

async function giveItemTo(target) {
    const item = giveItemRef;
    if (!item) return closeGiveDialog();

    const have    = C20().qtyOf(item);
    const count   = Math.min(have, Math.max(1, Math.floor(+document.getElementById('give-qty')?.value) || have));
    const from    = state.char?.name || 'Player';
    const payload = await sendItemAway(item, count, target);
    if (!payload) return closeGiveDialog();

    // Only leaves the sheet once the write succeeded
    // (an equipped item is put away first, by the shared rule)
    const gone = C20().detach(state, item, count, { name: from });
    equipSaid = gone.said;
    if (gone.swap && fightRunning()) pushChat(gone.swap, 'msg', true);
    saveState();
    recalcArmorBonuses(); renderEquipment(); renderInventory(); calcDerived();

    announceGift(payload, count, target, from);

    closeGiveDialog();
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
    recalcArmorBonuses(); renderEquipment(); renderInventory(); calcDerived();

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

function bindGiveDialog() {
    document.getElementById('give-close')?.addEventListener('click', closeGiveDialog);
    document.getElementById('give-cancel')?.addEventListener('click', closeGiveDialog);
    document.getElementById('give-target-list')?.addEventListener('click', e => {
        const btn = e.target.closest('.give-target');
        if (!btn) return;
        if (btn.hasAttribute('data-give-party')) giveItemTo({ kind: 'party' });
        else giveItemTo({ kind: 'player', uid: btn.dataset.giveUid, name: btn.dataset.giveName });
    });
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
    if (out.injured !== null) { renderConditions(); syncConditionsBar(); }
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
            // renderInventory() was missing - claimed gear only appeared after a reload
            renderEquipment(); renderInventory(); calcDerived();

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
            { charId: localStorage.getItem('arc-active-save-id') || '' });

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

    els.hpCur = document.getElementById('hp-current');
    els.hpMax = document.getElementById('hp-max');
    els.armorCur = document.getElementById('armor-current');
    els.armorMax = document.getElementById('armor-max');
    els.MNCur = document.getElementById('MN-current');
    els.MNMax = document.getElementById('MN-max');
    els.classResCur = document.getElementById('classRes-current');
    els.classResMax = document.getElementById('classRes-max');
    // Cached on the pill, not looked up from the <output>: the output is
    // detached while an inline edit is open, so closest() would return null.
    els.MNPill = document.querySelector('.resource-pill[data-resource="MN"]');
    els.classResPill = document.querySelector('.resource-pill[data-resource="classRes"]');

    els.conditionsRow = document.getElementById('conditions-row');
    els.quickChecks = document.getElementById('quick-checks');

    els.rollDrawer = document.getElementById('roll-drawer');

    els.btnClearConditions = document.getElementById('btn-clear-conditions');

    // MN-max-input removed - mana max is now auto-calculated from class features

    els.btnSaveBio = document.getElementById('btn-save-bio');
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
    renderCondDurations();
}

/* ── Condition durations ──────────────────────────────────────────────────
   The table's rule, shared (scripts/check20/durations.js): rounds sit beside
   the names in char.condRounds / char.condClears, and ride to the table and
   back in the character. The table counts them down with its turn order; the
   phone does not, or a fight run at the table would count twice. "Round
   passed" is for a game with no table. */

// The shared functions take a holder with `conditions` as an array.
function condHolder() {
    return { conditions: [...state.activeConditions], condRounds: state.char.condRounds, condClears: state.char.condClears };
}
function putCondHolder(h) {
    for (const f of ['condRounds', 'condClears']) {
        if (h[f] && Object.keys(h[f]).length) state.char[f] = h[f]; else delete state.char[f];
    }
    // In place: other code holds this Set.
    const keep = new Set(h.conditions);
    [...state.activeConditions].forEach(c => { if (!keep.has(c)) state.activeConditions.delete(c); });
    keep.forEach(c => state.activeConditions.add(c));
}

function renderCondDurations() {
    const el = document.getElementById('cond-durations');
    if (!el) return;
    const C = C20() || {};
    const active = [...state.activeConditions];
    if (!C.roundsLeft || !active.length) { el.hidden = true; el.innerHTML = ''; return; }
    // A duration whose condition was taken off is dropped (the shared prune).
    const h = condHolder();
    const before = JSON.stringify([h.condRounds, h.condClears]);
    const stale = new Set([...Object.keys(h.condRounds || {}), ...Object.keys(h.condClears || {})]);
    stale.forEach(n => { if (!active.includes(n)) C.dropDuration(h, n); });
    if (JSON.stringify([h.condRounds, h.condClears]) !== before) putCondHolder(h);

    const anyRounds = active.some(n => C.roundsLeft(h, n));
    el.hidden = false;
    el.innerHTML = `
        <div class="cond-dur-head">
            <span class="conditions-group-label">Rounds left</span>
            ${anyRounds ? '<button class="ghost-btn" type="button" data-cond-tick>Round passed</button>' : ''}
        </div>
        ${active.map(name => {
            const n = C.roundsLeft(h, name);
            const clears = !!h.condClears?.[name];
            return `
            <div class="cond-dur-row">
                <span class="cond-dur-name">${name}</span>
                <button class="loyalty-adj loyalty-adj--sm" type="button" data-cond-dur="${name}" data-adj="-1" aria-label="One round fewer"${n ? '' : ' disabled'}>−</button>
                <span class="cond-dur-num">${n ? `${n} round${n === 1 ? '' : 's'}` : 'No limit'}</span>
                <button class="loyalty-adj loyalty-adj--sm" type="button" data-cond-dur="${name}" data-adj="1" aria-label="One round more">+</button>
                <label class="cond-dur-clear" title="Take it off when the rounds run out, rather than only saying so">
                    <input type="checkbox" data-cond-clears="${name}"${clears ? ' checked' : ''}${n ? '' : ' disabled'}> Ends
                </label>
            </div>`;
        }).join('')}`;

    el.querySelectorAll('[data-cond-dur]').forEach(b => b.addEventListener('click', () => {
        const hh = condHolder();
        const name = b.dataset.condDur;
        C.setDuration(hh, name, C.roundsLeft(hh, name) + Number(b.dataset.adj), !!hh.condClears?.[name]);
        putCondHolder(hh);
        saveState();
        syncConditionsBar();
    }));
    el.querySelectorAll('[data-cond-clears]').forEach(cb => cb.addEventListener('change', () => {
        const hh = condHolder();
        const name = cb.dataset.condClears;
        C.setDuration(hh, name, C.roundsLeft(hh, name), cb.checked);
        putCondHolder(hh);
        saveState();
        syncConditionsBar();
    }));
    el.querySelector('[data-cond-tick]')?.addEventListener('click', () => {
        const hh = condHolder();
        const out = C.tickDurations([hh], 1);
        putCondHolder(hh);
        out.forEach(o => {
            state.chat.unshift({
                type: 'feature', time: chatTimestamp(), charName: state.char.name || '',
                name: `${o.name} ran out`, tags: [o.cleared ? 'Cleared' : 'Still on'],
                desc: C.expiryLine(o, state.char.name || 'you'), diceRolls: [],
            });
        });
        if (state.chat.length > 100) state.chat.length = 100;
        saveState();
        renderConditions();
        syncConditionsBar();
        if (out.length) renderChat();
    });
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
    // play-tab-bio sits outside panel-play in the DOM; manually sync its visibility
    const bioCont = document.getElementById('play-tab-bio');
    if (bioCont) bioCont.hidden = key !== 'play';
    if (key === 'chat') {
        renderChat();
        const notif = document.getElementById('chat-notif');
        if (notif) notif.hidden = true;
        const scroller = document.getElementById('chat-sub-messages');
        if (scroller) scroller.scrollTop = 0;
    }
    if (key === 'ref') renderRefPanel();
}

// ── RESOURCES ─────────────────────────────────────────────────────────────────

function syncRecoveryUI() {
    const usesMax = state.char.poUsesMax || 2;
    const po = state.char.pressOnUsed || 0;
    const checksEl = document.getElementById('press-on-checks');
    if (checksEl) {
        checksEl.innerHTML = '';
        for (let i = 1; i <= usesMax; i++) {
            const cb = document.createElement('input');
            cb.type = 'checkbox'; cb.className = 'rec-use-cb';
            cb.disabled = true; cb.checked = i <= po;
            checksEl.appendChild(cb);
        }
    }
    const pressBtn = document.getElementById('btn-press-on');
    if (pressBtn) { pressBtn.disabled = po >= usesMax; pressBtn.textContent = po >= usesMax ? 'Used' : 'Use'; }

    const lr = state.char.longRestUsed;
    const lrCb = document.getElementById('long-rest-1');
    if (lrCb) lrCb.checked = lr;
    const restBtn = document.getElementById('btn-long-rest');
    if (restBtn) { restBtn.disabled = lr; restBtn.textContent = lr ? 'Done' : 'Rest'; }
}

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

// Take off the conditions a recovery ends ('press' or 'rest'), by the shared
// rule and the durations written in conditions.json. Returns what came off.
function clearRecoveredConditions(tier) {
    const { gone } = C20().conditionsCleared([...state.activeConditions], tier, n => CONDITION_DURATIONS[n] || '');
    if (!gone.length) return gone;
    gone.forEach(n => state.activeConditions.delete(n));
    syncConditionsBar(); renderConditions();
    return gone;
}

function bindRecovery() {
    // Populate config inputs from saved state
    const setInput = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setInput('po-uses-max', state.char.poUsesMax ?? 2);
    setInput('po-resource', state.char.poResource ?? 1);
    setInput('po-mana', state.char.poMana ?? 1);
    setInput('po-armor', state.char.poArmor ?? 'd6');
    setInput('po-healing', state.char.poHealing ?? 'd6');
    if (state.char.poDesc) setInput('po-desc', state.char.poDesc);
    if (state.char.lrDesc) setInput('lr-desc', state.char.lrDesc);

    syncRecoveryUI();

    // Save config on change
    const savePoConfig = () => {
        const g = id => document.getElementById(id)?.value ?? '';
        state.char.poUsesMax = parseInt(g('po-uses-max') || '2', 10);
        state.char.poResource = parseInt(g('po-resource') || '0', 10);
        state.char.poMana = parseInt(g('po-mana') || '0', 10);
        state.char.poArmor = g('po-armor') || '';
        state.char.poHealing = g('po-healing') || '';
        state.char.poDesc = g('po-desc');
        state.char.lrDesc = g('lr-desc');
        saveState();
    };
    ['po-uses-max', 'po-resource', 'po-mana', 'po-armor', 'po-healing', 'po-desc', 'lr-desc'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', () => {
            savePoConfig();
            if (id === 'po-uses-max') syncRecoveryUI();
        });
    });

    // Toggle collapse
    document.getElementById('po-toggle')?.addEventListener('click', () => {
        document.getElementById('press-on-body')?.classList.toggle('is-open');
    });
    document.getElementById('lr-toggle')?.addEventListener('click', () => {
        document.getElementById('long-rest-body')?.classList.toggle('is-open');
    });

    // ── Press On ──────────────────────────────────────────────────────────────
    let _pressOnBusy = false;
    document.getElementById('btn-press-on')?.addEventListener('click', () => {
        if (_pressOnBusy) return;
        _pressOnBusy = true;
        setTimeout(() => { _pressOnBusy = false; }, 600);
        const usesMax = state.char.poUsesMax || 2;
        if ((state.char.pressOnUsed || 0) >= usesMax) return;

        const resource = state.char.poResource ?? 1;
        const mana = state.char.poMana ?? 1;
        const armorNotation = (state.char.poArmor || 'd6').trim();
        const healNotation = (state.char.poHealing || 'd6').trim();
        const resLabel = state.resources.classRes.label || 'Resource';

        const normalize = s => /^\d/.test(s) ? s : '1' + s;
        const gains = [];

        // Repair is the roll + Crafting, healing the roll + Survival - both by
        // their check totals (grants in, capped), through the shared rule so
        // the table's Press On comes to the same numbers. This used to heal
        // with no Survival at all and repair with the raw Crafting mod.
        const checkOf = key => checkTotalOf(allChecks().find(c => c.key === key));
        const rolled = s => s ? (rollDiceNotation(normalize(s))?.total || 0) : null;
        const po = C20().pressOnGains({
            repairRoll: rolled(armorNotation), crafting: checkOf('cra'),
            healRoll: rolled(healNotation), survival: checkOf('sur'),
        });

        if (resource > 0) {
            state.resources.classRes.current = Math.min(state.resources.classRes.current + resource, state.resources.classRes.max);
            gains.push({ label: 'Regain', value: `${resource} ${resLabel}` });
        }
        if (mana > 0) {
            state.resources.MN.current = Math.min(state.resources.MN.current + mana, state.resources.MN.max);
            gains.push({ label: 'Recover', value: `${mana} Mana` });
        }
        if (armorNotation) {
            const total = po.repair;
            state.resources.armor.current = Math.min(state.resources.armor.current + total, state.resources.armor.max);
            gains.push({ label: 'Repair Armor', value: String(total), rolled: true });
        }
        if (healNotation) {
            const total = po.heal;
            // Healing is the shared rule: capped at the maximum, and out of Injured.
            const healed = C20().healTo(state.resources.hp.current, state.resources.hp.max, total);
            if (healed) {
                state.resources.hp.current = healed.current;
                if (healed.current > 0 && state.activeConditions.delete('Injured')) {
                    renderConditions(); syncConditionsBar();
                }
            }
            gains.push({ label: 'Healing', value: String(total), rolled: true });
        }

        // Press On shifts the conditions that last a minute or so, by the same
        // shared table the table's Press On and both Long Rests read.
        const pressGone = clearRecoveredConditions('press');
        if (pressGone.length) gains.push({ label: 'Cleared', value: pressGone.join(', ') });

        state.char.pressOnUsed = (state.char.pressOnUsed || 0) + 1;
        syncUI(); saveState(); syncRecoveryUI();
        pushChatRecovery({ title: 'Press On', gains });
    });

    // ── Long Rest ─────────────────────────────────────────────────────────────
    document.getElementById('btn-long-rest')?.addEventListener('click', () => {
        if (state.char.longRestUsed) return;

        state.resources.hp.current = state.resources.hp.max;
        state.resources.MN.current = state.resources.MN.max;
        state.resources.classRes.current = state.resources.classRes.max;
        state.resources.armor.current = Math.max(state.resources.armor.current, Math.ceil(state.resources.armor.max / 2));
        // Only what a rest ends, by each condition's written duration - a
        // Broken arm is six weeks however well you sleep. This used to clear
        // everything; the table cleared by the rulebook, and the rulebook wins.
        // Wounds are full, and healing is what ends Injured.
        if (state.resources.hp.current > 0) state.activeConditions.delete('Injured');
        const restGone = clearRecoveredConditions('rest');
        syncConditionsBar(); renderConditions();
        const restKept = [...state.activeConditions];

        state.char.longRestUsed = true;
        syncUI(); saveState(); syncRecoveryUI();

        const resLabel = state.resources.classRes.label || 'Resource';
        pushChatRecovery({
            title: 'Long Rest', gains: [
                { label: 'Wounds', value: 'Full Restore' },
                { label: 'Mana', value: 'Full Restore' },
                { label: resLabel, value: 'Full Restore' },
                { label: 'Armor', value: 'Repaired to ½+' },
                { label: 'Conditions', value: restGone.length ? `Cleared ${restGone.join(', ')}` : 'None to clear' },
                ...(restKept.length ? [{ label: 'Still carrying', value: restKept.join(', ') }] : []),
            ]
        });
    });

    // ── Reset Day ─────────────────────────────────────────────────────────────
    document.getElementById('btn-reset-recovery')?.addEventListener('click', () => {
        state.char.pressOnUsed = 0;
        state.char.longRestUsed = false;
        saveState(); syncRecoveryUI();
    });
}

// Tap the current value to type it directly. Clicking +/- twelve times to spend
// a big chunk of Mana was the most-complained-about thing on the Features panel.
function editResourceValue(outputEl, res) {
    if (!outputEl || !res || outputEl.dataset.editing) return;
    outputEl.dataset.editing = '1';

    const input = document.createElement('input');
    input.type = 'number';
    input.className = 'pill-num pill-num-input';
    input.value = res.current;
    input.min = 0;
    input.max = res.max;
    outputEl.replaceWith(input);
    input.focus();
    input.select();

    let done = false;
    const commit = save => {
        if (done) return;
        done = true;
        if (save) {
            const v = parseInt(input.value, 10);
            if (!Number.isNaN(v)) res.current = Math.max(0, Math.min(v, res.max));
        }
        input.replaceWith(outputEl);
        delete outputEl.dataset.editing;
        syncUI();
        if (save) saveState();
    };

    input.addEventListener('blur', () => commit(true));
    input.addEventListener('keydown', e => {
        if (e.key === 'Enter')  { e.preventDefault(); commit(true); }
        if (e.key === 'Escape') { e.preventDefault(); commit(false); }
    });
}

function bindResources() {
    document.getElementById('btn-recover-mn')?.addEventListener('click', recoverMN);

    // Features panel: tap-to-type on MN / classRes / custom current values
    document.getElementById('panel-actions')?.addEventListener('click', e => {
        const out = e.target.closest('.pill-num--edit');
        if (!out) return;
        const pill = out.closest('.resource-pill');
        if (!pill) return;
        const customId = pill.dataset.resourceCustom;
        const res = customId
            ? state.resources.custom.find(r => r.id === customId)
            : state.resources[pill.dataset.resource];
        if (res) editResourceValue(out, res);
    });

    // Play panel: hp + armor
    document.querySelector('.resource-grid')?.addEventListener('click', e => {
        if (e.target.closest('#btn-recover-mn')) return; // handled separately
        const btn = e.target.closest('.pill-btn');
        const pill = e.target.closest('.resource-pill');
        if (!btn || !pill) return;
        const res = state.resources[pill.dataset.resource];
        const action = btn.dataset.action;
        if (!res) return;
        if (action === 'inc') res.current = Math.min(res.current + 2, res.max);
        if (action === 'dec') res.current = Math.max(res.current - 1, 0);
        if (action === 'inc5') res.current = Math.min(res.current + 5, res.max);
        if (action === 'dec5') res.current = Math.max(res.current - 5, 0);
        syncUI();
        saveState();
    });

    // Features panel: MN + classRes + custom
    document.getElementById('panel-actions')?.addEventListener('click', e => {
        const btn = e.target.closest('.pill-btn');
        const pill = e.target.closest('.resource-pill');
        if (!btn || !pill) return;
        const action = btn.dataset.action;
        const customId = pill.dataset.resourceCustom;
        if (customId) {
            const res = state.resources.custom.find(r => r.id === customId);
            if (!res) return;
            if (action === 'inc') res.current = Math.min(res.current + 1, res.max);
            if (action === 'dec') res.current = Math.max(res.current - 1, 0);
        } else {
            const res = state.resources[pill.dataset.resource];
            if (!res) return;
            if (action === 'inc') res.current = Math.min(res.current + 2, res.max);
            if (action === 'dec') res.current = Math.max(res.current - 1, 0);
            if (action === 'inc5') res.current = Math.min(res.current + 5, res.max);
            if (action === 'dec5') res.current = Math.max(res.current - 5, 0);
        }
        syncUI();
        saveState();
    });
}

// ── CONDITIONS ────────────────────────────────────────────────────────────────

function renderConditions() {
    els.conditionsRow.innerHTML = '';
    Object.entries(CONDITION_GROUPS).forEach(([group, names]) => {
        const header = document.createElement('div');
        header.className = 'conditions-group-label';
        header.textContent = group;
        els.conditionsRow.appendChild(header);
        const row = document.createElement('div');
        row.className = 'chip-row';
        names.forEach(name => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip';
            b.textContent = condChip(name);
            b.setAttribute('aria-pressed', state.activeConditions.has(name) ? 'true' : 'false');
            b.addEventListener('click', () => {
                const active = state.activeConditions.has(name);
                if (active) { state.activeConditions.delete(name); b.setAttribute('aria-pressed', 'false'); }
                else { state.activeConditions.add(name); b.setAttribute('aria-pressed', 'true'); }
                saveState();
                syncConditionsBar();
            });
            row.appendChild(b);
        });
        els.conditionsRow.appendChild(row);
    });
}

// ── CHECKS ────────────────────────────────────────────────────────────────────

function allChecks() { return [...state.checks.physical, ...state.checks.mental]; }

function renderQuickChecks() {
    els.quickChecks.innerHTML = '';
    const prog = tableProgression();
    ['physical', 'mental'].forEach(group => {
        const label = group === 'physical' ? 'Physical' : 'Mental';
        const details = document.createElement('details');
        details.className = 'checks-group';
        details.open = true;
        const summary = document.createElement('summary');
        summary.className = 'checks-group-label';
        summary.textContent = label;
        details.appendChild(summary);
        const grid = document.createElement('div');
        grid.className = 'quick-grid';
        state.checks[group].forEach(chk => {
            const armor = chk.armorBonus || 0;
            const manual = chk.bonus || 0;
            const gain = C20().checkGainIn(prog, chk.key);
            const total = checkTotalOf(chk);
            const capped = total < chk.mod + manual + armor + gain;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'quick-btn';
            if (capped) b.title = `${chk.label} is capped at ${C20().CHECK_CAP}`;
            b.innerHTML = `
                <span class="qb-label">${chk.label}</span>
                <span class="qb-nums">
                    <small class="qb-stat">${fmtSigned(chk.mod)}</small>
                    ${manual !== 0 ? `<small class="qb-bonus">${fmtSigned(manual)}</small>` : ''}
                    ${armor !== 0 ? `<small class="qb-bonus qb-armor">${fmtSigned(armor)}</small>` : ''}
                    ${gain !== 0 ? `<small class="qb-bonus" title="From path and talent steps">${fmtSigned(gain)}</small>` : ''}
                    ${capped ? `<small class="qb-bonus" title="No check goes above ${C20().CHECK_CAP}">=${total}</small>` : ''}
                </span>`;
            b.addEventListener('click', () => openCheckTray(chk));
            grid.appendChild(b);
        });
        details.appendChild(grid);
        els.quickChecks.appendChild(details);
    });
}

function syncEditCheckInputs() {
    allChecks().forEach(chk => {
        const modEl = document.getElementById(`edit-mod-${chk.key}`);
        const bonEl = document.getElementById(`edit-bon-${chk.key}`);
        if (modEl) modEl.value = chk.mod;
        if (bonEl) bonEl.value = chk.bonus ?? 0;
    });
}

// ── ROLL DRAWER ───────────────────────────────────────────────────────────────

function bindDrawer() {
    // The roll drawer holds the roll tray (see ROLL TRAY); it opens from a roll.

    els.rollDrawer.addEventListener('click', e => {
        if (e.target.matches('[data-drawer-close]')) closeDrawer();
    });

    bindTray();
    els.btnClearConditions.addEventListener('click', () => {
        state.activeConditions.clear();
        saveState();
        renderConditions();
        syncConditionsBar();
    });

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

function bindAddEquipDrawer() {
    const drawer  = document.getElementById('add-equip-drawer');
    if (!drawer) return;

    let aeCategory   = 'weapon';
    let aeEditIndex  = -1;
    // The catalogue weapon or armor last picked from search, so fields the
    // drawer has no input for (movePenalty, bulk) still reach the sheet (S3).
    let aePicked     = null;

    function aeStepVal(id) { return parseInt(document.getElementById(id)?.dataset.val || '0', 10); }

    function openAeDrawer() {
        // Populate selects from constants (idempotent)
        const dtSel = document.getElementById('ae-w-dmg-type');
        if (dtSel && !dtSel.options.length) {
            dtSel.innerHTML = `<option value="">-</option>` +
                DAMAGE_TYPES.map(t => `<option>${t}</option>`).join('');
        }
        const rangeSel = document.getElementById('ae-w-range');
        if (rangeSel && !rangeSel.options.length) {
            rangeSel.innerHTML = RANGES.map(r => `<option>${r}</option>`).join('');
        }
        const giveBtn = document.getElementById('ae-give');
        if (giveBtn) giveBtn.hidden = aeEditIndex < 0;

        drawer.inert = false;
        drawer.removeAttribute('aria-hidden');
        drawer.classList.add('is-open');
    }

    function closeAeDrawer() {
        if (drawer.contains(document.activeElement)) document.activeElement.blur();
        drawer.classList.remove('is-open');
        drawer.setAttribute('aria-hidden', 'true');
        drawer.inert = true;
        document.getElementById('ae-search').value = '';
        document.getElementById('ae-search-results').hidden = true;
        setAeSubmitLabel(false);
        aeEditIndex = -1;
    }

    // Both submit buttons (header + end of form) always read the same
    function setAeSubmitLabel(editing) {
        const bottom = document.getElementById('ae-add-btn');
        const top    = document.getElementById('ae-save-top');
        if (bottom) bottom.textContent = editing ? '✓ Save' : '+ Add';
        if (top)    top.textContent    = editing ? '✓ Save'         : '+ Add';
    }

    function openAeDrawerForEdit(idx) {
        const item = state.equipment[idx];
        if (!item) return;
        const cat = item.category || 'gear';
        aeEditIndex = idx;
        setAeCategory(cat);
        openAeDrawer();
        document.getElementById('ae-drawer-title').textContent =
            cat === 'armor' ? 'Edit Armor' : cat === 'weapon' ? 'Edit Weapon' : 'Edit Item';
        setAeSubmitLabel(true);

        if (cat === 'weapon') {
            document.getElementById('ae-w-name').value     = item.name       || '';
            document.getElementById('ae-w-damage').value   = item.damage     || '';
            document.getElementById('ae-w-dmg-type').value = item.damageType || '';
            document.getElementById('ae-w-range').value    = item.range      || '';
            document.getElementById('ae-w-props').value    = item.properties && item.properties !== '-' ? item.properties : '';
            document.getElementById('ae-w-check').value    = item.check ? item.check.split(',')[0].trim() : '';
            const atkOut = document.getElementById('ae-w-atk');
            atkOut.dataset.val = item.attackBonus || 0;
            atkOut.textContent = item.attackBonus || 0;
        } else if (cat === 'armor') {
            document.getElementById('ae-a-name').value  = item.name  || '';
            document.getElementById('ae-a-notes').value = item.notes || '';
            const ratingOut = document.getElementById('ae-a-rating');
            ratingOut.dataset.val = item.armorRating || 0;
            ratingOut.textContent = item.armorRating || 0;
        } else {
            document.getElementById('ae-g-name').value  = item.name  || '';
            document.getElementById('ae-g-notes').value = item.notes || '';
        }

        document.getElementById('ae-desc').value = item.flavor || '';
        const moveOut = document.getElementById('ae-move');
        moveOut.dataset.val = item.moveMod || 0; moveOut.textContent = item.moveMod || 0;
        const llOut = document.getElementById('ae-lowlight');
        llOut.dataset.val = item.lowlightMod || 0; llOut.textContent = item.lowlightMod || 0;
    }

    window.openAeDrawerForEdit = openAeDrawerForEdit;

    function resetAeForm() {
        aePicked = null;
        ['ae-w-name','ae-w-damage','ae-w-dmg-type','ae-w-range','ae-w-props','ae-w-check',
         'ae-a-name','ae-a-notes','ae-g-name','ae-g-notes','ae-desc'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        ['ae-w-atk','ae-a-rating','ae-move','ae-lowlight'].forEach(id => {
            const el = document.getElementById(id);
            if (el) { el.dataset.val = '0'; el.textContent = '0'; }
        });
    }

    function setAeCategory(cat) {
        aeCategory = cat;
        document.querySelectorAll('[data-ae-cat]').forEach(b =>
            b.classList.toggle('is-sel', b.dataset.aeCat === cat));
        document.getElementById('ae-weapon-fields').hidden = cat !== 'weapon';
        document.getElementById('ae-armor-fields').hidden  = cat !== 'armor';
        const gearFields = document.getElementById('ae-gear-fields');
        if (gearFields) gearFields.hidden = cat !== 'gear';
        const label = cat === 'armor' ? 'Armor' : cat === 'weapon' ? 'Weapon' : 'Item';
        document.getElementById('ae-drawer-title').textContent =
            `${aeEditIndex >= 0 ? 'Edit' : 'Add'} ${label}`;
    }

    // Header save mirrors the button at the bottom of the form, so a long form
    // doesn't require scrolling past every field to commit an edit.
    document.getElementById('ae-save-top')?.addEventListener('click', () => {
        document.getElementById('ae-add-btn')?.click();
    });

    // Giving is only reachable from here and the item detail view, not the list row.
    // Save first so the recipient gets the edits made in this drawer.
    document.getElementById('ae-give')?.addEventListener('click', () => {
        const idx = aeEditIndex;
        if (idx < 0) return;
        document.getElementById('ae-add-btn')?.click();
        openGiveDialog(idx);
    });

    // Open
    document.getElementById('btn-open-add-equip')?.addEventListener('click', openAeDrawer);

    // Close
    drawer.addEventListener('click', e => {
        if (e.target.matches('[data-ae-close]')) closeAeDrawer();
    });

    // Type toggle
    drawer.addEventListener('click', e => {
        const btn = e.target.closest('[data-ae-cat]');
        if (btn) setAeCategory(btn.dataset.aeCat);
    });

    // Steppers
    drawer.addEventListener('click', e => {
        const btn = e.target.closest('.ae-step-btn');
        if (!btn) return;
        const out = document.getElementById(btn.dataset.aeTarget);
        if (!out) return;
        const cur = parseInt(out.dataset.val || '0', 10);
        const next = cur + parseInt(btn.dataset.aeStep, 10);
        out.dataset.val = next;
        out.textContent = next >= 0 && btn.dataset.aeTarget !== 'ae-move' && btn.dataset.aeTarget !== 'ae-lowlight'
            ? next : (next >= 0 ? `+${next}` : next);
        // simpler: just show the number
        out.textContent = next;
    });

    // Search
    const searchEl = document.getElementById('ae-search');
    const resultsEl = document.getElementById('ae-search-results');
    searchEl?.addEventListener('input', () => {
        const q = searchEl.value.trim().toLowerCase();
        if (!q) { resultsEl.hidden = true; return; }
        const wMatches = weaponsData.filter(w => w.name.toLowerCase().includes(q)).slice(0, 5)
            .map(w => ({ name: w.name, sub: [w.damage, w.damageType, w.range].filter(Boolean).join(' · '), kind: 'weapon', data: w }));
        const aMatches = armorData.filter(a => a.name.toLowerCase().includes(q)).slice(0, 3)
            .map(a => ({ name: a.name, sub: `Armor ${a.armor}`, kind: 'armor', data: a }));
        const all = [...wMatches, ...aMatches];
        if (!all.length) { resultsEl.hidden = true; return; }
        resultsEl.hidden = false;
        resultsEl.innerHTML = all.map((r, i) =>
            `<button class="ae-result" type="button" data-ae-idx="${i}">${r.name}<span class="ae-result-sub">${r.sub}</span></button>`
        ).join('');
        resultsEl._results = all;
    });

    resultsEl?.addEventListener('click', e => {
        const btn = e.target.closest('.ae-result');
        if (!btn) return;
        const r = resultsEl._results?.[parseInt(btn.dataset.aeIdx, 10)];
        if (!r) return;
        if (r.kind === 'weapon') {
            setAeCategory('weapon');
            aePicked = r.data;
            document.getElementById('ae-w-name').value    = r.data.name || '';
            document.getElementById('ae-w-damage').value  = r.data.damage || '';
            document.getElementById('ae-w-dmg-type').value = r.data.damageType || '';
            document.getElementById('ae-w-range').value   = r.data.range || '';
            document.getElementById('ae-w-props').value   = r.data.properties && r.data.properties !== '-' ? r.data.properties : '';
            document.getElementById('ae-w-check').value   = r.data.check ? r.data.check.split(',')[0].trim() : '';
        } else {
            setAeCategory('armor');
            aePicked = r.data;
            document.getElementById('ae-a-name').value  = r.data.name || '';
            // Bonus and penalty both: Heavy Armor's "Stealth -2" moves the check too.
            document.getElementById('ae-a-notes').value = [r.data.checkBonus, r.data.checkPenalty].filter(Boolean).join(', ');
            const ratingOut = document.getElementById('ae-a-rating');
            ratingOut.dataset.val = r.data.armor || 0;
            ratingOut.textContent = r.data.armor || 0;
        }
        searchEl.value = '';
        resultsEl.hidden = true;
    });

    // Add button
    document.getElementById('ae-add-btn')?.addEventListener('click', () => {
        const moveMod     = aeStepVal('ae-move');
        const lowlightMod = aeStepVal('ae-lowlight');

        // Edit an existing item - mutate in place so fields the drawer doesn't
        // expose (critRange, enchant flags, …) survive the edit.
        if (aeEditIndex >= 0) {
            const item = state.equipment[aeEditIndex];
            if (!item) return;
            const nameId = aeCategory === 'weapon' ? 'ae-w-name'
                         : aeCategory === 'armor'  ? 'ae-a-name' : 'ae-g-name';
            const name = document.getElementById(nameId)?.value.trim();
            if (!name) return;

            item.name     = name;
            item.category = aeCategory;
            item.flavor   = document.getElementById('ae-desc')?.value.trim() || '';

            if (aeCategory === 'weapon') {
                item.damage      = document.getElementById('ae-w-damage').value;
                item.damageType  = document.getElementById('ae-w-dmg-type').value;
                item.range       = document.getElementById('ae-w-range').value;
                item.properties  = document.getElementById('ae-w-props').value || '-';
                item.check       = document.getElementById('ae-w-check').value;
                item.attackBonus = aeStepVal('ae-w-atk');
                item.critRange   = item.critRange || 20;
                item.notes       = [item.damage, item.damageType, item.range].filter(Boolean).join(' · ');
                delete item.armorRating;
            } else if (aeCategory === 'armor') {
                item.notes       = document.getElementById('ae-a-notes').value.trim();
                item.armorRating = aeStepVal('ae-a-rating');
            } else {
                item.notes = document.getElementById('ae-g-notes').value.trim();
                delete item.armorRating;
            }

            if (moveMod) item.moveMod = moveMod; else delete item.moveMod;
            if (lowlightMod) item.lowlightMod = lowlightMod; else delete item.lowlightMod;

            saveState();
            recalcArmorBonuses(); renderEquipment(); renderInventory(); calcDerived();
            resetAeForm(); closeAeDrawer();
            return;
        }

        if (aeCategory === 'gear') {
            const name = document.getElementById('ae-g-name').value.trim();
            if (!name) return;
            const entry = {
                name, category: 'gear', equipped: false,
                notes:  document.getElementById('ae-g-notes').value.trim(),
                flavor: document.getElementById('ae-desc')?.value.trim() || '',
            };
            if (moveMod)     entry.moveMod = moveMod;
            if (lowlightMod) entry.lowlightMod = lowlightMod;
            C20().addToPack(state, entry);
            saveState(); renderInventory(); calcDerived();
            resetAeForm(); closeAeDrawer();
            return;
        }

        if (aeCategory === 'weapon') {
            const name = document.getElementById('ae-w-name').value.trim();
            if (!name) return;
            const damage     = document.getElementById('ae-w-damage').value;
            const damageType = document.getElementById('ae-w-dmg-type').value;
            const range      = document.getElementById('ae-w-range').value;
            const properties = document.getElementById('ae-w-props').value || '-';
            const check      = document.getElementById('ae-w-check').value;
            const atkBonus   = aeStepVal('ae-w-atk');
            const desc  = document.getElementById('ae-desc')?.value.trim() || '';
            const entry = {
                name, category: 'weapon', equipped: false, damage, damageType, range, properties, check,
                attackBonus: atkBonus, critRange: 20,
                notes: [damage, damageType, range].filter(Boolean).join(' · '),
                flavor: desc,
            };
            if (aePicked && aePicked.name === name && Number.isFinite(+aePicked.bulk) && aePicked.bulk !== '') entry.bulk = +aePicked.bulk;
            if (moveMod)     entry.moveMod = moveMod;
            if (lowlightMod) entry.lowlightMod = lowlightMod;
            C20().addToPack(state, entry);
            saveState(); renderEquipment(); renderInventory(); calcDerived();
        } else {
            const name   = document.getElementById('ae-a-name').value.trim();
            if (!name) return;
            const notes  = document.getElementById('ae-a-notes').value.trim();
            const rating = aeStepVal('ae-a-rating');
            const desc  = document.getElementById('ae-desc')?.value.trim() || '';
            const entry = { name, category: 'armor', equipped: false, notes, armorRating: rating, flavor: desc };
            if (aePicked && aePicked.name === name) {
                if (parseFloat(aePicked.movePenalty)) entry.movePenalty = parseFloat(aePicked.movePenalty);
                if (Number.isFinite(+aePicked.bulk) && aePicked.bulk !== '') entry.bulk = +aePicked.bulk;
            }
            if (moveMod)     entry.moveMod = moveMod;
            if (lowlightMod) entry.lowlightMod = lowlightMod;
            C20().addToPack(state, entry);
            recalcArmorBonuses(); renderEquipment(); renderInventory(); calcDerived();
        }

        resetAeForm();
        closeAeDrawer();
    });
}

function bindSectionEditors() {
    document.querySelectorAll('.gear-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const editor = document.getElementById(btn.dataset.editor);
            if (!editor) return;
            const opening = !editor.classList.contains('is-open');
            document.querySelectorAll('.section-editor.is-open').forEach(e => e.classList.remove('is-open'));
            document.querySelectorAll('.gear-btn.is-active').forEach(b => b.classList.remove('is-active'));
            if (opening) {
                populateEditor(btn.dataset.editor);
                editor.classList.add('is-open');
                btn.classList.add('is-active');
            }
        });
    });

    document.querySelectorAll('.done-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const kept = saveEditor(btn.dataset.save);
            if (!kept) {
                btn.closest('.section-editor').classList.remove('is-open');
                document.querySelectorAll('.gear-btn.is-active').forEach(b => b.classList.remove('is-active'));
            }
        });
    });

    document.getElementById('btn-add-custom-res')?.addEventListener('click', () => {
        const label = document.getElementById('custom-res-label-input')?.value.trim();
        const max   = clampNum(document.getElementById('custom-res-max-input')?.value);
        if (!label) return;
        state.resources.custom.push({ id: crypto.randomUUID(), label, current: max, max });
        document.getElementById('custom-res-label-input').value = '';
        document.getElementById('custom-res-max-input').value = '';
        saveState(); renderCustomResEditorList(); syncUI();
    });
}

function populateEditor(editorId) {
    if (editorId === 'health-editor') {
        const bonusEl = document.getElementById('hp-bonus-input');
        if (bonusEl) bonusEl.value = state.resources.hp.bonus || 0;
        const armorBonusEl = document.getElementById('armor-bonus-input');
        if (armorBonusEl) armorBonusEl.value = Number.isFinite(state.resources.armor?.bonus) ? state.resources.armor.bonus : 0;
        const moveModEl = document.getElementById('move-mod-input');
        const lowlightModEl = document.getElementById('lowlight-mod-input');
        if (moveModEl) moveModEl.value = state.resources.moveMod || 0;
        if (lowlightModEl) lowlightModEl.value = state.resources.lowlightMod || 0;
    }
    if (editorId === 'res-editor') renderCustomResEditorList();
    if (editorId === 'checks-editor') syncEditCheckInputs();
    if (editorId === 'class-editor') {
        populateClassSelect();
        if (state.char.classKey) populatePathTalentSelects(state.char.classKey);
        const classSel = document.getElementById('class-select');
        if (classSel) classSel.onchange = () => populatePathTalentSelects(classSel.value);
    }
    if (editorId === 'res-editor') {
        const labelInput = document.getElementById('class-res-label-input');
        const maxInput = document.getElementById('class-res-max-input');
        if (labelInput) labelInput.value = state.resources.classRes.label;
        // The base the player sets; step grants go on top (applyClassResGrants).
        if (maxInput) maxInput.value = state.resources.classRes.baseMax ?? state.resources.classRes.max;
        // MN max is auto-calculated - no manual input
    }
}

function saveEditor(target) {
    if (target === 'health') {
        const bonusEl = document.getElementById('hp-bonus-input');
        state.resources.hp.bonus = clampNum(bonusEl?.value || '0');
        // Extra armor on top of gear (S3); the maximum is gear + this.
        state.resources.armor.bonus = Number(document.getElementById('armor-bonus-input')?.value) || 0;
        recalcArmorBonuses();
        state.resources.moveMod = Number(document.getElementById('move-mod-input')?.value) || 0;
        state.resources.lowlightMod = Number(document.getElementById('lowlight-mod-input')?.value) || 0;
        calcDerived(); saveState(); syncUI();
    }
    if (target === 'checks') {
        allChecks().forEach(chk => {
            const modEl = document.getElementById(`edit-mod-${chk.key}`);
            const bonEl = document.getElementById(`edit-bon-${chk.key}`);
            if (modEl) chk.mod = Number(modEl.value) || 0;
            if (bonEl) chk.bonus = Number(bonEl.value) || 0;
        });
        calcDerived();
        calcManaMax(); // stat-based classes (Mage) need recalc when checks change
        saveState();
        renderQuickChecks();
        syncUI();
    }
    if (target === 'class') {
        const classVal = document.getElementById('class-select')?.value || '';
        const pathVal = document.getElementById('path-select')?.value || '';
        const talentVal = document.getElementById('talent-select')?.value || '';

        const classChanged = classVal !== state.char.classKey;
        if (classChanged) {
            state.progression.pathChecked = {};
            state.progression.talentChecked = {};
        }
        state.char.classKey = classVal;
        state.char.pathName = pathVal;
        state.char.talentName = talentVal;

        // Auto-load starting equipment when class first selected
        if (classChanged && classVal) {
            const classData = classBaseData.find(c => c.name === classVal);
            if (classData?.equipment?.length) {
                const kit = [];
                classData.equipment.forEach(item => {
                    if (!state.equipment.some(e => e.name === item.name)) {
                        const cat = inferEquipCategory(item.name, item.description || '');
                        const entry = { name: item.name, notes: item.description || '', category: cat };
                        if (cat === 'weapon') Object.assign(entry, parseWeaponData(entry));
                        kit.push(entry);
                    }
                });
                C20().addStartingKit(state, kit); // the shared rule: stacked, then worn and wielded within the limits
                recalcArmorBonuses();
                renderEquipment(); renderInventory();
            }
        }

        saveState(); renderClassView(); renderProgression(); calcManaMax();
    }
    if (target === 'inventory') {
        const nameInput = document.getElementById('inv-name-input');
        const notesInput = document.getElementById('inv-notes-input');
        const name = nameInput?.value.trim();
        if (name) {
            const moveMod = Number(document.getElementById('inv-move-input')?.value) || 0;
            const lowlightMod = Number(document.getElementById('inv-lowlight-input')?.value) || 0;
            const entry = { name, notes: notesInput?.value.trim() || '', category: 'gear', equipped: false };
            if (moveMod) entry.moveMod = moveMod;
            if (lowlightMod) entry.lowlightMod = lowlightMod;
            C20().addToPack(state, entry);
            if (nameInput) nameInput.value = '';
            if (notesInput) notesInput.value = '';
            const moveInput = document.getElementById('inv-move-input');
            const llInput = document.getElementById('inv-lowlight-input');
            if (moveInput) moveInput.value = 0;
            if (llInput) llInput.value = 0;
            saveState();
            renderInventory();
            calcDerived();
        }
        return true;
    }
    if (target === 'classres') {
        const label = document.getElementById('class-res-label-input')?.value.trim() || 'Resource';
        const max = clampNum(document.getElementById('class-res-max-input')?.value);
        state.resources.classRes.label = label;
        state.resources.classRes.baseMax = max;
        state.resources.classRes.max = max;
        applyClassResGrants();
        state.resources.classRes.current = Math.min(state.resources.classRes.current, state.resources.classRes.max);
        // MN max is auto-calculated by calcManaMax() - not set manually here
        const display = document.getElementById('class-res-label-display');
        if (display) display.textContent = label;
        saveState(); syncUI();
    }
    if (target === 'gain' || target === 'prog-gain') {
        const inputId = target === 'prog-gain' ? 'prog-gain-input' : 'gain-input';
        const input = document.getElementById(inputId);
        const val = input?.value.trim();
        if (val) {
            state.progression.otherGains.push(val);
            if (input) input.value = '';
            saveState(); renderOtherGains();
        }
        return true;
    }
    return false;
}

// ── BIO ───────────────────────────────────────────────────────────────────────

function loyaltyVal(raw) {
    if (typeof raw === 'number') return Math.max(-5, Math.min(5, raw));
    const MAP = { Hostile: -5, Suspicious: -3, Wary: -1, Neutral: 0, Friendly: 2, Ally: 3, Loyal: 3, Devoted: 5 };
    return MAP[raw] ?? 0;
}
function loyaltyLabel(n) {
    if (n <= -4) return 'Hostile';
    if (n <= -2) return 'Suspicious';
    if (n === -1) return 'Wary';
    if (n === 0) return 'Neutral';
    if (n <= 2) return 'Friendly';
    if (n <= 4) return 'Loyal';
    return 'Devoted';
}
function loyaltyClass(n) {
    if (n <= -4) return 'loyalty-hostile';
    if (n <= -2) return 'loyalty-suspicious';
    if (n === -1) return 'loyalty-wary';
    if (n === 0) return 'loyalty-neutral';
    if (n <= 2) return 'loyalty-friendly';
    if (n <= 4) return 'loyalty-loyal';
    return 'loyalty-devoted';
}

function renderNpcList() {
    if (_bioMount) return bioStale();
    const el = document.getElementById('npc-list');
    if (!el) return;
    const npcs = state.char.npcs || [];
    if (!npcs.length) { el.innerHTML = '<p class="empty-hint">No contacts added yet.</p>'; return; }
    el.innerHTML = npcs.map((npc, i) => {
        const n = loyaltyVal(npc.loyalty);
        const sign = n > 0 ? '+' : '';
        return `<div class="npc-entry">
            <div class="npc-info">
                <span class="npc-name">${npc.name}</span>
                <div class="npc-loyalty-row">
                    <button class="loyalty-adj loyalty-adj--sm" data-npc-loyalty="${i}" data-adj="-1" type="button">−</button>
                    <span class="npc-loyalty ${loyaltyClass(n)}">${loyaltyLabel(n)}</span>
                    <span class="loyalty-num">${sign}${n}</span>
                    <button class="loyalty-adj loyalty-adj--sm" data-npc-loyalty="${i}" data-adj="1" type="button">+</button>
                </div>
                ${npc.notes ? `<span class="npc-notes">${npc.notes}</span>` : ''}
            </div>
            <button class="step-action-btn step-action-btn--danger" data-del-npc="${i}" type="button">✕</button>
        </div>`;
    }).join('');

    el.querySelectorAll('[data-npc-loyalty]').forEach(btn => {
        btn.addEventListener('click', () => {
            const i = parseInt(btn.dataset.npcLoyalty, 10);
            const adj = parseInt(btn.dataset.adj, 10);
            const npc = state.char.npcs[i];
            if (!npc) return;
            npc.loyalty = Math.max(-5, Math.min(5, loyaltyVal(npc.loyalty) + adj));
            saveState(); renderNpcList();
        });
    });
}

function bindBio() {
    document.getElementById('btn-export')?.addEventListener('click', () => {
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
    });

    function openBioEdit() {
        document.getElementById('bio-display').hidden   = true;
        document.getElementById('bio-edit-form').hidden = false;
        document.getElementById('btn-bio-edit').textContent = '✕ Cancel';
    }
    function closeBioEdit() {
        document.getElementById('bio-display').hidden   = false;
        document.getElementById('bio-edit-form').hidden = true;
        document.getElementById('btn-bio-edit').textContent = '✏ Edit';
    }

    document.getElementById('btn-bio-edit')?.addEventListener('click', () => {
        const editing = !document.getElementById('bio-edit-form').hidden;
        editing ? closeBioEdit() : openBioEdit();
    });

    els.btnSaveBio?.addEventListener('click', () => {
        state.char.name       = document.getElementById('char-name')?.value.trim() || '';
        state.char.age        = document.getElementById('char-age')?.value.trim() || '';
        state.char.size       = document.getElementById('char-size')?.value.trim() || '';
        state.char.diet       = document.getElementById('char-diet')?.value.trim() || '';
        state.char.language   = document.getElementById('char-language')?.value.trim() || '';
        state.char.motivation = document.getElementById('char-motivation')?.value.trim() || '';
        state.char.trinket         = document.getElementById('char-trinket')?.value.trim() || '';
        state.char.wealth     = Math.max(0, Number(document.getElementById('char-wealth')?.value) || 0);
        saveState();
        syncTopbar();
        syncBioDisplay();
        closeBioEdit();
    });

    // Notes - auto-save on blur
    document.getElementById('char-notes')?.addEventListener('blur', () => {
        state.char.notes = document.getElementById('char-notes')?.value || '';
        saveState();
    });
    document.getElementById('btn-save-notes')?.addEventListener('click', e => {
        state.char.notes = document.getElementById('char-notes')?.value || '';
        saveState();
        // Nothing closes here, so without the flash there is no sign it saved
        flashSaved(e.currentTarget);
    });

    // NPCs - loyalty stepper
    let _npcLoyalty = 0;
    function _updateNpcLoyaltyDisplay() {
        const disp = document.getElementById('npc-loyalty-display');
        const num  = document.getElementById('npc-loyalty-num');
        if (disp) {
            disp.textContent = loyaltyLabel(_npcLoyalty);
            disp.classList.remove('loyalty-hostile', 'loyalty-suspicious', 'loyalty-wary', 'loyalty-neutral', 'loyalty-friendly', 'loyalty-loyal', 'loyalty-devoted');
            disp.classList.add(loyaltyClass(_npcLoyalty));
        }
        if (num)  num.textContent = `(${_npcLoyalty > 0 ? '+' : ''}${_npcLoyalty})`;
    }
    document.getElementById('npc-loyalty-dec')?.addEventListener('click', () => { _npcLoyalty = Math.max(-5, _npcLoyalty - 1); _updateNpcLoyaltyDisplay(); });
    document.getElementById('npc-loyalty-inc')?.addEventListener('click', () => { _npcLoyalty = Math.min(5,  _npcLoyalty + 1); _updateNpcLoyaltyDisplay(); });

    document.getElementById('btn-add-npc')?.addEventListener('click', () => {
        _npcLoyalty = 0; _updateNpcLoyaltyDisplay();
        document.getElementById('npc-add-form').hidden = false;
        document.getElementById('npc-name-input')?.focus();
    });
    document.getElementById('btn-npc-cancel')?.addEventListener('click', () => {
        document.getElementById('npc-add-form').hidden = true;
    });
    document.getElementById('btn-npc-save')?.addEventListener('click', () => {
        const name  = document.getElementById('npc-name-input')?.value.trim();
        const notes = document.getElementById('npc-notes-input')?.value.trim() || '';
        if (!name) return;
        if (!state.char.npcs) state.char.npcs = [];
        state.char.npcs.push({ name, loyalty: _npcLoyalty, notes });
        saveState();
        renderNpcList();
        document.getElementById('npc-add-form').hidden = true;
        document.getElementById('npc-name-input').value  = '';
        document.getElementById('npc-notes-input').value = '';
        _npcLoyalty = 0;
    });
    document.getElementById('npc-list')?.addEventListener('click', e => {
        const btn = e.target.closest('[data-del-npc]');
        if (!btn) return;
        state.char.npcs.splice(parseInt(btn.dataset.delNpc, 10), 1);
        saveState();
        renderNpcList();
    });
}

function syncBioDisplay() {
    if (_bioMount) return bioStale();
    const txt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || '-'; };
    txt('bio-display-name',       state.char.name);
    txt('bio-display-size',       state.char.size);
    txt('bio-display-age',        state.char.age);
    txt('bio-display-diet',       state.char.diet);
    txt('bio-display-lang',       state.char.language);
    txt('bio-display-motivation',       state.char.motivation);
    txt('bio-display-trinket',          state.char.trinket);
    txt('bio-display-wealth',           String(state.char.wealth || 0));
}

function syncBioInputs() {
    if (_bioMount) return bioStale();
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
    set('char-name', state.char.name);
    set('char-age', state.char.age);
    set('char-size', state.char.size);
    set('char-diet', state.char.diet);
    set('char-language', state.char.language);
    set('char-motivation', state.char.motivation);
    set('char-trinket', state.char.trinket);
    set('char-wealth', state.char.wealth || 0);
    set('char-notes', state.char.notes);
    syncBioDisplay();
    syncSpeciesDisplay();
    renderNpcList();
    renderSpeciesLore();
}

// Species lore under Bio: read-only prose from species.json, the parts chosen
// by the shared speciesLoreParts so the table shows the same.
function renderSpeciesLore() {
    if (_bioMount) return bioStale();
    const section = document.getElementById('species-lore-section');
    const body = document.getElementById('species-lore-body');
    if (!section || !body) return;
    if (!state.char.species) { section.hidden = true; return; }
    loadSpeciesData().then(() => {
        const match = allSpeciesData.find(s => s.name === state.char.species && s.lineage === state.char.speciesLineage)
            || allSpeciesData.find(s => s.name === state.char.species);
        const parts = C20()?.speciesLoreParts ? C20().speciesLoreParts(match) : [];
        section.hidden = !parts.length;
        if (!parts.length) return;
        const title = document.getElementById('species-lore-title');
        if (title) title.textContent = titleCase(match.name) || 'Species';
        const h = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        body.innerHTML = parts.map(p => `
            <details class="lorepart">
                <summary>${h(p.label)}</summary>
                <p>${h(p.text)}</p>
            </details>`).join('');
    });
}

function syncTopbar() {
    if (els.topbarName) els.topbarName.textContent = state.char.name || '';
}

// ── PROGRESSION INTERACTIONS ──────────────────────────────────────────────────

function bindXpControls() {
    // Direct typed input - commit on blur or Enter
    const input = document.getElementById('xp-total-input');
    if (input) {
        const commit = () => {
            const val = parseInt(input.value, 10);
            if (!isNaN(val) && val >= 0) {
                state.progression.xp = val;
                saveState();
                updateXpDisplay();
                renderProgression();
            }
        };
        input.addEventListener('change', commit);
        input.addEventListener('keydown', e => { if (e.key === 'Enter') { commit(); input.blur(); } });
    }

    // Quick-add / quick-subtract buttons
    document.querySelector('.xp-stepper')?.addEventListener('click', e => {
        const btn = e.target.closest('[data-xp-add]');
        if (!btn) return;
        state.progression.xp = Math.max(0, (state.progression.xp || 0) + Number(btn.dataset.xpAdd));
        saveState();
        updateXpDisplay();
        renderProgression();
    });
}

function bindProgressionPanel() {
    document.getElementById('panel-progression')?.addEventListener('change', e => {
        const cb = e.target.closest('.prog-checkbox');
        if (!cb) return;
        const type = cb.dataset.progType;
        const index = Number(cb.dataset.progIndex);

        if (cb.checked) {
            // XP gate
            if (getXpAvailable() < 20) {
                cb.checked = false;
                showProgError('Not enough XP - earn more to unlock this step.');
                return;
            }
            // Path: must unlock in order
            if (type === 'path' && index > 0 && !state.progression.pathChecked[index - 1]) {
                cb.checked = false;
                showProgError('Unlock the previous path step first.');
                return;
            }
        }

        if (type === 'path') state.progression.pathChecked[index] = cb.checked;
        if (type === 'talent') state.progression.talentChecked[index] = cb.checked;

        // A step given back keeps its grant on record but stops counting it -
        // the totals only count grants on steps held - so nothing is undone here.
        saveState();
        renderProgression();
        renderClassView();
        calcManaMax();
        renderQuickChecks();
        if (cb.checked) chooseStepGain(type, index);
    });

    // A bought step's grant badge: choose, or change, what it granted.
    document.getElementById('panel-progression')?.addEventListener('click', e => {
        const b = e.target.closest('[data-gain-index]');
        if (!b) return;
        chooseStepGain(b.dataset.gainType, Number(b.dataset.gainIndex));
    });

    ['other-gains-list', 'prog-other-gains-list'].forEach(id => {
        document.getElementById(id)?.addEventListener('click', e => {
            const btn = e.target.closest('[data-remove-gain]');
            if (!btn) return;
            state.progression.otherGains.splice(Number(btn.dataset.removeGain), 1);
            saveState(); renderOtherGains();
        });
    });

    // Inventory (gear) rows render the same edit / delete / give buttons as the
    // equipment list but had no listener, so nothing on a gear row responded.
    ['equip-list', 'inventory-list'].forEach(listId =>
    document.getElementById(listId)?.addEventListener('click', e => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const { action } = btn.dataset;
        const idx = parseInt(btn.dataset.equipIndex ?? '-1', 10);
        const row = btn.closest('[data-equip-row]') ?? btn.closest('.row');

        if (action === 'equip-toggle') { changeEquipped(idx, state.equipment[idx]?.equipped !== true); return; }
        if (action === 'fav-equip' || action === 'qty-up' || action === 'qty-dn') {
            const it = state.equipment[idx];
            if (!it) return;
            if (action === 'fav-equip') { if (it.fav) delete it.fav; else it.fav = true; }
            else C20().bumpQty(it, action === 'qty-up' ? 1 : -1);
            equipSaid = '';
            saveState(); renderEquipment(); renderInventory(); calcDerived();
            return;
        }

        // ── Delete: show inline confirm ──────────────────────────
        if (action === 'del-equip') {
            const name = state.equipment[idx]?.name || 'this item';
            row.innerHTML = `
                <div class="equip-info">
                    <div class="equip-row-name">Delete <strong>${name}</strong>?</div>
                </div>
                <div class="equip-row-actions">
                    <button class="step-edit-btn step-edit-btn--save step-edit-btn--danger"
                        data-action="del-equip-yes" data-equip-index="${idx}" type="button">Delete</button>
                    <button class="step-edit-btn step-edit-btn--cancel"
                        data-action="del-equip-no" type="button">Cancel</button>
                </div>`;
            return;
        }

        if (action === 'del-equip-yes') {
            const removed = state.equipment.splice(idx, 1)[0];
            if (removed) { recalcArmorBonuses(); renderEquipment(); renderInventory(); }
            else { saveState(); renderEquipment(); renderInventory(); }
            return;
        }

        if (action === 'del-equip-no') {
            renderEquipment();
            renderInventory();
            return;
        }

        // ── Equipment edit ────────────────────────────────────────
        // Editing is handled by the shared add/edit drawer (and the weapon modal
        // for weapons) via the global .step-action-btn listener - see 'edit-equip'
        // there. The old inline row form was a second, conflicting editor.
    }));

    // Hands: how many weapons can be held at once. Fewer sends the longest-held back to the Pack.
    document.getElementById('hands-input')?.addEventListener('change', e => {
        const r = C20().setHands(state, e.target.value, { name: state.char.name || 'Someone' });
        e.target.value = C20().handsAvailable(state);
        equipSaid = r.said;
        if (r.swap && fightRunning()) pushChat(r.swap, 'msg', true);
        recalcArmorBonuses();
        renderEquipment(); renderInventory(); calcDerived();
    });

    // Shared handler for all step-action-btn (features + equipment) + section toggles
    document.addEventListener('click', e => {
        // Section collapse toggle
        const sectionToggle = e.target.closest('[data-section-toggle]');
        if (sectionToggle) {
            const key = sectionToggle.dataset.sectionToggle;
            sectionCollapsed[key] = !sectionCollapsed[key];
            renderClassView();
            return;
        }

        const btn = e.target.closest('.step-action-btn');
        if (!btn) return;
        const { action, name, desc, check } = btn.dataset;

        if (action === 'weapon-roll') {
            openWeaponModal(parseInt(btn.dataset.equipIndex, 10));
            return;
        }

        // 'edit-armor' kept for any cached markup from an older build
        if (action === 'edit-equip' || action === 'edit-armor') {
            openAeDrawerForEdit(parseInt(btn.dataset.equipIndex, 10));
            return;
        }

        if (action === 'view-equip') {
            openItemDetail(parseInt(btn.dataset.equipIndex, 10));
            return;
        }

        // Rows no longer carry a Give button - kept for markup a service worker
        // cached from an older build
        if (action === 'give-equip') {
            openGiveDialog(parseInt(btn.dataset.equipIndex, 10));
            return;
        }

        if (action === 'roll') {
            const extraTags = btn.dataset.extraTags ? btn.dataset.extraTags.split('|').filter(Boolean)
                : btn.dataset.tag ? [btn.dataset.tag] : [];
            openFeatureTray({ name, desc: desc || '', check: check || '', extraTags });
            return;
        }

        if (action === 'chat') {
            const tags = check
                ? check.split(',').map(s => s.trim()).filter(Boolean).map(s => `Check: ${s}`)
                : [];

            // Collect upgrades if this is a base card inside a feat-upgrade-group
            const card = btn.closest('.step-card');
            const group = card?.closest('.feat-upgrade-group');
            const isBase = group && !card.closest('.feat-upgrades');
            const upgrades = isBase
                ? [...group.querySelectorAll('.feat-upgrades .step-card')].map(uc => {
                    const cb = uc.querySelector('.step-action-btn[data-action="chat"]');
                    if (!cb) return null;
                    const uCheck = cb.dataset.check || '';
                    return {
                        name: cb.dataset.name || '',
                        desc: cb.dataset.desc || '',
                        tags: uCheck
                            ? uCheck.split(',').map(s => s.trim()).filter(Boolean).map(s => `Check: ${s}`)
                            : [],
                    };
                }).filter(Boolean)
                : [];

            pushChatFeature({ name, tags, desc, upgrades });
            return;
        }

        if (action === 'edit') {
            const card = btn.closest('.step-card');
            if (!card) return;
            const featName = btn.dataset.featName;
            const featKey = btn.dataset.featKey || '';
            const written = btn.dataset.written || '';
            const shown = featureAsEdited({ name: featName, description: written }, featKey || null);
            const curDesc = shown.effect || '';
            const curHide = !!shown.hideRoll;
            card.innerHTML = `<div class="step-edit-form">
                <div class="step-edit-title">${featName}</div>
                <textarea class="step-edit-desc" rows="4">${curDesc}</textarea>
                <label class="step-edit-check">
                    <input type="checkbox" ${curHide ? 'checked' : ''}> Hide roll button
                </label>
                <div class="step-edit-btns">
                    <button class="step-action-btn step-edit-btn step-edit-btn--save"
                        data-action="save-edit" data-feat-name="${esc(featName)}"
                        data-feat-key="${esc(featKey)}" data-written="${esc(written)}" type="button">Save</button>
                    <button class="step-action-btn step-edit-btn step-edit-btn--cancel"
                        data-action="cancel-edit" type="button">Cancel</button>
                </div>
            </div>`;
            return;
        }

        if (action === 'save-edit') {
            const card = btn.closest('.step-card');
            if (!card) return;
            const featName = btn.dataset.featName;
            const textarea = card.querySelector('.step-edit-desc');
            const checkbox = card.querySelector('input[type="checkbox"]');
            if (!state.char.featureOverrides) state.char.featureOverrides = {};
            const featKey = btn.dataset.featKey || '';
            if (featKey) {
                // The table's form (G0.3): only what differs from the written
                // text is kept, and the old name-keyed entry gives way to it.
                const C = C20();
                const f = { key: featKey, effect: btn.dataset.written || '' };
                C.setOverride(state.char, f, 'effect', textarea?.value ?? '');
                C.setHideRoll(state.char, f, !!checkbox?.checked);
                if (C.isLegacyOverride(state.char.featureOverrides[featName])) delete state.char.featureOverrides[featName];
            } else {
                state.char.featureOverrides[featName] = {
                    desc: textarea?.value ?? '',
                    hideRoll: checkbox?.checked || false,
                };
            }
            saveState();
            renderClassView();
            return;
        }

        if (action === 'cancel-edit') {
            renderClassView();
        }
    });

}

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

    const speedEl = document.getElementById('derived-speed');
    const lowlightEl = document.getElementById('derived-lowlight');
    if (speedEl) speedEl.textContent = `${speed} ft`;
    if (lowlightEl) lowlightEl.textContent = `${lowlight} ft`;

    // Sync the wounds display immediately
    if (els.hpMax) els.hpMax.textContent = state.resources.hp.max;
    if (els.hpCur) els.hpCur.textContent = state.resources.hp.current;
}

function renderCustomResEditorList() {
    const el = document.getElementById('custom-res-editor-list');
    if (!el) return;
    if (!state.resources.custom.length) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="custom-res-list">' + state.resources.custom.map(r =>
        `<div class="custom-res-row">
            <span class="custom-res-name">${r.label}</span>
            <span class="custom-res-range">(max ${r.max})</span>
            <button class="pill-del-btn" type="button" data-del-custom-res="${r.id}">✕</button>
        </div>`
    ).join('') + '</div>';
    el.querySelectorAll('[data-del-custom-res]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.resources.custom = state.resources.custom.filter(r => r.id !== btn.dataset.delCustomRes);
            saveState(); renderCustomResEditorList(); syncUI();
        });
    });
}

function renderCustomResPills() {
    const container = document.getElementById('custom-res-pills');
    if (!container) return;
    container.innerHTML = state.resources.custom.map(r => `
        <div class="resource-pill resource-pill--custom" data-resource-custom="${r.id}">
            <span class="pill-label">${r.label}</span>
            <div class="pill-value">
                <button class="pill-btn" data-action="dec" aria-label="Decrease ${r.label}">−</button>
                <output class="pill-num pill-num--edit" title="Tap to set">${r.current}</output>
                <span class="pill-sep">/</span>
                <output class="pill-num pill-max">${r.max}</output>
                <button class="pill-btn" data-action="inc" aria-label="Increase ${r.label}">+</button>
            </div>
        </div>`).join('');
}

function syncUI() {
    els.hpCur.textContent = state.resources.hp.current;
    els.hpMax.textContent = state.resources.hp.max;
    els.armorCur.textContent = state.resources.armor.current;
    els.armorMax.textContent = state.resources.armor.max;
    renderBulkLine(); // the limit is the Strength check, which armor and checks move
    els.MNCur.textContent = state.resources.MN.current;
    els.MNMax.textContent = state.resources.MN.max;
    const spMnCur = document.getElementById('spell-mn-current');
    const spMnMax = document.getElementById('spell-mn-max');
    if (spMnCur) spMnCur.textContent = state.resources.MN.current;
    if (spMnMax) spMnMax.textContent = state.resources.MN.max;
    if (els.classResCur) els.classResCur.textContent = state.resources.classRes.current;
    if (els.classResMax) els.classResMax.textContent = state.resources.classRes.max;
    const labelDisplay = document.getElementById('class-res-label-display');
    if (labelDisplay) labelDisplay.textContent = state.resources.classRes.label;
    // A max of 0 means the character has no such resource — a non-caster has no
    // Mana, a Tank has no class resource — so the pill is noise, not information.
    if (els.MNPill) els.MNPill.hidden = (state.resources.MN.max || 0) <= 0;
    if (els.classResPill) els.classResPill.hidden = (state.resources.classRes.max || 0) <= 0;
    renderCustomResPills();
    calcDerived();
}

// ── TAKE DAMAGE ───────────────────────────────────────────────────────────────
// Armor absorbs first, the remainder cuts into wounds. Doing this by hand across
// two pills was the easiest thing on the sheet to get wrong mid-combat.

function applyDamage(amount) {
    const armor  = state.resources.armor;
    const wounds = state.resources.hp;
    // The shared rule: armor first, then wounds, neither below 0.
    const r = C20().throughArmour(armor?.current ?? 0, wounds?.current ?? 0, amount);
    if (!r) return null;
    if (armor)  armor.current  = r.armor;
    if (wounds) wounds.current = r.wounds;

    // Reaching 0 wounds is the Injured condition (the glossary, and the table
    // already did this): any further damage is Death.
    if (r.downed && !state.activeConditions.has('Injured')) {
        state.activeConditions.add('Injured');
        renderConditions();
        syncConditionsBar();
    }

    syncUI();
    saveState();
    return { dmg: r.dmg, armorHit: r.armorHit, woundsHit: r.woundsHit, downed: r.downed };
}

function bindTakeDamage() {
    const input = document.getElementById('take-dmg-input');
    const btn   = document.getElementById('take-dmg-btn');
    const hint  = document.getElementById('take-dmg-hint');
    if (!btn || !input) return;

    const run = () => {
        const res = applyDamage(input.value);
        if (!res) return;
        input.value = '';
        input.blur();

        if (hint) {
            const parts = [];
            if (res.armorHit)  parts.push(`${res.armorHit} to armor`);
            if (res.woundsHit) parts.push(`${res.woundsHit} to wounds`);
            hint.textContent = `−${res.dmg}: ${parts.join(', ')}${res.downed ? ' — you are down' : ''}`;
            hint.hidden = false;
            hint.classList.toggle('is-critical', res.downed);
            clearTimeout(hint._t);
            hint._t = setTimeout(() => { hint.hidden = true; }, 6000);
        }

        state.chat.unshift({
            type: 'feature', time: chatTimestamp(),
            charName: state.char.name || '',
            name: `🩸 Took ${res.dmg} damage`,
            tags: [
                res.armorHit  ? `Armor −${res.armorHit}`   : null,
                res.woundsHit ? `Wounds −${res.woundsHit}` : null,
                res.downed    ? 'Down' : null,
            ].filter(Boolean),
            desc: '', diceRolls: [],
        });
        if (state.chat.length > 100) state.chat.length = 100;
        saveState();
        // No broadcast here: in a room, state.chat.unshift is wrapped to send
        // every entry (see the room join), and sending it again posted it twice.
        renderChat();
    };

    btn.addEventListener('click', run);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });

    // Heal: the shared healTo (capped at the maximum); healing above 0 ends Injured.
    document.getElementById('heal-btn')?.addEventListener('click', () => {
        const res = applyHeal(input.value);
        if (!res) return;
        input.value = '';
        input.blur();
        if (hint) {
            hint.textContent = res.healed ? `+${res.healed} Wounds` : 'Already at full Wounds';
            hint.hidden = false;
            hint.classList.remove('is-critical');
            clearTimeout(hint._t);
            hint._t = setTimeout(() => { hint.hidden = true; }, 6000);
        }
        if (!res.healed) return;
        state.chat.unshift({
            type: 'feature', time: chatTimestamp(),
            charName: state.char.name || '',
            name: `Healed ${res.healed}`,
            tags: [`Wounds +${res.healed}`],
            desc: '', diceRolls: [],
        });
        if (state.chat.length > 100) state.chat.length = 100;
        saveState();
        renderChat();
    });
}

function applyHeal(amount) {
    const wounds = state.resources.hp;
    if (!wounds) return null;
    const r = C20().healTo(wounds.current ?? 0, wounds.max ?? 0, amount);
    if (!r) return null;
    wounds.current = r.current;
    if (wounds.current > 0 && state.activeConditions.has('Injured')) {
        state.activeConditions.delete('Injured');
        renderConditions();
        syncConditionsBar();
    }
    syncUI();
    saveState();
    return { healed: r.healed };
}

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

// ── UTILS ─────────────────────────────────────────────────────────────────────
// fmtSigned is in chat-cards.js
function clampNum(v) { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0; }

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
    bindResources();
    renderConditions();
    renderQuickChecks();
    bindDrawer();
    bindBio();
    bindSectionEditors();
    bindWeaponModal();
    bindAddEquipDrawer();
    bindGiveDialog();
    bindSettings();
    bindSpellsPanel();
    bindRefPanel();
    bindInitiative();
    bindRecovery();
    applyTheme();
    bindPlayTabs();
    syncConditionsBar();
    bindSpeciesPicker();
    syncSpeciesDisplay();
    bindFeatTabs();
    if (state.char?.featTab) setFeatTab(state.char.featTab);
    renderSpeciesView();

    // Backfill speciesOption for characters saved before it existed
    if (state.char?.species && !state.char.speciesOption) {
        loadSpeciesData().then(() => {
            const match = allSpeciesData.find(s => s.name === state.char.species && s.lineage === state.char.speciesLineage);
            if (match?.option) {
                state.char.speciesOption = match.option;
                saveState();
                syncSpeciesDisplay();
                renderSpeciesView();
            }
        });
    }
    bindXpControls();
    bindProgressionPanel();
    syncUI();
    syncBioInputs();
    syncTopbar();
    renderEquipment();
    renderInventory();
    renderOtherGains();
    renderChat();
    bindDiceRoller();
    bindTakeDamage();
    loadClassData();
    loadSpells();
    loadWeapons();     // calls recalcArmorBonuses() internally after armorData loads
    loadConditions();
    recalcArmorBonuses(); // initial pass with cached armorRating fields (before fetch)
    updateXpDisplay();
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
