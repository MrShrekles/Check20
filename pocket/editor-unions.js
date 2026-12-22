// ── UNION EDITOR (unions.json) ────────────────────────────────────────────────
// Unions are flat identity records with four parallel name/desc lists hanging
// off them (leaders, goods, infoAccess, factions). All four go through the same
// pair-list widget rather than four near-identical blocks.

// ── DUPLICATE ─────────────────────────────────────────────────────────────────
// ── DOMAIN VALUES ─────────────────────────────────────────────────────────────
// The pair lists all share {name, desc}; only the heading and the empty-state
// copy differ, so they're driven from one table.
const UN_PAIR_LISTS = [
    { key: 'leaders',    label: 'Leaders',     empty: 'No leaders yet' },
    { key: 'goods',      label: 'Goods',       empty: 'No goods yet', labelField: 'goodsLabel' },
    { key: 'infoAccess', label: 'Info Access', empty: 'No info access entries yet' },
    { key: 'factions',   label: 'Factions',    empty: 'No factions yet (sub-groups within this union)' },
];

function unSlugify(name) {
    return String(name || '').toLowerCase().trim()
        .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function unOppositionOptions() {
    return [...new Set(state.data.map(e => e.name).filter(Boolean))].sort();
}

// ── PAIR LIST MUTATIONS ───────────────────────────────────────────────────────
function unAddPair(idx, key) {
    if (!Array.isArray(state.data[idx][key])) state.data[idx][key] = [];
    state.data[idx][key].push({ name: '', desc: '' });
    markUnsaved(); renderEditor();
}
function unRemovePair(idx, key, pi) {
    state.data[idx][key].splice(pi, 1);
    markUnsaved(); renderEditor();
}
function unMovePair(idx, key, pi, dir) {
    const arr = state.data[idx][key];
    const to = pi + dir;
    if (!arr || to < 0 || to >= arr.length) return;
    [arr[pi], arr[to]] = [arr[to], arr[pi]];
    markUnsaved(); renderEditor();
}

// ── SIMPLE STRING LIST (names) ────────────────────────────────────────────────
function unAddName(idx) {
    if (!Array.isArray(state.data[idx].names)) state.data[idx].names = [];
    state.data[idx].names.push('');
    markUnsaved(); renderEditor();
}
function unRemoveName(idx, ni) {
    state.data[idx].names.splice(ni, 1);
    markUnsaved(); renderEditor();
}

// ── RENDER: PAIR LIST ─────────────────────────────────────────────────────────
function renderUnionPairList(e, idx, spec) {
    const arr = Array.isArray(e[spec.key]) ? e[spec.key] : [];
    const rows = arr.map((p, pi) => `
        <div class="extra-feature-row">
            <div class="field-grid">
                <div class="field-wrap">
                    <label class="field-label">Name</label>
                    <input class="field-input" type="text" value="${escAttr(p.name || '')}"
                        onchange="updateField(${idx},'${spec.key}.${pi}.name',this.value)" oninput="markUnsaved()">
                </div>
                <div class="field-wrap" style="grid-column:span 2">
                    <label class="field-label">Description</label>
                    <input class="field-input" type="text" value="${escAttr(p.desc || '')}"
                        onchange="updateField(${idx},'${spec.key}.${pi}.desc',this.value)" oninput="markUnsaved()">
                </div>
            </div>
            <div class="extra-feature-actions">
                <button class="btn btn-ghost" onclick="unMovePair(${idx},'${spec.key}',${pi},-1)" title="Move up">↑</button>
                <button class="btn btn-ghost" onclick="unMovePair(${idx},'${spec.key}',${pi},1)" title="Move down">↓</button>
                <button class="btn btn-ghost btn-danger" onclick="unRemovePair(${idx},'${spec.key}',${pi})" title="Remove">✕</button>
            </div>
        </div>`).join('');

    // Goods carry a per-union heading ("Craft Goods", "Illicit Goods and
    // Secrets") that the codex prints above the list, so it is edited inline
    // with the list it names rather than buried in the identity block.
    const labelField = spec.labelField ? `
        <div class="field-wrap" style="margin:0 4px 6px;">
            <label class="field-label">List Heading</label>
            <input class="field-input" type="text" value="${escAttr(e[spec.labelField] || '')}"
                onchange="updateField(${idx},'${spec.labelField}',this.value)" oninput="markUnsaved()">
        </div>` : '';

    return `
        <div class="section-header-split" style="margin:10px 4px 4px;">
            <span>${spec.label} <span style="opacity:0.4;font-size:9px;">[${arr.length}]</span></span>
            <button class="btn-section-add" onclick="unAddPair(${idx},'${spec.key}')">+ Add</button>
        </div>
        ${labelField}
        ${rows || `<div class="extra-features-empty">${spec.empty}</div>`}`;
}

// ── RENDER: FORM ──────────────────────────────────────────────────────────────
function renderUnionForm(e, idx) {
    const oppOpts = unOppositionOptions();
    const names = Array.isArray(e.names) ? e.names : [];

    const nameRows = names.map((n, ni) => `
        <div class="extra-feature-row">
            <input class="field-input" type="text" value="${escAttr(n)}"
                onchange="updateField(${idx},'names.${ni}',this.value)" oninput="markUnsaved()">
            <div class="extra-feature-actions">
                <button class="btn btn-ghost btn-danger" onclick="unRemoveName(${idx},${ni})" title="Remove">✕</button>
            </div>
        </div>`).join('');

    return `
        ${qcRenderPanel(unionQCAnalyze(e, state.data), 'union', e.name || '(unnamed)')}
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
                <datalist id="un-opp-opts-${idx}">${oppOpts.map(s => `<option value="${escAttr(s)}">`).join('')}</datalist>
                <div class="field-grid">
                    <div class="field-wrap">
                        <label class="field-label">Slug</label>
                        <input class="field-input" type="text" value="${escAttr(e.slug || '')}"
                            onchange="updateField(${idx},'slug',this.value)" oninput="markUnsaved()">
                    </div>
                    <div class="field-wrap">
                        <label class="field-label">Color</label>
                        <input class="field-input" type="text" value="${escAttr(e.color || '')}"
                            onchange="updateField(${idx},'color',this.value)" oninput="markUnsaved()"
                            style="border-left:6px solid ${escAttr(e.color || 'transparent')}">
                    </div>
                    <div class="field-wrap">
                        <label class="field-label">Opposition</label>
                        <input class="field-input" type="text" list="un-opp-opts-${idx}"
                            value="${escAttr(e.opposition || '')}"
                            onchange="updateField(${idx},'opposition',this.value)" oninput="markUnsaved()">
                    </div>
                </div>
                <div class="field-wrap" style="margin-top:8px">
                    <label class="field-label">Tagline</label>
                    <input class="field-input" type="text" value="${escAttr(e.tagline || '')}"
                        onchange="updateField(${idx},'tagline',this.value)" oninput="markUnsaved()">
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
            <div class="section-header">Location</div>
            <div class="section-body">
                <textarea class="field-input" rows="3"
                    onchange="updateField(${idx},'location',this.value)"
                    oninput="markUnsaved()">${escHtml(e.location || '')}</textarea>
            </div>
        </div>
        <div class="section-header-split" style="margin:10px 4px 4px;">
            <span>Example Names <span style="opacity:0.4;font-size:9px;">[${names.length}]</span></span>
            <button class="btn-section-add" onclick="unAddName(${idx})">+ Add</button>
        </div>
        ${nameRows || '<div class="extra-features-empty">No example names yet</div>'}
        ${UN_PAIR_LISTS.map(spec => renderUnionPairList(e, idx, spec)).join('')}`;
}

// ── ENTRY ROW ─────────────────────────────────────────────────────────────────
function unionEntryRow(entry) {
    return {
        title: entry.name || '(unnamed)',
        sub: entry.tagline || '',
        badges: [
            entry.opposition ? { label: `vs ${entry.opposition}`, color: '#803030' } : null,
            entry.color ? { label: entry.color, color: entry.color } : null,
        ].filter(Boolean),
    };
}

// ── TABLE ─────────────────────────────────────────────────────────────────────
const UN_COLS = [
    { label: '#',           key: null,         style: 'width:28px' },
    { label: 'Name',        key: 'name' },
    { label: 'Tagline',     key: 'tagline' },
    { label: 'Opposition',  key: 'opposition', style: 'width:120px' },
    { label: 'Goods Label', key: 'goodsLabel', style: 'width:150px' },
    { label: 'Ldr/Gds/Inf', key: null,         style: 'width:90px' },
    { label: '',            key: null,         style: 'width:56px' },
];

function renderUnionTable() {
    const sorted = tmSortedRows('union', state.filteredData, []);
    const oppOpts = unOppositionOptions();

    const rows = sorted.map((e, rowNum) => {
        const idx = state.data.indexOf(e);
        return `
        <tr data-idx="${idx}">
            <td class="gt-row-num">${rowNum + 1}</td>
            <td><input class="gt-input gt-input-name" type="text" value="${escAttr(e.name || '')}"
                onchange="updateField(${idx},'name',this.value)" oninput="markUnsaved()"></td>
            <td><input class="gt-input" type="text" value="${escAttr(e.tagline || '')}"
                onchange="updateField(${idx},'tagline',this.value)" oninput="markUnsaved()" style="min-width:220px"></td>
            <td><input class="gt-input" type="text" list="un-opp-opts" value="${escAttr(e.opposition || '')}"
                onchange="updateField(${idx},'opposition',this.value)" oninput="markUnsaved()" style="min-width:110px"></td>
            <td><input class="gt-input" type="text" value="${escAttr(e.goodsLabel || '')}"
                onchange="updateField(${idx},'goodsLabel',this.value)" oninput="markUnsaved()" style="min-width:140px"></td>
            <td class="gt-row-num">${(e.leaders || []).length}/${(e.goods || []).length}/${(e.infoAccess || []).length}</td>
            <td><button class="btn btn-ghost" onclick="duplicateEntry(${idx})" title="Duplicate">⧉</button></td>
        </tr>`;
    }).join('');

    return `
        <datalist id="un-opp-opts">${oppOpts.map(s => `<option value="${escAttr(s)}">`).join('')}</datalist>
        <table class="gear-table">
            <thead><tr>${UN_COLS.map(c => `<th style="${c.style || ''}">${c.label}</th>`).join('')}</tr></thead>
            <tbody>${rows}</tbody>
        </table>`;
}

// ── QC ────────────────────────────────────────────────────────────────────────
function unionQCFields() {
    return [
        { label: 'Tagline',     path: 'tagline', get: e => e.tagline,  required: true },
        { label: 'Description', path: 'desc', get: e => e.desc,     required: true },
        { label: 'Location',    path: 'location', get: e => e.location, required: true },
    ];
}

// Prose checks come from the shared analyzer; these are the structural ones.
// A union with no goods or no leaders is a half-written entry that the codex
// renders as an empty column, which is easy to miss on the page itself.
function unionQCStructural(entry, data) {
    const label = entry.name || '(unnamed)';
    const ignored = qcGetIgnored('union');
    const issues = [];
    const push = (fieldLabel, code, title, detail) => {
        const key = `${label}::${fieldLabel}::${code}`;
        if (!ignored.has(key)) issues.push({ key, fieldLabel, code, label: title, detail });
    };

    if (!entry.name) push('Name', 'empty_required', 'Name is empty', 'Every union needs a name.');
    if (!entry.slug) push('Slug', 'empty_required', 'Slug is empty', 'The codex uses the slug for anchors and links.');
    else if (entry.name && entry.slug !== unSlugify(entry.name))
        push('Slug', 'slug_mismatch', 'Slug does not match name',
            `Expected "${unSlugify(entry.name)}" for "${entry.name}".`);
    if (!entry.color) push('Color', 'empty_required', 'Color is empty', 'The row accent falls back to grey without it.');

    // Opposition names another union, not free text - a typo silently breaks
    // the opposed-union link on the codex page.
    if (entry.opposition && !(data || []).some(o => o.name === entry.opposition))
        push('Opposition', 'unknown_opposition', 'Opposition is not a union name',
            `"${entry.opposition}" does not match any union in this file.`);

    if (!(entry.names || []).length)   push('Example Names', 'empty_list', 'No example names', 'Narrators roll on this list to name a local chapter.');
    if (!(entry.leaders || []).length) push('Leaders', 'empty_list', 'No leaders', 'The codex renders an empty leaders column.');
    if (!(entry.goods || []).length)   push('Goods', 'empty_list', 'No goods', 'The codex renders an empty goods column.');
    else if (!entry.goodsLabel)        push('Goods', 'no_heading', 'Goods have no list heading', 'Set the heading the codex prints above the goods list.');
    if (!(entry.infoAccess || []).length) push('Info Access', 'empty_list', 'No info access entries', 'The codex renders an empty info column.');

    (entry.leaders || []).forEach((p, pi) => {
        if (!p.name) push('Leaders', `blank_name_${pi}`, `Leader ${pi + 1} has no name`, 'Blank rows render as empty bullets.');
    });
    (entry.goods || []).forEach((p, pi) => {
        if (!p.name) push('Goods', `blank_name_${pi}`, `Good ${pi + 1} has no name`, 'Blank rows render as empty bullets.');
    });
    (entry.infoAccess || []).forEach((p, pi) => {
        if (!p.name) push('Info Access', `blank_name_${pi}`, `Info access ${pi + 1} has no name`, 'Blank rows render as empty bullets.');
    });

    return issues;
}

function unionQCAnalyze(entry, data) {
    return [
        ...unionQCStructural(entry, data || state.data),
        ...qcAnalyzeProse(entry, 'union', entry.name || '(unnamed)', unionQCFields()),
    ];
}

// ── REGISTER: UNION ───────────────────────────────────────────────────────────
registerEditor('union', {
    groupKey:   () => '_group',
    entryTitle: (entry) => entry.name || '(unnamed)',
    entryRow:   unionEntryRow,
    newEntry: () => ({
        name: '', slug: '', color: '#808080', tagline: '', desc: '',
        opposition: '', location: '',
        names: [], leaders: [], goodsLabel: '', goods: [], infoAccess: [], factions: [],
    }),
    render:  (entry, idx) => renderUnionForm(entry, idx),
    qcCount: (data) => data.reduce((n, e) => n + unionQCAnalyze(e, data).length, 0),
    onLoad() {
        tmRegister('union', renderUnionTable);
        tmOnLoad('union');
    },
});
