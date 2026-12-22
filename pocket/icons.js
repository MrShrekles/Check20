// ── ICONS ─────────────────────────────────────────────────────────────────────
// One icon set (Lucide, inlined by scripts/build-icons.mjs into icons-data.js).
//   icon('settings')                    -> inline <svg>, decorative (aria-hidden)
//   icon('trash-2', { label: 'Delete' }) -> same, with an accessible name
//   <i data-icon="plus"></i>             -> in static HTML; hydrateIcons() fills it in
// Icons inherit currentColor and scale with font size (1.25em), so they follow the
// theme and the user's text-size setting.
(function (global) {
    'use strict';

    const DATA = global.FORGE_ICON_DATA || {};
    const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

    function icon(name, opts = {}) {
        const inner = DATA[name];
        if (inner === undefined) { console.warn('[icons] unknown icon:', name); return ''; }
        const size = opts.size ? ` style="width:${+opts.size}px;height:${+opts.size}px"` : '';
        const a11y = opts.label ? `role="img" aria-label="${esc(opts.label)}"` : 'aria-hidden="true" focusable="false"';
        return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" `
            + `stroke-linecap="round" stroke-linejoin="round" ${a11y}${size}>${inner}</svg>`;
    }

    // Replaces <i data-icon="name"> placeholders (optionally data-label) under root.
    function hydrateIcons(root = document) {
        root.querySelectorAll('i[data-icon]').forEach(el => {
            el.outerHTML = icon(el.dataset.icon, { label: el.dataset.label, size: el.dataset.size });
        });
    }

    // File type -> icon name. The label and dot colour live in TYPE_CONFIG (app.js).
    const TYPE_ICONS = {
        monster: 'skull', weapon: 'sword', armor: 'shield', item: 'backpack', hexgen: 'hexagon',
        class: 'flag', spell: 'sparkles', species: 'leaf', enchanted: 'wand-sparkles',
        enchantedItem: 'gem', medicine: 'flask-conical', quest: 'scroll', traps: 'door-open',
        worldbuilding: 'globe', loot: 'gem', vehicle: 'car', curse: 'moon', surge: 'zap',
        union: 'hammer', progression: 'trending-up', glossary: 'book-open', condition: 'shield-alert', god: 'crown', generic: 'file-json',
    };
    const typeIcon = (type, opts) => icon(TYPE_ICONS[type] || 'file-json', opts);

    global.icon = icon;
    global.hydrateIcons = hydrateIcons;
    global.typeIcon = typeIcon;
    global.TYPE_ICONS = TYPE_ICONS;
    if (typeof document !== 'undefined') hydrateIcons();
})(typeof window !== 'undefined' ? window : globalThis);
