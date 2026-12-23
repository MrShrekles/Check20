/* Home screen - character management */

const ACTIVE_KEY   = 'arc-active-sheet';
const SAVES_KEY    = 'arc-saves';
const ACTIVE_SAVE_ID_KEY = 'arc-active-save-id';
const SAVES_VISIBLE_LIMIT = 3;

/* A saved character is in one of two shapes since G0.3: the shared one
 * (scripts/check20/shape.js, name at the top) or the phone's older save (name
 * under char). These read either. The bridge is loaded before this file; the
 * fallback is for a page where it failed, so a list of saves still shows. */
function metaOfSave(d) {
    if (!d) return { name: '', classKey: '', species: '' };
    if (window.Check20?.metaOf) {
        const m = window.Check20.metaOf(d);
        return { name: m.name === 'Unnamed' ? '' : m.name, classKey: m.classKey, species: m.species };
    }
    const c = d.char || d;
    return { name: c.name || '', classKey: c.classKey || '', species: c.species || '' };
}

const titleClass = k => k ? k[0].toUpperCase() + k.slice(1) : '';

/* The room's players/{uid} summary, the same one the sheet's heartbeat writes. */
function summaryOfSave(d) {
    const charId = localStorage.getItem(ACTIVE_SAVE_ID_KEY) || '';
    if (d && window.Check20?.playerSummary) return window.Check20.playerSummary(d, { charId, player: window.__arc?.user?.displayName || window.ArcAuth?.displayName?.() || '' });
    const m = metaOfSave(d);
    return { name: m.name || 'Player' };
}
let showAllSaves = false;

// ── STORAGE HELPERS ───────────────────────────────────────────────────────────

function getActive() {
    try { return JSON.parse(localStorage.getItem(ACTIVE_KEY) || 'null'); }
    catch { return null; }
}

function getSaves() {
    try { return JSON.parse(localStorage.getItem(SAVES_KEY) || '[]'); }
    catch { return []; }
}

function setSaves(arr) {
    localStorage.setItem(SAVES_KEY, JSON.stringify(arr));
}

function fmtDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// ── SAVE CURRENT CHARACTER ────────────────────────────────────────────────────

function saveCurrentToSlot(existingId = null) {
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    try {
        const data = JSON.parse(raw);
        const name = metaOfSave(data).name || 'Unnamed';
        const id   = existingId || localStorage.getItem(ACTIVE_SAVE_ID_KEY) || `save_${Date.now()}`;

        localStorage.setItem(`arc-save-${id}`, raw);
        localStorage.setItem(ACTIVE_SAVE_ID_KEY, id);

        const saves = getSaves().filter(s => s.id !== id);
        saves.unshift({
            id,
            name,
            classKey: titleClass(metaOfSave(data).classKey),
            savedAt:  Date.now(),
        });
        setSaves(saves);
        // Cloud sync rides on deliberate saves, not on every debounce - the free
        // tier's write budget is small and a save is the natural checkpoint.
        window.ArcCloud?.push(id, raw, Date.now());
        return id;
    } catch { return null; }
}

// ── LOAD A SAVE SLOT ──────────────────────────────────────────────────────────

function loadSave(id) {
    const raw = localStorage.getItem(`arc-save-${id}`);
    if (!raw) { alert('Save not found.'); return; }
    localStorage.setItem(ACTIVE_KEY, raw);
    localStorage.setItem(ACTIVE_SAVE_ID_KEY, id);
    window.location.href = 'active-sheet.html';
}

// ── DELETE A SAVE SLOT ────────────────────────────────────────────────────────

function deleteSave(id) {
    window.ArcCloud?.remove(id);
    localStorage.removeItem(`arc-save-${id}`);
    setSaves(getSaves().filter(s => s.id !== id));
    if (localStorage.getItem(ACTIVE_SAVE_ID_KEY) === id) {
        localStorage.removeItem(ACTIVE_SAVE_ID_KEY);
    }
    renderAll();
}

// ── RENDER ────────────────────────────────────────────────────────────────────

function renderAll() {
    renderCurrent();
    renderSaves();
}

function renderCurrent() {
    const data       = getActive();
    const section    = document.getElementById('home-current');
    const nameEl     = document.getElementById('home-char-name');
    const metaEl     = document.getElementById('home-char-meta');

    const meta = metaOfSave(data);
    if (!meta.name) {
        section.hidden = true;
        return;
    }

    section.hidden = false;
    nameEl.textContent = meta.name;
    const parts = [titleClass(meta.classKey), meta.species].filter(Boolean);
    metaEl.textContent = parts.join(' · ');
}

// What the cloud holds that this device does not, refreshed after sign-in.
let cloudState = { cloudOnly: [], localOnly: [], newerInCloud: [] };

function renderSaves() {
    const saves   = getSaves();
    const section = document.getElementById('home-saves-section');
    const list    = document.getElementById('saves-list');
    const moreBtn = document.getElementById('saves-show-more');

    const cloudOnly = cloudState.cloudOnly;
    if (!saves.length && !cloudOnly.length) { section.hidden = true; return; }

    section.hidden = false;
    const visible = showAllSaves ? saves : saves.slice(0, SAVES_VISIBLE_LIMIT);
    const newerIds = new Set(cloudState.newerInCloud.map(c => c.id));

    list.innerHTML = visible.map(s => `
        <div class="save-entry">
            <div class="save-info">
                <span class="save-name">${s.name}</span>
                <span class="save-meta">${[s.classKey, fmtDate(s.savedAt)].filter(Boolean).join(' · ')}</span>
                ${newerIds.has(s.id) ? `<span class="save-conflict">A newer copy is in your account.
                    <button class="save-link-btn" data-cloud-load="${s.id}" type="button">Use that one</button></span>` : ''}
            </div>
            <div class="save-actions">
                <button class="save-btn save-btn--load" data-load="${s.id}" type="button">Load</button>
                <button class="save-btn save-btn--del"  data-del="${s.id}"  type="button">✕</button>
            </div>
        </div>`).join('')
        // Characters that exist in the account but not on this device - the
        // whole point of signing in.
        + cloudOnly.map(c => `
        <div class="save-entry save-entry--cloud">
            <div class="save-info">
                <span class="save-name">☁ ${c.name}</span>
                <span class="save-meta">${[c.classKey, fmtDate(c.savedAt), 'in your account'].filter(Boolean).join(' · ')}</span>
            </div>
            <div class="save-actions">
                <button class="save-btn save-btn--load" data-cloud-load="${c.id}" type="button">Download</button>
            </div>
        </div>`).join('');

    if (moreBtn) {
        if (saves.length > SAVES_VISIBLE_LIMIT) {
            moreBtn.hidden = false;
            moreBtn.textContent = showAllSaves ? 'Show fewer' : `Show all (${saves.length})`;
        } else {
            moreBtn.hidden = true;
        }
    }
}

// ── EVENTS ────────────────────────────────────────────────────────────────────

// ── FIREBASE: JOIN SESSION ────────────────────────────────────────────────────

function showJoinStatus(msg, type) {
    const el = document.getElementById('join-status');
    if (!el) return;
    el.textContent = msg;
    el.className   = `home-join-status home-join-status--${type}`;
    el.hidden      = false;
}

// Pre-fill room code from ?room= share link before Firebase is ready
(function () {
    const param = new URLSearchParams(window.location.search).get('room');
    if (param) {
        const input = document.getElementById('join-code-input');
        if (input) input.value = param.toUpperCase().slice(0, 6);
    }
})();

// A link that carries a room (companion/home.html?room=ABC123, from the
// table's phone card) joins through the button below once the account is up,
// unless this phone is already in a room. Same rules as isValidCode.
(function () {
    const code = (new URLSearchParams(window.location.search).get('room') || '')
        .trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{6}$/.test(code)) return;
    let done = false;
    const go = () => {
        const a = window.__arc;
        if (done || !a?.db || !a?.uid || localStorage.getItem('arc-room')) return;
        done = true;
        document.getElementById('btn-join-session')?.click();
    };
    document.addEventListener('arc:firebase-ready', go);
    document.addEventListener('arc:auth-changed', go);
})();

function syncSessionSection() {
    const room = localStorage.getItem('arc-room');
    const activeEl   = document.getElementById('home-active-session');
    const joinWrapEl = document.getElementById('home-join-form-wrap');
    if (!activeEl || !joinWrapEl) return;

    if (room) {
        activeEl.hidden    = false;
        joinWrapEl.hidden  = true;
        document.getElementById('home-session-code').textContent = room;
    } else {
        activeEl.hidden   = true;
        joinWrapEl.hidden = false;
        // Left enabled whether or not you are signed in: the handlers explain
        // what is needed, which teaches more than a button that does nothing.
        const joinBtn   = document.getElementById('btn-join-session');
        const createBtn = document.getElementById('btn-create-room');
        if (joinBtn)   joinBtn.disabled   = false;
        if (createBtn) createBtn.disabled = false;
    }
}

document.addEventListener('arc:firebase-ready', syncSessionSection);
// Also now: the event can fire before this script runs (fast auth, a cached page),
// and the buttons were left disabled for good.
syncSessionSection();

// Mobile PWAs (iOS/Android WebView) restore this page from the back-forward
// cache on "Back" without re-running scripts or repainting - state can go
// stale and static content can fail to repaint until a full reload.
// Resync state and force a reflow to fix both.
window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    renderAll();
    syncSessionSection();
    document.body.style.display = 'none';
    void document.body.offsetHeight;
    document.body.style.display = '';
});

function genRoomCode() {
    return Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
}

async function doCreateRoom() {
    const arc = window.__arc;
    if (!arc?.db || !arc?.uid) { showJoinStatus('Still connecting - try again.', 'error'); return; }

    showJoinStatus('Creating room…', 'info');
    const code = genRoomCode();
    try {
        await arc.setDoc(arc.doc(arc.db, 'rooms', code), {
            narratorUid:    arc.uid,
            createdAt:      arc.serverTimestamp(),
            lastActivityAt: arc.serverTimestamp(),
            status:         'active',
        });

        // Write player entry
        const active = (() => { try { return JSON.parse(localStorage.getItem('arc-active-sheet') || 'null'); } catch { return null; } })();
        await arc.setDoc(arc.doc(arc.db, 'rooms', code, 'players', arc.uid), {
            ...summaryOfSave(active), updatedAt: arc.serverTimestamp(),
        }, { merge: true });

        localStorage.setItem('arc-room', code);
        document.dispatchEvent(new CustomEvent('arc:room-changed'));
        showJoinStatus(`Room ${code} created! Loading…`, 'success');
        setTimeout(() => { window.location.href = 'active-sheet.html'; }, 800);
    } catch(e) {
        console.error('[ARC] create room failed:', e);
        showJoinStatus('Failed to create room. Try again.', 'error');
    }
}

document.getElementById('btn-create-room')?.addEventListener('click', () => {
    if (!requireAccount('create a room')) return;
    const existing = localStorage.getItem('arc-room');
    if (existing) {
        document.getElementById('confirm-room-code').textContent = existing;
        document.getElementById('home-create-confirm').hidden = false;
    } else {
        doCreateRoom();
    }
});

document.getElementById('btn-create-confirm-yes')?.addEventListener('click', () => {
    document.getElementById('home-create-confirm').hidden = true;
    doCreateRoom();
});

document.getElementById('btn-create-confirm-no')?.addEventListener('click', () => {
    document.getElementById('home-create-confirm').hidden = true;
});

// Rejoin existing session
document.getElementById('btn-rejoin-session')?.addEventListener('click', () => {
    const hasCharacter = !!metaOfSave(getActive()).name;
    window.location.href = hasCharacter ? 'active-sheet.html' : 'create-char.html';
});

// Leave session
document.getElementById('btn-leave-session')?.addEventListener('click', async () => {
    const room = localStorage.getItem('arc-room');
    const arc  = window.__arc;

    if (room && arc?.db && arc?.uid) {
        try {
            await arc.deleteDoc(arc.doc(arc.db, 'rooms', room, 'players', arc.uid));
            try { await arc.deleteDoc(arc.doc(arc.db, 'rooms', room, 'sheets', arc.uid)); } catch {}

            // Departure announcement
            const active     = (() => { try { return JSON.parse(localStorage.getItem('arc-active-sheet') || 'null'); } catch { return null; } })();
            const playerName = metaOfSave(active).name || 'A player';
            const roomName   = localStorage.getItem('arc-room-name') || '';
            const text = roomName ? `${playerName} has left ${roomName}.` : `${playerName} has left the session.`;
            arc.setDoc(arc.doc(arc.db, 'rooms', room, 'chat', crypto.randomUUID()), {
                type: 'system', text,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                postedAt: arc.serverTimestamp(),
            }).catch(() => {});
        } catch(e) { console.error('[ARC] leave failed:', e); }
    }

    localStorage.removeItem('arc-room');
    localStorage.removeItem('arc-room-name');
    document.dispatchEvent(new CustomEvent('arc:room-changed'));
    document.getElementById('home-active-session').hidden   = true;
    document.getElementById('home-join-form-wrap').hidden   = false;
    const btn = document.getElementById('btn-join-session');
    if (btn) btn.disabled = false;
    showJoinStatus('Left session.', 'info');
});

let _pendingJoin = null;

async function completeJoin(code, roomName) {
    const arc    = window.__arc;
    const active = (() => { try { return JSON.parse(localStorage.getItem('arc-active-sheet') || 'null'); } catch { return null; } })();
    const playerName = metaOfSave(active).name || 'A player';

    await arc.setDoc(arc.doc(arc.db, 'rooms', code, 'players', arc.uid), {
        ...summaryOfSave(active),
        name:      playerName,
        updatedAt: arc.serverTimestamp(),
    }, { merge: true });

    arc.updateDoc(arc.doc(arc.db, 'rooms', code), { lastActivityAt: arc.serverTimestamp() }).catch(() => {});

    // Arrival announcement in shared chat
    const arrivalText = roomName
        ? `${playerName} has entered ${roomName}.`
        : `${playerName} has joined the session.`;
    arc.setDoc(arc.doc(arc.db, 'rooms', code, 'chat', crypto.randomUUID()), {
        type:     'system',
        text:     arrivalText,
        time:     new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        postedAt: arc.serverTimestamp(),
    }).catch(() => {});

    localStorage.setItem('arc-room', code);
    document.dispatchEvent(new CustomEvent('arc:room-changed'));
    if (roomName) localStorage.setItem('arc-room-name', roomName);
    else localStorage.removeItem('arc-room-name');

    const hasCharacter = !!metaOfSave(getActive()).name;
    const dest = hasCharacter ? 'active-sheet.html' : 'create-char.html';
    showJoinStatus(hasCharacter ? 'Joined! Loading…' : 'Joined! Let\'s build your character…', 'success');
    setTimeout(() => { window.location.href = dest; }, 700);
}

document.getElementById('btn-join-session')?.addEventListener('click', async () => {
    if (!requireAccount('join a room')) return;
    const input = document.getElementById('join-code-input');
    const code  = (input?.value || '').trim().toUpperCase();
    if (code.length !== 6) { showJoinStatus('Enter the 6-character room code.', 'error'); return; }

    const arc = window.__arc;
    if (!arc?.db || !arc?.uid) { showJoinStatus('Still connecting - try again.', 'error'); return; }

    showJoinStatus('Checking room…', 'info');
    try {
        const snap = await arc.getDoc(arc.doc(arc.db, 'rooms', code));

        if (!snap.exists()) {
            offerToStartRoom(code);
            return;
        }
        if (snap.data().status === 'closed') {
            showJoinStatus('That campaign has been closed by its narrator.', 'error');
            return;
        }

        const roomName   = snap.data().name       || '';
        const welcomeMsg = snap.data().welcomeMsg || '';

        // The room is real and open, it just has nobody running it yet. Let them
        // in to wait rather than turning them away.
        if (!snap.data().narratorUid) {
            showJoinStatus('Room found - no narrator is connected yet. Joining anyway.', 'info');
        }

        if (roomName || welcomeMsg) {
            _pendingJoin = { code, roomName };
            document.getElementById('entry-room-name').textContent = roomName || `Room ${code}`;
            const msgEl = document.getElementById('entry-room-msg');
            if (msgEl) { msgEl.textContent = welcomeMsg; msgEl.hidden = !welcomeMsg; }
            document.getElementById('home-join-section').hidden = true;
            document.getElementById('home-entry-screen').hidden = false;
            return;
        }

        await completeJoin(code, roomName);
    } catch(e) {
        console.error('[ARC] join failed:', e);
        showJoinStatus('Connection error. Try again.', 'error');
    }
});

document.getElementById('btn-enter-room')?.addEventListener('click', async () => {
    if (!_pendingJoin) return;
    const { code, roomName } = _pendingJoin;
    _pendingJoin = null;
    document.getElementById('home-entry-screen').hidden = true;
    document.getElementById('home-join-section').hidden = false;
    showJoinStatus('Joining…', 'info');
    try {
        await completeJoin(code, roomName);
    } catch(e) {
        console.error('[ARC] join failed:', e);
        document.getElementById('home-join-form-wrap').hidden = false;
        showJoinStatus('Connection error. Try again.', 'error');
    }
});

// ── CHARACTER MANAGEMENT ──────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    renderAll();

    // Save current to slot
    document.getElementById('btn-save-current')?.addEventListener('click', () => {
        const id = saveCurrentToSlot();
        if (id) {
            const btn = document.getElementById('btn-save-current');
            btn.textContent = '✓ Saved';
            setTimeout(() => { btn.textContent = 'Save'; }, 1500);
            renderSaves();
            document.getElementById('home-saves-section').hidden = false;
        }
    });

    // Continue with active character
    document.getElementById('btn-continue')?.addEventListener('click', () => {
        window.location.href = 'active-sheet.html';
    });

    // New character - prompt to save if active exists
    document.getElementById('btn-new')?.addEventListener('click', () => {
        const data = getActive();
        if (metaOfSave(data).name) {
            const choice = confirm(`Save "${metaOfSave(data).name}" before starting a new character?`);
            if (choice) saveCurrentToSlot();
        }
        localStorage.removeItem(ACTIVE_KEY);
        localStorage.removeItem(ACTIVE_SAVE_ID_KEY);
        window.location.href = 'create-char.html';
    });

    // Import from file
    document.getElementById('btn-import')?.addEventListener('click', () => {
        document.getElementById('file-load')?.click();
    });

    document.getElementById('file-load')?.addEventListener('change', e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            try {
                const data = JSON.parse(ev.target.result);
                localStorage.setItem(ACTIVE_KEY, JSON.stringify(data));
                localStorage.removeItem(ACTIVE_SAVE_ID_KEY);
                renderAll();
            } catch {
                alert('Invalid save file.');
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    });

    // Saves list - show all / show fewer toggle
    document.getElementById('saves-show-more')?.addEventListener('click', () => {
        showAllSaves = !showAllSaves;
        renderSaves();
    });

    // Saves list - load or delete
    document.getElementById('saves-list')?.addEventListener('click', e => {
        const cloudBtn = e.target.closest('[data-cloud-load]');
        if (cloudBtn) { downloadFromCloud(cloudBtn.dataset.cloudLoad); return; }

        const loadBtn = e.target.closest('[data-load]');
        if (loadBtn) {
            const data = getActive();
            if (metaOfSave(data).name) {
                if (confirm(`Switch to this character? Save "${metaOfSave(data).name}" first?`)) {
                    saveCurrentToSlot();
                }
            }
            loadSave(loadBtn.dataset.load);
            return;
        }
        const delBtn = e.target.closest('[data-del]');
        if (delBtn) {
            const saves = getSaves();
            const s     = saves.find(x => x.id === delBtn.dataset.del);
            if (s && confirm(`Delete "${s.name}"? This cannot be undone.`)) {
                deleteSave(delBtn.dataset.del);
            }
        }
    });
});


/* ── ACCOUNT ──────────────────────────────────────────────────────────────────
 * Sign-in is an upgrade, not a wall. Solo play - building a character, running
 * a sheet, the reference panels - never comes through here. Only the things
 * that touch other people do: rooms, shared chat, cloud saves.
 *
 * Sign-in executes on this page and nowhere else. On iOS PWAs the flow is a
 * redirect, which reloads the page; doing that from a live sheet would drop a
 * player out of a fight, so other pages send you here with ?next= and we send
 * you back afterwards.
 */

function accountMsg(text, isError) {
    const el = document.getElementById('sign-in-msg');
    if (!el) return;
    el.textContent = text || '';
    el.className   = 'home-account-msg' + (isError ? ' home-account-msg--error' : '');
    el.hidden      = !text;
}

function renderAccount() {
    const outEl = document.getElementById('home-account-out');
    const inEl  = document.getElementById('home-account-in');
    if (!outEl || !inEl) return;

    const signedIn = window.ArcAuth?.isSignedIn();
    outEl.hidden = !!signedIn;
    inEl.hidden  = !signedIn;

    if (signedIn) {
        const nameEl = document.getElementById('home-account-name');
        if (nameEl) nameEl.textContent = window.ArcAuth.displayName() || 'you';
    }
}

/* Called by the room actions. Returns true to proceed. */
function requireAccount(action) {
    if (window.ArcAuth?.isSignedIn()) return true;
    accountMsg(`Sign in to ${action}. Everything you do on your own works without an account.`, false);
    document.getElementById('home-account')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
}

document.getElementById('btn-sign-in')?.addEventListener('click', async () => {
    // Signing in is the one thing here that genuinely cannot work offline.
    if (navigator.onLine === false) {
        accountMsg('Signing in needs a connection. Everything solo works offline - come back when you have signal.', true);
        return;
    }
    if (!window.__arc?.auth) {
        accountMsg('Still connecting - try again in a moment.', true);
        return;
    }

    accountMsg('Opening Google…', false);
    try {
        const user = await window.ArcAuth.signInWithGoogle();
        if (!user) return;                    // redirect flow - page is navigating away
        accountMsg('', false);
        renderAccount();
        await afterSignIn();
    } catch (e) {
        console.error('[ARC] sign-in failed:', e);
        accountMsg(e?.code === 'auth/popup-closed-by-user'
            ? 'Sign-in cancelled.'
            : 'Sign-in failed - try again.', true);
    }
});

document.getElementById('btn-sign-out')?.addEventListener('click', async () => {
    if (!confirm('Sign out? Characters saved on this device stay here.')) return;
    await window.ArcAuth.signOutNow();
    renderAccount();
    syncSessionSection();
    accountMsg('Signed out.', false);
});

// ── DISPLAY NAME ─────────────────────────────────────────────────────────────

function openDisplayNameDialog(prefill) {
    const dlg   = document.getElementById('displayname-dialog');
    const input = document.getElementById('displayname-input');
    if (!dlg || !input || dlg.open) return;
    input.value = prefill || window.ArcAuth?.displayName() || '';
    dlg.showModal();
    input.focus();
}

document.getElementById('btn-account-rename')?.addEventListener('click', () => openDisplayNameDialog());

document.getElementById('btn-displayname-save')?.addEventListener('click', async () => {
    const input = document.getElementById('displayname-input');
    const ok    = await window.ArcAuth.setDisplayName(input?.value);
    if (!ok) { input?.focus(); return; }
    document.getElementById('displayname-dialog')?.close();
    renderAccount();
});

document.getElementById('displayname-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('btn-displayname-save')?.click();
});

/* Runs once after a successful sign-in, whichever flow got us here. The popup
 * flow reaches this from the click handler AND from arc:auth-changed, so the
 * latch matters: showModal() on an already-open dialog throws. */
let _afterSignInDone = false;
async function afterSignIn() {
    if (_afterSignInDone) return;
    _afterSignInDone = true;
    renderAccount();
    syncSessionSection();

    if (window.ArcAuth.needsDisplayName()) {
        openDisplayNameDialog(window.__arc?.user?.displayName || '');
        return;                                // ?next= is handled after they name themselves
    }
    returnToNext();
}

/* Send the player back to whatever page bounced them here. */
function returnToNext() {
    const next = new URLSearchParams(location.search).get('next');
    if (!next) return;
    // Same-directory pages only - never bounce to an arbitrary URL.
    if (!/^[\w.-]+\.html([?#].*)?$/.test(next)) return;
    location.href = next;
}

document.getElementById('displayname-dialog')?.addEventListener('close', returnToNext);

// A page that needed an account sent us here - say which, so the ask makes sense.
(function () {
    const why = new URLSearchParams(location.search).get('why');
    if (why) accountMsg(`Sign in to ${why}. Everything you do on your own works without an account.`, false);
})();

document.addEventListener('arc:sign-in-required', e => requireAccount(e.detail?.reason || 'do that'));

// Paint from the local flag immediately - no waiting on Firebase, so this is
// correct offline too. Firebase confirms or corrects it when it resolves.
renderAccount();

document.addEventListener('arc:auth-changed', ({ detail }) => {
    renderAccount();
    // A redirect sign-in lands here rather than in the click handler.
    if (detail?.signedIn && new URLSearchParams(location.search).has('next')) afterSignIn();
});


/* ── CLOUD CHARACTERS ─────────────────────────────────────────────────────────
 * localStorage remains the source of truth for the live sheet. This only adds
 * reach: characters saved on one device show up on another. Signed out or
 * offline, every call is a no-op and the page behaves exactly as before.
 */

async function refreshCloud() {
    if (!window.ArcCloud?.available()) {
        cloudState = { cloudOnly: [], localOnly: [], newerInCloud: [] };
        renderSaves();
        return;
    }
    cloudState = await window.ArcCloud.diff();
    renderSaves();
}

/* Pull a character down. Never silently replaces a local copy - if one exists
 * and differs, the player is asked, because a character quietly rolled back is
 * the fastest way to lose trust in the whole feature. */
async function downloadFromCloud(id) {
    if (!id) return;

    const existing = getSaves().find(s => s.id === id);
    if (existing && !confirm(
        `Replace this device's copy of "${existing.name}" with the one from your account?`)) return;

    const raw = await window.ArcCloud.get(id);
    if (!raw) { alert('Could not reach your account - try again when you have a connection.'); return; }

    let meta;
    try { meta = JSON.parse(raw); } catch { alert('That saved character could not be read.'); return; }

    localStorage.setItem(`arc-save-${id}`, raw);
    const saves = getSaves().filter(x => x.id !== id);
    saves.unshift({
        id,
        name:     metaOfSave(meta).name || 'Unnamed',
        classKey: titleClass(metaOfSave(meta).classKey),
        savedAt:  Date.now(),
    });
    setSaves(saves);

    await refreshCloud();
    renderAll();
}

/* First sign-in: offer to lift what is already on this device into the account.
 * Local -> cloud only. Nothing is overwritten, nothing is reconciled. */
async function offerLocalUpload() {
    if (!window.ArcCloud?.available()) return;

    const localOnly = cloudState.localOnly;
    if (!localOnly.length) return;

    const n = localOnly.length;
    if (!confirm(`Add ${n} character${n === 1 ? '' : 's'} from this device to your account?`)) return;

    const { pushed, failed } = await window.ArcCloud.uploadAllLocal();
    accountMsg(failed
        ? `Added ${pushed}. ${failed} could not be uploaded - they are still safe on this device.`
        : `Added ${pushed} character${pushed === 1 ? '' : 's'} to your account.`, !!failed);
    await refreshCloud();
}

document.addEventListener('arc:auth-changed', async ({ detail }) => {
    if (!detail?.signedIn) { await refreshCloud(); return; }
    window.ArcCloud?.ensureUserDoc(detail.displayName);
    await refreshCloud();
    await offerLocalUpload();
});


/* A code that matches no room. Rather than a dead end, offer the thing the
 * player probably wants next - their own table. */
function offerToStartRoom(code) {
    const box = document.getElementById('home-room-missing');
    if (!box) { showJoinStatus('That room does not exist. Check the code.', 'error'); return; }
    document.getElementById('missing-room-code').textContent = code;
    box.hidden = false;
    showJoinStatus('', 'info');
    document.getElementById('join-status').hidden = true;
}

document.getElementById('btn-missing-dismiss')?.addEventListener('click', () => {
    document.getElementById('home-room-missing').hidden = true;
});

document.getElementById('btn-missing-narrate')?.addEventListener('click', () => {
    // Narrator Mode owns room creation - naming, welcome message, the lot.
    window.location.href = 'narrator.html?new=1';
});


/* ── DELETE ACCOUNT ───────────────────────────────────────────────────────────
 * Being able to leave is part of what makes staying feel safe, so this is a
 * real deletion rather than a flag: characters, the users doc, and the auth
 * account all go. What survives is anything that belongs to other people too -
 * chat messages stay in their session logs, and rooms are closed rather than
 * erased. Characters saved on this device stay here; deleting an account is not
 * a request to lose them.
 */

document.getElementById('btn-account-delete')?.addEventListener('click', async () => {
    if (!window.ArcCloud?.available()) {
        accountMsg('You need a connection to delete your account.', true);
        return;
    }
    if (!confirm(
`Delete your account?

This removes your characters from the cloud, closes any rooms you run, and deletes the account itself. Characters saved on this device stay on this device.

This cannot be undone.`
    )) return;
    if (prompt('Type DELETE to confirm.') !== 'DELETE') { accountMsg('Deletion cancelled.', false); return; }

    accountMsg('Deleting…', false);
    let res = await window.ArcCloud.deleteAccount();

    // Firebase refuses to delete an account on a stale session. Re-authenticate
    // and retry rather than leaving the data gone but the account standing.
    if (!res.ok && res.reason === 'recent-login') {
        accountMsg('Confirm it is you, then deletion will finish.', false);
        try {
            await window.ArcAuth.signInWithGoogle();
            res = await window.ArcCloud.deleteAccount();
        } catch { res = { ok: false, reason: 'auth' }; }
    }

    if (!res.ok) {
        accountMsg(res.reason === 'data'
            ? 'Could not remove your data - nothing was deleted. Try again.'
            : 'Your data was removed, but the account itself could not be deleted. Sign in again and retry.', true);
        return;
    }

    await window.ArcAuth.signOutNow();
    cloudState = { cloudOnly: [], localOnly: [], newerInCloud: [] };
    renderAccount();
    renderAll();
    syncSessionSection();
    accountMsg('Account deleted. Your characters are still on this device.', false);
});
