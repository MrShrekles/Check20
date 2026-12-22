// ── SHEET ENGINE ──────────────────────────────────────────────────────────────
// Draws any entry from a schema (config/schemas/<type>.json, format in
// config/schemas/README.md): the name as a heading, prose as plain text, and every
// field with a fixed set of answers as a chip that opens the picker.
//
// It is an ordinary Forge editor: registerSheetEditor() builds the same object an
// editor-*.js file would register, so the shell's autosave, undo, merge-saves,
// backups and QC all work unchanged. All edits go through updateField() /
// markUnsaved(). The classic editor stays available behind a Sheet/Classic switch.
(function (global) {
    'use strict';

    const SHEET_EDITORS = {};          // type -> sheet editor object
    const CLASSIC_EDITORS = {};        // type -> the editor-*.js object it replaced
    const SCHEMAS = {};                // type -> schema
    global.SHEET_HOOKS = global.SHEET_HOOKS || {};
    global.SHEET_EDITORS = SHEET_EDITORS;
    global.CLASSIC_EDITORS = CLASSIC_EDITORS;
    global.SHEET_SCHEMAS = SCHEMAS;

    const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const fine = () => global.matchMedia('(pointer: fine)').matches;
    const clone = v => JSON.parse(JSON.stringify(v));
    const human = k => String(k).replace(/^_+/, '').replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
    const get = (obj, path) => String(path).split('.').reduce((c, k) => (c !== null && c !== undefined && typeof c === 'object') ? c[k] : undefined, obj);
    const isEmpty = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
    const hooksFor = () => global.SHEET_HOOKS[state.sheetHooks] || {};

    // Per-render registry: widgets carry data-fid, events look the field up here.
    let FIELDS = new Map();
    let fidCounter = 0;
    const revealed = new Set();        // optional fields the user chose to add (by path)
    const collapsed = new Map();       // path -> bool, remembered while the entry is open
    let lastEntryKey = null;

    // ── MODE (sheet | classic) ────────────────────────────────────────────────
    function sheetMode(type) {
        const s = global.loadForgeSettings ? loadForgeSettings() : {};
        return (s.sheetMode && s.sheetMode[type]) || 'sheet';
    }
    function setSheetMode(type, mode) {
        const s = loadForgeSettings();
        s.sheetMode = { ...(s.sheetMode || {}), [type]: mode };
        saveForgeSettings(s);
        applyEditorMode(type);
        if (typeof renderEditor === 'function') renderEditor();
        if (typeof renderEntryList === 'function') renderEntryList();
    }
    function applyEditorMode(type) {
        if (!SHEET_EDITORS[type]) return;
        EDITORS[type] = sheetMode(type) === 'sheet' ? SHEET_EDITORS[type] : CLASSIC_EDITORS[type];
    }

    const useSheetAlways = schema => !schema.files;

    // ── REGISTRATION ──────────────────────────────────────────────────────────
    function registerSheetEditor(type, schema) {
        const classic = CLASSIC_EDITORS[type] || (CLASSIC_EDITORS[type] = EDITORS[type] && !EDITORS[type].sheet ? EDITORS[type] : null);
        SCHEMAS[type] = schema;
        const titleKey = schema.title || 'name';
        const nameOf = e => String(e[titleKey] ?? e.name ?? '');
        const rowMeta = (schema.row && schema.row.meta) || [];
        // schema.files limits the sheet to some files of this type (e.g. monsterbook.json but not
        // monsterbase.json, which the classic editor draws differently); other files use classic.
        const useSheet = () => !schema.files || schema.files.includes(state.currentFile);
        const mineRow = entry => ({
            name: nameOf(entry) || '(unnamed)',
            meta: rowMeta.map(k => entry[k]).filter(v => v !== undefined && v !== null && v !== '').join(' · '),
            badges: [],
        });
        const via = (mine, theirs) => (...args) => (useSheet() || !classic ? mine : (theirs || mine))(...args);
        const editor = Object.assign({}, classic || {}, {
            sheet: true,
            schema,
            sheetActive: useSheet,
            entryTitle: via(e => nameOf(e) || '(unnamed)', classic?.entryTitle),
            entryRow: via((schema.row || !classic?.entryRow) ? mineRow : classic.entryRow, classic?.entryRow),
            newEntry: group => (classic?.newEntry ? classic.newEntry(group) : { ...clone(schema.newEntry || { [titleKey]: '' }), ...(group ? { _group: group } : {}) }),
            groupKey: classic?.groupKey || (() => '_group'),
            headerActions: classic?.headerActions && !useSheetAlways(schema) ? (...a) => (useSheet() ? '' : classic.headerActions(...a)) : undefined,
            render: classic?.render && schema.files ? (...a) => classic.render(...a) : undefined,
            afterRender: (entry, idx) => (useSheet() ? bindAfterRender(entry, idx) : classic?.afterRender?.(entry, idx)),
            renderShell: (entry, idx) => renderShell(type, schema, entry, idx),
        });
        SHEET_EDITORS[type] = editor;
        applyEditorMode(type);
    }

    // ── SCHEMA LOADING ────────────────────────────────────────────────────────
    async function loadHooks(name, css) {
        if (!name || global.SHEET_HOOKS[name]) return;
        await new Promise(resolve => {
            const s = document.createElement('script');
            s.src = `sheet/hooks/${encodeURIComponent(name)}.js`;
            s.onload = s.onerror = resolve;
            document.head.appendChild(s);
        });
        const l = document.createElement('link');   // optional per-type styles for custom widgets
        l.rel = 'stylesheet'; l.href = `sheet/hooks/${encodeURIComponent(name)}.css`;
        if (css) document.head.appendChild(l);
    }
    async function loadSheetSchemas() {
        let names = [];
        try { names = await (await fetch('config/schemas/index.json')).json(); } catch (e) { return; }
        await Promise.all(names.map(async n => {
            try {
                const schema = await (await fetch('config/schemas/' + encodeURIComponent(n))).json();
                if (!schema || schema.$format !== 'forge-sheet/1' || !schema.type) return;
                if (schema.view === 'lines') { if (global.registerLinesEditor) global.registerLinesEditor(schema.type, schema); return; }   // sheet/lines-view.js
                await loadHooks(schema.hooks, schema.css);
                registerSheetEditor(schema.type, schema);
            } catch (e) { console.warn('[sheet] schema failed:', n, e); }
        }));
    }

    // ── OPTION CONTEXT ────────────────────────────────────────────────────────
    const remoteCache = new Map();
    function sourceCtx(field, path) {
        const V = global.FORGE_VOCAB;
        const S = global.FORGE_SOURCES;
        const vocabLists = {
            checks: () => V.checks(), checkCategories: () => V.checkCategories(), actions: () => V.actions(),
            ranges: () => V.ranges(), sizes: () => V.sizes(), properties: () => V.properties(), damageTypes: () => V.damageTypes(),
            rarities: () => V.rarities(), conditions: () => V.conditions().map(c => c.name),
            origins: () => (global.ORIGINS_ALL || []).map(o => (global.originLabel ? originLabel(o) : o)).sort(),
        };
        return {
            vocab: n => (vocabLists[n] ? vocabLists[n]() : []),
            extra: k => V.extra(k),
            glossary: type => (V.glossaryTerms ? V.glossaryTerms(type) : []),
            local: (statsPath, split) => S.tally(state.data, statsPath, split),
            remote: async (file, p, split) => {
                const key = file + '|' + p + '|' + split;
                if (!remoteCache.has(key)) {
                    remoteCache.set(key, fetch('/api/file/' + encodeURIComponent(file)).then(r => r.json())
                        .then(j => S.tally(Array.isArray(j.data) ? j.data : [], p, split)).catch(() => []));
                }
                return remoteCache.get(key);
            },
            statsPath: S.toStatsPath(path),
            caseMode: field.case || 'asis',
        };
    }
    const optionSources = field => field.options;
    async function optionSections(field, path) {
        return FORGE_SOURCES.resolveSources(optionSources(field), sourceCtx(field, path), field);
    }
    const flatOptions = sections => sections.flatMap(s => s.values.map(v => v.value));

    // ── RENDERING ─────────────────────────────────────────────────────────────
    function register(field, path) { const id = ++fidCounter; FIELDS.set(id, { field, path }); return id; }

    function labelOf(field) { return field.label || human(field.key); }

    function matchesShowIf(field, container) {
        if (!field.showIf) return true;
        return Object.entries(field.showIf).every(([k, want]) => {
            const have = container ? container[k] : undefined;
            return Array.isArray(want) ? want.includes(have) : have === want;
        });
    }

    function chipHtml(field, path, value, extra = '') {
        const id = register(field, path);
        const has = !isEmpty(value);
        const unknown = has && field._known && !field._known.includes(String(value)) ? ' odd' : '';
        return `<button type="button" class="sh-chip${has ? '' : ' empty'}${unknown}" data-w="pick" data-act="pick" data-fid="${id}" data-path="${esc(path)}"`
            + ` aria-label="${esc(labelOf(field))}: ${esc(has ? value : 'empty')}" title="${esc(labelOf(field))}"${has ? ` data-v="${esc(value)}"` : ''}${extra}>${has ? esc(value) : '+ ' + esc(labelOf(field).toLowerCase())}</button>`;
    }

    function multiHtml(field, path, value) {
        const id = register(field, path);
        const csv = (field.store || 'csv') === 'csv';
        const items = csv ? String(value ?? '').split(/\s*,\s*/).filter(Boolean) : (Array.isArray(value) ? value : []);
        return `<span class="sh-multi" data-w="multi" data-fid="${id}" data-path="${esc(path)}">`
            + items.map((it, i) => `<span class="sh-chip"><span>${esc(it)}</span><button type="button" class="sh-x" data-act="multi-del" data-i="${i}" aria-label="Remove ${esc(it)}">${icon('x', { size: 12 })}</button></span>`).join('')
            + `<button type="button" class="sh-chip add" data-act="pick" aria-label="Add ${esc(labelOf(field))}">${icon('plus', { size: 14 })}${items.length ? '' : esc(labelOf(field).toLowerCase())}</button></span>`;
    }

    function widgetHtml(field, value, path, ctx) {
        const id = register(field, path);
        const p = esc(path);
        switch (field.kind) {
            case 'prose':
                return `<textarea class="sh-prose field-input" data-w="prose" data-fid="${id}" data-path="${p}" rows="1" placeholder="${esc(field.placeholder || '')}">${esc(value ?? '')}</textarea>`;
            case 'number':
                return `<span class="sh-num"><button type="button" class="sh-step" data-act="step" data-d="-1" aria-label="Decrease">${icon('minus', { size: 14 })}</button>`
                    + `<input class="sh-input" type="number" inputmode="decimal" step="any" data-w="number" data-fid="${id}" data-path="${p}" value="${esc(value ?? '')}">`
                    + `<button type="button" class="sh-step" data-act="step" data-d="1" aria-label="Increase">${icon('plus', { size: 14 })}</button></span>`;
            case 'toggle': {
                const str = typeof value === 'string' || field.store === 'yesno';
                const on = str ? String(value).toLowerCase() === 'yes' : !!value;
                return `<button type="button" class="sh-toggle${on ? ' on' : ''}" role="switch" aria-checked="${on}" data-w="toggle" data-act="toggle" data-fid="${id}" data-path="${p}" data-str="${str ? 1 : 0}"><span class="sh-knob"></span></button>`;
            }
            case 'dice':
                return `<input class="sh-input mono" type="text" data-w="dice" data-fid="${id}" data-path="${p}" value="${esc(value ?? '')}" placeholder="${esc(field.placeholder || '1d6')}" autocomplete="off" autocapitalize="off"><div class="sh-warn" data-for="${id}"></div>`;
            case 'pick': return chipHtml(field, path, value);
            case 'multi': return multiHtml(field, path, value);
            case 'suggest':
                if (!fine()) return chipHtml({ ...field, kind: 'pick', open: true }, path, value);
                return `<span class="sh-suggest"><input class="sh-input" type="text" list="dl-${id}" data-w="suggest" data-fid="${id}" data-path="${p}" value="${esc(value ?? '')}" placeholder="${esc(field.placeholder || '')}" autocomplete="off">`
                    + `<datalist id="dl-${id}"></datalist>`
                    + `<button type="button" class="sh-more" data-act="pick" aria-label="Choose ${esc(labelOf(field))}">${icon('chevron-down', { size: 16 })}</button></span>`;
            case 'strings': {
                const arr = Array.isArray(value) ? value : [];
                return `<div class="sh-strings" data-w="strings" data-fid="${id}" data-path="${p}">`
                    + arr.map((s, i) => `<div class="sh-str"><input class="sh-input" type="text" data-w="str" data-i="${i}" data-fid="${id}" data-path="${p}.${i}" value="${esc(s ?? '')}">`
                        + `<button type="button" class="btn btn-ghost btn-icon" data-act="str-del" data-i="${i}" aria-label="Remove">${icon('x')}</button></div>`).join('')
                    + `<button type="button" class="btn btn-ghost" data-act="str-add">${icon('plus')}Add</button></div>`;
            }
            case 'list': return listHtml(field, value, path, ctx);
            case 'group': return groupHtml(field, value, path, ctx);
            case 'custom': {
                const w = (hooksFor().widgets || {})[field.widget];
                return w ? `<div class="sh-custom" data-w="custom" data-fid="${id}" data-path="${p}">${w.render(value, { field, path, entry: ctx.entry, idx: ctx.idx })}</div>`
                    : `<div class="sh-warn">Missing widget “${esc(field.widget)}”</div>`;
            }
            default: // text
                return `<input class="sh-input" type="text" data-w="text" data-fid="${id}" data-path="${p}" value="${esc(value ?? '')}" placeholder="${esc(field.placeholder || '')}" autocomplete="off">`;
        }
    }

    function fieldHtml(field, container, basePath, ctx) {
        const path = basePath ? `${basePath}.${field.key}` : field.key;
        const value = get(container, field.key);
        if (field.kind === 'hidden') return '';
        const full = ['prose', 'list', 'group', 'strings', 'custom'].includes(field.kind) ? ' full' : '';
        const lbl = (field.kind === 'list' || field.kind === 'group') ? '' : `<label class="sh-label">${esc(labelOf(field))}</label>`;
        const help = field.help ? `<div class="sh-help">${esc(field.help)}</div>` : '';
        return `<div class="sh-field${full}" data-field="${esc(field.key)}">${lbl}${widgetHtml(field, value, path, ctx)}${help}</div>`;
    }

    // Renders a container's fields: required first-class, optional-and-empty folded
    // into a "+ add" row, legacy ones under a collapsed section, and any key the
    // schema does not describe under "Other fields" (so a schema gap hides nothing).
    function fieldsHtml(fields, container, basePath, ctx, { other = false, skipKeys = [] } = {}) {
        const shown = [], adders = [], legacy = [];
        for (const f of fields) {
            if (skipKeys.includes(f.key) || f.kind === 'hidden') continue;
            if (!matchesShowIf(f, container)) continue;
            const path = basePath ? `${basePath}.${f.key}` : f.key;
            const empty = isEmpty(get(container, f.key));
            if (f.legacy) { if (!empty) legacy.push(f); continue; }
            if (f.optional && empty && !revealed.has(path)) { adders.push(f); continue; }
            shown.push(f);
        }
        let html = `<div class="sh-fields">${shown.map(f => fieldHtml(f, container, basePath, ctx)).join('')}</div>`;
        if (adders.length) {
            html += `<div class="sh-adders">` + adders.map(f => {
                const path = basePath ? `${basePath}.${f.key}` : f.key;
                return `<button type="button" class="sh-chip add" data-act="reveal" data-path="${esc(path)}">${icon('plus', { size: 14 })}${esc(labelOf(f).toLowerCase())}</button>`;
            }).join('') + `</div>`;
        }
        if (legacy.length) {
            html += `<details class="sh-legacy"><summary>Legacy fields</summary><div class="sh-fields">${legacy.map(f => fieldHtml(f, container, basePath, ctx)).join('')}</div></details>`;
        }
        if (other) {
            const covered = new Set([...fields.map(f => f.key), ...skipKeys, '_group', '_subgroup']);
            const extra = Object.keys(container).filter(k => !covered.has(k));
            if (extra.length) html += `<details class="sh-other"><summary>Other fields</summary><div class="sh-fields">${extra.map(k => otherHtml(k, container[k], basePath ? `${basePath}.${k}` : k, ctx)).join('')}</div></details>`;
        }
        return html;
    }

    function otherHtml(key, value, path, ctx) {
        let field;
        if (typeof value === 'boolean') field = { key, kind: 'toggle' };
        else if (typeof value === 'number') field = { key, kind: 'number' };
        else if (typeof value === 'string') field = { key, kind: value.length > 80 || value.includes('\n') ? 'prose' : 'text' };
        else if (Array.isArray(value) && value.every(v => typeof v === 'string')) field = { key, kind: 'strings' };
        else return `<div class="sh-field full"><label class="sh-label">${esc(human(key))}</label><pre class="sh-json">${esc(JSON.stringify(value, null, 1))}</pre><div class="sh-help">Not described by the schema; edit it with “Edit as JSON”.</div></div>`;
        return `<div class="sh-field${field.kind === 'prose' || field.kind === 'strings' ? ' full' : ''}"><label class="sh-label">${esc(human(key))}</label>${widgetHtml(field, value, path, ctx)}</div>`;
    }

    // ── LISTS AND GROUPS ──────────────────────────────────────────────────────
    function template(tpl, item, fallback) {
        const out = String(tpl || '').replace(/\{([^}]+)\}/g, (_, k) => { const v = get(item, k); return v === undefined || v === null ? '' : String(v); })
            .replace(/\s*[·|]\s*(?=$|[·|])/g, '').replace(/^\s*[·|]\s*/, '').replace(/\s{2,}/g, ' ').trim();
        return out || fallback;
    }

    function listHtml(field, arr, path, ctx) {
        const id = register(field, path);
        const items = Array.isArray(arr) ? arr : [];
        const chipKeys = field.itemChips || [];
        const body = items.map((item, i) => {
            const ip = `${path}.${i}`;
            const isCollapsed = collapsed.has(ip) ? collapsed.get(ip) : !!field.collapsed;
            const chips = chipKeys.map(k => (field.item || []).find(f => f.key === k)).filter(Boolean)
                .map(f => chipFieldHtml(f, item, ip, ctx)).join('');
            const skip = chipKeys;
            return `<div class="sh-item${isCollapsed ? ' collapsed' : ''}" data-block data-path="${esc(ip)}" data-i="${i}" data-fid="${id}">
                <div class="sh-item-head">
                    <button type="button" class="sh-fold" data-act="fold" aria-label="${isCollapsed ? 'Expand' : 'Collapse'}">${icon(isCollapsed ? 'chevron-right' : 'chevron-down', { size: 16 })}</button>
                    <div class="sh-item-title">${esc(template(field.itemTitle, item, `${labelOf(field)} ${i + 1}`))}</div>
                    <button type="button" class="btn btn-ghost btn-icon" data-act="item-menu" aria-label="Item actions">${icon('ellipsis')}</button>
                </div>
                ${chips ? `<div class="sh-chiprow">${chips}</div>` : ''}
                <div class="sh-item-body">${fieldsHtml(field.item || [], item, ip, ctx, { other: true, skipKeys: skip })}</div>
            </div>`;
        }).join('');
        return `<section class="sh-list" data-w="list" data-fid="${id}" data-path="${esc(path)}">
            <div class="sh-list-head"><h3>${esc(labelOf(field))}<span class="sh-count">${items.length}</span></h3></div>
            ${body || `<div class="sh-empty">None yet</div>`}
            <button type="button" class="btn btn-ghost sh-add" data-act="list-add">${icon('plus')}${esc(field.addLabel || 'Add ' + labelOf(field).toLowerCase())}</button>
        </section>`;
    }

    function chipFieldHtml(f, container, basePath, ctx) {
        const path = basePath ? `${basePath}.${f.key}` : f.key;
        const v = get(container, f.key);
        if (f.kind === 'multi') return multiHtml(f, path, v);
        if (f.kind === 'pick' || f.kind === 'suggest') return chipHtml({ ...f, kind: 'pick', open: f.kind === 'suggest' || f.open }, path, v);
        return widgetHtml(f, v, path, ctx);
    }

    function groupHtml(field, obj, path, ctx) {
        const id = register(field, path);
        const value = obj && typeof obj === 'object' ? obj : {};
        const isCollapsed = collapsed.has(path) ? collapsed.get(path) : !!field.collapsed;
        return `<section class="sh-group${isCollapsed ? ' collapsed' : ''}" data-w="group" data-fid="${id}" data-path="${esc(path)}">
            <button type="button" class="sh-group-head" data-act="fold" aria-expanded="${!isCollapsed}">${icon(isCollapsed ? 'chevron-right' : 'chevron-down', { size: 16 })}<h3>${esc(labelOf(field))}</h3></button>
            <div class="sh-group-body">${fieldsHtml(field.fields || [], value, path, ctx, { other: false })}</div>
        </section>`;
    }

    // ── SHELL (header + body) ─────────────────────────────────────────────────
    function renderShell(type, schema, entry, idx) {
        FIELDS = new Map(); fidCounter = 0;
        const key = state.currentFile + '|' + idx;
        if (key !== lastEntryKey) { revealed.clear(); collapsed.clear(); lastEntryKey = key; }
        state.sheetHooks = schema.hooks || type;
        const ctx = { entry, idx, type };
        const titleKey = schema.title || 'name';
        const chipFields = (schema.chips || []).map(k => schema.fields.find(f => f.key === k)).filter(Boolean);
        const total = state.data.length;
        const body = fieldsHtml(schema.fields, entry, '', ctx, { other: true, skipKeys: [titleKey, ...(schema.chips || [])] });
        const issues = lastIssues = qcIssues(type, entry);
        return `<div class="field-editor-header sheet-header">
                <div class="sh-head-row">
                    <input class="entry-title sh-title" type="text" data-w="title" data-path="${esc(titleKey)}" value="${esc(entry[titleKey] ?? '')}" placeholder="Name" autocomplete="off" aria-label="Name">
                    ${issues.length ? `<button type="button" class="sh-issues" data-act="qc-jump" title="Show the next issue">${icon('triangle-alert', { size: 14 })}${issues.length} issue${issues.length > 1 ? 's' : ''}</button>` : ''}
                    <div class="sh-nav">
                        <button type="button" class="btn btn-ghost btn-icon" data-act="nav" data-d="-1" aria-label="Previous entry" title="Previous (↑ outside fields)">${icon('chevron-left')}</button>
                        <span class="sh-pos">${idx + 1}/${total}</span>
                        <button type="button" class="btn btn-ghost btn-icon" data-act="nav" data-d="1" aria-label="Next entry" title="Next">${icon('chevron-right')}</button>
                        <button type="button" class="btn btn-ghost btn-icon" data-act="menu" aria-label="More actions" aria-haspopup="true">${icon('ellipsis')}</button>
                    </div>
                </div>
                ${chipFields.length ? `<div class="sh-chiprow">${chipFields.map(f => chipFieldHtml(f, entry, '', ctx)).join('')}</div>` : ''}
            </div>
            <div class="fields-scroll sh-body" data-sheet="${esc(type)}">${body}${qcPanelHtml(type, entry, issues)}</div>
            <div class="sh-resize" data-side="-1" title="Drag to set the width · double-click to reset"></div>
            <div class="sh-resize" data-side="1" title="Drag to set the width · double-click to reset"></div>`;
    }

    // Issues for the entry being drawn; bindAfterRender marks their fields.
    let lastIssues = [];
    function qcIssues(type, entry) {
        // ALERTS_QC_TYPES is a top-level const in app.js, so it is not on window.
        const q = typeof ALERTS_QC_TYPES !== 'undefined' && ALERTS_QC_TYPES[type];
        try { return q ? q.analyze(entry, state.data) || [] : []; } catch (e) { return []; }
    }

    function qcPanelHtml(type, entry, issues) {
        try {
            if (!(typeof ALERTS_QC_TYPES !== 'undefined' && ALERTS_QC_TYPES[type]) || typeof qcRenderPanel !== 'function') return '';
            // The panel's Ignore buttons save under a default key; types with their own ignore list
            // (class, species) must save there or the ignore is lost on reload.
            return qcRenderPanel(issues, type, entry.name || entry.term || '(unnamed)')
                .split("qcIgnore('" + type + "',").join("sheetQcIgnore('" + type + "',")
                .split("qcIgnoreAllForEntry('" + type + "',").join("sheetQcIgnoreAll('" + type + "',");
        } catch (e) { return ''; }
    }

    // Prose boxes grow to their text. Measure again when the box's width changes or fonts finish
    // loading (a first measurement made too early left long text clipped to one line on phones).
    const growWidth = new WeakMap();
    const growObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
        for (const e of entries) {
            const w = Math.round(e.contentRect.width);
            if (growWidth.get(e.target) !== w) { growWidth.set(e.target, w); autoGrow(e.target); }
        }
    }) : null;
    function watchGrow(el) {
        autoGrow(el);
        if (growObserver) growObserver.observe(el);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (el.isConnected) autoGrow(el); });
        requestAnimationFrame(() => { if (el.isConnected) autoGrow(el); });
    }
    function autoGrow(el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }
    function bindAfterRender() {
        document.querySelectorAll('#fieldEditor textarea.sh-prose').forEach(watchGrow);
        document.querySelectorAll('#fieldEditor [data-w="dice"]').forEach(checkDice);
        // Custom widgets get a bind pass: widget.bind(el, { field, path, entry, idx, rerender })
        document.querySelectorAll('#fieldEditor [data-w="custom"]').forEach(el => {
            const rec = lookup(el);
            const w = rec && (hooksFor().widgets || {})[rec.field.widget];
            if (w && w.bind) w.bind(el, { field: rec.field, path: rec.path, entry: state.data[state.currentIndex], idx: state.currentIndex, rerender, commit });
        });
        markIssues();
    }

    // Quality-check issues mark the field they point at (issue.path). The path is walked
    // up until something on the sheet matches: a list item, a chip, or the "+ add" chip.
    function markIssues() {
        const host = document.getElementById('fieldEditor');
        qcJumpAt = -1;
        for (const issue of lastIssues) {
            const parts = String(issue.path ?? '').split('.').filter(Boolean);
            let target = null;
            for (; parts.length && !target; parts.pop()) {
                const el = host.querySelector(`[data-path="${CSS.escape(parts.join('.'))}"]`);
                if (el) target = el.closest('.sh-field, .sh-item') || el;
            }
            if (!target) continue;
            target.classList.add('sh-flagged');
            const legacy = target.closest('details.sh-legacy, details.sh-other');
            if (legacy) { legacy.open = true; legacy.classList.add('sh-flagged-wrap'); }
            if (!target.matches('.sh-field, .sh-item')) { target.title = `${issue.label}. ${issue.detail || ''}`; continue; }
            const note = document.createElement('div');
            note.className = 'sh-flag-note';
            note.innerHTML = `${icon('triangle-alert', { size: 13 })}<span><b>${esc(issue.label)}</b>${issue.detail ? ' ' + esc(issue.detail) : ''}</span>`;
            const itemBody = target.matches('.sh-item') && target.querySelector('.sh-item-body');
            if (itemBody) itemBody.prepend(note); else target.append(note);
        }
    }

    // After a field is edited (change fires on leaving it): check again and redraw the marks.
    function refreshIssues() {
        const host = document.getElementById('fieldEditor');
        const entry = state.data[state.currentIndex];
        if (!entry || !host.querySelector('.sh-body')) return;
        lastIssues = qcIssues(state.fileType, entry);
        host.querySelectorAll('.sh-flag-note').forEach(n => n.remove());
        host.querySelectorAll('.sh-flagged, .sh-flagged-wrap').forEach(el => el.classList.remove('sh-flagged', 'sh-flagged-wrap'));
        markIssues();
        const btn = host.querySelector('.sh-issues'), n = lastIssues.length;
        if (btn && !n) btn.remove();
        else if (btn) btn.innerHTML = `${icon('triangle-alert', { size: 14 })}${n} issue${n > 1 ? 's' : ''}`;
    }

    // Header "N issues" button: each click scrolls to the next marked field, then the panel.
    let qcJumpAt = -1;
    function qcJump() {
        const host = document.getElementById('fieldEditor');
        const stops = [...host.querySelectorAll('.sh-body .sh-flagged')].filter(el => !el.parentElement.closest('.sh-flagged'));
        const panel = host.querySelector('.forge-section-qc');
        if (panel) stops.push(panel);
        if (!stops.length) return;
        qcJumpAt = (qcJumpAt + 1) % stops.length;
        const el = stops[qcJumpAt];
        if (el === panel) panel.open = true;
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el.classList.remove('sh-flash'); void el.offsetWidth; el.classList.add('sh-flash');
    }

    function rerender(focusPath) {
        const scroller = document.querySelector('#fieldEditor .sh-body');
        const top = scroller ? scroller.scrollTop : 0;
        const active = document.activeElement;
        const refocus = focusPath || (active && active.dataset && active.dataset.path);
        renderEditor();
        const s2 = document.querySelector('#fieldEditor .sh-body');
        if (s2) s2.scrollTop = top;
        if (refocus) {
            const el = document.querySelector(`#fieldEditor [data-path="${CSS.escape(refocus)}"]`);
            if (el && el.focus) el.focus({ preventScroll: true });
        }
    }

    // ── EDITING ───────────────────────────────────────────────────────────────
    function lookup(el) {
        const host = el.closest('[data-fid]');
        const rec = host && FIELDS.get(+host.dataset.fid);
        return rec ? { ...rec, host } : null;
    }

    function commit(path, value, field, { structural = false } = {}) {
        const idx = state.currentIndex;
        if (field && ['pick', 'multi', 'suggest'].includes(field.kind)) {
            const sections = field._sections;
            value = FORGE_NORMALIZE.normalizeValue(value, {
                options: sections ? flatOptions(sections) : [], case: field.case, kind: field.kind, store: field.store, sep: field.sep,
            });
        }
        updateField(idx, path, value);
        if (path === getGroupKey()) refreshGroups();   // e.g. a spell's origin moves it between tabs
        let derived = false;
        if (field && field.derive) {
            const parent = path.includes('.') ? path.slice(0, path.lastIndexOf('.')) : '';
            const container = parent ? get(state.data[idx], parent) : state.data[idx];
            for (const [sib, fnName] of Object.entries(field.derive)) {
                const fn = (hooksFor().derive || {})[fnName];
                if (!fn) continue;
                updateField(idx, parent ? `${parent}.${sib}` : sib, fn(value, container, state.data[idx]));
                derived = true;
            }
        }
        if (structural || derived) rerender(path);
        else refreshTitles(path);
    }

    // Keep item headings and the QC panel in step with what is typed, without a re-render.
    function refreshTitles(path) {
        document.querySelectorAll('#fieldEditor .sh-item').forEach(el => {
            const rec = FIELDS.get(+el.dataset.fid);
            if (!rec) return;
            const item = get(state.data[state.currentIndex], el.dataset.path);
            const t = el.querySelector('.sh-item-title');
            if (t && item) t.textContent = template(rec.field.itemTitle, item, `${labelOf(rec.field)} ${+el.dataset.i + 1}`);
        });
    }

    function checkDice(el) {
        const warn = el.parentElement.querySelector('.sh-warn');
        if (!warn) return;
        const v = el.value.trim();
        const issues = v && typeof qcCheckDiceSyntax === 'function' ? qcCheckDiceSyntax(`[[${v}]]`) : [];
        warn.textContent = issues.map(i => i.label).join('; ');
    }

    async function openFieldPicker(btn) {
        const rec = lookup(btn);
        if (!rec) return;
        const { field, path } = rec;
        const entry = state.data[state.currentIndex];
        const sections = await optionSections(field, path);
        field._sections = sections;
        const multi = field.kind === 'multi';
        const cur = get(entry, path);
        const value = multi ? ((field.store || 'csv') === 'csv' ? String(cur ?? '').split(/\s*,\s*/).filter(Boolean) : (Array.isArray(cur) ? cur : [])) : (cur ?? '');
        const res = await openPicker({
            title: labelOf(field), sections, value, multi,
            open: field.open !== false && (field.open === true || field.kind === 'suggest' || !sections.length),
            anchor: btn, recentKey: `${state.fileType}|${FORGE_SOURCES.toStatsPath(path)}`,
        });
        if (!res) return;
        const out = multi ? ((field.store || 'csv') === 'csv' ? res.value.join(field.sep || ', ') : res.value) : res.value;
        commit(path, out, field, { structural: true });
    }

    function listOp(rec, op, i) {
        const entry = state.data[state.currentIndex];
        const arr = get(entry, rec.path);
        if (!Array.isArray(arr)) return;
        if (op === 'add') arr.push(clone(rec.field.newItem || Object.fromEntries((rec.field.item || []).filter(f => !f.optional && f.kind !== 'list' && f.kind !== 'group').map(f => [f.key, f.kind === 'number' ? 0 : ''])) ));
        if (op === 'del') arr.splice(i, 1);
        if (op === 'dup') arr.splice(i + 1, 0, clone(arr[i]));
        if (op === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
        if (op === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
        markUnsaved();
        const onChange = hooksFor().onListChange;   // e.g. renumber steps after an add / move / delete
        if (onChange) onChange(rec.path, entry, op, i);
        rerender();
    }

    function headerMenu(anchor) {
        const type = state.fileType;
        const idx = state.currentIndex;
        const items = [
            { label: 'Duplicate', icon: 'copy', run: () => duplicateEntry(idx) },
            { label: 'Move up', icon: 'arrow-up', run: () => moveEntry(idx, -1) },
            { label: 'Move down', icon: 'arrow-down', run: () => moveEntry(idx, 1) },
            { label: 'Edit as JSON', icon: 'braces', run: () => toggleEntryRaw() },
        ];
        if (typeof togglePreviewPane === 'function' && typeof _pvConfig === 'function' && _pvConfig()) items.push({ label: 'Preview', icon: 'eye', run: () => togglePreviewPane() });
        const info = state.files.find(f => f.name === state.currentFile);
        if (state.sitePort && info?.sitePage) items.push({ label: 'View on site', icon: 'external-link', run: () => window.open(`${location.protocol}//${location.hostname}:${state.sitePort}/${info.sitePage}`, '_blank', 'noopener') });
        for (const a of (hooksFor().actions || [])) items.push({ label: a.label, icon: a.icon, run: () => a.run(state.data[idx], idx) });
        if (CLASSIC_EDITORS[type]) items.push({ label: 'Use classic editor', icon: 'layers', run: () => setSheetMode(type, 'classic') });
        if (!state.readOnly) items.push({ label: 'Delete', icon: 'trash-2', danger: true, run: () => deleteEntry(idx) });
        openMenu(anchor, items);
    }

    function itemMenu(btn) {
        const item = btn.closest('.sh-item');
        const rec = FIELDS.get(+item.dataset.fid);
        const i = +item.dataset.i;
        openMenu(btn, [
            { label: 'Move up', icon: 'arrow-up', run: () => listOp(rec, 'up', i) },
            { label: 'Move down', icon: 'arrow-down', run: () => listOp(rec, 'down', i) },
            { label: 'Duplicate', icon: 'copy', run: () => listOp(rec, 'dup', i) },
            { label: 'Delete', icon: 'trash-2', danger: true, run: () => listOp(rec, 'del', i) },
        ]);
    }

    // ── EVENTS (delegated on #fieldEditor, bound once) ────────────────────────
    function onInput(e) {
        const el = e.target;
        const w = el.dataset && el.dataset.w;
        if (!w || !el.closest('.sheet-header, .sh-body')) return;
        if (w === 'title') return updateField(state.currentIndex, el.dataset.path, el.value);
        const rec = lookup(el);
        if (!rec && w !== 'str') return;
        if (w === 'prose') { autoGrow(el); return commit(el.dataset.path, el.value, rec.field); }
        if (w === 'text' || w === 'dice') { if (w === 'dice') checkDice(el); return commit(el.dataset.path, el.value, rec.field); }
        if (w === 'number') {
            const raw = el.value.trim();
            const orig = get(state.data[state.currentIndex], el.dataset.path);
            return commit(el.dataset.path, raw === '' ? (orig === null || typeof orig === 'number' ? null : '') : Number(raw), rec.field);
        }
        if (w === 'str') return commit(el.dataset.path, el.value, null);
        if (w === 'custom') return;
    }

    function onChange(e) {
        const el = e.target;
        const w = el.dataset && el.dataset.w;
        if (w === 'suggest') { const rec = lookup(el); if (rec) { rec.field._sections = rec.field._sections || []; commit(el.dataset.path, el.value, rec.field, { structural: true }); } }
    }

    function onFocusIn(e) {
        const el = e.target;
        if (el.dataset && el.dataset.w === 'suggest') {
            const rec = lookup(el);
            if (!rec) return;
            optionSections(rec.field, rec.path).then(sections => {
                rec.field._sections = sections;
                const dl = document.getElementById('dl-' + el.dataset.fid);
                if (dl) dl.innerHTML = flatOptions(sections).slice(0, 200).map(v => `<option value="${esc(v)}">`).join('');
            });
        }
    }

    function onClick(e) {
        const t = e.target.closest('[data-act]');
        if (!t || !t.closest('#fieldEditor')) return;
        const act = t.dataset.act;
        const entry = state.data[state.currentIndex];
        if (act === 'pick') return openFieldPicker(t.closest('[data-fid]') ? t : t);
        if (act === 'menu') return headerMenu(t);
        if (act === 'qc-jump') return qcJump();
        if (act === 'item-menu') return itemMenu(t);
        if (act === 'nav') {
            const pos = state.filteredData.indexOf(entry);
            const next = state.filteredData[Math.max(0, Math.min(state.filteredData.length - 1, pos + (+t.dataset.d)))];
            if (next && next !== entry) selectEntry(state.data.indexOf(next));
            return;
        }
        if (act === 'toggle') {
            const rec = lookup(t);
            const on = !t.classList.contains('on');
            return commit(t.dataset.path, t.dataset.str === '1' ? (on ? 'yes' : 'no') : on, rec.field, { structural: true });
        }
        if (act === 'step') {
            const input = t.parentElement.querySelector('input');
            const cur = Number(input.value || 0);
            input.value = String(cur + Number(t.dataset.d));
            return input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (act === 'multi-del') {
            const rec = lookup(t);
            const host = t.closest('[data-path]');
            const cur = get(entry, host.dataset.path);
            const csv = (rec.field.store || 'csv') === 'csv';
            const items = csv ? String(cur ?? '').split(/\s*,\s*/).filter(Boolean) : [...(cur || [])];
            items.splice(+t.dataset.i, 1);
            return commit(host.dataset.path, csv ? items.join(rec.field.sep || ', ') : items, rec.field, { structural: true });
        }
        if (act === 'reveal') { revealed.add(t.dataset.path); return rerender(t.dataset.path); }
        if (act === 'fold') {
            const host = t.closest('[data-path]');
            const p = host.dataset.path;
            const rec = FIELDS.get(+host.dataset.fid);
            const cur = collapsed.has(p) ? collapsed.get(p) : !!(host.classList.contains('collapsed'));
            collapsed.set(p, !cur);
            return rerender();
        }
        if (act === 'list-add') { const rec = lookup(t); return rec && listOp(rec, 'add'); }
        if (act === 'str-add' || act === 'str-del') {
            const host = t.closest('[data-w="strings"]');
            const arr = get(entry, host.dataset.path);
            if (!Array.isArray(arr)) return;
            if (act === 'str-add') arr.push(''); else arr.splice(+t.dataset.i, 1);
            markUnsaved();
            return rerender();
        }
    }

    const bind = () => {
        const host = document.getElementById('fieldEditor');
        if (!host || host.dataset.sheetBound) return;
        host.dataset.sheetBound = '1';
        host.addEventListener('input', onInput);
        host.addEventListener('change', onChange);
        host.addEventListener('change', e => { if (e.target.closest && e.target.closest('.sh-body')) refreshIssues(); });
        host.addEventListener('focusin', onFocusIn);
        host.addEventListener('click', onClick);
        host.addEventListener('keydown', e => {
            if (e.key === 'Enter' && e.target.matches && e.target.matches('.sh-input[type="text"], .sh-title') ) {
                e.preventDefault();
                const all = [...host.querySelectorAll('.sh-title, .sh-input, .sh-prose, .sh-chip[data-act="pick"]')].filter(x => x.offsetParent !== null);
                const next = all[all.indexOf(e.target) + 1];
                if (next) next.focus();
            }
        });
        // Column edges: the column is centred, so each edge moves twice as far as the pointer.
        host.addEventListener('pointerdown', e => {
            const handle = e.target.closest && e.target.closest('.sh-resize');
            const body = handle && host.querySelector('.sh-body');
            if (!body || e.button !== 0) return;
            e.preventDefault();
            const side = +handle.dataset.side, startX = e.clientX, startW = body.offsetWidth;
            const zoom = body.getBoundingClientRect().width / startW || 1;   // html zoom (font size setting)
            let w = startW;
            handle.setPointerCapture(e.pointerId);
            handle.classList.add('dragging');
            const move = ev => { w = clampColumn(startW + 2 * side * (ev.clientX - startX) / zoom); applyColumnWidth(w); };
            const up = () => {
                handle.removeEventListener('pointermove', move);
                handle.classList.remove('dragging');
                setColumnWidth(w);
            };
            handle.addEventListener('pointermove', move);
            handle.addEventListener('pointerup', up, { once: true });
            handle.addEventListener('pointercancel', up, { once: true });
        });
        host.addEventListener('dblclick', e => { if (e.target.closest && e.target.closest('.sh-resize')) setColumnWidth(null); });
    };
    bind();

    // Shown in the classic header when a sheet exists for this type.
    global.sheetSwitchButton = () => {
        const t = state.fileType;
        if (!SHEET_EDITORS[t] || sheetMode(t) !== 'classic') return '';
        return `<button class="btn btn-ghost" onclick="setSheetMode('${t}', 'sheet')">${icon('layers')}Use sheet editor</button>`;
    };
    global.sheetQcIgnore = (type, key) => {
        const q = ALERTS_QC_TYPES[type];
        if (q && q.ignore) q.ignore(key); else qcIgnore(type, key);
    };
    global.sheetQcIgnoreAll = (type, keysJson) => {
        const q = ALERTS_QC_TYPES[type];
        if (q && q.ignore) JSON.parse(keysJson).forEach(k => q.ignore(k)); else qcIgnoreAllForEntry(type, keysJson);
    };
    global.registerSheetEditor = registerSheetEditor;
    global.loadSheetSchemas = loadSheetSchemas;
    global.setSheetMode = setSheetMode;
    global.sheetMode = sheetMode;
})(window);
