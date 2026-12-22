// ── RAW JSON MODE ────────────────────────────────────────────────────────────
// Two uses:
//  1. Whole-file editing for registry type "raw" (damage.json, vocab.json), whose
//     shape the form editor cannot save without losing data.
//  2. A per-entry { } toggle that swaps any entry's form for its JSON.
// Whole-file text is validated as you type and written verbatim by the server.

const rawState = { text: '', version: null, loadedFor: null, error: '', timer: null };

// "line 3 column 5" from whichever wording the engine's JSON.parse error uses.
function jsonErrorWhere(message, text) {
    const lc = message.match(/line (\d+) column (\d+)/);
    if (lc) return `line ${lc[1]}, column ${lc[2]}`;
    const pos = message.match(/position (\d+)/);
    if (pos) {
        const before = text.slice(0, +pos[1]).split('\n');
        return `line ${before.length}, column ${before[before.length - 1].length + 1}`;
    }
    return '';
}

function validateRaw(text) {
    try { JSON.parse(text); return ''; }
    catch (e) { const where = jsonErrorWhere(e.message, text); return e.message + (where && !e.message.includes(where) ? ` (${where})` : ''); }
}

async function renderRawEditor() {
    const el = document.getElementById('fieldEditor');
    el.innerHTML = '<div class="empty-state" style="flex:1;"><div class="empty-sub">Loading…</div></div>';
    const filename = state.currentFile;
    try {
        const r = await (await fetch(`/api/raw/${encodeURIComponent(filename)}`)).json();
        if (r.error) throw new Error(r.error);
        if (state.currentFile !== filename) return;   // switched files while loading
        rawState.text = r.text; rawState.version = r.version; rawState.loadedFor = filename; rawState.error = '';
    } catch (e) { el.innerHTML = `<div class="empty-state" style="flex:1;"><div class="empty-sub">Could not load: ${escHtml(e.message)}</div></div>`; return; }

    el.innerHTML = `
        <div class="field-editor-header">
            <div>
                <div class="entry-title">${escHtml(filename)}</div>
                <div class="entry-subtitle">Whole-file JSON · saved exactly as typed</div>
            </div>
            <div class="header-actions"><button class="btn btn-gold" onclick="saveFile()">Save</button></div>
        </div>
        <div class="fields-scroll" style="display:flex;flex-direction:column;gap:6px;">
            <textarea id="rawFileText" spellcheck="false" wrap="off" class="field-input"
                style="flex:1;min-height:60vh;font-family:'Share Tech Mono',monospace;font-size:12px;white-space:pre;tab-size:2;"></textarea>
            <div id="rawFileError" style="min-height:16px;font-size:11px;color:#cc6060;"></div>
        </div>`;
    const ta = document.getElementById('rawFileText');
    ta.value = rawState.text;
    ta.addEventListener('input', () => {
        rawState.text = ta.value;
        state.unsaved = true; updateTitle();
        clearTimeout(rawState.timer);
        rawState.timer = setTimeout(() => {   // debounced validation
            rawState.error = validateRaw(rawState.text);
            document.getElementById('rawFileError').textContent = rawState.error;
        }, 500);
    });
}

async function saveRaw(force = false) {
    const filename = state.currentFile;
    rawState.error = validateRaw(rawState.text);
    const errEl = document.getElementById('rawFileError');
    if (errEl) errEl.textContent = rawState.error;
    if (rawState.error) return showToast('Fix the JSON error before saving', 'error');
    state.saving = true; updateTitle();
    try {
        const r = await fetch(`/api/raw/${encodeURIComponent(filename)}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: rawState.text, baseVersion: rawState.version, force })
        });
        const json = await r.json();
        if (r.status === 409 && json.error === 'changed') {
            state.saving = false; state.conflict = true; updateTitle();
            const choice = await conflictDialog(filename);
            state.conflict = false;
            if (choice === 'mine') return saveRaw(true);
            if (choice === 'theirs') { state.unsaved = false; return openFile(filename); }
            updateTitle(); return;
        }
        if (json.error) return showToast(json.error, 'error');
        rawState.version = json.version;
        state.version = json.version;
        state.unsaved = false; state.lastSaved = new Date();
        showToast(`Saved ${filename}`, 'success');
        loadFileList();
        if (typeof refreshChangesSoon === 'function') refreshChangesSoon();
    } catch (e) { showToast('Failed to save', 'error'); }
    finally { state.saving = false; updateTitle(); }
}

// ── PER-ENTRY RAW TOGGLE ─────────────────────────────────────────────────────
function toggleEntryRaw() {
    const entry = state.data[state.currentIndex];
    const scroll = document.querySelector('#fieldEditor .fields-scroll');
    if (!entry || !scroll) return;
    if (scroll.dataset.raw === '1') { renderEditor(); return; }   // second press = back to the form
    scroll.dataset.raw = '1';
    scroll.innerHTML = `
        <textarea id="rawEntryText" spellcheck="false" wrap="off" class="field-input"
            style="width:100%;min-height:50vh;font-family:'Share Tech Mono',monospace;font-size:12px;white-space:pre;"></textarea>
        <div id="rawEntryError" style="min-height:16px;font-size:11px;color:#cc6060;margin:4px 0;"></div>
        <div style="display:flex;gap:8px;">
            <button class="btn btn-gold" onclick="applyEntryRaw()">Apply</button>
            <button class="btn btn-ghost" onclick="renderEditor()">Cancel</button>
        </div>`;
    document.getElementById('rawEntryText').value = JSON.stringify(entry, null, 2);
}

function applyEntryRaw() {
    const ta = document.getElementById('rawEntryText');
    const text = ta.value;
    let parsed;
    try { parsed = JSON.parse(text); }
    catch (e) { document.getElementById('rawEntryError').textContent = validateRaw(text); return; }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        document.getElementById('rawEntryError').textContent = 'An entry must be a JSON object.';
        return;
    }
    state.data[state.currentIndex] = parsed;
    state.filteredData = getVisibleData();
    markUnsaved();
    renderEntryList(); renderEditor(); updateStatus();
}
