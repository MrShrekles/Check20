// Entry identity and operation diffing, shared by the browser and the server
// (loaded as a script here, required by lib/ in Node) so both sides agree on what
// "the same entry" means.
//
// Identity: the first of name/id/term/label/title, plus _group. Repeats get a #2, #3
// suffix so duplicates pair up in order. Entries with no identity field are
// "anonymous" - they can only be matched by position, so merging is refused for them.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else Object.assign(root, factory());
})(typeof self !== 'undefined' ? self : this, function () {
    const ID_FIELDS = ['name', 'id', 'term', 'label', 'title'];

    function keyEntries(entries) {
        const seen = new Map();
        return entries.map((e, i) => {
            let id = null;
            for (const f of ID_FIELDS) if (e && e[f] !== undefined && e[f] !== '') { id = `${f}:${e[f]}`; break; }
            let key = `${(e && e._group) || ''}|${id === null ? '#idx' + i : id}`;
            const n = (seen.get(key) || 0) + 1;
            seen.set(key, n);
            if (n > 1) key += `#${n}`;
            return { key, entry: e, anon: id === null };
        });
    }

    const label = e => { for (const f of ID_FIELDS) if (e && e[f]) return String(e[f]).slice(0, 60); return '(unnamed)'; };

    // Operations that turn `baseline` into `current`:
    //   delete  { key, name, before }
    //   set     { key, name, before, entry }   (whole entry replaced)
    //   insert  { key, name, entry, afterKey } (afterKey: preceding entry, or null)
    //   reorder { keys }                       (shared entries in their new order)
    // Returns null when entries cannot be matched safely (anonymous entries).
    function computeOps(baseline, current) {
        const kb = keyEntries(baseline), kc = keyEntries(current);
        if (kb.some(k => k.anon) || kc.some(k => k.anon)) return null;
        const baseMap = new Map(kb.map(k => [k.key, k.entry]));
        const curMap = new Map(kc.map(k => [k.key, k.entry]));
        const ops = [];
        for (const k of kb) if (!curMap.has(k.key)) ops.push({ op: 'delete', key: k.key, name: label(k.entry), before: JSON.stringify(k.entry) });
        for (const k of kc) {
            const before = baseMap.get(k.key);
            if (before !== undefined && JSON.stringify(before) !== JSON.stringify(k.entry))
                ops.push({ op: 'set', key: k.key, name: label(k.entry), before: JSON.stringify(before), entry: k.entry });
        }
        kc.forEach((k, i) => {
            if (!baseMap.has(k.key)) ops.push({ op: 'insert', key: k.key, name: label(k.entry), entry: k.entry, afterKey: i ? kc[i - 1].key : null });
        });
        const shared = k => baseMap.has(k) && curMap.has(k);
        const was = kb.map(k => k.key).filter(shared), now = kc.map(k => k.key).filter(shared);
        if (was.some((k, i) => k !== now[i])) ops.push({ op: 'reorder', keys: now });
        return ops;
    }

    // A short fingerprint of a whole list of entries (FNV-1a over its JSON). Forge Pocket
    // saves a file whose entries have no names as one 'whole' change, stamped with the
    // fingerprint of the entries it started from; the Pocket inbox compares it with the
    // PC's entries to tell whether the PC changed the file since.
    function entriesHash(entries) {
        const s = JSON.stringify(entries);
        let h = 0x811c9dc5;
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
        return h.toString(16).padStart(8, '0') + ':' + s.length;
    }

    return { keyEntries, computeOps, entriesHash, ID_FIELDS };
});
