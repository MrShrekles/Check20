// Built by scripts/build-pocket.js from lib/structure.js and lib/merge.js. Do not edit.
(function (root) {
"use strict";
let m;
const req = n => { if (/entry-keys$/.test(n)) return { keyEntries: root.keyEntries, computeOps: root.computeOps, ID_FIELDS: root.ID_FIELDS }; throw new Error("forge-lib: " + n); };
(function (module, exports, require) {
// Pure structure helpers: no I/O, so they can be tested without a server.

// ── FILE TYPE DETECTION ───────────────────────────────────────────────────────
function detectFileType(data) {
    const e = data && data[0];
    if (!e || typeof e !== 'object') return 'generic';
    // Hexgen: mixed structure with lords, enemies, travelConnectors groups
    const groups = new Set(data.map(d => d && d._group).filter(Boolean));
    if (groups.has('lords') && groups.has('enemies') && groups.has('travelConnectors')) return 'hexgen';
    if ('path' in e && 'talent' in e && 'class' in e && 'origin' in e) return 'class';
    if ('lineage' in e && 'option' in e) return 'species';
    if ('term' in e && 'definition' in e) return 'glossary';
    if ('feature_name' in e || 'walk' in e || 'feature_effect' in e) return 'monster';
    if ('featureName' in e || 'baseType' in e || 'movement' in e) return 'monster';
    if ('damage' in e && 'damageType' in e && 'bulk' in e) return 'weapon';
    if ('armor' in e && 'movePenalty' in e) return 'armor';
    if ('cost' in e && 'bulk' in e && 'category' in e) return 'item';
    if ('manner' in e && 'transmission' in e && 'effects' in e) return 'spell';
    if ('type' in e && 'text' in e && ['prefix', 'effect', 'damageType', 'check', 'origin', 'language', 'condition', 'manner', 'transmission'].includes(e.type)) return 'enchanted';
    if ('effect' in e && 'upgrade' in e && 'tags' in e) return 'enchantedItem';
    if ('category' in e && 'value' in e && ['prefix', 'base', 'suffix'].includes(e.category)) return 'medicine';
    if ('type' in e && 'text' in e && ['giver', 'target', 'twist', 'reward'].includes(e.type)) return 'quest';
    if ('type' in e && ['door', 'lock', 'trap'].includes(e.type)) return 'traps';
    // Roll tables (surges.json): one row per die result, grouped by table name
    if ('table' in e && 'roll' in e && 'text' in e) return 'surge';
    if ('sections' in e && 'type' in e && ['curse', 'disease'].includes(e.type)) return 'curse';
    if ('stats' in e && 'features' in e && 'category' in e) return 'vehicle';
    if (groups.has('affinities') && groups.has('motivations')) return 'worldbuilding';
    if (groups.has('tiers') && groups.has('mundane')) return 'loot';
    // Unions: identity record with an opposed union and parallel name/desc lists
    if ('tagline' in e && 'opposition' in e && 'leaders' in e) return 'union';
    // Progression items: a binding feature plus a point-budgeted step track
    if ('itemFeature' in e && 'steps' in e && 'points' in e) return 'progression';
    return 'generic';
}

// ── STRUCTURE HELPERS ─────────────────────────────────────────────────────────
function analyzeStructure(parsed) {
    if (Array.isArray(parsed)) return { type: 'array', data: parsed };
    if (typeof parsed === 'object' && parsed !== null) {
        const keys = Object.keys(parsed);
        if (keys.length === 1 && Array.isArray(parsed[keys[0]]))
            return { type: 'wrapped', key: keys[0], data: parsed[keys[0]] };
        if (keys.length === 1 && typeof parsed[keys[0]] === 'object' && !Array.isArray(parsed[keys[0]])) {
            const inner = parsed[keys[0]];
            const innerKeys = Object.keys(inner);
            if (innerKeys.length && innerKeys.every(k => Array.isArray(inner[k]))) {
                const data = [];
                for (const g of innerKeys) for (const e of inner[g]) data.push({ _group: g, ...e });
                return { type: 'nested', outerKey: keys[0], groups: inner, data };
            }
        }
        if (keys.length > 1 && keys.every(k => Array.isArray(parsed[k]))) {
            // If any array contains strings, use mixed path so strings become { value }
            const hasMixed = keys.some(k => parsed[k].length > 0 && typeof parsed[k][0] === 'string');
            if (hasMixed) {
                const data = [], groupMeta = {};
                for (const key of keys) {
                    const val = parsed[key];
                    if (val.length > 0 && typeof val[0] === 'string') {
                        for (const s of val) data.push({ _group: key, value: s });
                    } else {
                        for (const e of val) data.push({ _group: key, ...e });
                    }
                    groupMeta[key] = null;
                }
                return { type: 'mixed', originalKeys: keys, groupMeta, data };
            }
            const data = [];
            for (const g of keys) for (const e of parsed[g]) data.push({ _group: g, ...e });
            return { type: 'grouped', groups: parsed, data };
        }
        const hasArrayValues = keys.some(k => Array.isArray(parsed[k]));
        const hasObjectValues = keys.some(k => !Array.isArray(parsed[k]) && typeof parsed[k] === 'object');
        if (hasArrayValues || hasObjectValues) {
            const data = [];
            const groupMeta = {};
            for (const key of keys) {
                const val = parsed[key];
                if (Array.isArray(val)) {
                    if (val.every(v => typeof v === 'string')) { for (const s of val) data.push({ _group: key, value: s }); groupMeta[key] = null; }
                    else { for (const e of val) data.push({ _group: key, ...e }); groupMeta[key] = null; }
                } else if (typeof val === 'object' && val !== null) {
                    const subKeys = Object.keys(val);
                    if (subKeys.every(sk => Array.isArray(val[sk]))) {
                        for (const sub of subKeys) {
                            for (const e of val[sub]) {
                                if (typeof e === 'string') data.push({ _group: key, _subgroup: sub, value: e });
                                else data.push({ _group: key, _subgroup: sub, ...e });
                            }
                        }
                        groupMeta[key] = subKeys;
                    }
                }
            }
            return { type: 'mixed', originalKeys: keys, groupMeta, data };
        }
    }
    return { type: 'array', data: [parsed] };
}

function reconstructStructure(structure, editedData) {
    if (structure.type === 'array') return editedData;
    if (structure.type === 'wrapped') return { [structure.key]: editedData };
    if (structure.type === 'nested') {
        const groups = {};
        for (const g of Object.keys(structure.groups)) groups[g] = [];
        for (const entry of editedData) {
            const { _group, ...rest } = entry;
            const g = _group || Object.keys(structure.groups)[0];
            if (!groups[g]) groups[g] = [];
            groups[g].push(rest);
        }
        return { [structure.outerKey]: groups };
    }
    if (structure.type === 'grouped') {
        const groups = {};
        for (const g of Object.keys(structure.groups)) groups[g] = [];
        for (const entry of editedData) {
            const { _group, ...rest } = entry;
            const g = _group || Object.keys(structure.groups)[0];
            if (!groups[g]) groups[g] = [];
            groups[g].push(rest);
        }
        return groups;
    }
    if (structure.type === 'mixed') {
        const result = {};
        for (const key of structure.originalKeys) {
            const groupEntries = editedData.filter(e => e._group === key);
            const subgroups = structure.groupMeta[key];
            if (subgroups) {
                result[key] = {};
                for (const sub of subgroups) result[key][sub] = [];
                for (const entry of groupEntries) {
                    const { _group, _subgroup, ...rest } = entry;
                    const sub = _subgroup || subgroups[0];
                    if (!result[key][sub]) result[key][sub] = [];
                    // Unwrap plain {value} objects back to strings
                    const onlyValue = Object.keys(rest).join('') === 'value';
                    result[key][sub].push(onlyValue ? rest.value : rest);
                }
            } else {
                const firstEntry = groupEntries[0];
                if (firstEntry && Object.keys(firstEntry).filter(k => k !== '_group').join('') === 'value') {
                    result[key] = groupEntries.map(e => e.value);
                } else {
                    result[key] = groupEntries.map(({ _group, ...rest }) => rest);
                }
            }
        }
        return result;
    }
    return editedData;
}

// True when a form-editor save (analyze -> reconstruct) gives back exactly what
// was loaded. Files that fail this would lose data if saved from the form.
function isRoundTripSafe(parsed) {
    try {
        const s = analyzeStructure(parsed);
        const back = reconstructStructure(s, JSON.parse(JSON.stringify(s.data)));
        return JSON.stringify(back) === JSON.stringify(parsed);
    } catch (e) { return false; }
}

module.exports = { detectFileType, analyzeStructure, reconstructStructure, isRoundTripSafe };

})(m = { exports: {} }, m.exports, req); Object.assign(root, m.exports);
(function (module, exports, require) {
// Applies a client's operations (see public/entry-keys.js computeOps) to the entries
// currently on disk. Edits to different entries from different devices both survive;
// it refuses (and changes nothing) only when an entry the client touched was also
// changed on disk since the client loaded it.
const { keyEntries } = require('../public/entry-keys');

function applyOps(diskEntries, ops) {
    const keyed = keyEntries(diskEntries);
    const byKey = new Map(keyed.map(k => [k.key, k.entry]));
    const conflicts = [];

    for (const op of ops) {
        if (op.op === 'set' || op.op === 'delete') {
            const cur = byKey.get(op.key);
            if (cur === undefined || JSON.stringify(cur) !== op.before) conflicts.push(op.name);
        } else if (op.op === 'insert') {
            const cur = byKey.get(op.key);
            if (cur !== undefined && JSON.stringify(cur) !== JSON.stringify(op.entry)) conflicts.push(op.name);
        }
    }
    if (conflicts.length) return { conflicts };

    let order = keyed.map(k => k.key);
    const store = new Map(byKey);
    for (const op of ops) {
        if (op.op === 'delete') { store.delete(op.key); order = order.filter(k => k !== op.key); }
        else if (op.op === 'set') store.set(op.key, op.entry);
    }
    for (const op of ops) {
        if (op.op !== 'insert' || store.has(op.key)) continue;
        store.set(op.key, op.entry);
        const at = op.afterKey ? order.indexOf(op.afterKey) : -1;
        if (at >= 0) order.splice(at + 1, 0, op.key); else if (op.afterKey === null) order.unshift(op.key); else order.push(op.key);
    }
    const reorder = ops.find(o => o.op === 'reorder');
    if (reorder) {
        // Only the named entries move; they take the slots they already occupy, in the new order.
        const named = reorder.keys.filter(k => order.includes(k));
        const slots = order.map((k, i) => named.includes(k) ? i : -1).filter(i => i >= 0);
        slots.forEach((slot, n) => { order[slot] = named[n]; });
    }
    return { entries: order.map(k => store.get(k)) };
}

module.exports = { applyOps };

})(m = { exports: {} }, m.exports, req); Object.assign(root, m.exports);
})(self);
