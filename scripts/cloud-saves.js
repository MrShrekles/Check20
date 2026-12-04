/* ARC20 cloud character saves
 *
 * localStorage stays the source of truth for the live sheet - it is what makes
 * play work with no signal, and nothing here changes that. Firestore is a sync
 * layer on top: characters are pushed when they are deliberately saved and
 * pulled when you sign in somewhere new.
 *
 * Storage shape: users/{uid}/characters/{charId}
 *   name, classKey, level, savedAt (client ms), updatedAt (server), schema,
 *   device (which page wrote it), data (the character as a JSON *string*)
 *
 * schema 2 (G0.3): data is the one character shape both apps share,
 * scripts/check20/shape.js, built by its cloudRecord(). schema 1: the phone's
 * own save. A save still in the old shape is sent as it is - converting it here,
 * without the class data, would guess at some step keys - and every reader
 * loads both through toCanonical().
 *
 * The blob is a string rather than a nested map on purpose. The save object has
 * arbitrary nesting and user-controlled keys (featureOverrides, theme, custom
 * gains); Firestore restricts field names and map depth, and a stray key would
 * fail the write at some unpredictable future moment rather than here.
 *
 * Every function is a no-op when signed out or offline. Nothing here may ever
 * be required for solo play to work.
 */

(function () {
    const SCHEMA      = 1;
    // Firestore's hard limit is 1 MiB per document. Leave room for the metadata
    // fields and for UTF-8 expanding multi-byte characters.
    const MAX_BLOB    = 900 * 1024;
    const SAVES_KEY   = 'arc-saves';

    function arc() { return window.__arc; }

    function available() {
        const a = arc();
        return !!(a?.db && a?.uid && window.ArcAuth?.isSignedIn());
    }

    /* Session chat is not character data - it is scrollback. Dropping it keeps
     * the document small and avoids syncing one player's chat log to a device
     * that will immediately overwrite it. */
    function stripForCloud(raw) {
        try {
            const obj = JSON.parse(raw);
            delete obj.chat;
            return JSON.stringify(obj);
        } catch { return raw; }
    }

    /* Either shape. The shared reader when the page has it; the old save's
     * own fields when it does not (a page without the check20 bridge). */
    function metaFrom(raw) {
        try {
            const d = JSON.parse(raw);
            if (window.Check20?.metaOf) {
                const m = window.Check20.metaOf(d);
                return { name: m.name, classKey: m.classKey, level: m.level };
            }
            const c = d.char || d;
            return {
                name:     c.name     || 'Unnamed',
                classKey: c.classKey || '',
                level:    Number(c.level) || 1,
            };
        } catch { return { name: 'Unnamed', classKey: '', level: 1 }; }
    }

    /* Which shape the blob is in, without the bridge if need be. */
    function isCanonical(raw) {
        try { return JSON.parse(raw)?.shape === 1; } catch { return false; }
    }

    // ── WRITE ─────────────────────────────────────────────────────────────────

    async function push(id, raw, savedAt, { device = '' } = {}) {
        if (!available() || !id || !raw) return { ok: false, reason: 'unavailable' };

        // The shared shape goes through the shared builder, so the table and
        // the phone write the same document.
        let doc = null;
        if (isCanonical(raw) && window.Check20?.cloudRecord) {
            try { doc = window.Check20.cloudRecord(JSON.parse(raw), { savedAt: savedAt || Date.now(), device }); }
            catch { doc = null; }
        }
        if (!doc) {
            doc = {
                ...metaFrom(raw),
                savedAt: savedAt || Date.now(),
                device:  String(device || ''),
                schema:  isCanonical(raw) ? 2 : SCHEMA,
                data:    stripForCloud(raw),
            };
        }
        if (doc.data.length > MAX_BLOB) {
            console.warn('[ARC] character too large to sync:', id, doc.data.length);
            return { ok: false, reason: 'too-large' };
        }

        const a = arc();
        try {
            await a.setDoc(a.doc(a.db, 'users', a.uid, 'characters', id), {
                ...doc,
                updatedAt: a.serverTimestamp(),
            });
            return { ok: true };
        } catch (e) {
            // Offline is the common case and is not an error worth shouting about;
            // the character is safe in localStorage either way.
            console.warn('[ARC] cloud push deferred:', e?.code || e);
            return { ok: false, reason: 'offline' };
        }
    }

    async function remove(id) {
        if (!available() || !id) return false;
        const a = arc();
        try {
            await a.deleteDoc(a.doc(a.db, 'users', a.uid, 'characters', id));
            return true;
        } catch (e) { console.warn('[ARC] cloud delete failed:', e?.code || e); return false; }
    }

    /* displayName is the only profile field written anywhere. No email, no photo. */
    async function ensureUserDoc(displayName) {
        if (!available()) return;
        const a = arc();
        try {
            await a.setDoc(a.doc(a.db, 'users', a.uid), {
                displayName: displayName || window.ArcAuth?.displayName() || '',
                lastSeenAt:  a.serverTimestamp(),
            }, { merge: true });
        } catch (e) { console.warn('[ARC] user doc deferred:', e?.code || e); }
    }

    // ── READ ──────────────────────────────────────────────────────────────────

    async function list() {
        if (!available()) return [];
        const a = arc();
        try {
            const snap = await a.getDocs(a.collection(a.db, 'users', a.uid, 'characters'));
            return snap.docs.map(d => {
                const v = d.data();
                return {
                    id: d.id, name: v.name || 'Unnamed', classKey: v.classKey || '',
                    level: v.level || 1, savedAt: v.savedAt || 0,
                };
            });
        } catch (e) { console.warn('[ARC] cloud list failed:', e?.code || e); return []; }
    }

    async function get(id) {
        if (!available() || !id) return null;
        const a = arc();
        try {
            const snap = await a.getDoc(a.doc(a.db, 'users', a.uid, 'characters', id));
            return snap.exists() ? (snap.data().data || null) : null;
        } catch (e) { console.warn('[ARC] cloud get failed:', e?.code || e); return null; }
    }

    // ── FIRST SIGN-IN ─────────────────────────────────────────────────────────

    /* Upload characters that already live on this device. Pure local -> cloud,
     * no reconciliation: nothing is overwritten and nothing is renamed. */
    async function uploadAllLocal() {
        if (!available()) return { pushed: 0, failed: 0 };

        let saves = [];
        try { saves = JSON.parse(localStorage.getItem(SAVES_KEY) || '[]'); } catch {}

        let pushed = 0, failed = 0;
        for (const s of saves) {
            const raw = localStorage.getItem(`arc-save-${s.id}`);
            if (!raw) continue;
            const res = await push(s.id, raw, s.savedAt);
            res.ok ? pushed++ : failed++;
        }
        return { pushed, failed };
    }

    // ── CONFLICTS ─────────────────────────────────────────────────────────────

    /* Compare cloud against local by savedAt. Returns what differs so the caller
     * can ASK rather than silently picking a winner - a character quietly rolled
     * back is the fastest way to lose someone's trust in cloud saves. */
    async function diff() {
        const cloud = await list();
        let local = [];
        try { local = JSON.parse(localStorage.getItem(SAVES_KEY) || '[]'); } catch {}

        const localById = Object.fromEntries(local.map(s => [s.id, s]));
        const cloudById = Object.fromEntries(cloud.map(s => [s.id, s]));

        return {
            cloudOnly: cloud.filter(c => !localById[c.id]),
            localOnly: local.filter(l => !cloudById[l.id]),
            newerInCloud: cloud.filter(c => {
                const l = localById[c.id];
                return l && (c.savedAt || 0) > (l.savedAt || 0);
            }),
        };
    }

    // ── ACCOUNT DELETION ──────────────────────────────────────────────────────

    /* Removes everything this account owns, then the account itself.
     *
     * Chat messages are deliberately left in place. They live inside other
     * people's session logs, and scrubbing them would tear holes in a shared
     * record that is not solely this user's to edit. What goes is the identity
     * behind them: the users doc, the characters, and the auth account. Rooms
     * this account ran are closed rather than deleted, for the same reason.
     *
     * Characters saved on the device stay on the device - deleting an account
     * is not the same as asking to lose your characters. */
    async function deleteAccount() {
        if (!available()) return { ok: false, reason: 'unavailable' };
        const a = arc();
        const uid = a.uid;

        try {
            const chars = await a.getDocs(a.collection(a.db, 'users', uid, 'characters'));
            for (const d of chars.docs) {
                await a.deleteDoc(a.doc(a.db, 'users', uid, 'characters', d.id));
            }

            // Close rooms rather than delete them - players may still want the log.
            const rooms = await a.getDocs(a.query(
                a.collection(a.db, 'rooms'), a.where('narratorUid', '==', uid)));
            for (const d of rooms.docs) {
                await a.updateDoc(a.doc(a.db, 'rooms', d.id), { status: 'closed' }).catch(() => {});
            }

            await a.deleteDoc(a.doc(a.db, 'users', uid)).catch(() => {});
        } catch (e) {
            console.error('[ARC] account data delete failed:', e);
            return { ok: false, reason: 'data' };
        }

        // Firebase refuses this on a stale session; the caller re-authenticates
        // and retries rather than leaving a half-deleted account behind.
        try {
            await a.deleteUser(a.auth.currentUser);
            return { ok: true };
        } catch (e) {
            if (e?.code === 'auth/requires-recent-login') return { ok: false, reason: 'recent-login' };
            console.error('[ARC] account delete failed:', e);
            return { ok: false, reason: 'auth' };
        }
    }

    window.ArcCloud = {
        available, push, remove, list, get, diff,
        uploadAllLocal, ensureUserDoc, stripForCloud, deleteAccount,
    };
})();
