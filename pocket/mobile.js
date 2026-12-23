// ── MOBILE NAVIGATION (F5.3) ──────────────────────────────────────────────────
// Below 760 px the Forge shows one pane at a time: files -> entries -> editor.
// state.mobilePane holds which one; CSS (body[data-mpane]) does the showing and
// hiding. The browser Back button walks the same chain through history.pushState.
// This file only adds navigation chrome and wraps openFile/selectEntry/newEntry;
// it never touches app.js or the editors' logic. On wide screens the chrome is
// display:none and the wrappers do nothing visible.
(function () {
    const PANES = ['files', 'entries', 'editor'];
    const narrow = () => window.matchMedia('(max-width: 760px)').matches;
    const $ = id => document.getElementById(id);

    state.mobilePane = 'files';

    // ── CHROME ────────────────────────────────────────────────────────────────
    const top = document.createElement('div');
    top.id = 'mobTop';
    top.innerHTML = '<button type="button" class="mob-back" id="mobBack" aria-label="Back">' + icon('arrow-left') + '</button>'
        + '<div class="mob-title" id="mobTitle">Forge</div>';

    const bottom = document.createElement('div');
    bottom.id = 'mobBottom';
    bottom.innerHTML = '<div class="mob-status"><span class="status-dot" id="mobDot"></span><span id="mobStatus"></span></div>'
        + '<button type="button" class="btn btn-green" id="mobNew">' + icon('plus') + 'New</button>'
        + '<button type="button" class="btn btn-ghost" id="mobUndo" aria-label="Undo">' + icon('undo-2') + 'Undo</button>'
        + '<button type="button" class="btn btn-ghost" id="mobMore" aria-label="More actions" aria-haspopup="true" aria-expanded="false">' + icon('ellipsis') + '</button>';

    const fab = document.createElement('button');   // floating New on the entry list (CSS shows it there only)
    fab.type = 'button'; fab.className = 'fab-new'; fab.id = 'mobFab';
    fab.innerHTML = icon('plus') + 'New';
    document.body.appendChild(fab);

    const sheet = document.createElement('div');
    sheet.id = 'mobSheet';
    sheet.className = 'hidden';
    sheet.innerHTML = '<div class="mob-sheet-box" role="menu" id="mobSheetBox"></div>';

    const appBody = document.querySelector('.app-body');
    document.body.insertBefore(top, appBody);
    document.body.appendChild(bottom);
    document.body.appendChild(sheet);

    // ── PANES ─────────────────────────────────────────────────────────────────
    function titleFor(pane) {
        if (pane === 'files') return 'Forge';
        const file = state.currentFile ? state.currentFile.replace(/\.json$/, '') : 'Entries';
        if (pane === 'entries') return file;
        const t = document.querySelector('#fieldEditor .entry-title');
        return (t && (t.value !== undefined ? t.value : t.textContent).trim()) || file;
    }
    function paint() {
        document.body.dataset.mpane = state.mobilePane;
        $('mobTitle').textContent = titleFor(state.mobilePane);
        $('mobBack').style.visibility = state.mobilePane === 'files' ? 'hidden' : 'visible';
        $('mobUndo').style.display = state.mobilePane === 'editor' ? '' : 'none';
        $('mobNew').style.display = state.mobilePane === 'files' ? 'none' : '';
    }
    // push=true for a forward move (adds a history step); popstate repaints without pushing.
    function go(pane, push) {
        if (!PANES.includes(pane) || pane === state.mobilePane) return paint();
        const forward = PANES.indexOf(pane) > PANES.indexOf(state.mobilePane);
        state.mobilePane = pane;
        if (push && forward) { try { history.pushState({ forgePane: pane }, ''); } catch (e) { } }
        paint();
        closeSheet();
    }
    try { history.replaceState({ forgePane: 'files' }, ''); } catch (e) { }
    window.addEventListener('popstate', e => {
        const pane = e.state && e.state.forgePane;
        state.mobilePane = PANES.includes(pane) ? pane : 'files';
        paint();
        closeSheet();
    });
    $('mobBack').addEventListener('click', () => {
        // Prefer real history so Back and the arrow agree; fall back when there is none.
        if (history.state && history.state.forgePane && history.state.forgePane !== 'files') history.back();
        else go(PANES[Math.max(0, PANES.indexOf(state.mobilePane) - 1)], false);
    });

    // ── HOOKS ─────────────────────────────────────────────────────────────────
    // Wrapped by reassigning the globals: inline onclick handlers and app.js's own
    // calls both resolve through the global scope, so they pick the wrappers up.
    const _openFile = window.openFile;
    window.openFile = async function (filename) {
        const r = await _openFile.apply(this, arguments);
        if (narrow() && state.currentFile === filename && state.mobilePane === 'files') go('entries', true);
        return r;
    };
    const _selectEntry = window.selectEntry;
    window.selectEntry = function (index) {
        const r = _selectEntry.apply(this, arguments);
        if (narrow() && index >= 0 && state.mobilePane !== 'editor') {
            if (state.mobilePane === 'files') go('entries', true);
            go('editor', true);
        } else paint();
        return r;
    };
    const _newEntry = window.newEntry;
    window.newEntry = function () {
        const r = _newEntry.apply(this, arguments);
        if (narrow() && state.currentIndex >= 0 && state.mobilePane !== 'editor') {
            if (state.mobilePane === 'files') go('entries', true);
            go('editor', true);
        }
        return r;
    };

    // ── MIRRORS (bottom bar follows the desktop controls) ─────────────────────
    function mirror() {
        const st = $('statusText'), dot = $('statusDot');
        if (st) $('mobStatus').textContent = st.textContent;
        if (dot) $('mobDot').className = dot.className;
        const nw = $('btnNew'), un = $('btnUndo');
        if (nw) { $('mobNew').disabled = nw.disabled; $('mobFab').disabled = nw.disabled; }
        if (un) $('mobUndo').disabled = un.disabled;
        $('mobTitle').textContent = titleFor(state.mobilePane);
    }
    const watch = (el, opts) => { if (el) new MutationObserver(mirror).observe(el, opts); };
    watch($('statusText'), { childList: true, characterData: true, subtree: true });
    watch($('statusDot'), { attributes: true, attributeFilter: ['class'] });
    watch($('btnNew'), { attributes: true, attributeFilter: ['disabled'] });
    watch($('btnUndo'), { attributes: true, attributeFilter: ['disabled'] });
    watch($('fieldEditor'), { childList: true });
    watch($('toolbarTitle'), { childList: true, characterData: true, subtree: true });

    // ── BOTTOM BAR ACTIONS ────────────────────────────────────────────────────
    $('mobNew').addEventListener('click', () => { const b = $('btnNew'); if (b && !b.disabled) b.click(); });
    $('mobFab').addEventListener('click', () => { const b = $('btnNew'); if (b && !b.disabled) b.click(); });
    $('mobUndo').addEventListener('click', () => { const b = $('btnUndo'); if (b && !b.disabled) b.click(); });

    // ── OVERFLOW MENU: the rest of the header actions ─────────────────────────
    // A header button hidden by inline style (pocket-ui.js hides some) is left out.
    function visible(el) { return el && el.style.display !== 'none'; }
    function nightOn() { return document.documentElement.dataset.theme === 'night'; }
    function menuItems() {
        const items = [];
        const add = (label, ic, el, fn) => { if (el && visible(el)) items.push({ label, ic, disabled: !!el.disabled, run: fn || (() => el.click()) }); };
        const sep = () => { if (items.length && items[items.length - 1] !== 'sep') items.push('sep'); };
        add('Redo', 'redo-2', $('btnRedo'));
        add('Reload file', 'refresh-cw', $('btnReload'));
        add('Backups', 'history', $('btnBackups'));
        add('Changes (git)', 'git-commit-horizontal', $('btnChanges'));
        add('Alerts', 'triangle-alert', $('btnAlerts'));
        items.push({ label: 'Search all files', ic: 'search', disabled: false, run: () => { if (typeof openGlobalSearch === 'function') openGlobalSearch(); } });
        sep();
        // Night is one tap from anywhere: a dark plane is no place to hunt through Settings.
        if (typeof toggleNight === 'function') items.push({ label: 'Night mode', ic: 'moon', note: nightOn() ? 'On' : 'Off', pressed: nightOn(), disabled: false, run: toggleNight });
        add('Settings', 'settings', document.querySelector('.titlebar-settings-btn'));
        sep();
        items.push({ label: 'Monster Forge', ic: 'skull', disabled: false, run: () => { location.href = 'monster-forge.html'; } });
        items.push({ label: 'God Ranks', ic: 'crown', disabled: false, run: () => { location.href = 'god-ranks.html'; } });
        if (items[items.length - 1] === 'sep') items.pop();
        return items;
    }
    function openSheet() {
        const box = $('mobSheetBox');
        box.innerHTML = '';
        for (const it of menuItems()) {
            if (it === 'sep') { const hr = document.createElement('div'); hr.className = 'mob-sheet-sep'; hr.setAttribute('role', 'separator'); box.appendChild(hr); continue; }
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'mob-sheet-item';
            b.setAttribute('role', it.pressed === undefined ? 'menuitem' : 'menuitemcheckbox');
            if (it.pressed !== undefined) b.setAttribute('aria-checked', it.pressed ? 'true' : 'false');
            b.innerHTML = (it.ic && typeof icon === 'function' ? icon(it.ic) : '') + '<span></span>' + (it.note ? '<span class="mob-sheet-note"></span>' : '');
            b.querySelector('span').textContent = it.label;
            if (it.note) b.querySelector('.mob-sheet-note').textContent = it.note;
            b.disabled = it.disabled;
            b.addEventListener('click', () => { closeSheet(); it.run(); });
            box.appendChild(b);
        }
        sheet.classList.remove('hidden');
        $('mobMore').setAttribute('aria-expanded', 'true');
        const first = box.querySelector('.mob-sheet-item:not(:disabled)');
        if (first) first.focus({ preventScroll: true });
    }
    function closeSheet() {
        if (sheet.classList.contains('hidden')) return;
        sheet.classList.add('hidden');
        $('mobMore').setAttribute('aria-expanded', 'false');
    }
    $('mobMore').addEventListener('click', () => sheet.classList.contains('hidden') ? openSheet() : closeSheet());
    sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

    // ── BAR HEIGHT: --mob-bar carries the bottom bar's real height (safe area
    // included) so the floating New button and the toasts sit just above it.
    // 0 when the bar is hidden (wide screens, keyboard up).
    function measureBar() { document.documentElement.style.setProperty('--mob-bar', bottom.offsetHeight + 'px'); }
    if (window.ResizeObserver) new ResizeObserver(measureBar).observe(bottom);
    window.addEventListener('resize', measureBar);

    paint();
    mirror();
    measureBar();
})();

// ── SWIPE BETWEEN ENTRIES ────────────────────────────────────────────────────
// A horizontal swipe on the sheet's header (not the body, which would fight text
// selection) steps to the next / previous entry: >= 60px across, < 30px vertical.
(function () {
    const host = document.getElementById('fieldEditor');
    if (!host) return;
    let x0 = 0, y0 = 0, tracking = false;
    host.addEventListener('touchstart', e => {
        tracking = !!e.target.closest('.sheet-header') && !e.target.closest('input, button, .sh-chip');
        if (!tracking) return;
        x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    host.addEventListener('touchend', e => {
        if (!tracking) return;
        tracking = false;
        const t = e.changedTouches[0];
        const dx = t.clientX - x0, dy = t.clientY - y0;
        if (Math.abs(dx) < 60 || Math.abs(dy) > 30) return;
        const btn = host.querySelector(`[data-act="nav"][data-d="${dx < 0 ? 1 : -1}"]`);
        if (btn) btn.click();
    }, { passive: true });
})();

// ── KEYBOARD: keep the focused field in view ─────────────────────────────────
// When the on-screen keyboard opens, scroll the field into the visible strip above
// it. iOS covers the page without shrinking it, so --kb carries the keyboard's
// height for the scroll areas' bottom padding (CSS, phone block in ui.css).
(function () {
    const vv = window.visualViewport;
    const narrow = () => window.matchMedia('(max-width: 760px)').matches;
    const isField = el => el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|range|color|button)$/.test(el.type);
    let timer = 0;
    function reveal() {
        clearTimeout(timer);
        timer = setTimeout(() => {
            const el = document.activeElement;
            if (!narrow() || !isField(el)) return;
            const sc = el.closest('.fields-scroll, .entry-scroll, .sidebar-files');
            if (!sc) return;
            const box = sc.getBoundingClientRect(), r = el.getBoundingClientRect();
            const bar = document.getElementById('insertBar');
            const floor = (vv ? vv.offsetTop + vv.height : window.innerHeight) - (bar && !bar.hidden ? bar.offsetHeight : 0);
            const top = box.top, bottom = Math.min(box.bottom, floor);
            if (r.top >= top + 8 && r.bottom <= bottom - 8) return;
            sc.scrollBy({ top: r.top + r.height / 2 - (top + bottom) / 2, behavior: 'smooth' });
        }, 250);
    }
    document.addEventListener('focusin', reveal);
    if (vv) {
        const pad = () => document.documentElement.style.setProperty('--kb', Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px');
        vv.addEventListener('resize', () => { pad(); reveal(); });
        vv.addEventListener('scroll', pad);
        pad();
    }
})();
