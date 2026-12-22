// ── PROGRESSION ITEM EDITOR (progression.json) ────────────────────────────────
// A progression item is an enhancement bonded to a piece of gear: one binding
// feature plus a 10-step upgrade track spent against a point budget. The step
// list mirrors class-new.json's shape (step/name/action/check/range/description)
// so the two read the same way in the Forge.

// ── DUPLICATE ─────────────────────────────────────────────────────────────────
// ── DOMAIN VALUES ─────────────────────────────────────────────────────────────
const PG_TYPES   = ['Weapon', 'Armor', 'Gear'];
// Getter: FORGE_VOCAB loads after this script runs, so read at render time.
// No dedicated vocab-extra key; speciesFeatureActions is the closest (adds Free-Action).
const PG = { get actions() { return FORGE_VOCAB.extra('speciesFeatureActions'); } };
const PG_ORIGINS = ORIGINS_ALL.map(originLabel);

// Delegates to the site's canonical standard, served at /shared/origin-colors.js.
function pgOriginColor(origin) { return originColor(origin); }

function pgSlugify(name) {
    return String(name || '').toLowerCase().trim()
        .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

// Every shipped item runs a 10-step track. New entries start there so the
// point budget and the step count agree out of the box.
const PG_DEFAULT_STEPS = 10;
const PG_DEFAULT_POINTS = 10;

function pgCheckOptions() {
    return [...new Set(state.data.flatMap(e => (e.steps || []).map(s => s.check)).filter(Boolean))].sort();
}
function pgInspiredOptions() {
    return [...new Set(state.data.map(e => e.inspired).filter(Boolean))].sort();
}

// ── STEP MUTATIONS ────────────────────────────────────────────────────────────
// step numbers are renumbered on every structural change - they are display
// values the codex prints, not identifiers anything links to.
function pgRenumber(idx) {
    (state.data[idx].steps || []).forEach((s, si) => { s.step = si + 1; });
}
function pgAddStep(idx) {
    if (!Array.isArray(state.data[idx].steps)) state.data[idx].steps = [];
    state.data[idx].steps.push({ step: 0, name: '', action: 'Passive', check: '', range: '', description: '' });
    pgRenumber(idx);
    markUnsaved(); renderEditor();
}
function pgRemoveStep(idx, si) {
    state.data[idx].steps.splice(si, 1);
    pgRenumber(idx);
    markUnsaved(); renderEditor();
}
function pgMoveStep(idx, si, dir) {
    const arr = state.data[idx].steps;
    const to = si + dir;
    if (!arr || to < 0 || to >= arr.length) return;
    [arr[si], arr[to]] = [arr[to], arr[si]];
    pgRenumber(idx);
    markUnsaved(); renderEditor();
}

// ── RENDER: STEP ──────────────────────────────────────────────────────────────
function renderProgressionStep(idx, s, si) {
    return `
        <div class="extra-feature-row">
            <div class="field-grid">
                <div class="field-wrap" style="max-width:52px">
                    <label class="field-label">Step</label>
                    <input class="field-input" type="text" value="${escAttr(s.step ?? si + 1)}" disabled>
                </div>
                <div class="field-wrap" style="grid-column:span 2">
                    <label class="field-label">Name</label>
                    <input class="field-input" type="text" value="${escAttr(s.name || '')}"
                        onchange="updateField(${idx},'steps.${si}.name',this.value)" oninput="markUnsaved()">
                </div>
                <div class="field-wrap">
                    <label class="field-label">Action</label>
                    <select class="field-input" onchange="updateField(${idx},'steps.${si}.action',this.value);renderEditor()">
                        ${vocabSelectOptions(PG.actions, s.action)}
                    </select>
                </div>
                <div class="field-wrap">
                    <label class="field-label">Check</label>
                    <input class="field-input" type="text" list="pg-check-opts-${idx}" value="${escAttr(s.check || '')}"
                        onchange="updateField(${idx},'steps.${si}.check',this.value)" oninput="markUnsaved()">
                </div>
                <div class="field-wrap">
                    <label class="field-label">Range</label>
                    <input class="field-input" type="text" value="${escAttr(s.range || '')}"
                        onchange="updateField(${idx},'steps.${si}.range',this.value)" oninput="markUnsaved()">
                </div>
            </div>
            <div class="field-wrap" style="margin-top:6px">
                <label class="field-label">Description</label>
                <textarea class="field-input" rows="2"
                    onchange="updateField(${idx},'steps.${si}.description',this.value)"
                    oninput="markUnsaved()">${escHtml(s.description || '')}</textarea>
            </div>
            <div class="extra-feature-actions">
                <button class="btn btn-ghost" onclick="pgMoveStep(${idx},${si},-1)" title="Move up">↑</button>
                <button class="btn btn-ghost" onclick="pgMoveStep(${idx},${si},1)" title="Move down">↓</button>
                <button class="btn btn-ghost btn-danger" onclick="pgRemoveStep(${idx},${si})" title="Remove">✕</button>
            </div>
        </div>`;
}

// ── RENDER: FORM ──────────────────────────────────────────────────────────────
function renderProgressionForm(e, idx) {
    const steps = Array.isArray(e.steps) ? e.steps : [];
    const feat = e.itemFeature || {};
    const checkOpts = pgCheckOptions();
    const inspOpts = pgInspiredOptions();

    return `
        ${qcRenderPanel(progressionQCAnalyze(e), 'progression', e.name || '(unnamed)')}
        <datalist id="pg-check-opts-${idx}">${checkOpts.map(s => `<option value="${escAttr(s)}">`).join('')}</datalist>
        <datalist id="pg-insp-opts-${idx}">${inspOpts.map(s => `<option value="${escAttr(s)}">`).join('')}</datalist>
        <div class="forge-section">
            <div class="section-header">Name</div>
            <div class="section-body">
                <input class="field-input field-input-name" type="text"
                    value="${escAttr(e.name || '')}" onchange="updateField(${idx},'name',this.value)" oninput="markUnsaved()">
            </div>
        </div>
        <div class="forge-section">
            <div class="section-header">Identity</div>
            <div class="section-body">
                <div class="field-grid">
                    <div class="field-wrap">
                        <label class="field-label">Slug</label>
                        <input class="field-input" type="text" value="${escAttr(e.slug || '')}"
                            onchange="updateField(${idx},'slug',this.value)" oninput="markUnsaved()">
                    </div>
                    <div class="field-wrap">
                        <label class="field-label">Type</label>
                        <select class="field-input" onchange="updateField(${idx},'type',this.value);refreshGroups()">
                            ${buildSelect(PG_TYPES, e.type)}
                        </select>
                    </div>
                    <div class="field-wrap">
                        <label class="field-label">Origin</label>
                        <select class="field-input" style="border-left:6px solid ${escAttr(pgOriginColor(e.origin))}"
                            onchange="updateField(${idx},'origin',this.value);renderEditor()">
                            ${buildSelect(PG_ORIGINS, e.origin)}
                        </select>
                    </div>
                    <div class="field-wrap">
                        <label class="field-label">Color</label>
                        <input class="field-input" type="text" value="${escAttr(e.color || '')}"
                            onchange="updateField(${idx},'color',this.value)" oninput="markUnsaved()"
                            style="border-left:6px solid ${escAttr(e.color || 'transparent')}">
                    </div>
                    <div class="field-wrap">
                        <label class="field-label">Points</label>
                        <input class="field-input" type="number" value="${escAttr(e.points ?? '')}"
                            onchange="updateField(${idx},'points',parseInt(this.value,10)||0)" oninput="markUnsaved()">
                    </div>
                    <div class="field-wrap">
                        <label class="field-label">Inspired By</label>
                        <input class="field-input" type="text" list="pg-insp-opts-${idx}" value="${escAttr(e.inspired || '')}"
                            onchange="updateField(${idx},'inspired',this.value)" oninput="markUnsaved()"
                            placeholder="e.g. Warlock (Mage)">
                    </div>
                </div>
            </div>
        </div>
        <div class="forge-section">
            <div class="section-header">Description</div>
            <div class="section-body">
                <textarea class="field-input" rows="5"
                    onchange="updateField(${idx},'desc',this.value)"
                    oninput="markUnsaved()">${escHtml(e.desc || '')}</textarea>
            </div>
        </div>
        <div class="forge-section">
            <div class="section-header">Item Feature</div>
            <div class="section-body">
                <div class="field-grid">
                    <div class="field-wrap" style="grid-column:span 2">
                        <label class="field-label">Name</label>
                        <input class="field-input" type="text" value="${escAttr(feat.name || '')}"
                            onchange="updateField(${idx},'itemFeature.name',this.value)" oninput="markUnsaved()">
                    </div>
                    <div class="field-wrap">
                        <label class="field-label">Action</label>
                        <select class="field-input" onchange="updateField(${idx},'itemFeature.action',this.value);renderEditor()">
                            ${vocabSelectOptions(PG.actions, feat.action)}
                        </select>
                    </div>
                </div>
                <div class="field-wrap" style="margin-top:8px">
                    <label class="field-label">Effect</label>
                    <textarea class="field-input" rows="3"
                        onchange="updateField(${idx},'itemFeature.desc',this.value)"
                        oninput="markUnsaved()">${escHtml(feat.desc || '')}</textarea>
                </div>
            </div>
        </div>
        <div class="section-header-split" style="margin:10px 4px 4px;">
            <span>Steps <span style="opacity:0.4;font-size:9px;">[${steps.length}]</span></span>
            <button class="btn-section-add" onclick="pgAddStep(${idx})">+ Add Step</button>
        </div>
        ${steps.map((s, si) => renderProgressionStep(idx, s, si)).join('')
            || '<div class="extra-features-empty">No steps yet</div>'}`;
}

// ── ENTRY ROW ─────────────────────────────────────────────────────────────────
function progressionEntryRow(entry) {
    return {
        title: entry.name || '(unnamed)',
        sub: entry.itemFeature?.name || '',
        badges: [
            entry.type ? { label: entry.type, color: '#405878' } : null,
            entry.origin ? { label: entry.origin, color: pgOriginColor(entry.origin) } : null,
            { label: `${(entry.steps || []).length} steps`, color: '#555' },
        ].filter(Boolean),
    };
}

// ── TABLE ─────────────────────────────────────────────────────────────────────
const PG_COLS = [
    { label: '#',        key: null,       style: 'width:28px' },
    { label: 'Name',     key: 'name' },
    { label: 'Type',     key: 'type',     style: 'width:90px' },
    { label: 'Origin',   key: 'origin',   style: 'width:110px' },
    { label: 'Feature',  key: null },
    { label: 'Points',   key: 'points',   style: 'width:70px' },
    { label: 'Steps',    key: null,       style: 'width:60px' },
    { label: '',         key: null,       style: 'width:56px' },
];

function renderProgressionTable() {
    const sorted = tmSortedRows('progression', state.filteredData, ['points']);

    const rows = sorted.map((e, rowNum) => {
        const idx = state.data.indexOf(e);
        return `
        <tr data-idx="${idx}">
            <td class="gt-row-num">${rowNum + 1}</td>
            <td><input class="gt-input gt-input-name" type="text" value="${escAttr(e.name || '')}"
                onchange="updateField(${idx},'name',this.value)" oninput="markUnsaved()"></td>
            <td><select class="gt-input" onchange="updateField(${idx},'type',this.value);refreshGroups()">
                ${buildSelect(PG_TYPES, e.type)}</select></td>
            <td><select class="gt-input" style="border-left:5px solid ${escAttr(pgOriginColor(e.origin))}"
                onchange="updateField(${idx},'origin',this.value)">
                ${buildSelect(PG_ORIGINS, e.origin)}</select></td>
            <td><input class="gt-input" type="text" value="${escAttr(e.itemFeature?.name || '')}"
                onchange="updateField(${idx},'itemFeature.name',this.value)" oninput="markUnsaved()" style="min-width:160px"></td>
            <td><input class="gt-input" type="number" value="${escAttr(e.points ?? '')}"
                onchange="updateField(${idx},'points',parseInt(this.value,10)||0)" oninput="markUnsaved()" style="width:56px"></td>
            <td class="gt-row-num">${(e.steps || []).length}</td>
            <td><button class="btn btn-ghost" onclick="duplicateEntry(${idx})" title="Duplicate">⧉</button></td>
        </tr>`;
    }).join('');

    return `
        <table class="gear-table">
            <thead><tr>${PG_COLS.map(c => `<th style="${c.style || ''}">${c.label}</th>`).join('')}</tr></thead>
            <tbody>${rows}</tbody>
        </table>`;
}

// ── QC ────────────────────────────────────────────────────────────────────────
function progressionQCFields(entry) {
    const fields = [
        { label: 'Description', path: 'desc', get: e => e.desc, required: true },
        { label: 'Item Feature', path: 'itemFeature.desc', get: e => e.itemFeature?.desc, required: true },
    ];
    (entry.steps || []).forEach((s, si) => {
        fields.push({ label: `Step ${si + 1}`, path: `steps.${si}.description`, get: e => e.steps?.[si]?.description, required: true });
    });
    return fields;
}

// Structural checks the prose analyzer cannot see. The point budget and the
// step count drifting apart is the one that actually breaks the codex page.
function progressionQCStructural(entry) {
    const label = entry.name || '(unnamed)';
    const ignored = qcGetIgnored('progression');
    const issues = [];
    const push = (fieldLabel, code, title, detail) => {
        const key = `${label}::${fieldLabel}::${code}`;
        if (!ignored.has(key)) issues.push({ key, fieldLabel, code, label: title, detail });
    };

    const steps = entry.steps || [];

    if (!entry.name) push('Name', 'empty_required', 'Name is empty', 'Every progression item needs a name.');
    if (!entry.slug) push('Slug', 'empty_required', 'Slug is empty', 'The codex uses the slug for anchors and links.');
    else if (entry.name && entry.slug !== pgSlugify(entry.name))
        push('Slug', 'slug_mismatch', 'Slug does not match name',
            `Expected "${pgSlugify(entry.name)}" for "${entry.name}".`);
    if (!entry.type)   push('Type', 'empty_required', 'Type is empty', 'Weapon, Armor, or Gear.');
    if (!entry.origin) push('Origin', 'empty_required', 'Origin is empty', 'The origin drives the accent color on the codex row.');
    if (!entry.color)  push('Color', 'empty_required', 'Color is empty', 'The row accent falls back to grey without it.');

    if (!entry.itemFeature?.name)
        push('Item Feature', 'no_feature_name', 'Item feature has no name', 'The binding feature is printed above the step track.');

    if (!steps.length) {
        push('Steps', 'empty_list', 'No steps', 'A progression item with no track has nothing to spend points on.');
    } else {
        if (steps.length !== PG_DEFAULT_STEPS)
            push('Steps', 'step_count', `Track has ${steps.length} steps, not ${PG_DEFAULT_STEPS}`,
                `Every other progression item runs a ${PG_DEFAULT_STEPS}-step track.`);
        if (entry.points != null && entry.points !== steps.length)
            push('Points', 'points_mismatch', 'Point budget does not match step count',
                `Points is ${entry.points} but the track has ${steps.length} steps.`);
        steps.forEach((s, si) => {
            if (!s.name) push(`Step ${si + 1}`, 'no_name', `Step ${si + 1} has no name`, 'Unnamed steps render as blank rows.');
            if (!s.action) push(`Step ${si + 1}`, 'no_action', `Step ${si + 1} has no action`, 'Set Passive if the step is always on.');
            if (s.step !== si + 1) push(`Step ${si + 1}`, 'bad_number', `Step number is ${s.step}, expected ${si + 1}`, 'Reorder or re-add the step to renumber it.');
        });
    }

    return issues;
}

function progressionQCAnalyze(entry) {
    return [
        ...progressionQCStructural(entry),
        ...qcAnalyzeProse(entry, 'progression', entry.name || '(unnamed)', progressionQCFields(entry)),
    ];
}

// ── REGISTER: PROGRESSION ─────────────────────────────────────────────────────
registerEditor('progression', {
    // the slug follows the name, so a copy needs its own
    onDuplicate: (copy) => { copy.slug = pgSlugify(copy.name); },
    groupKey:   () => 'type',
    entryTitle: (entry) => entry.name || '(unnamed)',
    entryRow:   progressionEntryRow,
    newEntry: (group) => ({
        name: '', slug: '', type: PG_TYPES.includes(group) ? group : 'Weapon',
        origin: 'Pure', color: '#808080', desc: '',
        itemFeature: { name: '', action: 'Special', desc: '' },
        points: PG_DEFAULT_POINTS,
        steps: Array.from({ length: PG_DEFAULT_STEPS }, (_, i) => ({
            step: i + 1, name: '', action: 'Passive', check: '', range: '', description: '',
        })),
    }),
    render:  (entry, idx) => renderProgressionForm(entry, idx),
    qcCount: (data) => data.reduce((n, e) => n + progressionQCAnalyze(e).length, 0),
    onLoad() {
        tmRegister('progression', renderProgressionTable);
        tmOnLoad('progression');
    },
});
