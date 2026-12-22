// Class sheet hooks (class-new.json). Ports from editor-class.js:
//  - _group (the class tab) and class stay the same value (derive syncClass);
//  - steps are renumbered 0..n-1 after a step is added, moved, duplicated or deleted
//    (stepNo widget; opening an entry never renumbers, so old numbering is left alone);
//  - action / who-rolls chips and the step's left edge wear the classic action colours;
//  - damage / armor keep a number a number (numText widget; the data mixes both);
//  - tapping a step's title expands it, like the fold chevron.
(function () {
    const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const get = (obj, path) => String(path).split('.').reduce((c, k) => (c !== null && c !== undefined && typeof c === 'object') ? c[k] : undefined, obj);

    // The sheet's QC panel ignores issues under the plain "class" namespace; the class
    // analyzer reads its ignore list from the legacy key, so point "class" at it.
    if (typeof window._qcStorageKey === 'function' && !window._qcStorageKey._classLegacy) {
        const prev = window._qcStorageKey;
        window._qcStorageKey = (ns, storageKey) => storageKey || (ns === 'class' ? 'classQC_v1' : prev(ns, storageKey));
        window._qcStorageKey._classLegacy = true;
    }

    // ── STEP NUMBERING ────────────────────────────────────────────────────────
    // Each steps array's item order as last drawn. A different order means the list
    // changed structurally, so every step gets step = its index (the classic rule).
    const drawn = new WeakMap();
    function renumber(arr) {
        const prev = drawn.get(arr);
        drawn.set(arr, arr.slice());
        if (!prev || (prev.length === arr.length && prev.every((o, i) => o === arr[i]))) return false;
        let changed = false;
        arr.forEach((s, i) => { if (s && typeof s === 'object' && s.step !== i) { s.step = i; changed = true; } });
        return changed;
    }

    // ── DECORATION (once per render) ──────────────────────────────────────────
    let pending = false;
    function decorateSoon() {
        if (pending) return;
        pending = true;
        queueMicrotask(() => { pending = false; decorate(); });
    }
    function decorate() {
        const body = document.querySelector('#fieldEditor .sh-body[data-sheet="class"]');
        if (!body) return;
        const entry = state.data[state.currentIndex];
        body.querySelectorAll('.sh-item').forEach(item => {
            const step = get(entry, item.dataset.path) || {};
            const row = item.querySelector(':scope > .sh-chiprow');
            item.dataset.clsAction = step.action || '';
            const act = row && row.querySelector('[data-path$=".action"]');
            if (act) { act.dataset.cls = 'action'; act.dataset.v = step.action || ''; }
            const who = row && row.querySelector('[data-path$=".checkType"]');
            if (who) {
                who.dataset.cls = 'who'; who.dataset.v = step.checkType || '';
                if (step.check && !step.checkType) who.dataset.warn = '1';
            }
            const title = item.querySelector(':scope > .sh-item-head .sh-item-title');
            if (title && !title.dataset.clsTap) {
                title.dataset.clsTap = '1';
                title.addEventListener('click', () => item.querySelector(':scope > .sh-item-head [data-act="fold"]')?.click());
            }
            headName(item, step);
            pairDamage(item);
        });
        const origin = document.querySelector('#fieldEditor .sheet-header [data-path="origin"]');
        if (origin && entry.origin && typeof originColor === 'function') origin.style.setProperty('--cls-c', originColor(String(entry.origin)));
    }

    // An open step shows its damage type chip beside the damage dice, not up in the chip
    // row. Clicks are delegated on the sheet body, so the moved chip still opens its picker.
    // Collapsed steps (and steps with no damage field showing) keep it in the chip row.
    function pairDamage(item) {
        if (item.classList.contains('collapsed')) return;
        const input = item.querySelector('.sh-field[data-field="damage"] input');
        const chip = item.querySelector(':scope > .sh-chiprow [data-path$=".damageType"]');
        if (!input || !chip || input.closest('.cls-dmgpair')) return;
        const pair = document.createElement('div');
        pair.className = 'cls-dmgpair';
        input.before(pair);
        pair.append(input, chip.closest('.sh-chiprow > *') || chip);
    }

    // An open step edits its name in the header; the body's Name field is hidden (class.css)
    // and the header input types into it, so the sheet's own commit path still runs.
    function headName(item, step) {
        const head = item.querySelector(':scope > .sh-item-head');
        const field = item.querySelector('.sh-field[data-field="name"] input');
        if (!head || !field || item.classList.contains('collapsed') || head.querySelector('.cls-headname')) return;
        const wrap = document.createElement('div');
        wrap.className = 'cls-headname';
        wrap.innerHTML = `<span class="cls-stepno">${esc(step.step ?? '')} ·</span><input class="sh-input" type="text" placeholder="Step name" autocomplete="off" aria-label="Step name">`;
        const input = wrap.querySelector('input');
        input.value = field.value;
        input.addEventListener('input', () => {
            field.value = input.value;
            field.dispatchEvent(new Event('input', { bubbles: true }));
        });
        head.querySelector('.sh-item-title')?.after(wrap);
    }

    SHEET_HOOKS.class = {
        derive: {
            syncClass: value => value,
        },
        widgets: {
            stepNo: {
                render: value => `<span class="cls-stepno">#${esc(value ?? '')}</span>`,
                bind(el, ctx) {
                    decorateSoon();
                    const m = /^(.*)\.(\d+)\.step$/.exec(ctx.path);
                    if (!m || m[2] !== '0') return;   // one check per steps array per render
                    const arr = get(ctx.entry, m[1]);
                    if (Array.isArray(arr) && renumber(arr)) {
                        markUnsaved();
                        queueMicrotask(() => ctx.rerender());
                    }
                },
            },
            numText: {
                render: (value, ctx) => `<input class="sh-input mono cls-numtext" type="text" value="${esc(value ?? '')}" placeholder="${esc(ctx.field.placeholder || '')}" autocomplete="off" autocapitalize="off" data-path="${esc(ctx.path)}">`,
                bind(el, ctx) {
                    decorateSoon();
                    const input = el.querySelector('input');
                    if (!input) return;
                    input.addEventListener('input', () => {
                        const orig = get(state.data[state.currentIndex], ctx.path);
                        const raw = input.value;
                        const keepNumber = typeof orig === 'number' && /^\s*-?\d+(\.\d+)?\s*$/.test(raw);
                        ctx.commit(ctx.path, keepNumber ? Number(raw) : raw, null);
                    });
                },
            },
        },
    };
})();
