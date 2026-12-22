// ── INSERT BAR (touch) ────────────────────────────────────────────────────────
// On a phone the floating selection toolbar can't work (no hover, the keyboard
// covers the screen), so while a text box has focus this slim bar rides just above
// the keyboard: dice brackets, a check, a condition, a monster link, and Done.
// Check / condition / monster open the same picker the chips use.
(function (global) {
    'use strict';

    const coarse = global.matchMedia('(pointer: coarse)');
    const vv = global.visualViewport;
    let bar = null, target = null, saved = { start: 0, end: 0 };

    function ensureBar() {
        if (bar) return bar;
        bar = document.createElement('div');
        bar.id = 'insertBar';
        bar.hidden = true;
        bar.innerHTML = `<button type="button" data-ins="dice" aria-label="Wrap in dice brackets">[[ ]]</button>
            <button type="button" data-ins="check">Check</button>
            <button type="button" data-ins="condition">Condition</button>
            <button type="button" data-ins="monster">Monster</button>
            <button type="button" data-ins="done" class="done">Done</button>`;
        // mousedown/pointerdown must not move focus out of the text box
        bar.addEventListener('pointerdown', e => e.preventDefault());
        bar.addEventListener('mousedown', e => e.preventDefault());
        bar.addEventListener('click', onClick);
        document.body.appendChild(bar);
        return bar;
    }

    const isText = el => el && el.tagName === 'TEXTAREA' && (el.classList.contains('field-input') || el.classList.contains('sh-prose'));

    function place() {
        if (!bar || bar.hidden) return;
        const bottom = vv ? Math.max(0, global.innerHeight - (vv.offsetTop + vv.height)) : 0;
        bar.style.bottom = bottom + 'px';
        document.body.classList.toggle('kb-open', bottom > 120);
    }

    function show(el) {
        if (!coarse.matches) return;
        target = el;
        ensureBar().hidden = false;
        place();
    }
    function hide() {
        if (bar) bar.hidden = true;
        document.body.classList.remove('kb-open');
        target = null;
    }

    function insert(text, { selectInner = false } = {}) {
        if (!target) return;
        target.focus();
        const s = saved.start, e = saved.end;
        target.setRangeText(text, s, e, 'end');
        if (selectInner) { const p = s + 2; target.setSelectionRange(p, p); }
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
    }

    async function choose(title, names) {
        const el = target;
        const res = await openPicker({ title, sections: [{ section: title, values: names.map(value => ({ value })) }], value: '', open: false, recentKey: 'insert|' + title });
        if (el) el.focus();
        return res && res.value;
    }

    async function onClick(e) {
        const b = e.target.closest('[data-ins]');
        if (!b || !target) return;
        saved = { start: target.selectionStart, end: target.selectionEnd };
        const kind = b.dataset.ins;
        if (kind === 'done') { target.blur(); return hide(); }
        if (kind === 'dice') {
            const sel = target.value.slice(saved.start, saved.end);
            return insert(`[[${sel}]]`, { selectInner: !sel });
        }
        if (kind === 'check') { const v = await choose('Check', FORGE_VOCAB.checks()); if (v) insert(v); }
        if (kind === 'condition') { const v = await choose('Condition', FORGE_VOCAB.conditions().map(c => c.name)); if (v) insert(v); }
        if (kind === 'monster') {
            const names = typeof qcGetMonsterNamesSync === 'function' ? qcGetMonsterNamesSync() : [];
            const v = await choose('Monster', names);
            if (v) insert(`[${v}]`);
        }
    }

    document.addEventListener('focusin', e => { if (isText(e.target)) show(e.target); });
    document.addEventListener('focusout', () => {
        setTimeout(() => { if (!isText(document.activeElement) && !document.querySelector('.picker-overlay')) hide(); }, 200);
    });
    if (vv) { vv.addEventListener('resize', place); vv.addEventListener('scroll', place); }
})(window);
