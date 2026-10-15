/* Appearance: dark or light, and the text size. Shared by the companion's
   pages; the Gaslight table does the same in gaslight/scripts/theme.js.

   Both apps keep the choice in the SAME two localStorage keys, so a choice
   made on one carries to the other on the same device:

     gaslight.theme      'dark' | 'light'
     gaslight.textsize   .9 | 1 | 1.12 | 1.26   (written to --fs on <html>)

   The inline script in each page's <head> applies both before first paint.
   This file only draws the controls and handles changes: any element with
   [data-appearance-controls] gets a theme switch and the four sizes. A change
   made in another tab (the table, open beside the phone app on a laptop)
   arrives through the storage event and is applied here too. */

(function () {
    'use strict';

    const THEME_KEY = 'gaslight.theme';
    const FS_KEY = 'gaslight.textsize';
    const SIZES = [['Small', 0.9], ['Normal', 1], ['Large', 1.12], ['Larger', 1.26]];
    // The browser chrome colour, matching each theme's page.
    const CHROME = { dark: '#1b2c2c', light: '#e9dfc6' };

    const clampFs = v => {
        const n = Number(v);
        return Number.isFinite(n) && n ? Math.min(1.4, Math.max(0.85, n)) : 1;
    };
    const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
    const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

    const theme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
    const textSize = () => clampFs(getComputedStyle(document.documentElement).getPropertyValue('--fs') || read(FS_KEY));

    function applyTheme(name) {
        const t = name === 'light' ? 'light' : 'dark';
        document.documentElement.dataset.theme = t;
        document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', CHROME[t]));
        refresh();
        return t;
    }

    function applyTextSize(v) {
        const n = clampFs(v);
        document.documentElement.style.setProperty('--fs', String(n));
        refresh();
        return n;
    }

    function setTheme(name) { write(THEME_KEY, applyTheme(name)); }
    function setTextSize(v) { write(FS_KEY, String(applyTextSize(v))); }

    function controlsHtml() {
        const t = theme(), fs = textSize();
        const on = c => (c ? ' is-sel' : '');
        return `
            <div class="appearance-row">
                <span class="appearance-label" id="appearance-theme-label">Theme</span>
                <div class="appearance-seg" role="group" aria-labelledby="appearance-theme-label">
                    <button type="button" class="appearance-btn${on(t === 'dark')}" data-theme-pick="dark" aria-pressed="${t === 'dark'}">Dark</button>
                    <button type="button" class="appearance-btn${on(t === 'light')}" data-theme-pick="light" aria-pressed="${t === 'light'}">Light</button>
                </div>
            </div>
            <div class="appearance-row">
                <span class="appearance-label" id="appearance-fs-label">Text size</span>
                <div class="appearance-seg" role="group" aria-labelledby="appearance-fs-label">
                    ${SIZES.map(([label, v]) => `<button type="button" class="appearance-btn${on(Math.abs(fs - v) < 0.005)}" data-fs-pick="${v}" aria-pressed="${Math.abs(fs - v) < 0.005}">${label}</button>`).join('')}
                </div>
            </div>`;
    }

    function mount(el) {
        el.innerHTML = controlsHtml();
        if (el.dataset.appearanceWired) return;
        el.dataset.appearanceWired = '1';
        el.addEventListener('click', e => {
            const t = e.target.closest('[data-theme-pick]');
            if (t) return setTheme(t.dataset.themePick);
            const f = e.target.closest('[data-fs-pick]');
            if (f) setTextSize(f.dataset.fsPick);
        });
    }

    function refresh() {
        document.querySelectorAll('[data-appearance-controls]').forEach(mount);
    }

    // Another tab (the table, or another companion page) changed it.
    window.addEventListener('storage', e => {
        if (e.key === THEME_KEY) applyTheme(e.newValue);
        if (e.key === FS_KEY) applyTextSize(e.newValue);
    });

    function boot() {
        applyTheme(read(THEME_KEY) || theme());   // also sets the chrome colour
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    window.Appearance = { theme, textSize, setTheme, setTextSize, refresh, SIZES };
})();
