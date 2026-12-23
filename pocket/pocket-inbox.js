// Pocket inbox: the changes made in Forge Pocket (the Forge on a phone, from the
// site, with the PC off; see pocket/pocket-shim.js) applied to the real files.
//
// Pocket keeps each file's changes as entry operations (entry-keys.js computeOps)
// against the published file, in Firestore under users/{uid}/forgePocket/{file}, or
// as a downloaded file. Here each change is tried on its own against the file as
// it is now (the PC copy):
//   - fits: it applies as is;
//   - already there: the PC has it (applied before, or made the same way), skipped;
//   - clash: the entry also changed on the PC. Pick "Keep PC" (the default) or
//     "Use phone" (the phone's copy over the PC's). When the two sides changed
//     different fields, "Merge both" keeps the PC's changes and adds the phone's.
// Every change opens up to show exactly which fields moved: a word diff for text,
// and for a clash three columns (published, PC now, phone).
// Apply writes them in one save per file (backups and autocommit as usual), then
// clears the draft, so the phone clears its copy at its next sign-in.
//
// Three ways in:
//   - Sign-in: Firestore (Chrome at localhost:3000; the Electron window cannot sign in).
//   - A downloaded file, imported with "Import a file".
//   - Over wifi: the phone (Pocket, Changes, Send to PC) opens <forge>/#pocket-send=
//     <base64url of the changes>. The hash is read once at page load, stripped, and
//     the changes open here as drafts marked "from the phone". After Apply, a big
//     "Back to Pocket" button returns to the phone's page with #pocket-applied=<...>
//     listing the files that are finished, so Pocket can clear its copy.
//
// Start-up: Firebase loads at start-up only when the inbox was used before (the
// forgePocketUsed flag), in a normal browser (not inside Pocket, not Electron).
// About 3 s after the page settles, if signed in, every change that fits cleanly
// or is already there is applied on its own (the Apply save path: one save per
// file, backups and autocommit as usual) and a toast says so. Clashes are never
// touched; the toast offers Review, which opens the inbox.
//
// The look is in pocket-inbox.css (injected from here): tokens only, and a
// full-screen, stacked, 44px-target layout on narrow or touch screens.
//
// The pure helpers (wordDiff, fieldDiff, threeWay, mergeEntry, opsFor, summarize,
// b64urlEncode, b64urlDecode, parseSendHash, appliedHash) are on window.PocketInbox
// and tested in test/pocket-inbox.test.js.
(function () {
    'use strict';
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const SEEN = 'forgePocketUsed';
    const LOCAL_URL = 'http://localhost:3000';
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

    // ── Judging: one change against the file as it is now ────────────────────
    // fits, already there, or clash.
    function judge(op, byKey) {
        if (op.op === 'whole') {
            const pc = [...byKey.values()];   // keyEntries keeps every entry, in order
            if (JSON.stringify(pc) === JSON.stringify(op.entries)) return 'there';
            return entriesHash(pc) === op.baseHash ? 'fits' : 'clash';
        }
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
        if (op.op === 'whole') return { ...op, baseHash: entriesHash([...byKey.values()]) };
        const cur = byKey.get(op.key);
        if (op.op === 'delete') return cur === undefined ? null : { ...op, before: JSON.stringify(cur) };
        if (cur === undefined) return { op: 'insert', key: op.key, name: op.name, entry: op.entry };
        return { op: 'set', key: op.key, name: op.name, entry: op.entry, before: JSON.stringify(cur) };
    }

    // ── Over wifi: the hash the phone sends and the one it gets back ──────────
    // base64 of the UTF-8 bytes, + -> -, / -> _, no trailing =.
    function b64urlEncode(str) {
        const bytes = new TextEncoder().encode(String(str));
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    function b64urlDecode(s) {
        let b = String(s).replace(/-/g, '+').replace(/_/g, '/');
        while (b.length % 4) b += '=';
        const bin = atob(b);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder().decode(bytes);
    }
    // The phone's page address, as safe to go back to: http(s) only, no hash.
    function safeFrom(from) {
        const f = String(from || '').split('#')[0];
        return /^https?:\/\/[^\s]+$/i.test(f) ? f : '';
    }
    // "#pocket-send=..." to {files:{name:{ops, updatedMs}}, from, exported}, or null
    // when it is not a Pocket send (or not one we can read).
    function parseSendHash(hash) {
        const m = /^#?pocket-send=([A-Za-z0-9_-]+)$/.exec(String(hash || ''));
        if (!m) return null;
        try {
            const j = JSON.parse(b64urlDecode(m[1]));
            if (!j || j.app !== 'forge-pocket' || !isObj(j.files)) return null;
            const files = {};
            for (const [name, f] of Object.entries(j.files)) {
                if (!isObj(f) || !Array.isArray(f.ops)) continue;
                files[name] = { ops: f.ops, updatedMs: +f.updatedMs || 0 };
            }
            return { files, from: safeFrom(j.from), exported: j.exported };
        } catch (e) { return null; }
    }
    // The hash for the trip back: files is {name: updatedMs or {updatedMs}}.
    function appliedHash(files) {
        const out = {};
        for (const [name, v] of Object.entries(files || {})) out[name] = { updatedMs: +(isObj(v) ? v.updatedMs : v) || 0 };
        return '#pocket-applied=' + b64urlEncode(JSON.stringify({ app: 'forge-pocket-applied', files: out }));
    }

    // ── Diff helpers (pure, no dependencies) ─────────────────────────────────
    const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    // A value as readable text: strings as they are, short values compact, long
    // objects and arrays spread over lines so a line diff reads well.
    function fmt(v) {
        if (v === undefined) return '';
        if (typeof v === 'string') return v;
        if (v === null || typeof v !== 'object') return String(v);
        const c = JSON.stringify(v);
        return c.length > 60 ? JSON.stringify(v, null, 2) : c;
    }

    // Word-level diff of two strings: [{t:'same'|'del'|'add', s}]. Whitespace stays
    // with the words, a changed run comes out as one del then one add.
    function wordDiff(a, b) {
        const tok = s => String(s ?? '').match(/\s+|\S+/g) || [];
        const x = tok(a), y = tok(b);
        let s = 0;
        while (s < x.length && s < y.length && x[s] === y[s]) s++;
        let ex = x.length, ey = y.length;
        while (ex > s && ey > s && x[ex - 1] === y[ey - 1]) { ex--; ey--; }
        const A = x.slice(s, ex), B = y.slice(s, ey);
        const raw = [];
        if (s) raw.push({ t: 'same', s: x.slice(0, s).join('') });
        if (!A.length || !B.length || A.length * B.length > 4e6) {
            // Pure insert or delete, or too big to align: treat the middle as replaced.
            if (A.length) raw.push({ t: 'del', s: A.join('') });
            if (B.length) raw.push({ t: 'add', s: B.join('') });
        } else {
            const n = A.length, m = B.length, w = m + 1;
            const L = new Uint32Array((n + 1) * w);
            for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
                L[i * w + j] = A[i] === B[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
            let i = 0, j = 0;
            while (i < n && j < m) {
                if (A[i] === B[j]) { raw.push({ t: 'same', s: A[i] }); i++; j++; }
                else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) raw.push({ t: 'del', s: A[i++] });
                else raw.push({ t: 'add', s: B[j++] });
            }
            while (i < n) raw.push({ t: 'del', s: A[i++] });
            while (j < m) raw.push({ t: 'add', s: B[j++] });
        }
        if (ex < x.length) raw.push({ t: 'same', s: x.slice(ex).join('') });
        // Fold: a lone space between two changes belongs to the change.
        const out = [];
        let del = '', add = '';
        const flush = () => { if (del) out.push({ t: 'del', s: del }); if (add) out.push({ t: 'add', s: add }); del = add = ''; };
        for (let k = 0; k < raw.length; k++) {
            const p = raw[k];
            if (p.t === 'same') {
                const next = raw[k + 1];
                if ((del || add) && /^\s+$/.test(p.s) && next && next.t !== 'same') { del += p.s; add += p.s; continue; }
                flush();
                const last = out[out.length - 1];
                if (last && last.t === 'same') last.s += p.s; else out.push({ t: 'same', s: p.s });
            } else if (p.t === 'del') del += p.s;
            else add += p.s;
        }
        flush();
        return out;
    }

    // Top-level fields that differ between two entries:
    // [{field, kind:'added'|'removed'|'changed', a, b}], a's field order first.
    function fieldDiff(a, b) {
        a = isObj(a) ? a : {}; b = isObj(b) ? b : {};
        const keys = Object.keys(a);
        for (const k of Object.keys(b)) if (!hasOwn(a, k)) keys.push(k);
        const out = [];
        for (const k of keys) {
            const ha = hasOwn(a, k), hb = hasOwn(b, k);
            if (ha && hb && sameJson(a[k], b[k])) continue;
            out.push({ field: k, kind: !ha ? 'added' : !hb ? 'removed' : 'changed', a: a[k], b: b[k] });
        }
        return out;
    }

    // Published (before), PC now, and phone side by side, only for fields where any
    // of them moved. conflict: both sides changed it, and not to the same thing.
    function threeWay(before, pc, phone) {
        before = isObj(before) ? before : {}; pc = isObj(pc) ? pc : {}; phone = isObj(phone) ? phone : {};
        const keys = Object.keys(before);
        for (const o of [pc, phone]) for (const k of Object.keys(o)) if (!keys.includes(k)) keys.push(k);
        const out = [];
        for (const k of keys) {
            const pcChanged = hasOwn(before, k) !== hasOwn(pc, k) || !sameJson(before[k], pc[k]);
            const phoneChanged = hasOwn(before, k) !== hasOwn(phone, k) || !sameJson(before[k], phone[k]);
            if (!pcChanged && !phoneChanged) continue;
            const agree = hasOwn(pc, k) === hasOwn(phone, k) && sameJson(pc[k], phone[k]);
            out.push({ field: k, before: before[k], pc: pc[k], phone: phone[k], pcChanged, phoneChanged, agree, conflict: pcChanged && phoneChanged && !agree });
        }
        return out;
    }

    // Keep the PC's entry and add the phone's changes to it (only the fields the
    // phone moved off the published copy). Null when both changed the same field
    // to different things: that one needs a real pick.
    function mergeEntry(before, pc, phone) {
        if (!isObj(before) || !isObj(pc) || !isObj(phone)) return null;
        const rows = threeWay(before, pc, phone);
        if (rows.some(r => r.conflict)) return null;
        const out = { ...pc };
        for (const r of rows) {
            if (!r.phoneChanged) continue;
            if (hasOwn(phone, r.field)) out[r.field] = phone[r.field]; else delete out[r.field];
        }
        return out;
    }

    // ── Rows, picks and the ops to send ──────────────────────────────────────
    function parseBefore(op) { try { const v = op.before ? JSON.parse(op.before) : undefined; return isObj(v) ? v : undefined; } catch (e) { return undefined; } }

    // Can this clash be merged field by field?
    function canMerge(r) {
        return r.state === 'clash' && r.op.op === 'set' && r.cur !== undefined && r.before !== undefined && !!mergeEntry(r.before, r.cur, r.op.entry);
    }

    // The op a row sends, given its pick. Null when it sends nothing.
    function opFor(r, byKey) {
        if (r.state === 'fits') return r.op;
        if (r.state !== 'clash') return null;
        if (r.pick === 'phone') return force(r.op, byKey);
        if (r.pick === 'merge' && canMerge(r)) {
            const entry = mergeEntry(r.before, r.cur, r.op.entry);
            return { op: 'set', key: r.op.key, name: r.op.name, entry, before: JSON.stringify(r.cur) };
        }
        return null;
    }
    function opsFor(rows, byKey) { return rows.map(r => opFor(r, byKey)).filter(Boolean); }

    // Counts across drafts (files with an error are not counted).
    function summarize(list) {
        const c = { files: 0, total: 0, fits: 0, there: 0, clash: 0, mergeable: 0 };
        for (const d of list) {
            if (d.error || !d.rows) continue;
            c.files++;
            for (const r of d.rows) { c.total++; c[r.state === 'fits' ? 'fits' : r.state === 'there' ? 'there' : 'clash']++; if (canMerge(r)) c.mergeable++; }
        }
        return c;
    }
    function summaryText(c) {
        if (!c.total) return 'Nothing waiting from your phone';
        const parts = [`${c.total} change${c.total === 1 ? '' : 's'} from your phone`];
        if (c.fits) parts.push(`${c.fits} fit`);
        if (c.there) parts.push(`${c.there} already there`);
        if (c.clash) parts.push(`${c.clash} need${c.clash === 1 ? 's' : ''} a pick`);
        return parts.join(', ');
    }

    async function review(draft) {
        const r = await fetch('/api/file/' + encodeURIComponent(draft.file));
        if (!r.ok) return { ...draft, error: r.status === 404 ? 'This file is not in the data folder.' : 'Could not read it.' };
        const info = await r.json();
        if (info.readOnly) return { ...draft, error: info.readOnlyReason || 'Read-only.' };
        const byKey = new Map(keyEntries(info.data).map(k => [k.key, k.entry]));
        const rows = draft.ops.map((op, i) => ({ i, op, state: judge(op, byKey), pick: 'pc', open: false, before: parseBefore(op), cur: byKey.get(op.key) }));
        return { ...draft, byKey, rows };
    }

    // ── Drawing ──────────────────────────────────────────────────────────────
    const OP_WORD = { set: 'Changed', insert: 'Added', delete: 'Deleted', reorder: 'Reordered', whole: 'Whole file' };
    const STATE_WORD = { fits: 'applies', there: 'already there', clash: 'needs a pick' };

    let drafts = [];
    let overlay = null;
    let busy = false;
    let notes = [];
    let lastFocus = null;
    let keyHandler = null;
    let sentFrom = '';        // the Pocket page a wifi send came from
    let finished = {};        // file -> updatedMs, for sent drafts that are done

    const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    const isElectron = () => typeof navigator !== 'undefined' && /Electron/.test(navigator.userAgent || '');
    const isSignedIn = () => !!(window.__arc && window.__arc.isSignedIn && window.__arc.isSignedIn());

    function partsHtml(parts, side) {
        return parts.map(p => {
            if (p.t === 'same') return esc(p.s);
            if (p.t === 'del') return side === 'b' ? '' : `<del class="pki-del">${esc(p.s)}</del>`;
            return side === 'a' ? '' : `<ins class="pki-add">${esc(p.s)}</ins>`;
        }).join('');
    }
    const none = '<span class="pki-none">(none)</span>';

    // One value cell. Shown against `base` when given, so the words that moved glow.
    function cellHtml(v, base, has = true) {
        if (!has) return '<span class="pki-none">(removed)</span>';
        if (v === undefined) return none;
        const t = fmt(v);
        if (base === undefined) return t === '' ? none : esc(t);
        return t === '' ? none : partsHtml(wordDiff(fmt(base), t), 'b');
    }

    // The fields of one entry, all new (an added entry) or all gone (a deleted one).
    function whole(entry, kind) {
        const rows = fieldDiff(kind === 'added' ? {} : entry, kind === 'added' ? entry : {});
        if (!rows.length) return '<p class="pki-dim">An empty entry.</p>';
        return rows.map(f => `<div class="pki-field"><div class="pki-fname">${esc(f.field)}</div>
            <div class="pki-val">${kind === 'added' ? `<ins class="pki-add">${esc(fmt(f.b))}</ins>` : `<del class="pki-del">${esc(fmt(f.a))}</del>`}</div></div>`).join('');
    }

    // Changed fields, one column, words that moved marked.
    function inlineFields(a, b) {
        const rows = fieldDiff(a, b);
        if (!rows.length) return '<p class="pki-dim">No field differences.</p>';
        return rows.map(f => {
            const tag = f.kind === 'added' ? 'new field' : f.kind === 'removed' ? 'removed' : 'changed';
            const body = f.kind === 'added' ? `<ins class="pki-add">${esc(fmt(f.b))}</ins>`
                : f.kind === 'removed' ? `<del class="pki-del">${esc(fmt(f.a))}</del>`
                    : partsHtml(wordDiff(fmt(f.a), fmt(f.b)));
            return `<div class="pki-field"><div class="pki-fname">${esc(f.field)} <span class="pki-tag">${tag}</span></div><div class="pki-val">${body}</div></div>`;
        }).join('');
    }

    function threeHtml(r) {
        const rows = threeWay(r.before, r.cur, r.op.entry);
        const anyConflict = rows.some(f => f.conflict);
        const hint = anyConflict
            ? 'Some fields changed on both sides. Pick which copy wins.'
            : 'No field changed on both sides, so Merge both keeps the PC\'s changes and adds the phone\'s.';
        return `<p class="pki-dim">${hint}</p>` + rows.map(f => {
            const who = f.conflict ? '<span class="pki-tag pki-tag-warn">both changed</span>'
                : f.agree ? '<span class="pki-tag">same on both</span>'
                    : f.pcChanged ? '<span class="pki-tag">PC only</span>' : '<span class="pki-tag">phone only</span>';
            const bHas = hasOwn(r.before, f.field), cHas = hasOwn(r.cur, f.field), pHas = hasOwn(r.op.entry, f.field);
            return `<div class="pki-field${f.conflict ? ' pki-conflict' : ''}"><div class="pki-fname">${esc(f.field)} ${who}</div>
              <div class="pki-cols">
                <div class="pki-col"><div class="pki-colh">Published</div><div class="pki-val">${bHas ? cellHtml(f.before) : none}</div></div>
                <div class="pki-col${f.pcChanged ? ' pki-moved' : ''}"><div class="pki-colh">PC now</div><div class="pki-val">${f.pcChanged ? cellHtml(f.pc, bHas ? f.before : '', cHas) : cellHtml(f.pc)}</div></div>
                <div class="pki-col${f.phoneChanged ? ' pki-moved' : ''}"><div class="pki-colh">Phone</div><div class="pki-val">${f.phoneChanged ? cellHtml(f.phone, bHas ? f.before : '', pHas) : cellHtml(f.phone)}</div></div>
              </div></div>`;
        }).join('');
    }

    function detailHtml(r) {
        const { op, state, before, cur } = r;
        if (op.op === 'reorder') return `<p class="pki-dim">${plural((op.keys || []).length, 'entry')} change places. The phone's order is used.</p>`;
        if (op.op === 'whole' && state !== 'there') return `<p class="pki-dim">This file's entries have no names to match one by one, so the phone saved the whole file (${plural(op.count || 0, 'entry')} changed). ${state === 'fits'
            ? 'The PC copy is still the published one, so the phone copy goes in its place.'
            : 'The PC copy also changed since the publish. Use phone puts the phone copy in place and drops the PC changes; Keep PC drops the phone changes.'}</p>`;
        if (state === 'there') return '<p class="pki-dim">The PC already matches the phone here. Nothing to do.</p>';
        if (op.op === 'insert') {
            if (state === 'fits') return '<p class="pki-dim">A new entry from the phone.</p>' + whole(op.entry, 'added');
            return '<p class="pki-dim">The PC has an entry with this name that is different. Red is the PC copy, green is the phone.</p>' + inlineFields(cur, op.entry);
        }
        if (op.op === 'delete') {
            if (state === 'fits') return '<p class="pki-dim">The phone deleted this entry.</p>' + whole(before, 'removed');
            return '<p class="pki-dim">The phone deleted this, but the PC changed it since the publish. What the PC changed:</p>' + (before ? inlineFields(before, cur) : '');
        }
        // set
        if (before === undefined) return inlineFields(cur, op.entry);
        if (state === 'fits') return inlineFields(before, op.entry);
        return threeHtml(r);
    }

    function hintFor(r) {
        const { op, before, cur } = r;
        if (op.op === 'reorder') return '';
        if (op.op === 'whole') return plural(op.count || 0, 'entry') + ' changed';
        if (op.op === 'insert') return r.state === 'clash' ? 'different from the PC copy' : 'new entry';
        if (op.op === 'delete') return r.state === 'clash' ? 'PC changed it too' : '';
        if (before === undefined) return '';
        const names = (r.state === 'clash' ? threeWay(before, cur, op.entry).map(f => f.field) : fieldDiff(before, op.entry).map(f => f.field));
        return names.length > 3 ? names.slice(0, 3).join(', ') + ` +${names.length - 3}` : names.join(', ');
    }

    function rowHtml(r, di) {
        const picks = r.state === 'clash' ? `<fieldset class="pki-pick"><legend class="pki-sr">Pick for ${esc(r.op.name || r.op.key)}</legend>
            ${[['pc', 'Keep PC'], ['phone', 'Use phone'], ...(canMerge(r) ? [['merge', 'Merge both']] : [])].map(([v, t]) =>
            `<label><input type="radio" name="pk${di}-${r.i}" data-d="${di}" data-r="${r.i}" value="${v}" ${r.pick === v ? 'checked' : ''}${busy ? ' disabled' : ''}> ${t}</label>`).join('')}</fieldset>`
            : `<span class="pki-state pki-state-${r.state}">${STATE_WORD[r.state]}</span>`;
        const hint = hintFor(r);
        return `<div class="pki-row pki-s-${r.state}${r.open ? ' pki-open' : ''}">
          <div class="pki-rowhead">
            <button class="pki-toggle" data-pki="toggle" data-d="${di}" data-r="${r.i}" aria-expanded="${r.open}">
              <span class="pki-chev" aria-hidden="true"></span>
              <span class="pki-op pki-op-${r.op.op}">${OP_WORD[r.op.op] || esc(r.op.op)}</span>
              <span class="pki-name">${esc(r.op.op === 'reorder' ? 'entry order' : (r.op.name || r.op.key))}</span>
              ${hint ? `<span class="pki-hint">${esc(hint)}</span>` : ''}
            </button>${picks}
          </div>
          ${r.open ? `<div class="pki-detail">${detailHtml(r)}</div>` : ''}
        </div>`;
    }

    function applyCount(d) { return opsFor(d.rows, d.byKey).length; }
    const dis = busy => busy ? ' disabled' : '';

    function fileHtml(d, di) {
        if (d.error) return `<section class="pki-file"><div class="pki-head"><b>${esc(d.file)}</b> <span class="pki-clash">${esc(d.error)}</span>
            <button class="btn btn-ghost" data-pki="drop" data-d="${di}"${dis(busy)}>Throw these away</button></div></section>`;
        const c = summarize([d]);
        const n = applyCount(d);
        return `<section class="pki-file">
          <div class="pki-head"><b class="pki-fname-big">${esc(d.file)}</b>
            <span class="pki-dim">${esc(plural(c.total, 'change'))}${d.at ? ', ' + esc(new Date(d.at).toLocaleString()) : ''}</span>
            <span class="pki-chips">${c.fits ? `<span class="pki-chip pki-chip-ok">${c.fits} fit</span>` : ''}${c.there ? `<span class="pki-chip">${c.there} already there</span>` : ''}${c.clash ? `<span class="pki-chip pki-chip-warn">${c.clash} to pick</span>` : ''}</span></div>
          ${d.rows.map(r => rowHtml(r, di)).join('')}
          <div class="pki-head pki-foot">
            <button class="btn btn-green" data-pki="apply" data-d="${di}"${dis(busy)}>${busy ? 'Applying…' : n ? `Apply ${n} to ${esc(d.file)}` : `Clear ${esc(d.file)} (nothing to write)`}</button>
            ${c.clash ? `<button class="btn btn-ghost" data-pki="pickall" data-d="${di}" data-pick="phone"${dis(busy)}>Use phone for all</button>
              <button class="btn btn-ghost" data-pki="pickall" data-d="${di}" data-pick="pc"${dis(busy)}>Keep PC for all</button>` : ''}
            <button class="btn btn-ghost" data-pki="drop" data-d="${di}"${dis(busy)}>Throw these away</button>
          </div></section>`;
    }

    function emptyHtml(signedIn) {
        return `<div class="pki-empty">
          <div class="pki-empty-mark" aria-hidden="true">&#10003;</div>
          <h3>${signedIn ? 'All caught up' : 'Nothing here yet'}</h3>
          <p>${signedIn ? 'No changes are waiting from your phone. Edit in Forge Pocket, then come back and check again.'
            : 'Sign in to see what you changed on your phone, or import the changes file you downloaded from Pocket.'}</p>
        </div>`;
    }

    function draw(msg = '') {
        if (!overlay) return;
        const box = overlay.querySelector('.pki-box');
        const top = box.scrollTop;
        const ae = document.activeElement;
        let sig = null;
        if (ae && overlay.contains(ae) && ae.dataset) {
            if (ae.type === 'radio') sig = `input[type=radio][data-d="${ae.dataset.d}"][data-r="${ae.dataset.r}"][value="${ae.value}"]`;
            else if (ae.dataset.pki) sig = `[data-pki="${ae.dataset.pki}"]` + (ae.dataset.d !== undefined ? `[data-d="${ae.dataset.d}"]` : '') + (ae.dataset.r !== undefined ? `[data-r="${ae.dataset.r}"]` : '') + (ae.dataset.pick ? `[data-pick="${ae.dataset.pick}"]` : '');
        }
        const signedIn = isSignedIn();
        const sum = summarize(drafts);
        const electronBlock = isElectron() && !signedIn;
        const account = `<div class="pki-head pki-account">
            ${signedIn ? `<span class="pki-dim">Signed in as ${esc(window.__arc.user?.email || '')}</span><button class="btn btn-ghost" data-pki="refresh"${dis(busy)}>Check again</button>`
                : electronBlock ? '' : `<button class="btn btn-green" data-pki="signin"${dis(busy)}>Sign in with Google</button>`}
            <button class="btn btn-ghost" data-pki="pickfile"${dis(busy)}>Import a file</button>
            <input type="file" accept=".json,application/json" data-pki="import" hidden>
          </div>`;
        const electron = electronBlock ? `<div class="pki-electron" role="note">
            <b>Google sign-in does not work inside this window.</b>
            <p>Open <code>${LOCAL_URL}</code> in Chrome and use the Pocket inbox there. Or sign in on your phone, download the changes file from Pocket, and use Import a file here.</p>
            <button class="btn btn-ghost" data-pki="copyurl">Copy ${LOCAL_URL}</button>
          </div>` : '';
        const noteHtml = notes.map(n => `<div class="pki-note pki-note-ok"><span>${esc(n.text)}</span>${n.file ? `<button class="btn btn-ghost" data-pki="openfile" data-f="${esc(n.file)}">Open file</button>` : ''}</div>`).join('');
        const summary = sum.total ? `<div class="pki-summary" role="status">
            <div class="pki-sumtext">${esc(summaryText(sum))}</div>
            <div class="pki-head">
              ${sum.files ? `<button class="btn btn-green${drafts.some(d => d.sent) ? ' pki-wide-apply' : ''}" data-pki="applyall"${dis(busy)}>${busy ? 'Applying…' : sum.files > 1 ? `Apply all ${sum.files} files` : 'Apply all'}</button>` : ''}
              ${sum.clash ? `<button class="btn btn-ghost" data-pki="pickall" data-pick="phone"${dis(busy)}>Use phone for all</button>
                <button class="btn btn-ghost" data-pki="pickall" data-pick="pc"${dis(busy)}>Keep PC for all</button>` : ''}
              ${sum.mergeable ? `<button class="btn btn-ghost" data-pki="pickall" data-pick="merge"${dis(busy)}>Merge both where safe (${sum.mergeable})</button>` : ''}
            </div></div>` : '';
        const showEmpty = !drafts.length;
        const sentNote = drafts.some(d => d.sent) ? '<div class="pki-note"><span>Sent from your phone over wifi. Apply them here, then go back to Pocket.</span></div>' : '';
        const canBack = !!(sentFrom && Object.keys(finished).length);
        const bar = (canBack || (sum.files && drafts.some(d => d.sent))) ? `<div class="pki-bar">
            ${sum.files && drafts.some(d => d.sent) ? `<button class="btn btn-green pki-bar-apply" data-pki="applyall"${dis(busy)}>${busy ? 'Applying…' : sum.files > 1 ? `Apply all ${sum.files} files` : 'Apply all'}</button>` : ''}
            ${canBack ? '<button class="btn btn-green pki-back" data-pki="back">Back to Pocket</button>' : ''}
          </div>` : '';
        overlay.querySelector('.pki-body').innerHTML = `
          ${msg ? `<p class="pki-msg" role="alert">${esc(msg)}</p>` : ''}
          ${noteHtml}${sentNote}${account}${electron}${summary}
          ${showEmpty ? emptyHtml(signedIn) : drafts.map(fileHtml).join('')}${bar}`;
        overlay.querySelector('.pki-body').setAttribute('aria-busy', busy ? 'true' : 'false');
        box.scrollTop = top;
        if (sig) overlay.querySelector(sig)?.focus();
    }

    async function load(msg) {
        // Changes that came over wifi or from a file need no sign-in: show them
        // before waiting on Firebase.
        const local = drafts.filter(d => !d.remote);
        if (local.length && overlay && !drafts.some(d => d.remote)) { drafts = await Promise.all(local.map(review)); draw(msg); }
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

    // ── Applying ─────────────────────────────────────────────────────────────
    // One file. Returns {ok, file, n} or {ok:false, msg}.
    // keepDraft: leave the draft in place (start-up apply, when a clash is left).
    async function applyOne(d, keepDraft) {
        const ops = opsFor(d.rows, d.byKey);
        // A whole-file change is a plain save of the phone's entries.
        const whole = ops.find(o => o.op === 'whole');
        if (whole) {
            const res = await fetch('/api/file/' + encodeURIComponent(d.file), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: whole.entries }) });
            const j = await res.json().catch(() => ({}));
            if (!res.ok) return { ok: false, msg: 'Could not save ' + d.file + ': ' + (j.error || res.status) };
        } else if (ops.length) {
            const res = await fetch('/api/file/' + encodeURIComponent(d.file) + '/ops', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) });
            const j = await res.json().catch(() => ({}));
            if (!res.ok) return { ok: false, msg: res.status === 409 && j.names ? `${d.file} changed while this was open (${j.names.slice(0, 3).join(', ')}). Look again and apply.` : 'Could not save ' + d.file + ': ' + (j.error || res.status) };
        }
        if (!keepDraft) {
            await clear(d);
            if (d.sent) finished[d.file] = d.at || 0;
        }
        return { ok: true, file: d.file, n: ops.length };
    }

    async function runApply(list) {
        if (busy || !list.length) return;
        busy = true; notes = []; draw();
        const done = [];
        let msg = '';
        try {
            for (const d of list) {
                const r = await applyOne(d);
                if (!r.ok) { msg = r.msg; break; }
                done.push(r);
            }
        } catch (e) { msg = 'Could not apply: ' + (e.message || e); }
        busy = false;
        const n = done.reduce((t, r) => t + r.n, 0);
        if (done.length) {
            const wrote = done.filter(r => r.n);
            const first = (wrote[0] || done[0]).file;
            const text = n
                ? `Pocket: ${plural(n, 'change')} applied` + (wrote.length === 1 ? ` to ${wrote[0].file}` : ` across ${plural(wrote.length, 'file')}`)
                : `Pocket: nothing to write, ${plural(done.length, 'file')} cleared`;
            notes = wrote.length ? wrote.map(r => ({ text: `${plural(r.n, 'change')} applied to ${r.file}`, file: r.file })) : [{ text }];
            let shown = false;
            if (typeof state !== 'undefined' && state) {
                const cur = state.currentFile;
                if (!cur && n) { shown = true; if (typeof openFile === 'function') openFile(first); }
                else if (cur && wrote.some(r => r.file === cur) && !state.unsaved) { shown = true; if (typeof reloadFile === 'function') reloadFile(); }
            }
            if (typeof showToast === 'function') showToast(text, 'success', n && !shown && typeof openFile === 'function' ? { action: { label: 'Open file', fn: () => openFile(first) } } : {});
        }
        await load(msg);
    }

    async function clear(d) {
        if (d.remote) {
            const a = await arc();
            await a.deleteDoc(a.doc(a.db, 'users', a.uid, 'forgePocket', d.file));
        }
        drafts = drafts.filter(x => x !== d);
    }

    function setPicks(di, pick) {
        const lists = di === undefined ? drafts : [drafts[di]];
        for (const d of lists) if (d && d.rows) for (const r of d.rows) if (r.state === 'clash' && (pick !== 'merge' || canMerge(r))) r.pick = pick;
        draw();
    }

    async function signIn() {
        const a = await arc();
        if (!a) return draw('Sign-in could not load. Is there a connection?');
        try { await a.signInWithPopup(a.auth, new a.GoogleAuthProvider()); }
        catch (e) {
            return draw('Sign-in did not open here' + (isElectron() ? '. In the desktop app, open ' + LOCAL_URL + ' in Chrome and use the inbox there, or import a downloaded file.' : ': ' + (e.message || e)));
        }
        load();
    }

    async function copyUrl() {
        let ok = false;
        try { await navigator.clipboard.writeText(LOCAL_URL); ok = true; }
        catch (e) {
            try {
                const t = document.createElement('textarea'); t.value = LOCAL_URL; document.body.appendChild(t); t.select();
                ok = document.execCommand('copy'); t.remove();
            } catch (e2) { }
        }
        if (typeof showToast === 'function') showToast(ok ? `Copied ${LOCAL_URL}` : `Could not copy. Type ${LOCAL_URL} in Chrome.`, ok ? 'success' : 'error');
    }

    // Changes from a file or from the phone, kept as drafts until applied or thrown
    // away. sent: they came over wifi; from: the Pocket page to go back to.
    function addDrafts(files, sent, from) {
        for (const [name, f] of Object.entries(files)) {
            drafts = drafts.filter(x => x.file !== name || x.remote);
            drafts.push({ file: name, ops: f.ops || [], at: f.updatedMs || 0, remote: false, ...(sent ? { sent: true } : {}) });
            delete finished[name];
        }
        if (sent && from) sentFrom = from;
    }

    async function importFile(file) {
        try {
            const j = JSON.parse(await file.text());
            if (j.app !== 'forge-pocket' || !j.files) throw new Error('not a Pocket changes file');
            addDrafts(j.files);
            load();
        } catch (e) { draw('Could not import that file: ' + (e.message || e)); }
    }

    // ── Open and close ───────────────────────────────────────────────────────
    function focusables() {
        return [...overlay.querySelectorAll('button, input, [href], [tabindex]:not([tabindex="-1"])')]
            .filter(el => !el.disabled && !el.hidden && el.type !== 'file' && el.offsetParent !== null);
    }

    function open() {
        if (typeof closeSettings === 'function') closeSettings();
        overlay?.remove();
        lastFocus = document.activeElement;
        notes = [];
        overlay = document.createElement('div');
        overlay.className = 'pki-overlay';
        overlay.innerHTML = `<div class="pki-box" role="dialog" aria-modal="true" aria-labelledby="pkiTitle" tabindex="-1">
          <div class="pki-head"><b class="pki-title" id="pkiTitle">Pocket inbox</b><button class="btn btn-ghost" data-pki="close">Close</button></div>
          <p class="pki-dim">Changes made in Forge Pocket on a phone. Each is tried against the file as it is now. Tap a change to see what moved. Publish the site afterwards so Pocket starts from the new entries.</p>
          <p class="pki-dim pki-wifi">On the phone: Pocket, Changes, Send to PC. Turn on Remote access here first; the address is in Settings, Remote access.</p>
          <div class="pki-body" aria-live="polite"><p>Looking…</p></div></div>`;
        document.body.appendChild(overlay);
        overlay.addEventListener('click', async e => {
            if (e.target === overlay) return close();
            const b = e.target.closest('[data-pki]');
            if (!b || b.tagName === 'INPUT' || b.disabled) return;
            const act = b.dataset.pki, d = b.dataset.d === undefined ? undefined : +b.dataset.d;
            if (act === 'close') close();
            else if (act === 'signin') signIn();
            else if (act === 'refresh') { notes = []; load(); }
            else if (act === 'pickfile') overlay.querySelector('input[data-pki="import"]')?.click();
            else if (act === 'copyurl') copyUrl();
            else if (act === 'back') backToPocket();
            else if (act === 'toggle') { const r = drafts[d].rows[+b.dataset.r]; r.open = !r.open; draw(); }
            else if (act === 'pickall') setPicks(d, b.dataset.pick);
            else if (act === 'apply') runApply([drafts[d]]);
            else if (act === 'applyall') runApply(drafts.filter(x => !x.error));
            else if (act === 'openfile') { const f = b.dataset.f; close(); if (typeof openFile === 'function') openFile(f); }
            else if (act === 'drop' && confirm(`Throw away the Pocket changes to ${drafts[d].file}? The PC file stays as it is.`)) { await clear(drafts[d]); notes = []; load(); }
        });
        overlay.addEventListener('change', e => {
            const t = e.target;
            if (t.dataset.pki === 'import' && t.files[0]) return importFile(t.files[0]);
            if (t.type === 'radio') { drafts[+t.dataset.d].rows[+t.dataset.r].pick = t.value; draw(); }
        });
        keyHandler = e => {
            if (!overlay) return;
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return close(); }
            if (e.key !== 'Tab') return;
            const f = focusables();
            if (!f.length) return;
            const first = f[0], last = f[f.length - 1], ae = document.activeElement;
            if (!overlay.contains(ae)) { e.preventDefault(); first.focus(); }
            else if (e.shiftKey && (ae === first || ae.classList.contains('pki-box'))) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && ae === last) { e.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', keyHandler, true);
        draw();
        overlay.querySelector('.pki-box').focus();
        load();
    }
    function close() {
        if (keyHandler) document.removeEventListener('keydown', keyHandler, true);
        keyHandler = null;
        overlay?.remove(); overlay = null;
        if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
        lastFocus = null;
    }

    // The phone's page, told which files are finished.
    function backToPocket() {
        if (!sentFrom || !Object.keys(finished).length) return;
        window.location.href = sentFrom + appliedHash(finished);
    }

    // ── Start-up ─────────────────────────────────────────────────────────────
    // The page's own style for the inbox, in a file of its own.
    function addStyle() {
        if (!document.head || !document.createElement || document.getElementById('pki-css')) return;
        const l = document.createElement('link');
        l.id = 'pki-css'; l.rel = 'stylesheet'; l.href = 'pocket-inbox.css';
        document.head.appendChild(l);
    }

    // Changes sent from the phone: read the hash once, strip it, open the inbox.
    function takeSend() {
        const loc = window.location;
        if (!loc || !loc.hash || loc.hash.indexOf('pocket-send=') < 0) return false;
        const sent = parseSendHash(loc.hash);
        try { if (window.history && history.replaceState) history.replaceState(null, '', loc.pathname + loc.search); } catch (e) { }
        if (!sent || !Object.keys(sent.files).length) {
            if (typeof showToast === 'function') showToast('Those phone changes could not be read. Send them again from Pocket.', 'error');
            return false;
        }
        addDrafts(sent.files, true, sent.from);
        open();
        return true;
    }

    // Apply what fits or is already there, on its own. Clashes stay untouched.
    async function autoApply() {
        if (busy || overlay) return;
        const a = await arc();
        if (!a || !a.isSignedIn()) return;
        let list;
        try { list = await remoteDrafts(a); } catch (e) { return; }
        if (!list.length || busy || overlay) return;
        const reviewed = await Promise.all(list.map(review));
        let applied = 0, needs = 0;
        const wrote = [];
        for (const d of reviewed) {
            if (d.error || !d.rows) { needs++; continue; }
            const clashes = d.rows.filter(r => r.state === 'clash').length;
            const n = opsFor(d.rows, d.byKey).length;
            needs += clashes;
            if (clashes && !n) continue;
            try {
                const r = await applyOne(d, clashes > 0);
                if (!r.ok) { needs += d.rows.filter(x => x.state === 'fits').length; continue; }
                applied += r.n;
                if (r.n) wrote.push(r.file);
            } catch (e) { needs++; }
        }
        if (!applied && !needs) return;
        if (applied && typeof state !== 'undefined' && state && state.currentFile && wrote.includes(state.currentFile) && !state.unsaved && typeof reloadFile === 'function') reloadFile();
        if (typeof showToast !== 'function') return;
        const text = applied ? `Applied ${plural(applied, 'phone change')}.` + (needs ? ` ${needs} need${needs === 1 ? 's' : ''} you.` : '')
            : `${plural(needs, 'phone change')} need${needs === 1 ? 's' : ''} you.`;
        showToast(text, applied ? 'success' : 'info', { duration: 12000, ...(needs ? { action: { label: 'Review', fn: open } } : {}) });
    }

    function start() {
        if (takeSend()) return;
        // Only in a normal browser, and only once the inbox has been used.
        if (window.ForgePocket || window.forgeDesktop || isElectron()) return;
        let seen = false;
        try { seen = !!localStorage.getItem(SEEN); } catch (e) { }
        if (!seen) return;
        const go = () => { if (window.requestIdleCallback) requestIdleCallback(() => autoApply().catch(() => { }), { timeout: 5000 }); else autoApply().catch(() => { }); };
        setTimeout(go, 3000);
    }
    addStyle();
    // The page's own scripts (state, showToast, openFile) load after this one.
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
    else if (window.location) setTimeout(start, 0);

    window.openPocketInbox = open;
    window.PocketInbox = { judge, force, wordDiff, fieldDiff, threeWay, mergeEntry, canMerge, opFor, opsFor, summarize, summaryText, fmt, b64urlEncode, b64urlDecode, parseSendHash, appliedHash };
})();
