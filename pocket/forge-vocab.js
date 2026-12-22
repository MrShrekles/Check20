// ── FORGE VOCABULARY ──────────────────────────────────────────────────────────
// The Forge's dropdowns draw from the repo's own vocabulary rule: rulebook TERMS
// live in glossary.json, machine vocabulary (rarity ladder, check keys) lives in
// vocab.json (read through the site's /shared/arc-vocab.js), damage types are the
// keys of damage.json, and context subsets live in config/vocab-extra.json.
// Editors must not hardcode these lists - they drifted from the glossary before.
(function (global) {
    'use strict';

    let glossary = [], conditionList = [], damage = {}, extra = {}, loaded = null;

    const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const listOf = json => Array.isArray(json) ? json : (Object.values(json || {}).find(Array.isArray) || []);
    const getJson = url => fetch(url).then(r => r.ok ? r.json() : Promise.reject(url + ' ' + r.status));
    const terms = type => glossary.filter(g => g.type === type).map(g => g.term);

    function load() {
        if (loaded) return loaded;
        loaded = Promise.all([
            getJson('../data/glossary.json').then(j => { glossary = listOf(j); }),
            getJson('../data/conditions.json').then(j => { conditionList = listOf(j); }),
            getJson('../data/damage.json').then(j => { damage = j || {}; }),
            getJson('config/vocab-extra.json').then(j => { extra = j || {}; }),
            global.ARC_VOCAB ? global.ARC_VOCAB.load() : null,
        ]).catch(err => console.warn('[FORGE_VOCAB] partial load:', err));
        return loaded;
    }

    const arc = () => global.ARC_VOCAB;

    global.FORGE_VOCAB = {
        load,
        checks: () => terms('check'),
        checkCategories: () => [...new Set((arc()?.data.checks || []).map(c => c.category).filter(Boolean))],
        conditions: () => conditionList.map(c => ({ name: c.name, category: c.category })),
        actions: () => terms('action'),
        ranges: () => terms('range').map(t => t.replace(/ Range$/, '')),
        sizes: () => terms('size'),
        properties: () => terms('property'),
        damageTypes: () => Object.keys(damage.types || {}),
        rarities: () => (arc()?.ladder() || []).slice(),
        retiredRarities: () => ({ ...(arc()?.data.rarity?.retired || {}) }),
        extra: key => (extra[key] || []).slice(),
        // Object-valued entries (cost tables, hints keyed by type). Arrays inside are copied too.
        extraMap: key => Object.fromEntries(Object.entries(extra[key] || {}).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v])),
        aliases: () => ({ ...(extra.aliases || {}) }),
    };

    // <option> HTML for a vocabulary list. A current value that is not in the list
    // stays selected and is labelled, so opening an entry never silently rewrites it.
    global.vocabSelectOptions = function (list, current, { blank = true } = {}) {
        const cur = current == null ? '' : String(current);
        const opts = [];
        if (blank) opts.push(`<option value="" ${cur === '' ? 'selected' : ''}>-</option>`);
        for (const o of list) opts.push(`<option value="${esc(o)}" ${o === cur ? 'selected' : ''}>${esc(o)}</option>`);
        if (cur !== '' && !list.includes(cur))
            opts.push(`<option value="${esc(cur)}" selected>${esc(cur)} (not in vocabulary)</option>`);
        return opts.join('');
    };
})(window);
