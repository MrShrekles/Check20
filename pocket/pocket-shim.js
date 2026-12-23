// Forge Pocket: the Forge in a phone browser, with the PC switched off.
//
// The Forge's pages talk to their server through fetch('/api/...'). In Pocket
// there is no server, so this script (loaded before anything else) answers those
// calls itself:
//   - entries come from the published site's data files (../data/*.json), which the
//     service worker keeps for a plane;
//   - a save is turned into the Forge's own entry operations (computeOps, the same
//     ones the PC merges with) against the published entries, kept on this phone
//     (localStorage) and copied to the signed-in account in Firestore
//     (users/{uid}/forgePocket/{file}), which keeps them offline too;
//   - back home, the Forge's Pocket inbox reads those operations and applies them to
//     the real files, refusing any entry that also changed on the PC.
// Also here: the browser is asked to keep this phone's storage (persisted), the site's
// data is compared with the build's stamp once there is signal (dataStale), the search
// is answered from a parsed copy per file, and a draft that cannot be kept (storage
// full) or sent (too big for one upload) says so instead of failing silently.
// Root paths the Forge uses ('/config/', '/fonts/', '/shared/', ...) are mapped onto
// the Pocket folder and the site. Anything that needs the PC (git, backups, folder,
// other devices) answers "needs the PC".
//
// Globals used at call time: analyzeStructure, applyOps (forge-lib.js), computeOps
// (entry-keys.js). The build (scripts/build-pocket.js) loads them in order.
(function (root) {
    'use strict';
    const DATA = '../data/';
    const KEY = 'forgePocket:';
    const MAP = [['/fonts/', 'fonts/'], ['/shared-styles/', '../styles/'], ['/shared/', '../scripts/'], ['/data/', '../data/'], ['/config/', 'config/']];
    const realFetch = root.fetch ? root.fetch.bind(root) : null;
    // What the page can read: persisted (true/false/null: see keepStorage), dataStale and
    // staleFiles (see checkStale). The functions are added at the end.
    const FP = { persisted: null, dataStale: false, staleFiles: [] };

    // ── paths ──────────────────────────────────────────────────────────────────
    function mapPath(url) {
        if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) return url;
        for (const [a, b] of MAP) if (url.startsWith(a)) return b + url.slice(a.length);
        return url.slice(1);
    }

    // ── what the build snapshot says ───────────────────────────────────────────
    let manifestP = null;
    const manifest = () => (manifestP ||= realFetch('pocket-data.json').then(r => r.json()));
    const baseCache = new Map();
    function baseText(name) {
        if (!baseCache.has(name)) {
            baseCache.set(name, realFetch(DATA + encodeURIComponent(name)).then(r => {
                if (!r.ok) throw new Error(name + ' ' + r.status);
                return r.text();
            }).catch(e => { baseCache.delete(name); throw e; }));
        }
        return baseCache.get(name);
    }
    async function baseStructure(name) { return root.analyzeStructure(JSON.parse(await baseText(name))); }
    async function baseEntries(name) { return (await baseStructure(name)).data; }

    // ── the drafts on this phone ───────────────────────────────────────────────
    const store = {
        get(name) { try { return JSON.parse(root.localStorage.getItem(KEY + name)) || null; } catch (e) { return null; } },
        put(name, d) { root.localStorage.setItem(KEY + name, JSON.stringify(d)); },
        drop(name) { root.localStorage.removeItem(KEY + name); },
        names() {
            const out = [];
            for (let i = 0; i < root.localStorage.length; i++) {
                const k = root.localStorage.key(i);
                if (k && k.startsWith(KEY)) out.push(k.slice(KEY.length));
            }
            return out.sort();
        },
    };

    const FULL = 'This phone has no room left to keep your changes (the browser storage is full). Free some space, or download your changes first.';
    const isQuota = e => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
    const keepError = e => isQuota(e) ? FULL : 'Pocket could not keep your changes on this phone: ' + (e && e.message || e);
    const byteLength = s => unescape(encodeURIComponent(s)).length;
    const keyOf = o => o.op === 'reorder' ? '#reorder' : o.key;

    // Apply a draft's operations one by one, so an entry that changed on the PC since
    // (the inbox applied it, then the site was published) is skipped, not fatal. An
    // operation whose result is already in the published entry (the PC applied it and
    // the site was published) is done: skipped without a note.
    function applyLenient(entries, ops) {
        let cur = entries;
        const skipped = [];
        for (const op of ops || []) {
            // A file with unnamed entries is changed as a whole: it applies only over the
            // entries it started from (or is already there).
            if (op.op === 'whole') {
                if (root.entriesHash(cur) === op.baseHash) cur = op.entries;
                else if (JSON.stringify(cur) !== JSON.stringify(op.entries)) skipped.push(op.name || 'the whole file');
                continue;
            }
            const r = root.applyOps(cur, [op]);
            if (!r.conflicts) { cur = r.entries; continue; }
            const now = root.keyEntries(cur).find(k => k.key === op.key);
            const done = op.op === 'delete' ? !now : op.op === 'set' ? !!now && JSON.stringify(now.entry) === JSON.stringify(op.entry) : false;
            if (!done) skipped.push(op.name || op.key);
        }
        return { entries: cur, skipped };
    }

    // Two drafts of one file (this phone's unsent edits and another device's newer ones):
    // the newer draft wins an entry both touched, the rest of the older one is kept.
    function mergeOps(older, newer) {
        const taken = new Set((newer || []).map(keyOf));
        return [...(older || []).filter(o => !taken.has(keyOf(o))), ...(newer || [])];
    }

    // How many entries a whole-file change touches, for the Changes list.
    function wholeCount(a, b) {
        let n = Math.abs(a.length - b.length);
        for (let i = 0; i < Math.min(a.length, b.length); i++) if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) n++;
        return n;
    }

    async function currentEntries(name) {
        const base = await baseEntries(name);
        const d = store.get(name);
        if (!d || !d.ops || !d.ops.length) return { entries: base, skipped: [] };
        return applyLenient(base, d.ops);
    }

    // What the Forge calls a file's version: it changes with every draft, so a tab that
    // saves from an old copy is told "changed" and merges (the Forge does that itself).
    async function versionOf(name) {
        const d = store.get(name);
        return 'pocket-' + (d && d.at || (await manifest()).built);
    }

    // Each file's entries, parsed once, with lowercase text to search in. It is stamped
    // with the draft it was made from, so a save, a discard, a draft from the account or
    // one from another tab each make the next search rebuild just that file.
    const found = new Map();
    const draftStamp = name => { const d = store.get(name); return d ? d.at + ':' + (d.ops || []).length : ''; };
    async function searchable(name) {
        const stamp = draftStamp(name);
        const hit = found.get(name);
        if (hit && hit.stamp === stamp) return hit;
        const entries = (await currentEntries(name)).entries;
        const rec = { stamp, entries, hay: entries.map(e => JSON.stringify(e).toLowerCase()) };
        found.set(name, rec);
        return rec;
    }

    // Save: the change from the published file, as operations. No operations, no draft.
    async function saveEntries(name, entries) {
        const base = await baseEntries(name);
        let ops = root.computeOps(base, entries);
        // Some entries have no name to tell them apart (generator tables and the like):
        // keep the whole file, stamped with the published entries it started from.
        if (ops === null) ops = JSON.stringify(base) === JSON.stringify(entries) ? []
            : [{ op: 'whole', key: '*', name: 'the whole file', entries, baseHash: root.entriesHash(base), count: wholeCount(base, entries) }];
        const at = Date.now();
        if (!ops.length) { store.drop(name); sync.forget(name); }
        else {
            try { store.put(name, { ops, at, pushed: 0 }); }
            catch (e) { sync.fail(name, keepError(e)); changed(); return { status: 507, error: keepError(e) }; }
            sync.fail(name, '');
        }
        found.delete(name);
        if (ops.length) sync.push(name);
        changed();
        return { version: await versionOf(name) };
    }

    // ── answering the Forge ────────────────────────────────────────────────────
    const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
    const PC_ONLY = 'Pocket cannot do this. It needs the Forge on your PC.';

    async function fileReply(name) {
        const m = await manifest();
        const meta = (m.meta || {})[name];
        if (!meta) return json({ error: 'File not found' }, 404);
        const st = await baseStructure(name);
        const { entries, skipped } = await currentEntries(name);
        const d = store.get(name);
        const file = (m.files || []).find(f => f.name === name) || {};
        if (skipped.length) note(`${name}: ${skipped.length} change(s) no longer match the published file and were left out: ${skipped.slice(0, 4).join(', ')}`);
        return json({
            ...meta, filename: name, version: 'pocket-' + (d?.at || m.built), data: entries,
            structureType: st.type, fileType: file.fileType,
            groups: st.type === 'mixed' ? Object.keys(st.groupMeta) : (st.groups ? Object.keys(st.groups) : null),
            groupMeta: st.groupMeta || null,
        });
    }

    async function search(q) {
        q = String(q || '').trim().toLowerCase();
        if (!q) return { results: [] };
        const m = await manifest();
        const results = [];
        for (const f of m.files || []) {
            let rec;
            try { rec = await searchable(f.name); } catch (e) { continue; }
            rec.entries.forEach((e, entryIndex) => {
                if (results.length >= 300 || !rec.hay[entryIndex].includes(q)) return;
                const n = e.name || e.term || e.id || e.title || e.text || e.value || '(unnamed)';
                results.push({ filename: f.name, fileType: f.fileType, entryIndex, name: String(n).slice(0, 80) });
            });
            if (results.length >= 300) break;
        }
        return { results };
    }

    async function handle(url, init = {}) {
        const u = new URL(url, 'http://pocket');
        const p = decodeURIComponent(u.pathname);
        const method = String(init.method || 'GET').toUpperCase();
        let body = null;
        try { body = init.body ? JSON.parse(init.body) : null; } catch (e) { body = null; }
        try {
            if (p === '/api/health') return json({ app: 'shek-forge', pocket: true, sitePort: null });
            if (p === '/api/files') {
                const m = await manifest();
                return json({ folder: 'Pocket: the published data, ' + new Date(m.built).toLocaleDateString(), files: m.files || [], conflicts: [] });
            }
            if (p === '/api/index') return json((await manifest()).index || []);
            if (p === '/api/search') return json(await search(u.searchParams.get('q')));
            if (p === '/api/weapons') { try { return json({ weapons: (await currentEntries('weapons.json')).entries }); } catch (e) { return json({ weapons: [] }); } }
            if (p === '/api/git/status') return json({ available: false, files: [] });
            if (p === '/api/autocommit' && method === 'GET') return json({ enabled: false, pending: [] });
            if (p === '/api/events') return json({ error: PC_ONLY }, 501);

            let m = p.match(/^\/api\/file\/([^/]+)\/ops$/);
            if (m && method === 'POST') {
                const name = m[1];
                const meta = (await manifest()).meta?.[name];
                if (!meta) return json({ error: 'File not found' }, 404);
                if (meta.readOnly) return json({ error: meta.readOnlyReason || 'This file is read-only' }, 409);
                const cur = (await currentEntries(name)).entries;
                const r = root.applyOps(cur, body?.ops || []);
                if (r.conflicts) return json({ error: 'conflict', names: r.conflicts }, 409);
                const s = await saveEntries(name, r.entries);
                if (s.error) return json({ error: s.error }, s.status);
                return json({ success: true, version: s.version, data: r.entries });
            }
            m = p.match(/^\/api\/file\/([^/]+)$/);
            if (m && method === 'GET') return fileReply(m[1]);
            if (m && method === 'POST') {
                const name = m[1];
                const meta = (await manifest()).meta?.[name];
                if (!meta) return json({ error: 'File not found' }, 404);
                if (meta.readOnly) return json({ error: meta.readOnlyReason || 'This file is read-only' }, 409);
                // Same answer as the PC's server: saved from an old copy means "changed".
                const now = await versionOf(name);
                if (body?.baseVersion && !body.force && body.baseVersion !== now) return json({ error: 'changed', currentVersion: now }, 409);
                const s = await saveEntries(name, body?.data || []);
                if (s.error) return json({ error: s.error }, s.status);
                return json({ success: true, filename: name, saved: new Date(), version: s.version });
            }
            m = p.match(/^\/api\/raw\/([^/]+)$/);
            if (m && method === 'GET') return json({ text: await baseText(m[1]), version: 'pocket' });
            if (m) return json({ error: 'Whole-file edits need the PC.' }, 409);
            return json({ error: PC_ONLY }, 501);
        } catch (e) {
            return json({ error: 'Pocket could not read that: ' + (e && e.message || e) }, 500);
        }
    }

    // ── sending drafts to the account ──────────────────────────────────────────
    // Firestore keeps a write while there is no signal and sends it later; a draft is
    // marked `pushed` once the server has it. On sign-in, a draft the account no
    // longer has, that was pushed, was applied on the PC: it is cleared here too.
    // A Firestore document is at most 1 MiB; the draft's operations stay under MAX_DOC.
    const MAX_DOC = 900000;
    const sync = {
        uid: null, pending: 0, lastError: '', errors: {}, running: null, again: false,
        arc() { return root.__arc && root.__arc.db && root.__arc.uid && !root.__arc.isAnonymous ? root.__arc : null; },
        ref(a, name) { return a.doc(a.db, 'users', a.uid, 'forgePocket', name); },
        // One problem per file ('*' for the account); the status shows the latest.
        fail(name, msg) {
            if (msg) sync.errors[name] = msg; else delete sync.errors[name];
            const all = Object.values(sync.errors);
            sync.lastError = all.length ? all[all.length - 1] : '';
        },
        push(name) {
            const a = sync.arc();
            const d = store.get(name);
            if (!a || !d) return changed();
            const at = d.at;
            const ops = JSON.stringify(d.ops);
            if (byteLength(ops) > MAX_DOC) { sync.fail(name, name + ' has too many changes for one upload. Download them instead.'); return changed(); }
            sync.fail(name, '');
            sync.pending++; changed();
            a.setDoc(sync.ref(a, name), { file: name, ops, count: d.ops.length, updatedMs: at, updatedAt: a.serverTimestamp(), built: root.__pocketBuilt || 0 })
                .then(() => { const now = store.get(name); if (now && now.at === at) { now.pushed = at; try { store.put(name, now); } catch (e) { /* marked again next time */ } } sync.fail(name, ''); })
                .catch(e => { sync.fail(name, 'Upload failed: ' + (e && e.message || e)); })
                .finally(() => { sync.pending = Math.max(0, sync.pending - 1); changed(); });
        },
        forget(name) {
            sync.fail(name, '');
            const a = sync.arc();
            if (a) a.deleteDoc(sync.ref(a, name)).catch(() => { });
        },
        // Sign-in and the first answer can both ask at once: one run at a time, and a
        // second ask while one is running makes exactly one more run after it.
        start() {
            if (sync.running) { sync.again = true; return sync.running; }
            sync.running = sync.run().catch(e => { sync.fail('*', 'Sync stopped: ' + (e && e.message || e)); })
                .finally(() => { sync.running = null; changed(); if (sync.again) { sync.again = false; sync.start(); } });
            return sync.running;
        },
        async run() {
            const a = sync.arc();
            if (!a) { sync.uid = null; return changed(); }
            sync.uid = a.uid;
            let snap;
            try { snap = await a.getDocs(a.collection(a.db, 'users', a.uid, 'forgePocket')); } catch (e) { sync.fail('*', 'Could not read your account: ' + (e.message || e)); return changed(); }
            sync.fail('*', '');
            const remote = new Map(snap.docs.map(d => [d.id, d.data()]));
            const pendingOf = n => { const doc = snap.docs.find(d => d.id === n); return doc && doc.metadata ? !!doc.metadata.hasPendingWrites : true; };
            const fresh = !(snap.metadata && snap.metadata.fromCache);
            for (const name of store.names()) {
                const d = store.get(name);
                if (!d) continue;
                const r = remote.get(name);
                if (!r && d.pushed && d.pushed === d.at && fresh) { store.drop(name); found.delete(name); note(`${name}: your changes were applied on the PC.`); continue; }
                const ru = r ? (r.updatedMs || 0) : 0;
                // The account has exactly this draft. Edits made offline last session were
                // queued by Firestore, so their promise is gone: if the queue has emptied,
                // the draft is sent; if not, send it again so this run sees the answer.
                if (r && ru === d.at) {
                    if (!pendingOf(name) && d.pushed !== d.at) { d.pushed = d.at; try { store.put(name, d); } catch (e) { /* next time */ } }
                    else if (d.pushed !== d.at) sync.push(name);
                    continue;
                }
                if (!r || ru < d.at) sync.push(name);
            }
            // Another phone or tablet's drafts, newer than this one's. If this phone has
            // edits the account never got, the two are merged instead of one lost.
            for (const [name, r] of remote) {
                const d = store.get(name);
                const ru = r.updatedMs || 0;
                if (d && d.at >= ru) continue;
                let rops;
                try { rops = JSON.parse(r.ops); } catch (e) { continue; }
                if (!Array.isArray(rops)) continue;
                const unsent = d && d.pushed !== d.at;
                const next = unsent
                    ? { ops: mergeOps(d.ops, rops), at: Math.max(Date.now(), ru + 1), pushed: 0 }
                    : { ops: rops, at: ru || Date.now(), pushed: ru || Date.now() };
                try { store.put(name, next); } catch (e) { sync.fail(name, keepError(e)); continue; }
                found.delete(name);
                if (unsent) { note(`${name}: your changes here were joined with newer ones from another device.`); sync.push(name); }
            }
            changed();
        },
    };

    // ── telling the page ───────────────────────────────────────────────────────
    const listeners = [];
    const notes = [];
    function changed() { for (const fn of listeners) try { fn(); } catch (e) { } }
    function note(text) { if (!notes.includes(text)) notes.push(text); changed(); }

    function status() {
        const names = store.names();
        const unsent = names.filter(n => { const d = store.get(n); return d && d.pushed !== d.at; });
        return {
            signedIn: !!sync.arc(), email: root.__arc?.user?.email || '',
            files: names.map(n => ({ name: n, count: (store.get(n)?.ops || []).length, sent: store.get(n)?.pushed === store.get(n)?.at })),
            unsent: unsent.length, uploading: sync.pending, error: sync.lastError, notes: notes.slice(-4),
            online: root.navigator ? root.navigator.onLine !== false : true,
            persisted: FP.persisted, dataStale: FP.dataStale, staleFiles: FP.staleFiles,
        };
    }

    // What the inbox reads, as a file to carry by hand when there is no account.
    function exportDrafts() {
        const files = {};
        for (const n of store.names()) { const d = store.get(n); if (d && d.ops) files[n] = { ops: d.ops, updatedMs: d.at }; }
        return { app: 'forge-pocket', exported: Date.now(), files };
    }

    function discard(name) { store.drop(name); found.delete(name); sync.forget(name); changed(); }

    // ── keeping the phone's storage ────────────────────────────────────────────
    // Asks the browser not to clear the offline copy or the drafts when space runs low.
    // FP.persisted: null (not asked or unsupported), true or false (the browser's answer).
    async function keepStorage() {
        const st = root.navigator && root.navigator.storage;
        if (!st || !st.persist) return FP.persisted;
        try {
            let ok = st.persisted ? await st.persisted() : false;
            if (!ok) ok = await st.persist();
            FP.persisted = !!ok;
        } catch (e) { FP.persisted = false; }
        changed();
        return FP.persisted;
    }

    // ── has the site's data moved on since this build? ─────────────────────────
    // The build stamps every data file (size and hash of its text). With signal, the
    // published files are fetched past every cache and hashed the same way. A change
    // sets dataStale and staleFiles. Nothing breaks: entries are read from the network
    // when there is signal, a draft is a list of operations on entries, and the ones
    // that no longer fit are skipped (applyLenient). The answer is kept for 6 hours (per
    // build) so a phone on mobile data does not download everything at every visit.
    const META = 'forgePocketMeta';
    const RECHECK = 6 * 3600 * 1000;
    const meta = {
        get() { try { return JSON.parse(root.localStorage.getItem(META)) || {}; } catch (e) { return {}; } },
        put(o) { try { root.localStorage.setItem(META, JSON.stringify(o)); } catch (e) { } },
    };
    const plain = text => String(text).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    async function sha(text) {
        const subtle = root.crypto && root.crypto.subtle;
        if (!subtle || !root.TextEncoder) return null;
        const buf = await subtle.digest('SHA-256', new root.TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
    }
    function setStale(list) {
        FP.staleFiles = list;
        FP.dataStale = list.length > 0;
        if (FP.dataStale) note(`The site's data has changed since this Pocket was built (${list.slice(0, 3).join(', ')}${list.length > 3 ? ' and more' : ''}). Your changes still apply; the PC can build Pocket again.`);
        changed();
        return FP.dataStale;
    }
    let staleRun = null;
    function checkStale(opts) {
        if (staleRun) return staleRun;
        staleRun = (async () => {
            const m = await manifest();
            if (!m.stamp) return FP.dataStale;
            const saved = meta.get();
            const force = !!(opts && opts.force);
            if (!force && saved.built === m.built && Array.isArray(saved.stale) && Date.now() - (saved.checkedAt || 0) < RECHECK) return setStale(saved.stale);
            const nav = root.navigator;
            if (nav && nav.onLine === false) return FP.dataStale;
            if (!force && nav && nav.connection && nav.connection.saveData) return FP.dataStale;
            const names = Object.keys(m.stamp);
            const stale = [];
            let seen = 0, i = 0, unsure = false;
            await Promise.all(Array.from({ length: Math.min(3, names.length) }, async () => {
                while (i < names.length && !unsure) {
                    const n = names[i++];
                    try {
                        const r = await realFetch(DATA + encodeURIComponent(n), { cache: 'no-store' });
                        if (!r.ok) continue;
                        const h = await sha(plain(await r.text()));
                        if (h === null) { unsure = true; return; }
                        seen++;
                        if (h !== m.stamp[n].hash) stale.push(n);
                    } catch (e) { /* no signal for this one */ }
                }
            }));
            if (unsure) return FP.dataStale;
            if (seen === names.length) meta.put({ built: m.built, checkedAt: Date.now(), stale });
            return setStale(stale);
        })().finally(() => { staleRun = null; });
        return staleRun;
    }

    // ── wiring ─────────────────────────────────────────────────────────────────
    if (realFetch && root.document) {
        root.fetch = (input, init) => {
            const url = typeof input === 'string' ? input : (input && input.url) || '';
            if (typeof input === 'string' && input.startsWith('/api/')) return handle(input, init);
            if (typeof input === 'string') return realFetch(mapPath(input), init);
            return realFetch(input, init);
        };
        // The Forge listens for file changes on the PC. Here nothing changes underneath.
        root.EventSource = class { constructor() { this.readyState = 2; } addEventListener() { } removeEventListener() { } close() { } };
        // firebase.js fires this on the first answer too (signed in or not).
        root.document.addEventListener('arc:auth-changed', () => sync.start());
        // The footer says which port the PC's server runs on; Pocket has none.
        root.document.addEventListener('DOMContentLoaded', () => { const h = root.document.getElementById('sbHost'); if (h) h.textContent = 'Pocket'; });
        root.addEventListener('online', () => { for (const n of store.names()) { const d = store.get(n); if (d && d.pushed !== d.at) sync.push(n); } changed(); checkStale().catch(() => { }); });
        root.addEventListener('offline', changed);
        // Another tab saved or discarded a draft: the status and the searches follow.
        root.addEventListener('storage', e => { if (e.key === null || String(e.key).startsWith(KEY)) { found.clear(); changed(); } });
        manifest().then(m => { root.__pocketBuilt = m.built; }).catch(() => { });
        keepStorage();
        // A few seconds after load, so the first screens get the connection first.
        const t = setTimeout(() => checkStale().catch(() => { }), 4000);
        if (t && t.unref) t.unref();
    }

    Object.assign(FP, { handle, mapPath, applyLenient, mergeOps, status, onChange: fn => listeners.push(fn), exportDrafts, discard, store, sync, manifest, keepStorage, checkStale, found });
    root.ForgePocket = FP;
})(typeof self !== 'undefined' ? self : this);
