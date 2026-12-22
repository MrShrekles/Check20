// Pocket inbox: the changes made in Forge Pocket (the Forge on a phone, from the
// site, with the PC off; see pocket/pocket-shim.js) applied to the real files.
//
// Pocket keeps each file's changes as entry operations (entry-keys.js computeOps)
// against the published file, in Firestore under users/{uid}/forgePocket/{file}, or
// as a downloaded file. Here each change is tried on its own against the file as
// it is now (POST /api/file/:name/ops?dry=1, which changes nothing):
//   - fits: it applies as is;
//   - already there: the PC has it (applied before, or made the same way), skipped;
//   - clash: the entry also changed on the PC. Pick "Keep PC" (the default) or
//     "Use phone", which puts the phone's copy over the PC's.
// Apply writes them in one save (backups and autocommit as usual), then clears the
// draft, so the phone clears its copy at its next sign-in.
// Firebase loads only when the inbox is used, never at start-up.
(function () {
    'use strict';
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const SEEN = 'forgePocketUsed';
    let arcP = null;

    function arc() {
        if (!arcP) arcP = new Promise(resolve => {
            if (window.__arc && window.__arc.auth) return resolve(window.__arc);
            document.addEventListener('arc:firebase-ready', () => resolve(window.__arc), { once: true });
            import('../scripts/firebase.js').catch(e => { arcP = null; resolve(null); console.error('[pocket inbox]', e); });
        });
        return arcP;
    }

    async function remoteDrafts(a) {
        const snap = await a.getDocs(a.collection(a.db, 'users', a.uid, 'forgePocket'));
        return snap.docs.map(d => { const r = d.data(); return { file: d.id, ops: JSON.parse(r.ops || '[]'), at: r.updatedMs || 0, built: r.built || 0, remote: true }; });
    }

    // One change against the file as it is now: fits, already there, or clash.
    function judge(op, byKey) {
        const cur = byKey.get(op.key);
        const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
        if (op.op === 'set' && cur !== undefined && same(cur, op.entry)) return 'there';
        if (op.op === 'delete' && cur === undefined) return 'there';
        if (op.op === 'insert' && cur !== undefined && same(cur, op.entry)) return 'there';
        if (op.op === 'reorder') return 'fits';
        if ((op.op === 'set' || op.op === 'delete') && cur !== undefined && JSON.stringify(cur) === op.before) return 'fits';
        if (op.op === 'insert' && cur === undefined) return 'fits';
        return 'clash';
    }

    // "Use phone": the same change, rewritten against what the PC has now.
    function force(op, byKey) {
        const cur = byKey.get(op.key);
        if (op.op === 'delete') return cur === undefined ? null : { ...op, before: JSON.stringify(cur) };
        if (cur === undefined) return { op: 'insert', key: op.key, name: op.name, entry: op.entry };
        return { op: 'set', key: op.key, name: op.name, entry: op.entry, before: JSON.stringify(cur) };
    }

    async function review(draft) {
        const r = await fetch('/api/file/' + encodeURIComponent(draft.file));
        if (!r.ok) return { ...draft, error: r.status === 404 ? 'This file is not in the data folder.' : 'Could not read it.' };
        const info = await r.json();
        if (info.readOnly) return { ...draft, error: info.readOnlyReason || 'Read-only.' };
        const byKey = new Map(keyEntries(info.data).map(k => [k.key, k.entry]));
        const rows = draft.ops.map((op, i) => ({ i, op, state: judge(op, byKey), pick: 'pc' }));
        return { ...draft, byKey, rows };
    }

    const OP_WORD = { set: 'Changed', insert: 'Added', delete: 'Deleted', reorder: 'Reordered' };

    let drafts = [];
    let overlay = null;

    function draw(msg = '') {
        const signedIn = !!(window.__arc && window.__arc.isSignedIn && window.__arc.isSignedIn());
        const body = drafts.length ? drafts.map((d, di) => {
            if (d.error) return `<div class="pki-file"><b>${esc(d.file)}</b> <span class="pki-clash">${esc(d.error)}</span></div>`;
            const counts = { fits: 0, there: 0, clash: 0 };
            d.rows.forEach(r => counts[r.state]++);
            return `<div class="pki-file">
              <div class="pki-head"><b>${esc(d.file)}</b>
                <span class="pki-dim">${d.rows.length} change${d.rows.length === 1 ? '' : 's'}${d.at ? ', ' + esc(new Date(d.at).toLocaleString()) : ''}</span>
                <span class="pki-dim">${counts.fits} fit, ${counts.there} already there${counts.clash ? `, <span class="pki-clash">${counts.clash} clash</span>` : ''}</span></div>
              ${d.rows.map(r => `<div class="pki-row pki-${r.state}">
                <span>${OP_WORD[r.op.op] || r.op.op}</span><span>${esc(r.op.op === 'reorder' ? 'entry order' : (r.op.name || r.op.key))}</span>
                ${r.state === 'clash' ? `<span class="pki-pick">
                    <label><input type="radio" name="pk${di}-${r.i}" data-d="${di}" data-r="${r.i}" value="pc" ${r.pick === 'pc' ? 'checked' : ''}> Keep PC</label>
                    <label><input type="radio" name="pk${di}-${r.i}" data-d="${di}" data-r="${r.i}" value="phone" ${r.pick === 'phone' ? 'checked' : ''}> Use phone</label></span>`
                    : `<span class="pki-dim">${r.state === 'fits' ? 'applies' : 'already there'}</span>`}
              </div>`).join('')}
              <div class="pki-head"><button class="btn btn-green" data-pki="apply" data-d="${di}">Apply to ${esc(d.file)}</button>
                <button class="btn btn-ghost" data-pki="drop" data-d="${di}">Throw these away</button></div>
            </div>`;
        }).join('') : '<p>No Pocket changes waiting.</p>';
        overlay.querySelector('.pki-body').innerHTML = `
          ${msg ? `<p class="pki-msg">${esc(msg)}</p>` : ''}
          <div class="pki-head">
            ${signedIn ? `<span class="pki-dim">Signed in as ${esc(window.__arc.user?.email || '')}</span><button class="btn btn-ghost" data-pki="refresh">Check again</button>`
                : '<button class="btn btn-green" data-pki="signin">Sign in with Google</button>'}
            <label class="btn btn-ghost">Import a file<input type="file" accept=".json,application/json" data-pki="import" hidden></label>
          </div>
          ${body}`;
    }

    async function load(msg) {
        const a = await arc();
        const list = [];
        if (a && a.isSignedIn()) {
            try { list.push(...await remoteDrafts(a)); localStorage.setItem(SEEN, '1'); }
            catch (e) { msg = 'Could not read your account: ' + (e.message || e); }
        }
        // Imported drafts stay until applied or thrown away.
        for (const d of drafts) if (!d.remote && !list.some(x => x.file === d.file)) list.push(d);
        drafts = await Promise.all(list.map(review));
        if (overlay) draw(msg);
        return drafts;
    }

    async function apply(di) {
        const d = drafts[di];
        const ops = [];
        for (const r of d.rows) {
            if (r.state === 'fits') ops.push(r.op);
            else if (r.state === 'clash' && r.pick === 'phone') { const f = force(r.op, d.byKey); if (f) ops.push(f); }
        }
        if (ops.length) {
            const res = await fetch('/api/file/' + encodeURIComponent(d.file) + '/ops', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) });
            const j = await res.json().catch(() => ({}));
            if (!res.ok) return load(res.status === 409 && j.names ? `${d.file} changed while this was open (${j.names.slice(0, 3).join(', ')}). Look again and apply.` : 'Could not save: ' + (j.error || res.status));
        }
        await clear(d);
        if (typeof showToast === 'function') showToast(`Pocket: ${ops.length} change${ops.length === 1 ? '' : 's'} applied to ${d.file}`, 'success');
        if (window.state && state.currentFile === d.file && typeof reloadFile === 'function' && !state.unsaved) reloadFile();
        return load();
    }

    async function clear(d) {
        if (d.remote) {
            const a = await arc();
            await a.deleteDoc(a.doc(a.db, 'users', a.uid, 'forgePocket', d.file));
        }
        drafts = drafts.filter(x => x !== d);
    }

    async function signIn() {
        const a = await arc();
        if (!a) return draw('Sign-in could not load. Is there a connection?');
        try { await a.signInWithPopup(a.auth, new a.GoogleAuthProvider()); }
        catch (e) {
            return draw('Sign-in did not open here' + (/Electron/.test(navigator.userAgent) ? '. In the desktop app, open http://localhost:3000 in Chrome and use the inbox there, or import a downloaded file.' : ': ' + (e.message || e)));
        }
        load();
    }

    async function importFile(file) {
        try {
            const j = JSON.parse(await file.text());
            if (j.app !== 'forge-pocket' || !j.files) throw new Error('not a Pocket changes file');
            for (const [name, f] of Object.entries(j.files)) {
                drafts = drafts.filter(x => x.file !== name || x.remote);
                drafts.push({ file: name, ops: f.ops || [], at: f.updatedMs || 0, remote: false });
            }
            load();
        } catch (e) { draw('Could not import that file: ' + (e.message || e)); }
    }

    function open() {
        if (typeof closeSettings === 'function') closeSettings();
        overlay?.remove();
        overlay = document.createElement('div');
        overlay.className = 'pki-overlay';
        overlay.innerHTML = `<div class="pki-box" role="dialog" aria-label="Pocket inbox">
          <div class="pki-head"><b class="pki-title">Pocket inbox</b><button class="btn btn-ghost" data-pki="close">Close</button></div>
          <p class="pki-dim">Changes made in Forge Pocket on a phone. Each is tried against the file as it is now. Publish the site afterwards so Pocket starts from the new entries.</p>
          <div class="pki-body"><p>Looking…</p></div></div>`;
        document.body.appendChild(overlay);
        overlay.addEventListener('click', e => {
            if (e.target === overlay) return close();
            const b = e.target.closest('[data-pki]');
            if (!b || b.tagName === 'INPUT') return;
            const act = b.dataset.pki, d = +b.dataset.d;
            if (act === 'close') close();
            else if (act === 'signin') signIn();
            else if (act === 'refresh') load();
            else if (act === 'apply') { b.disabled = true; apply(d); }
            else if (act === 'drop' && confirm(`Throw away the Pocket changes to ${drafts[d].file}? The PC file stays as it is.`)) clear(drafts[d]).then(() => load());
        });
        overlay.addEventListener('change', e => {
            const t = e.target;
            if (t.dataset.pki === 'import' && t.files[0]) return importFile(t.files[0]);
            if (t.type === 'radio') { drafts[+t.dataset.d].rows[+t.dataset.r].pick = t.value; }
        });
        draw();
        load();
    }
    function close() { overlay?.remove(); overlay = null; }

    // Once the inbox has been used, the Forge looks for waiting changes at start-up.
    if (localStorage.getItem(SEEN)) {
        setTimeout(async () => {
            const a = await arc();
            if (!a || !a.isSignedIn()) return;
            try {
                const list = await remoteDrafts(a);
                const n = list.reduce((t, d) => t + d.ops.length, 0);
                if (n && typeof showToast === 'function') showToast(`${n} Pocket change${n === 1 ? '' : 's'} waiting in ${list.length} file${list.length === 1 ? '' : 's'}: Settings, Pocket inbox`, 'info', { duration: 10000 });
            } catch (e) { }
        }, 3000);
    }

    window.openPocketInbox = open;
    window.PocketInbox = { judge, force };
})();
