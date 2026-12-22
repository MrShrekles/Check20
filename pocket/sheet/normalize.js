// ── NORMALIZE ON COMMIT ───────────────────────────────────────────────────────
// Light cleanup applied to the ONE field the user just edited, and only for
// choice fields (pick / multi / suggest): trim, collapse runs of spaces, snap the
// case to a matching option, apply the field's case rule. Never used on prose,
// titles or dice, and never run in bulk (the Normalize tool does that, with a
// preview). Pure, so it is tested in Node.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.FORGE_NORMALIZE = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function one(s, options, caseMode) {
        let v = String(s).replace(/\s+/g, ' ').trim();
        if (!v) return '';
        const hit = (options || []).find(o => String(o).toLowerCase() === v.toLowerCase());
        if (hit !== undefined) return String(hit);
        if (caseMode === 'lower') return v.toLowerCase();
        if (caseMode === 'title') return v.replace(/\b\w/g, c => c.toUpperCase());
        return v;
    }

    // opts: { options: string[], case: 'asis'|'lower'|'title', kind, store, sep }
    function normalizeValue(value, opts = {}) {
        if (typeof value !== 'string') return value;
        if (/[\r\n]/.test(value)) return value;   // multi-line text is prose, never a choice: leave it alone
        const kind = opts.kind;
        if (kind === 'multi' && (opts.store || 'csv') === 'csv') {
            const sep = opts.sep || ', ';
            const seen = new Set();
            const parts = [];
            for (const p of value.split(/\s*,\s*/)) {
                const n = one(p, opts.options, opts.case);
                if (n && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); parts.push(n); }
            }
            return parts.join(sep);
        }
        return one(value, opts.options, opts.case);
    }

    return { normalizeValue };
});
