// ── SHEET OPTION SOURCES ──────────────────────────────────────────────────────
// Turns a field's "options" (see config/schemas/README.md) into the sections the
// picker shows: Vocabulary first (canonical spelling), then values already used in
// the open file, then values from another file. Pure: everything it needs from the
// page is passed in as `ctx`, so it runs in Node tests too.
//
//   ctx.vocab(name)          -> string[]   FORGE_VOCAB lists ('checks', 'damageTypes', ...)
//   ctx.extra(key)           -> string[]   config/vocab-extra.json
//   ctx.glossary(type)       -> string[]   glossary terms of one type
//   ctx.local(statsPath, split) -> [[value, count]]   values used at that path in the open file
//   ctx.remote(file, path, split) -> Promise<[[value, count]]>   same, in another data file
//   ctx.caseMode             -> 'asis' | 'lower' | 'title'
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.FORGE_SOURCES = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PREFIXES = ['vocab:', 'extra:', 'glossary:', 'file:'];
    const isSource = s => typeof s === 'string' && PREFIXES.some(p => s.startsWith(p));

    // "effects.2.range" -> "effects[].range" (the path shape field statistics use)
    const toStatsPath = path => String(path).replace(/\.\d+(?=\.|$)/g, '[]');

    // Walk entries along a stats path and tally the string values found there.
    // With split, comma-separated strings count once per item.
    function tally(entries, statsPath, split) {
        const segs = statsPath.split('.').flatMap(p => p.endsWith('[]') ? [p.slice(0, -2), '[]'] : [p]);
        const counts = new Map();
        const add = v => {
            if (v === null || v === undefined || typeof v === 'object') return;
            const s = String(v).trim();
            if (!s) return;
            const parts = split ? s.split(/\s*,\s*/).filter(Boolean) : [s];
            for (const p of parts) counts.set(p, (counts.get(p) || 0) + 1);
        };
        const walk = (node, i) => {
            if (node === undefined || node === null) return;
            if (i === segs.length) { add(node); return; }
            const seg = segs[i];
            if (seg === '[]') { if (Array.isArray(node)) node.forEach(n => walk(n, i + 1)); return; }
            if (Array.isArray(node)) { node.forEach(n => walk(n, i)); return; }
            if (typeof node === 'object') walk(node[seg], i + 1);
        };
        entries.forEach(e => walk(e, 0));
        return [...counts.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
    }

    function applyCase(value, mode) {
        if (mode === 'lower') return value.toLowerCase();
        if (mode === 'title') return value.replace(/\b\w/g, c => c.toUpperCase());
        return value;
    }

    // Returns [{ section, values: [{ value, count? }] }]; empty sections are dropped.
    async function resolveSources(options, ctx, field = {}) {
        const list = options == null ? [] : (Array.isArray(options) ? options : [options]);
        const split = field.kind === 'multi' && (field.store || 'csv') === 'csv';
        const sections = [];
        const literal = [];
        const push = (section, values) => {
            if (!values.length) return;
            let s = sections.find(x => x.section === section);
            if (!s) sections.push(s = { section, values: [] });
            s.values.push(...values);
        };

        for (const src of list) {
            if (!isSource(src)) { literal.push({ value: String(src) }); continue; }
            if (src.startsWith('vocab:')) push('Vocabulary', (ctx.vocab(src.slice(6)) || []).map(value => ({ value })));
            else if (src.startsWith('extra:')) push('Vocabulary', (ctx.extra(src.slice(6)) || []).map(value => ({ value })));
            else if (src.startsWith('glossary:')) push('Vocabulary', (ctx.glossary(src.slice(9)) || []).map(value => ({ value })));
            else if (src === 'file:values') push('Used in this file', (ctx.local(ctx.statsPath, split) || []).map(([value, count]) => ({ value, count })));
            else {
                const m = src.match(/^file:([^:]+):(.+)$/);
                if (m) push('From ' + m[1], ((await ctx.remote(m[1], m[2], split)) || []).map(([value, count]) => ({ value, count })));
            }
        }
        if (literal.length) {
            const v = sections.find(x => x.section === 'Vocabulary');
            if (v) v.values.unshift(...literal); else sections.unshift({ section: 'Vocabulary', values: literal });
        }

        // Dedupe case-insensitively across sections; the earlier section's spelling wins.
        const seen = new Set();
        const out = [];
        for (const s of sections) {
            const vals = [];
            for (const v of s.values) {
                const shown = applyCase(String(v.value), ctx.caseMode || 'asis');
                const k = shown.toLowerCase();
                if (seen.has(k)) continue;
                seen.add(k);
                vals.push({ value: shown, count: v.count });
            }
            if (vals.length) out.push({ section: s.section, values: vals });
        }
        return out;
    }

    return { resolveSources, tally, toStatsPath, applyCase, isSource };
});
