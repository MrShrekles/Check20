// ── Forge Settings ────────────────────────────────────────────────────────────
const SETTINGS_KEY = 'forge_settings';

function loadForgeSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch { return {}; }
}
function saveForgeSettings(s) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

function syncToggle(id, on) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = on ? 'ON' : 'OFF';
    el.classList.toggle('on', on);
}

// Input size: 5 steps mapping to vertical padding values
const INPUT_SIZE_STEPS = [
    { pv: '2px',  ph: '5px',  label: 'XS' },
    { pv: '3px',  ph: '6px',  label: 'S'  },
    { pv: '4px',  ph: '8px',  label: 'M'  },
    { pv: '6px',  ph: '10px', label: 'L'  },
    { pv: '9px',  ph: '12px', label: 'XL' },
];
// Textarea height: 5 steps
const TEXTAREA_HEIGHT_STEPS = [
    { h: '36px',  label: 'XS' },
    { h: '46px',  label: 'S'  },
    { h: '56px',  label: 'M'  },
    { h: '80px',  label: 'L'  },
    { h: '120px', label: 'XL' },
];

// Sheet column width (the centred column entries sit in). Dragged by its edges
// (sheet/sheet.js) or set in Settings; unset means the tokens.css default.
const COLUMN_MIN = 480, COLUMN_MAX = 1600, COLUMN_DEFAULT = 720;
const clampColumn = w => Math.round(Math.min(COLUMN_MAX, Math.max(COLUMN_MIN, w)) / 10) * 10;

function applyColumnWidth(w) {
    if (w) document.documentElement.style.setProperty('--column', clampColumn(w) + 'px');
    else document.documentElement.style.removeProperty('--column');
    const slider = document.getElementById('columnWidthSlider');
    if (slider) slider.value = w ? clampColumn(w) : COLUMN_DEFAULT;
    const val = document.getElementById('columnWidthVal');
    if (val) val.textContent = w ? clampColumn(w) + ' px' : 'Default';
}

function setColumnWidth(w) {
    const s = loadForgeSettings();
    s.columnWidth = w && clampColumn(w) !== COLUMN_DEFAULT ? clampColumn(w) : null;
    saveForgeSettings(s);
    applyColumnWidth(s.columnWidth);
}

function applyForgeSettings(s) {
    const scale = s.fontScale || 1;
    applyColumnWidth(s.columnWidth);

    // Zoom html, compensate body so nothing is clipped at any scale
    document.documentElement.style.zoom = scale;
    document.body.style.height = (100 / scale) + 'dvh';
    document.body.style.width  = (100 / scale) + 'dvw';

    // Font size buttons
    document.querySelectorAll('.font-size-btn').forEach(btn => {
        btn.classList.toggle('active', parseFloat(btn.dataset.scale) === scale);
    });

    // Compact mode
    document.body.classList.toggle('forge-compact', !!s.compact);
    syncToggle('compactToggle', !!s.compact);

    // Print / B&W - strips all color to grayscale
    document.body.classList.toggle('forge-print', !!s.print);
    syncToggle('printToggle', !!s.print);

    // Theme: system / light / dark / night
    applyTheme(s.theme);

    // Contextual toolbar
    syncToggle('contextualBarToggle', s.contextualBar !== false);
    syncToggle('showHiddenToggle', s.showHidden === true);
    syncToggle('autosaveToggle', s.autosave !== false);

    // Word wrap on textareas (default on - toggle off for a horizontal-scroll,
    // single-line view, e.g. to spot exact formatting/trailing spaces)
    document.body.classList.toggle('forge-nowrap', s.wordWrap === false);
    syncToggle('wordWrapToggle', s.wordWrap !== false);
    // Re-measure any auto-growing table textareas since wrap mode changes their line count
    if (typeof enchantedItemAutoGrow === 'function') {
        document.querySelectorAll('.gear-table textarea.gt-input').forEach(enchantedItemAutoGrow);
    }

    // Input size
    const inputStep = INPUT_SIZE_STEPS[(s.inputSize || 3) - 1];
    document.documentElement.style.setProperty('--input-padding-v', inputStep.pv);
    document.documentElement.style.setProperty('--input-padding-h', inputStep.ph);
    const inputSlider = document.getElementById('inputSizeSlider');
    if (inputSlider) inputSlider.value = s.inputSize || 3;
    const inputVal = document.getElementById('inputSizeVal');
    if (inputVal) inputVal.textContent = inputStep.label;

    // Textarea height
    const taStep = TEXTAREA_HEIGHT_STEPS[(s.textareaHeight || 3) - 1];
    document.documentElement.style.setProperty('--textarea-min-height', taStep.h);
    const taSlider = document.getElementById('textareaHeightSlider');
    if (taSlider) taSlider.value = s.textareaHeight || 3;
    const taVal = document.getElementById('textareaHeightVal');
    if (taVal) taVal.textContent = taStep.label;
}

function setInputSize(step) {
    const s = loadForgeSettings();
    s.inputSize = step;
    saveForgeSettings(s);
    applyForgeSettings(s);
}

function setTextareaHeight(step) {
    const s = loadForgeSettings();
    s.textareaHeight = step;
    saveForgeSettings(s);
    applyForgeSettings(s);
}

function setFontScale(scale) {
    const s = loadForgeSettings();
    s.fontScale = scale;
    saveForgeSettings(s);
    applyForgeSettings(s);
}

function toggleCompact() {
    const s = loadForgeSettings();
    s.compact = !s.compact;
    saveForgeSettings(s);
    applyForgeSettings(s);
}

function togglePrintMode() {
    const s = loadForgeSettings();
    s.print = !s.print;
    saveForgeSettings(s);
    applyForgeSettings(s);
}

function setTheme(theme) {
    const s = loadForgeSettings();
    s.theme = theme;
    saveForgeSettings(s);
    applyForgeSettings(s);
}

// 'system' follows the OS; 'light' / 'dark' / 'night' pin it via <html data-theme>.
// Night is the plane-cabin look (true black, dim amber). Electron's own chrome
// (title bar, scrollbars) is told too, so it matches; the phone's status bar
// follows through <meta name="theme-color">, read from the --chrome token.
const THEMES = ['system', 'light', 'dark', 'night'];
function applyTheme(theme) {
    const t = THEMES.includes(theme) ? theme : 'system';
    if (t === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    document.querySelectorAll('#themeBtns [data-theme]').forEach(b => {
        b.classList.toggle('active', b.dataset.theme === t);
        b.setAttribute('aria-pressed', b.dataset.theme === t ? 'true' : 'false');
    });
    paintThemeColor();
    if (window.forgeDesktop && forgeDesktop.setTheme) forgeDesktop.setTheme(t);
}
function paintThemeColor() {
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    const c = getComputedStyle(document.documentElement).getPropertyValue('--chrome').trim();
    if (c) m.content = c;
}
// 'system' changes under us when the OS flips between light and dark.
if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onFlip = () => { if (!document.documentElement.dataset.theme) paintThemeColor(); };
    if (mq.addEventListener) mq.addEventListener('change', onFlip); else if (mq.addListener) mq.addListener(onFlip);
}
// One tap in and out of Night (the phone menu uses this); out goes back to whatever was set before.
function toggleNight() {
    const s = loadForgeSettings();
    if (s.theme === 'night') setTheme(THEMES.includes(s.dayTheme) && s.dayTheme !== 'night' ? s.dayTheme : 'system');
    else { s.dayTheme = s.theme || 'system'; saveForgeSettings(s); setTheme('night'); }
}

function toggleContextualBar() {
    const s = loadForgeSettings();
    s.contextualBar = s.contextualBar === false ? true : false;
    saveForgeSettings(s);
    applyForgeSettings(s);
}

function toggleAutosave() {
    const s = loadForgeSettings();
    s.autosave = s.autosave === false ? true : false;
    saveForgeSettings(s);
    applyForgeSettings(s);
}

// Stored server-side (per-PC config) because the server does the committing.
async function toggleAutoCommit() {
    const on = !changesState.autoCommit;
    try {
        const r = await fetch('/api/autocommit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: on }) });
        changesState.autoCommit = (await r.json()).enabled;
    } catch (e) { return showToast('Could not change auto-commit', 'error'); }
    syncToggle('autoCommitToggle', changesState.autoCommit);
    refreshChanges();
}

function toggleShowHidden() {
    const s = loadForgeSettings();
    s.showHidden = !s.showHidden;
    saveForgeSettings(s);
    applyForgeSettings(s);
    if (typeof loadFileList === 'function') loadFileList();
}

function toggleWordWrap() {
    const s = loadForgeSettings();
    s.wordWrap = s.wordWrap === false ? true : false;
    saveForgeSettings(s);
    applyForgeSettings(s);
}

// ── Other devices ─────────────────────────────────────────────────────────────
// Lives on the server (not localStorage): it is a per-PC security setting, and the
// endpoints only answer to the PC itself.
async function loadRemote() {
    const panel = document.getElementById('remotePanel');
    if (!panel) return;
    try {
        const r = await fetch('/api/remote');
        if (!r.ok) throw new Error('unavailable');
        const info = await r.json();
        syncToggle('remoteToggle', info.enabled);
        panel.classList.toggle('hidden', !info.enabled);
        const box = document.getElementById('remoteUrls');
        box.textContent = '';
        if (!info.urls.length) box.textContent = 'No network connection found.';
        for (const u of info.urls) {
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;gap:10px;align-items:center;margin:6px 0';
            const img = document.createElement('img');
            img.src = u.qr; img.width = 110; img.height = 110; img.alt = 'QR code for ' + u.url;
            const text = document.createElement('div');
            text.style.cssText = 'font-size:11px;word-break:break-all';
            text.textContent = u.url + (u.tailscale ? ' (Tailscale)' : ' (' + u.iface + ')');
            row.append(img, text);
            box.appendChild(row);
        }
    } catch (e) {
        // Opened from another device: there is nothing to manage from here.
        const t = document.getElementById('remoteToggle');
        if (t) { t.disabled = true; t.textContent = 'PC ONLY'; }
        panel.classList.add('hidden');
    }
}
async function toggleRemote() {
    const on = !document.getElementById('remoteToggle').classList.contains('on');
    await fetch('/api/remote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: on }) });
    loadRemote();
}
async function revokeRemote() {
    if (!confirm('Sign out every paired device? Their QR codes stop working and you will need to scan the new ones.')) return;
    await fetch('/api/remote/revoke', { method: 'POST' });
    loadRemote();
}

function openSettings() {
    document.getElementById('settingsOverlay').classList.remove('hidden');
    loadRemote();
}
function closeSettings() {
    document.getElementById('settingsOverlay').classList.add('hidden');
}
function closeSettingsOutside(e) {
    if (e.target === document.getElementById('settingsOverlay')) closeSettings();
}

// Apply saved settings immediately on load
applyForgeSettings(loadForgeSettings());
