// ── HOME DASHBOARD ───────────────────────────────────────────────────────────
// What shows when no file is open: recently edited entries, then a card per file
// grouped like the sidebar, with counts, alert counts and "edited 2h ago".

const RECENT_KEY = 'forge_recent';
const GROUP_ORDER = ['Rules', 'Characters', 'Gear', 'Bestiary', 'Generators', 'World', 'Other'];

function loadRecent() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch (e) { return []; }
}
function recordRecent(index) {
    const entry = state.data[index];
    if (!state.currentFile || !entry) return;
    const name = entry.name || entry.term || entry.title || entry.label || entry.id;
    if (!name) return;
    const list = loadRecent().filter(r => !(r.file === state.currentFile && r.name === name));
    list.unshift({ file: state.currentFile, index, name: String(name).slice(0, 60), at: Date.now() });
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 10))); } catch (e) { }
}
// selectEntry is a plain global, so wrapping it also covers the inline onclick handlers.
(function () {
    const original = selectEntry;
    selectEntry = function (index) { original(index); recordRecent(index); };
})();

function timeAgo(ms) {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    return Math.floor(s / 86400) + 'd ago';
}

function renderDashboard() {
    const el = document.getElementById('fieldEditor');
    if (!el || state.currentFile) return;
    const recent = loadRecent().filter(r => state.files.some(f => f.name === r.file));
    const card = f => {
        const cfg = TYPE_CONFIG[f.fileType] || TYPE_CONFIG.generic;
        const alerts = alertCounts[f.name];
        const click = f.openWith ? `location.href='${escAttr(f.openWith)}'` : `openFile('${escAttr(f.name)}')`;
        return `<button class="dash-card" onclick="${click}">
            <span class="dash-icon">${cfg.icon}</span>
            <span class="dash-label">${escHtml(f.label || f.name)}</span>
            <span class="dash-meta">${f.entryCount} entries · edited ${escHtml(timeAgo(Date.parse(f.modified)))}</span>
            ${alerts ? `<span class="dash-alert">${icon('triangle-alert', { size: 14 })} ${alerts}</span>` : ''}
        </button>`;
    };
    const groups = GROUP_ORDER.map(g => [g, state.files.filter(f => (GROUP_ORDER.includes(f.group) ? f.group : 'Other') === g)]).filter(([, fs]) => fs.length);
    el.innerHTML = `<div class="dash">
        ${conflictBannerHtml()}
        ${recent.length ? `<button class="dash-continue" onclick="openRecent('${escAttr(recent[0].file)}', ${recent[0].index})">
            <span class="dash-continue-label">Continue editing</span>
            <span class="dash-continue-name">${escHtml(recent[0].name)}</span>
            <span class="dash-meta">${escHtml(recent[0].file)} · ${escHtml(timeAgo(recent[0].at))}</span>
            ${icon('chevron-right')}</button>` : ''}
        ${recent.length > 1 ? `<div class="dash-title">Recently edited</div>
            <div class="dash-recent">${recent.slice(1).map(r =>
                `<button class="btn btn-ghost" onclick="openRecent('${escAttr(r.file)}', ${r.index})" title="${escAttr(r.file)}">${escHtml(r.name)} <span style="opacity:.5">· ${escHtml(timeAgo(r.at))}</span></button>`).join('')}</div>` : ''}
        ${groups.map(([g, fs]) => `<div class="dash-title">${g}</div><div class="dash-grid">${fs.map(card).join('')}</div>`).join('')}
    </div>`;
}

async function openRecent(file, index) {
    await openFile(file);
    if (state.currentFile === file && state.data[index]) selectEntry(index);
}

// Closes the open file (saving or asking first) and shows the dashboard.
async function goHome() {
    if (state.unsaved && autosaveEnabled() && !state.readOnly) await saveFile({ quiet: true });
    if (state.unsaved) { const ok = await confirm2(`Discard unsaved changes to ${state.currentFile}?`, 'Discard', 'btn-danger'); if (!ok) return; }
    Object.assign(state, { currentFile: null, data: [], filteredData: [], currentIndex: -1, groups: [], currentGroup: 'All',
        unsaved: false, readOnly: false, fileType: 'generic', version: null });
    document.querySelectorAll('.toolbar-extra').forEach(el => el.style.display = 'none');
    renderFileList(); renderGroupSelector(); renderEntryList(); renderDashboard(); updateToolbar(); updateTitle(); updateStatus();
}
