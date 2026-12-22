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

    // Apply a draft's operations one by one, so an entry that changed on the PC since
    // (the inbox applied it, then the site was published) is skipped, not fatal.
    function applyLenient(entries, ops) {
        let cur = entries;
        const skipped = [];
        for (const op of ops || []) {
            const r = root.applyOps(cur, [op]);
            if (r.conflicts) skipped.push(op.name || op.key);
            else cur = r.entries;
        }
        return { entries: cur, skipped };
    }

    async function currentEntries(name) {
        const base = await baseEntries(name);
        const d = store.get(name);
        if (!d || !d.ops || !d.ops.length) return { entries: base, skipped: [] };
        return applyLenient(base, d.ops);
    }

    // Save: the change from the published file, as operations. No operations, no draft.
    async function saveEntries(name, entries) {
        const base = await baseEntries(name);
        const ops = root.computeOps(base, entries);
        if (ops === null) return { status: 409, error: 'Pocket cannot save this file: some entries have no name to tell them apart. Edit it on the PC.' };
        const at = Date.now();
        if (!ops.length) { store.drop(name); sync.forget(name); }
        else { store.put(name, { ops, at, pushed: 0 }); sync.push(name); }
        changed();
        return { version: 'pocket-' + at };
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
            let entries;
            try { entries = (await currentEntries(f.name)).entries; } catch (e) { continue; }
            entries.forEach((e, entryIndex) => {
                if (results.length >= 300 || !JSON.stringify(e).toLowerCase().includes(q)) return;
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
    const sync = {
        uid: null, pending: 0, lastError: '',
        arc() { return root.__arc && root.__arc.db && root.__arc.uid && !root.__arc.isAnonymous ? root.__arc : null; },
        ref(a, name) { return a.doc(a.db, 'users', a.uid, 'forgePocket', name); },
        push(name) {
            const a = sync.arc();
            const d = store.get(name);
            if (!a || !d) return changed();
            const at = d.at;
            const ops = JSON.stringify(d.ops);
            if (ops.length > 900000) { sync.lastError = name + ' has too many changes for one upload. Download them instead.'; return changed(); }
            sync.pending++; changed();
            a.setDoc(sync.ref(a, name), { file: name, ops, count: d.ops.length, updatedMs: at, updatedAt: a.serverTimestamp(), built: root.__pocketBuilt || 0 })
                .then(() => { const now = store.get(name); if (now && now.at === at) { now.pushed = at; store.put(name, now); } sync.lastError = ''; })
                .catch(e => { sync.lastError = 'Upload failed: ' + (e && e.message || e); })
                .finally(() => { sync.pending = Math.max(0, sync.pending - 1); changed(); });
        },
        forget(name) {
            const a = sync.arc();
            if (a) a.deleteDoc(sync.ref(a, name)).catch(() => { });
        },
        async start() {
            const a = sync.arc();
            if (!a) { sync.uid = null; return changed(); }
            sync.uid = a.uid;
            let snap;
            try { snap = await a.getDocs(a.collection(a.db, 'users', a.uid, 'forgePocket')); } catch (e) { sync.lastError = 'Could not read your account: ' + (e.message || e); return changed(); }
            const remote = new Map(snap.docs.map(d => [d.id, d.data()]));
            const fresh = !(snap.metadata && snap.metadata.fromCache);
            for (const name of store.names()) {
                const d = store.get(name);
                const r = remote.get(name);
                if (!r && d.pushed && d.pushed === d.at && fresh) { store.drop(name); note(`${name}: your changes were applied on the PC.`); continue; }
                if (!r || (r.updatedMs || 0) < d.at) sync.push(name);
            }
            // Another phone or tablet's drafts, newer than this one's.
            for (const [name, r] of remote) {
                const d = store.get(name);
                if (d && d.at >= (r.updatedMs || 0)) continue;
                try { store.put(name, { ops: JSON.parse(r.ops), at: r.updatedMs || Date.now(), pushed: r.updatedMs || Date.now() }); } catch (e) { }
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
        };
    }

    // What the inbox reads, as a file to carry by hand when there is no account.
    function exportDrafts() {
        const files = {};
        for (const n of store.names()) files[n] = { ops: store.get(n).ops, updatedMs: store.get(n).at };
        return { app: 'forge-pocket', exported: Date.now(), files };
    }

    function discard(name) { store.drop(name); sync.forget(name); changed(); }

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
        root.addEventListener('online', () => { for (const n of store.names()) { const d = store.get(n); if (d && d.pushed !== d.at) sync.push(n); } changed(); });
        root.addEventListener('offline', changed);
        manifest().then(m => { root.__pocketBuilt = m.built; }).catch(() => { });
    }

    root.ForgePocket = { handle, mapPath, applyLenient, status, onChange: fn => listeners.push(fn), exportDrafts, discard, store, sync, manifest };
})(typeof self !== 'undefined' ? self : this);
