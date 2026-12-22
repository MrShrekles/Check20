// ── LINES VIEW ────────────────────────────────────────────────────────────────
// Edits bulk word-list files as text: one card per group combination, one line per
// entry (core logic in lines.js). registerLinesEditor() builds an ordinary Forge
// editor from a `"view": "lines"` schema, inheriting everything from the editor
// already registered for the type (the classic one, which also draws the
// "Structured entries" that don't fit a line). Edits are applied with applyLines and
// spliced into state.data in place, then markUnsaved() hands over to the normal
// autosave / undo / backup path.
(function (global) {
    'use strict';

    const L = global.FORGE_LINES;
    const COLLAPSE_OVER = 150, PREVIEW_LINES = 5, IDLE_MS = 1000;
    const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // The controller for whatever lines schema is on screen right now.
    let cur = null;                       // { schema, fileKey, cards: Map(gk -> card) }
    const expanded = new Set();           // "file|gk" of big cards the user opened

    const keysOf = schema => Array.isArray(schema.groupBy) ? schema.groupBy : [schema.groupBy];
    const sepOf = schema => schema.sep || ' | ';
    function lineFieldsFor(schema, g) {
        const by = schema.lineFieldsByGroup || {};
        const k0 = keysOf(schema).map(k => g.values[k]);
        for (const cand of [g.key, ...k0]) if (cand !== '' && Array.isArray(by[cand])) return by[cand];
        return schema.lineFields;
    }
    // An entry "fits" the line when it has nothing beyond the group keys + line fields
    // and every line field is plain text or a number.
    function fits(e, schema, lf) {
        if (!e || typeof e !== 'object' || Array.isArray(e)) return false;
        const ok = new Set([...keysOf(schema), ...lf]);
        for (const k of Object.keys(e)) {
            if (!ok.has(k)) return false;
            if (lf.includes(k) && e[k] != null && typeof e[k] !== 'string' && typeof e[k] !== 'number') return false;
        }
        return true;
    }
    const headingOf = (schema, g) => keysOf(schema).map(k => g.values[k]).filter(v => v !== '' && v != null).join(' › ') || '(none)';
    const nonBlank = text => String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    function dupsOf(text) {
        const seen = new Map();
        for (const l of nonBlank(text)) seen.set(l, (seen.get(l) || 0) + 1);
        return [...seen].filter(([, n]) => n > 1);
    }

    // ── RENDER ────────────────────────────────────────────────────────────────
    function buildCards(schema) {
        const groups = L.listGroups(state.data, schema.groupBy);
        const idxOf = new Map(state.data.map((e, i) => [e, i]));
        const cards = new Map();
        for (const g of groups) {
            const lf = lineFieldsFor(schema, g);
            const inGroup = e => L.groupKeyOf(e, schema.groupBy) === g.key;
            const match = e => inGroup(e) && fits(e, schema, lf);
            const text = L.linesFor(state.data, match, lf, sepOf(schema));
            const structured = state.data.filter(e => inGroup(e) && !fits(e, schema, lf)).map(e => idxOf.get(e));
            cards.set(g.key, { g, lf, match, text, applied: text, structured, warn: [] });
        }
        return cards;
    }

    function cardHtml(schema, card) {
        const { g } = card;
        const n = nonBlank(card.text).length;
        const big = n > COLLAPSE_OVER && !expanded.has(cur.fileKey + '|' + g.key);
        const lines = card.text.split('\n');
        const body = big
            ? `<pre class="ln-preview">${esc(lines.slice(0, PREVIEW_LINES).join('\n'))}</pre>
               <button type="button" class="btn btn-ghost ln-more" data-ln="expand">Show all (${n})</button>`
            : `<textarea class="ln-text" spellcheck="false" autocomplete="off" aria-label="${esc(headingOf(schema, g))}">${esc(card.text)}</textarea>`;
        const structured = card.structured.length ? `
            <div class="ln-structured">
                <div class="ln-structured-title">Structured entries <span>${card.structured.length}</span></div>
                ${card.structured.map(i => `<button type="button" class="ln-struct" data-ln="open" data-idx="${i}">${esc(summary(schema, state.data[i]))}</button>`).join('')}
            </div>` : '';
        return `<section class="ln-card" data-gk="${esc(g.key)}">
            <header class="ln-head"><h3>${esc(headingOf(schema, g))}</h3><span class="ln-count">${n}</span>
                <span class="ln-fields">${esc(card.lf.join(sepOf(schema)))}</span></header>
            ${body}
            <div class="ln-warn" role="status"></div>
            ${structured}
        </section>`;
    }
    function summary(schema, e) {
        const skip = new Set(keysOf(schema));
        const parts = Object.keys(e).filter(k => !skip.has(k)).map(k => {
            const v = e[k];
            return `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`;
        });
        return parts.join(' · ').slice(0, 160) || '(empty)';
    }

    function renderCards(schema) {
        cur = { schema, fileKey: state.currentFile, cards: buildCards(schema) };
        const cards = [...cur.cards.values()];
        return `<div class="ln-view" data-lines-view>
            <div class="ln-intro">${esc(state.currentFile)} · ${cards.length} groups · one entry per line${schema.lineFields.length > 1 ? ' (' + esc(schema.lineFields.join(sepOf(schema))) + ')' : ''}</div>
            ${cards.map(c => cardHtml(schema, c)).join('')}</div>`;
    }

    function autosize(ta) {
        ta.style.height = 'auto';
        ta.style.height = (ta.scrollHeight + 2) + 'px';
    }
    function cardEl(gk) { return [...document.querySelectorAll('#fieldEditor .ln-card')].find(c => c.dataset.gk === gk); }
    function showWarn(gk) {
        const el = cardEl(gk), card = cur && cur.cards.get(gk);
        if (!el || !card) return;
        const ta = el.querySelector('.ln-text');
        const msgs = [];
        if (ta) {
            const d = dupsOf(ta.value);
            if (d.length) msgs.push(`Duplicate line${d.length > 1 ? 's' : ''}: ` + d.slice(0, 5).map(([l, n]) => `"${l}" (x${n})`).join(', ') + (d.length > 5 ? ` and ${d.length - 5} more` : ''));
        }
        msgs.push(...card.warn);
        const w = el.querySelector('.ln-warn');
        w.innerHTML = msgs.map(m => `<div>${esc(m)}</div>`).join('');
        const c = el.querySelector('.ln-count');
        if (c) c.textContent = ta ? nonBlank(ta.value).length : nonBlank(card.text).length;
    }
    function afterCards() {
        document.body.classList.add('lines-view');
        document.querySelectorAll('#fieldEditor .ln-text').forEach(autosize);
        if (cur) cur.cards.forEach((c, gk) => showWarn(gk));
        applyVisibility();
    }
    // Search / group tabs narrow the sidebar; hide the cards that no longer match.
    function visibleKeys() {
        return new Set(L.listGroups(state.filteredData, cur.schema.groupBy).map(g => g.key));
    }
    function applyVisibility() {
        if (!cur || cur.fileKey !== state.currentFile) return;
        const vis = visibleKeys();
        document.querySelectorAll('#fieldEditor .ln-card').forEach(c => { c.hidden = !vis.has(c.dataset.gk); });
    }

    // ── APPLY ─────────────────────────────────────────────────────────────────
    function refreshFiltered() {
        const q = (document.getElementById('searchInput')?.value || '').toLowerCase();
        state.filteredData = getVisibleData().filter(e => matchesQuery(e, q));
    }
    function flush(gk) {
        const card = cur && cur.cards.get(gk);
        if (!card) return;
        clearTimeout(card.timer);
        const el = cardEl(gk), ta = el && el.querySelector('.ln-text');
        if (!ta || ta.value === card.applied || state.readOnly) return;
        const schema = cur.schema;
        const make = () => { const o = {}; for (const k of keysOf(schema)) if (card.g.values[k] !== '') o[k] = card.g.values[k]; return o; };
        const before = state.data.slice();
        const r = L.applyLines(state.data, card.match, make, card.lf, sepOf(schema), ta.value);
        card.applied = ta.value;
        card.warn = r.warnings;
        const same = r.data.length === before.length && r.data.every((e, i) => e === before[i]);
        if (!same) {
            state.data.splice(0, state.data.length, ...r.data);   // same array object, new contents
            refreshFiltered();
            markUnsaved();
            if (typeof renderEntryList === 'function') renderEntryList();
            if (typeof updateStatus === 'function') updateStatus();
        }
        showWarn(gk);
    }
    function flushAll() { if (cur) cur.cards.forEach((c, gk) => flush(gk)); }

    // ── EVENTS (one delegate on #fieldEditor, bound once) ─────────────────────
    function bind() {
        const host = document.getElementById('fieldEditor');
        if (!host || host.dataset.linesBound) return;
        host.dataset.linesBound = '1';
        host.addEventListener('input', e => {
            const ta = e.target.closest && e.target.closest('.ln-text');
            if (!ta || !cur) return;
            const gk = ta.closest('.ln-card').dataset.gk, card = cur.cards.get(gk);
            autosize(ta);
            showWarn(gk);
            clearTimeout(card.timer);
            card.timer = setTimeout(() => flush(gk), IDLE_MS);
        });
        host.addEventListener('focusout', e => {
            const ta = e.target.closest && e.target.closest('.ln-text');
            if (ta && cur) flush(ta.closest('.ln-card').dataset.gk);
        });
        host.addEventListener('click', e => {
            const b = e.target.closest && e.target.closest('[data-ln]');
            if (!b || !cur) return;
            if (b.dataset.ln === 'expand') {
                expanded.add(cur.fileKey + '|' + b.closest('.ln-card').dataset.gk);
                rerenderCards();
            } else if (b.dataset.ln === 'open') {
                flushAll();
                selectEntry(Number(b.dataset.idx));
            }
        });
    }
    function rerenderCards() {
        if (!cur) return;
        const top = document.querySelector('#fieldEditor .ln-view')?.parentElement?.scrollTop;
        flushAll();
        document.getElementById('fieldEditor').innerHTML = (typeof readOnlyBanner === 'function' ? readOnlyBanner() : '') + renderCards(cur.schema);
        afterCards();
        if (top) document.querySelector('#fieldEditor .ln-view').parentElement.scrollTop = top;
    }

    global.linesViewScroll = function (el) {
        const gk = el.dataset.gk;
        const go = () => { const c = cardEl(gk); if (c) { c.hidden = false; c.scrollIntoView({ block: 'start', behavior: 'smooth' }); } };
        if (state.currentIndex >= 0) { state.currentIndex = -1; renderEntryList(); renderEmptyEditor(); }
        go();
    };
    global.linesViewBack = function () {
        flushAll();
        state.currentIndex = -1;
        renderEntryList(); renderEmptyEditor(); updateStatus();
    };

    // ── REGISTRATION ──────────────────────────────────────────────────────────
    function registerLinesEditor(type, schema) {
        const base = EDITORS[type] || null;      // classic editor, or an earlier sheet/lines editor for the type
        const useLines = () => !schema.files || schema.files.includes(state.currentFile);
        const via = (mine, theirs) => (...a) => (useLines() ? mine(...a) : (theirs ? theirs(...a) : undefined));
        const call = (name, mine) => (...a) => (useLines() ? mine(...a) : (base && base[name] ? base[name](...a) : null));

        const editor = Object.assign({}, base || {}, {
            lines: true,
            linesBase: base,
            schema,
            sheetActive: () => useLines() || (base ? (base.sheetActive ? base.sheetActive() : !!base.renderShell) : false),
            // the sidebar lists groups; tapping one scrolls to its card
            renderList: call('renderList', () => {
                const groups = L.listGroups(state.filteredData, schema.groupBy);
                if (!groups.length) return '<div class="empty-state" style="padding:20px;"><div class="empty-sub">No entries</div></div>';
                return groups.map(g => `<div class="entry-row" data-gk="${esc(g.key)}" onclick="linesViewScroll(this)">
                    <div class="entry-row-name">${esc(headingOf(schema, g))}</div>
                    <div class="entry-row-meta">${g.count}</div></div>`).join('');
            }),
            afterList: (...a) => { if (useLines()) applyVisibility(); else base?.afterList?.(...a); },
            // no entry selected: the cards
            renderEmptyShell: call('renderEmptyShell', () => renderCards(schema)),
            // an entry selected (a structured one): the classic editor for it, or read-only text
            renderShell: (entry, idx) => {
                if (!useLines()) return base.renderShell(entry, idx);
                flushAll();
                const g = { values: Object.fromEntries(keysOf(schema).map(k => [k, entry[k] != null ? entry[k] : ''])) };
                const inner = base && base.render
                    ? base.render(entry, idx)
                    : `<pre class="sh-json">${esc(JSON.stringify(entry, null, 2))}</pre><div class="ln-intro">Read-only here (no editor for this entry).</div>`;
                return `<div class="field-editor-header">
                    <div><div class="entry-title">${esc(headingOf(schema, g))}</div>
                    <div class="entry-subtitle">${esc(state.currentFile)} · structured entry</div></div>
                    <div class="header-actions">
                        <button type="button" class="btn btn-ghost" onclick="linesViewBack()">Back to lines</button>
                        ${state.readOnly || !(base && base.render) ? '' : `<button class="btn btn-danger" onclick="deleteEntry(${idx})">${icon('trash-2')}Delete</button>`}
                        <button class="btn btn-gold" onclick="saveFile()">Save All</button>
                    </div></div>
                    <div class="fields-scroll">${inner}</div>`;
            },
            afterRender: (entry, idx) => {
                if (!useLines()) return base?.afterRender?.(entry, idx);
                bind();
                if (entry) { document.body.classList.add('lines-view'); return base?.afterRender?.(entry, idx); }
                afterCards();
            },
            entryTitle: via(e => e[keysOf(schema)[0]] || '(entry)', base && base.entryTitle),
            // leaving the file (or reopening it) drops the cached controller
            onLoad: data => { if (useLines()) cur = null; base?.onLoad?.(data); },
        });
        EDITORS[type] = editor;
        if (global.CLASSIC_EDITORS && !global.CLASSIC_EDITORS[type] && base && !base.sheet && !base.lines) global.CLASSIC_EDITORS[type] = base;
        return editor;
    }

    global.registerLinesEditor = registerLinesEditor;
    global.FORGE_LINES_VIEW = { fits, lineFieldsFor, flushAll, buildCards };
})(window);
