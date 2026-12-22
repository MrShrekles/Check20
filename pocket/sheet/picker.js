// ── PICKER AND MENU ───────────────────────────────────────────────────────────
// One component for "choose a value" and "choose an action". A bottom sheet on
// touch / narrow screens, a popover next to the anchor on desktop. Built on the
// shared .dialog-overlay so a11y.js gives it a focus trap, Esc and focus return.
//
//   openPicker({ title, sections, value, multi, open, anchor, recentKey }) -> Promise<{ value } | null>
//       sections: [{ section, values: [{ value, count? }] }]  (see sources.js)
//       value:    string (single) or string[] (multi)
//       open:     also accept text that is not in the list
//       -> null when dismissed; { value: '' } when cleared
//   openMenu(anchor, [{ label, icon, danger, disabled, run }])
(function (global) {
    'use strict';

    const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const isSheet = () => global.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
    const RECENT_KEY = 'forge_recent_picks';

    function recentGet(key) {
        try { return (JSON.parse(localStorage.getItem(RECENT_KEY)) || {})[key] || []; } catch (e) { return []; }
    }
    function recentPush(key, values) {
        if (!key) return;
        try {
            const all = JSON.parse(localStorage.getItem(RECENT_KEY)) || {};
            const cur = all[key] || [];
            all[key] = [...values.filter(Boolean), ...cur.filter(v => !values.includes(v))].slice(0, 5);
            localStorage.setItem(RECENT_KEY, JSON.stringify(all));
        } catch (e) { }
    }

    // Place a popover box beside its anchor, kept inside the viewport.
    function place(box, anchor) {
        if (isSheet() || !anchor) { box.classList.add('as-sheet'); return; }
        const r = anchor.getBoundingClientRect();
        const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
        const w = Math.min(box.offsetWidth || 320, vw - 16), h = box.offsetHeight || 320;
        let left = Math.min(Math.max(8, r.left), vw - w - 8);
        let top = r.bottom + 6;
        if (top + h > vh - 8) top = Math.max(8, r.top - h - 6);
        box.style.left = left + 'px';
        box.style.top = top + 'px';
    }

    function shell(titleHtml, bodyHtml, anchor) {
        const overlay = document.createElement('div');
        overlay.className = 'dialog-overlay picker-overlay';
        overlay.innerHTML = `<div class="dialog-box picker-box"><div class="picker-head">`
            + `<div class="dialog-title">${titleHtml}</div>`
            + `<button type="button" class="btn btn-ghost btn-icon" data-pk="close" aria-label="Close">${icon('x')}</button></div>${bodyHtml}</div>`;
        document.body.appendChild(overlay);
        const box = overlay.querySelector('.picker-box');
        requestAnimationFrame(() => { place(box, anchor); box.classList.add('in'); });
        overlay.addEventListener('mousedown', e => { if (e.target === overlay) overlay.remove(); });
        return { overlay, box };
    }

    // Resolves null if the overlay disappears for any reason (Esc, backdrop, ✕).
    function whenGone(overlay, resolve) {
        const mo = new MutationObserver(() => { if (!overlay.isConnected) { mo.disconnect(); resolve(null); } });
        mo.observe(document.body, { childList: true });
    }

    function openPicker({ title, sections, value, multi = false, open = false, anchor = null, recentKey = '' }) {
        return new Promise(resolve => {
            const selected = new Set((multi ? (Array.isArray(value) ? value : []) : (value ? [value] : [])).map(String));
            const recent = recentGet(recentKey);
            const secs = [...sections];
            if (recent.length) {
                const known = new Set(secs.flatMap(s => s.values.map(v => v.value.toLowerCase())));
                const rv = recent.filter(v => known.has(v.toLowerCase())).map(value => ({ value }));
                if (rv.length) secs.unshift({ section: 'Recent', values: rv });
            }
            const { overlay, box } = shell(esc(title), `
                <input type="search" class="picker-search" placeholder="${open ? 'Search or type a value' : 'Search'}" autocomplete="off" aria-label="Search">
                <div class="picker-list" role="listbox"></div>
                <div class="picker-foot">
                    <button type="button" class="btn btn-ghost" data-pk="clear">Clear</button>
                    ${multi ? '<button type="button" class="btn btn-gold" data-pk="done">Done</button>' : ''}
                </div>`, anchor);
            const list = box.querySelector('.picker-list');
            const search = box.querySelector('.picker-search');
            let done = false;
            const finish = res => { if (done) return; done = true; if (res && res.value) recentPush(recentKey, [].concat(res.value)); overlay.remove(); resolve(res); };
            whenGone(overlay, r => { if (!done) { done = true; resolve(r); } });

            function paint() {
                const q = search.value.trim().toLowerCase();
                const rank = v => { const l = v.toLowerCase(); return l.startsWith(q) ? 0 : (l.split(/\s+/).some(w => w.startsWith(q)) ? 1 : 2); };
                let html = '';
                let any = false, exact = false;
                for (const s of secs) {
                    const vals = s.values.filter(v => !q || v.value.toLowerCase().includes(q))
                        .sort((a, b) => q ? rank(a.value) - rank(b.value) : 0);
                    if (!vals.length) continue;
                    any = true;
                    html += `<div class="picker-section">${esc(s.section)}</div><div class="picker-items">`
                        + vals.map(v => {
                            if (v.value.toLowerCase() === q) exact = true;
                            const on = selected.has(v.value);
                            return `<button type="button" class="picker-item${on ? ' on' : ''}" role="option" aria-selected="${on}" data-v="${esc(v.value)}">`
                                + `${on ? icon('check', { size: 14 }) : ''}${esc(v.value)}${v.count ? `<span class="picker-count">${v.count}</span>` : ''}</button>`;
                        }).join('') + '</div>';
                }
                if (open && q && !exact) html = `<button type="button" class="picker-use" data-v="${esc(search.value.trim())}">Use “${esc(search.value.trim())}”</button>` + html;
                if (!any && !(open && q)) html = '<div class="picker-empty">Nothing matches</div>';
                // Values that are set but not in any list stay visible, so they can be unselected.
                const listed = new Set(secs.flatMap(s => s.values.map(v => v.value)));
                const extra = [...selected].filter(v => !listed.has(v) && (!q || v.toLowerCase().includes(q)));
                if (extra.length) html = `<div class="picker-section">Current (not in a list)</div><div class="picker-items">`
                    + extra.map(v => `<button type="button" class="picker-item on" data-v="${esc(v)}">${icon('check', { size: 14 })}${esc(v)}</button>`).join('') + '</div>' + html;
                list.innerHTML = html;
            }
            paint();
            search.addEventListener('input', paint);
            search.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const first = list.querySelector('.picker-use, .picker-item');
                    if (first) first.click();
                } else if (e.key === 'Backspace' && multi && !search.value && selected.size) {
                    selected.delete([...selected].pop()); paint();
                }
            });
            box.addEventListener('click', e => {
                const b = e.target.closest('[data-v], [data-pk]');
                if (!b) return;
                if (b.dataset.pk === 'close') return overlay.remove();
                if (b.dataset.pk === 'clear') return finish({ value: multi ? [] : '' });
                if (b.dataset.pk === 'done') return finish({ value: [...selected] });
                const v = b.dataset.v;
                if (!multi) return finish({ value: v });
                selected.has(v) ? selected.delete(v) : selected.add(v);
                if (b.classList.contains('picker-use')) search.value = '';
                paint();
            });
            requestAnimationFrame(() => { if (!isSheet()) search.focus(); });
        });
    }

    function openMenu(anchor, items) {
        const body = `<div class="picker-menu" role="menu">${items.map((it, i) =>
            `<button type="button" role="menuitem" class="picker-menu-item${it.danger ? ' danger' : ''}" data-i="${i}"${it.disabled ? ' disabled' : ''}>`
            + `${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span></button>`).join('')}</div>`;
        const { overlay, box } = shell('Actions', body, anchor);
        box.classList.add('menu');
        box.addEventListener('click', e => {
            const b = e.target.closest('[data-pk], [data-i]');
            if (!b) return;
            if (b.dataset.pk === 'close') return overlay.remove();
            const it = items[+b.dataset.i];
            overlay.remove();
            if (it && it.run) setTimeout(() => it.run(), 0);
        });
    }

    global.openPicker = openPicker;
    global.openMenu = openMenu;
})(window);
