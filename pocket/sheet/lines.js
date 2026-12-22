// Lines view core: pure logic for editing one group of entries as lines of text.
(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.FORGE_LINES = api;
})(typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : null), function () {

    function asKeys(groupBy) { return Array.isArray(groupBy) ? groupBy : (groupBy ? [groupBy] : []); }

    function groupKeyOf(entry, groupBy) {
        return asKeys(groupBy).map(k => entry && entry[k] != null ? String(entry[k]) : '').join(' / ');
    }

    function listGroups(data, groupBy) {
        const keys = asKeys(groupBy), out = [], seen = new Map();
        for (const e of data || []) {
            const key = groupKeyOf(e, keys);
            let g = seen.get(key);
            if (!g) {
                const values = {};
                for (const k of keys) values[k] = e && e[k] != null ? e[k] : '';
                g = { key, values, count: 0 };
                seen.set(key, g); out.push(g);
            }
            g.count++;
        }
        return out;
    }

    function lineOf(entry, lineFields, sep) {
        return lineFields.map(f => entry[f] == null ? '' : String(entry[f])).join(sep).trim();
    }

    function linesFor(entries, match, lineFields, sep) {
        return (entries || []).filter(match).map(e => lineOf(e, lineFields, sep)).filter(l => l !== '').join('\n');
    }

    // Returns { values: {field: value}, warnings: [] } for the fields present in the line.
    function parseLine(line, lineFields, sep, base, label) {
        const n = lineFields.length, warnings = [];
        let parts = n === 1 ? [line] : line.split(sep);
        if (parts.length > n) parts = parts.slice(0, n - 1).concat(parts.slice(n - 1).join(sep));
        parts = parts.map(p => p.trim());
        const values = {};
        for (let i = 0; i < parts.length; i++) {
            const f = lineFields[i], old = base[f], p = parts[i];
            if (typeof old === 'number') {
                const num = Number(p);
                if (p !== '' && Number.isFinite(num)) values[f] = num;
                else warnings.push(`"${label}": "${p}" is not a number for ${f}; kept ${old}`);
            } else values[f] = p;
        }
        return { values, warnings };
    }

    function applyLines(data, match, makeEntry, lineFields, sep, text) {
        const warnings = [];
        const idxs = [];
        data.forEach((e, i) => { if (match(e)) idxs.push(i); });
        // participating = group entries with a non-blank line (blank ones are never touched)
        const part = idxs.filter(i => lineOf(data[i], lineFields, sep) !== '');
        const oldLines = part.map(i => lineOf(data[i], lineFields, sep));
        const newLines = String(text == null ? '' : text).split(/\r?\n/).map(l => l.trim()).filter(l => l !== '');

        const newMatch = new Array(newLines.length).fill(-1);
        const oldUsed = new Array(part.length).fill(false);
        newLines.forEach((line, ni) => {
            const oi = oldLines.findIndex((o, k) => !oldUsed[k] && o === line);
            if (oi >= 0) { oldUsed[oi] = true; newMatch[ni] = oi; }
        });
        const freeOld = [];
        oldUsed.forEach((u, k) => { if (!u) freeOld.push(k); });
        let added = 0, changed = 0, pairPos = 0;

        const seq = newLines.map((line, ni) => {
            if (newMatch[ni] >= 0) return data[part[newMatch[ni]]];
            if (pairPos < freeOld.length) {
                const entry = data[part[freeOld[pairPos++]]];
                const { values, warnings: w } = parseLine(line, lineFields, sep, entry, line);
                warnings.push(...w);
                const next = Object.assign({}, entry);
                let diff = false;
                for (const f of Object.keys(values)) {
                    if (next[f] !== values[f]) { next[f] = values[f]; diff = true; }
                }
                if (!diff) return entry;
                changed++;
                return next;
            }
            const entry = Object.assign({}, makeEntry());
            for (const f of lineFields) if (entry[f] === undefined) entry[f] = '';
            const { values, warnings: w } = parseLine(line, lineFields, sep, entry, line);
            warnings.push(...w);
            Object.assign(entry, values);
            added++;
            return entry;
        });
        const removed = freeOld.length - Math.min(freeOld.length, pairPos);

        const slotSet = new Set(part);
        const lastGroup = idxs.length ? idxs[idxs.length - 1] : -1;
        const out = [];
        let si = 0;
        const flush = () => { while (si < seq.length) out.push(seq[si++]); };
        for (let i = 0; i < data.length; i++) {
            if (slotSet.has(i)) { if (si < seq.length) out.push(seq[si++]); }
            else out.push(data[i]);
            if (i === lastGroup) flush();
        }
        flush(); // empty group: append at end
        return { data: out, added, removed, changed, warnings };
    }

    return { linesFor, applyLines, groupKeyOf, listGroups };
});
