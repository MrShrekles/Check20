// ── RIGHT-CLICK MENU (desktop app) ────────────────────────────────────────────
// A Windows 11 style context menu drawn by the page. The desktop shell reports each
// right-click (desktop/main.js 'forge:contextmenu', with the spelling suggestions);
// edit commands go back to the shell so cut/copy/paste behave exactly like Windows.
// Forge items: wrap in dice brackets, insert a check / condition / damage type /
// monster link, open a selected term in the Glossary, search all files for it.
// In a plain browser the native menu is left alone.
(function (global) {
    'use strict';

    const D = global.forgeDesktop;
    if (!D || !D.onContextMenu) return;

    const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const ic = name => (typeof icon === 'function' ? icon(name) : '');
    const SEP = 'sep';

    // ── WHAT WAS CLICKED ──────────────────────────────────────────────────────
    // The DOM event fires first; remember its target, caret and position. A handler
    // that called preventDefault (e.g. the file list's reveal) owns that click.
    let last = { t: 0 };
    global.addEventListener('contextmenu', e => {
        const el = e.target.closest ? e.target.closest('input, textarea') : null;
        last = {
            t: Date.now(), prevented: e.defaultPrevented, x: e.clientX, y: e.clientY,
            field: el && typeof el.setRangeText === 'function' && !el.readOnly && !el.disabled ? el : null,
        };
        if (last.field) { last.start = last.field.selectionStart; last.end = last.field.selectionEnd; }
    });

    // Glossary terms for "Open in Glossary", loaded once.
    let glossary = null;
    function loadGlossary() {
        if (glossary) return;
        glossary = new Map();
        fetch('../data/glossary.json').then(r => r.json()).then(j => {
            const list = Array.isArray(j) ? j : (Object.values(j || {}).find(Array.isArray) || []);
            list.forEach(g => { if (g && g.term) glossary.set(String(g.term).toLowerCase(), g); });
        }).catch(() => { glossary = null; });
    }
    loadGlossary();

    // ── ACTIONS ───────────────────────────────────────────────────────────────
    function insert(field, start, end, text, caretInside) {
        field.focus();
        field.setRangeText(text, start, end, 'end');
        if (caretInside) field.setSelectionRange(start + 2, start + 2);
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
    }

    async function pickInto(field, start, end, title, names, wrap = v => v) {
        if (typeof openPicker !== 'function') return;
        const res = await openPicker({ title, sections: [{ section: title, values: names.map(value => ({ value })) }], value: '', open: false, recentKey: 'insert|' + title });
        if (res && res.value) insert(field, start, end, wrap(res.value));
        else field.focus();
    }

    async function openInGlossary(entry) {
        if (typeof openFile !== 'function') return;
        if (state.currentFile !== 'glossary.json') await openFile('glossary.json');
        if (state.currentFile !== 'glossary.json') return;
        const i = state.data.findIndex(g => g && String(g.term).toLowerCase() === String(entry.term).toLowerCase());
        if (i >= 0 && typeof selectEntry === 'function') selectEntry(i);
    }

    function searchAll(text) {
        if (typeof openGlobalSearch !== 'function') return;
        openGlobalSearch();
        const input = document.getElementById('global-search-input');
        if (input) { input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); }
    }

    // ── MENU MODEL ────────────────────────────────────────────────────────────
    function build(p) {
        const f = p.editFlags || {};
        const items = [];
        const field = last.field, start = last.start, end = last.end;
        const sel = String(p.selectionText || '').trim();

        if (p.misspelledWord) {
            const sugg = (p.suggestions || []).slice(0, 5);
            if (sugg.length) sugg.forEach(s => items.push({ label: s, strong: true, run: () => D.ctx('replaceMisspelling', s) }));
            else items.push({ label: 'No spelling suggestions', disabled: true });
            items.push({ label: 'Add to dictionary', icon: 'book-plus', run: () => D.ctx('addWord', p.misspelledWord) }, SEP);
        }

        if (p.isEditable) {
            items.push(
                { label: 'Undo', icon: 'undo-2', accel: 'Ctrl+Z', disabled: !f.canUndo, run: () => D.ctx('undo') },
                { label: 'Redo', icon: 'redo-2', accel: 'Ctrl+Y', disabled: !f.canRedo, run: () => D.ctx('redo') },
                SEP,
                { label: 'Cut', icon: 'scissors', accel: 'Ctrl+X', disabled: !f.canCut, run: () => D.ctx('cut') },
                { label: 'Copy', icon: 'copy', accel: 'Ctrl+C', disabled: !f.canCopy, run: () => D.ctx('copy') },
                { label: 'Paste', icon: 'clipboard-paste', accel: 'Ctrl+V', disabled: !f.canPaste, run: () => D.ctx('paste') },
                { label: 'Paste as plain text', icon: 'clipboard-type', accel: 'Ctrl+Shift+V', disabled: !f.canPaste, run: () => D.ctx('pasteAndMatchStyle') },
                SEP,
                { label: 'Select all', icon: 'text-select', accel: 'Ctrl+A', disabled: f.canSelectAll === false, run: () => D.ctx('selectAll') },
            );
        } else if (sel) {
            items.push({ label: 'Copy', icon: 'copy', accel: 'Ctrl+C', run: () => D.ctx('copy') });
        }

        // Forge items
        const forge = [];
        if (field) {
            const V = global.FORGE_VOCAB;
            const picked = field.value.slice(start, end);
            forge.push({
                label: picked ? 'Wrap in dice brackets' : 'Insert dice brackets', icon: 'dices', accel: '[[ ]]', forge: true,
                run: () => insert(field, start, end, `[[${picked}]]`, !picked),
            });
            const sub = [];
            if (V) {
                sub.push({ label: 'Check…', icon: 'check', run: () => pickInto(field, start, end, 'Check', V.checks()) });
                sub.push({ label: 'Condition…', icon: 'shield-alert', run: () => pickInto(field, start, end, 'Condition', V.conditions().map(c => c.name)) });
                const dmg = V.damageTypes();
                if (dmg.length) sub.push({
                    label: 'Damage type', icon: 'zap',
                    submenu: dmg.length <= 16
                        ? dmg.map(d => ({ label: d, run: () => insert(field, start, end, d) }))
                        : null,
                    run: dmg.length > 16 ? () => pickInto(field, start, end, 'Damage type', dmg) : null,
                });
            }
            if (typeof qcGetMonsterNamesSync === 'function') {
                const names = qcGetMonsterNamesSync();
                if (names.length) sub.push({ label: 'Monster link…', icon: 'skull', run: () => pickInto(field, start, end, 'Monster', names, v => `[${v}]`) });
            }
            if (sub.length) forge.push({ label: 'Insert', icon: 'plus', forge: true, submenu: sub });
        }
        if (sel && sel.length <= 60 && !sel.includes('\n')) {
            const g = glossary && glossary.get(sel.toLowerCase());
            if (g) forge.push({ label: `Open “${g.term}” in Glossary`, icon: 'book-open', forge: true, title: g.definition || '', run: () => openInGlossary(g) });
            forge.push({ label: `Search all files for “${sel.length > 24 ? sel.slice(0, 23) + '…' : sel}”`, icon: 'search', accel: 'Ctrl+Shift+F', forge: true, run: () => searchAll(sel) });
        }
        if (forge.length) items.push(SEP, ...forge);

        if (p.linkURL) items.push(SEP, { label: 'Copy link', icon: 'link', run: () => D.ctx('copyText', p.linkURL) });

        // No leading, trailing or doubled separators
        return items.filter((it, i, a) => it !== SEP || (i > 0 && i < a.length - 1 && a[i - 1] !== SEP));
    }

    // ── DRAWING ───────────────────────────────────────────────────────────────
    let stack = [];          // open panels, root first: { el, items, active }
    let hoverTimer = null;

    function panel(items, x, y, parentRect) {
        const el = document.createElement('div');
        el.className = 'cm';
        el.setAttribute('role', 'menu');
        el.innerHTML = items.map((it, i) => it === SEP
            ? '<div class="cm-sep" role="separator"></div>'
            : `<div class="cm-item${it.disabled ? ' disabled' : ''}${it.strong ? ' strong' : ''}${it.forge ? ' forge' : ''}" role="menuitem" data-i="${i}"${it.disabled ? ' aria-disabled="true"' : ''}${it.submenu ? ' aria-haspopup="true"' : ''}${it.title ? ` title="${esc(it.title)}"` : ''}>
                <span class="cm-icon">${it.icon ? ic(it.icon) : ''}</span>
                <span class="cm-label">${esc(it.label)}</span>
                <span class="cm-accel">${esc(it.accel || '')}</span>
                <span class="cm-arrow">${it.submenu ? ic('chevron-right') : ''}</span>
            </div>`).join('');
        // Clicking the menu must not take focus (or the selection) away from the field.
        el.addEventListener('mousedown', e => e.preventDefault());
        el.addEventListener('click', e => { const r = e.target.closest('.cm-item'); if (r) activate(levelOf(el), +r.dataset.i, true); });
        el.addEventListener('mousemove', e => {
            const r = e.target.closest('.cm-item');
            if (!r) return;
            const lvl = levelOf(el), i = +r.dataset.i;
            if (stack[lvl].active === i) return;
            highlight(lvl, i);
            clearTimeout(hoverTimer);
            hoverTimer = setTimeout(() => { closeFrom(lvl + 1); if (items[i].submenu && !items[i].disabled) openSub(lvl, i); }, 220);
        });
        document.body.appendChild(el);

        // Keep it on screen: flip left / up when it would overflow.
        const w = el.offsetWidth, h = el.offsetHeight, W = innerWidth, H = innerHeight;
        if (parentRect) {
            x = parentRect.right - 4 + w > W ? parentRect.left - w + 4 : parentRect.right - 4;
            y = parentRect.top - 5;
        } else if (x + w > W) x = x - w;
        if (y + h > H) y = parentRect ? H - h - 4 : y - h;
        el.style.left = Math.max(4, Math.min(x, W - w - 4)) + 'px';
        el.style.top = Math.max(4, y) + 'px';
        return el;
    }

    const levelOf = el => stack.findIndex(s => s.el === el);

    function highlight(lvl, i) {
        const s = stack[lvl];
        s.active = i;
        s.el.querySelectorAll('.cm-item').forEach(r => r.classList.toggle('active', +r.dataset.i === i));
    }

    function openSub(lvl, i) {
        const it = stack[lvl].items[i];
        const row = stack[lvl].el.querySelector(`.cm-item[data-i="${i}"]`);
        const el = panel(it.submenu, 0, 0, row.getBoundingClientRect());
        stack.push({ el, items: it.submenu, active: -1 });
        row.classList.add('open');
    }

    function closeFrom(lvl) {
        while (stack.length > lvl) {
            stack.pop().el.remove();
            const parent = stack[stack.length - 1];
            if (parent) parent.el.querySelectorAll('.cm-item.open').forEach(r => r.classList.remove('open'));
        }
    }

    function close() {
        clearTimeout(hoverTimer);
        closeFrom(0);
        document.removeEventListener('mousedown', onOutside, true);
        document.removeEventListener('keydown', onKey, true);
        global.removeEventListener('blur', close);
        global.removeEventListener('resize', close);
        document.removeEventListener('wheel', onWheel, true);
    }

    function activate(lvl, i, byMouse) {
        const it = stack[lvl] && stack[lvl].items[i];
        if (!it || it === SEP || it.disabled) return;
        if (it.submenu) {
            clearTimeout(hoverTimer);
            if (!stack[lvl + 1]) openSub(lvl, i);
            if (!byMouse) highlight(lvl + 1, step(lvl + 1, -1, 1));
            return;
        }
        close();
        if (it.run) it.run();
    }

    // Next enabled row from `from` in direction `dir`, wrapping.
    function step(lvl, from, dir) {
        const items = stack[lvl].items, n = items.length;
        for (let k = 1; k <= n; k++) {
            const i = ((from + dir * k) % n + n) % n;
            if (items[i] !== SEP && !items[i].disabled) return i;
        }
        return -1;
    }

    function onKey(e) {
        const lvl = stack.length - 1, s = stack[lvl];
        const keys = { ArrowDown: 1, ArrowUp: 1, ArrowRight: 1, ArrowLeft: 1, Enter: 1, ' ': 1, Escape: 1, Home: 1, End: 1 };
        if (!keys[e.key]) { close(); return; }
        e.preventDefault(); e.stopPropagation();
        if (e.key === 'ArrowDown') highlight(lvl, step(lvl, s.active, 1));
        else if (e.key === 'ArrowUp') highlight(lvl, step(lvl, s.active < 0 ? 0 : s.active, -1));
        else if (e.key === 'Home') highlight(lvl, step(lvl, -1, 1));
        else if (e.key === 'End') highlight(lvl, step(lvl, 0, -1));
        else if (e.key === 'ArrowRight') { if (s.active >= 0 && s.items[s.active].submenu) activate(lvl, s.active, false); }
        else if (e.key === 'ArrowLeft' || e.key === 'Escape') { if (lvl > 0) closeFrom(lvl); else close(); }
        else if (s.active >= 0) activate(lvl, s.active, false);
    }

    const onOutside = e => { if (!e.target.closest('.cm')) close(); };
    const onWheel = e => { if (!e.target.closest('.cm')) close(); };

    D.onContextMenu(p => {
        close();
        if (Date.now() - last.t < 1000 && last.prevented) return;
        if (!glossary) loadGlossary();
        const items = build(p);
        if (!items.length) return;
        const fresh = Date.now() - last.t < 1000;
        const el = panel(items, fresh ? last.x : p.x, fresh ? last.y : p.y, null);
        stack = [{ el, items, active: -1 }];
        document.addEventListener('mousedown', onOutside, true);
        document.addEventListener('keydown', onKey, true);
        global.addEventListener('blur', close);
        global.addEventListener('resize', close);
        document.addEventListener('wheel', onWheel, true);
    });
})(window);
