// ── ACCESSIBILITY LAYER ──────────────────────────────────────────────────────
// Every dialog in the Forge is a .dialog-overlay, either static in index.html
// (shown/hidden with a `hidden` class) or built on demand and appended to <body>.
// Rather than touch each one, this watches for them opening and gives each:
//   role="dialog" + aria-modal + aria-labelledby, a Tab focus trap, Esc to close,
//   and focus returned to whatever opened it.
// It also labels glyph-only buttons (↶ ↷ ⚙ ✕ ⧉ ⊞) for screen readers.
(function () {
    'use strict';

    // How Esc closes the static dialogs (they have their own callbacks).
    const STATIC_CLOSE = {
        dialogOverlay: () => dialogCancel(),
        promptOverlay: () => promptDone(null),
        conflictOverlay: () => conflictChoose('cancel')
    };
    const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const opened = new Map();   // overlay -> element that had focus before it opened
    let uid = 0;

    function isOpen(el) { return el.isConnected && !el.classList.contains('hidden'); }

    function activate(overlay) {
        if (opened.has(overlay)) return;
        opened.set(overlay, document.activeElement);
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        const title = overlay.querySelector('.dialog-title');
        if (title && !overlay.hasAttribute('aria-labelledby') && !overlay.hasAttribute('aria-label')) {
            if (!title.id) title.id = 'dlg-title-' + (++uid);
            overlay.setAttribute('aria-labelledby', title.id);
        }
        overlay.addEventListener('keydown', onKey);
        const box = overlay.querySelector('.dialog-box') || overlay;
        if (!box.hasAttribute('tabindex')) box.setAttribute('tabindex', '-1');
        // Respect autofocus the dialog already did; otherwise move focus inside.
        if (!overlay.contains(document.activeElement)) (overlay.querySelector(FOCUSABLE) || box).focus();
    }

    function deactivate(overlay) {
        if (!opened.has(overlay)) return;
        const back = opened.get(overlay);
        opened.delete(overlay);
        overlay.removeEventListener('keydown', onKey);
        if (back && back.isConnected && typeof back.focus === 'function') back.focus();
    }

    function onKey(e) {
        const overlay = e.currentTarget;
        if (e.key === 'Escape') {
            e.stopPropagation();
            if (STATIC_CLOSE[overlay.id]) STATIC_CLOSE[overlay.id](); else overlay.remove();
            return;
        }
        if (e.key !== 'Tab') return;
        const items = [...overlay.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
        if (!items.length) { e.preventDefault(); return; }
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    function sweep() {
        document.querySelectorAll('.dialog-overlay').forEach(o => { if (isOpen(o)) activate(o); else deactivate(o); });
        for (const o of [...opened.keys()]) if (!o.isConnected) deactivate(o);
    }

    // Glyph-only buttons get an accessible name from their title (or a fallback).
    const GLYPH_NAMES = { '↶': 'Undo', '↷': 'Redo', '⚙': 'Settings', '✕': 'Close', '⧉': 'Duplicate', '⊞': 'Table view', '↑': 'Move up', '↓': 'Move down' };
    function labelGlyphs() {
        document.querySelectorAll('button:not([aria-label])').forEach(b => {
            const t = b.textContent.trim();
            if (t.length <= 2 && GLYPH_NAMES[t.charAt(0)]) b.setAttribute('aria-label', b.title || GLYPH_NAMES[t.charAt(0)]);
        });
    }

    let queued = false;
    new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; sweep(); labelGlyphs(); });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    sweep(); labelGlyphs();
})();
