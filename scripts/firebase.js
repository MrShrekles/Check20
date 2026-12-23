// ARC20 Firebase module - loads once, exposes window.__arc to all pages
//
// The SDK is vendored under scripts/vendor/firebase/ rather than loaded from
// gstatic. The service worker only caches same-origin requests, so a CDN copy
// could never be cached and auth would be unavailable offline. The vendored
// bundles are the stock 12.13.0 files with their one cross-origin import
// rewritten to './firebase-app.js'. To upgrade: re-download all four and redo
// that rewrite.

import { initializeApp } from './vendor/firebase/firebase-app.js';
import {
    getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
    doc, setDoc, getDoc,
    collection, onSnapshot, serverTimestamp, updateDoc, deleteDoc,
    query, orderBy, limit, getDocs, writeBatch, where,
    arrayUnion, arrayRemove, runTransaction, enableNetwork,
} from './vendor/firebase/firebase-firestore.js';
import {
    getAuth, onAuthStateChanged, signInAnonymously,
    GoogleAuthProvider, linkWithPopup, signInWithPopup,
    signInWithRedirect, getRedirectResult, signOut, updateProfile, deleteUser,
} from './vendor/firebase/firebase-auth.js';
import {
    getStorage, ref as storageRef, uploadBytesResumable,
    getDownloadURL, deleteObject, listAll, getMetadata,
} from './vendor/firebase/firebase-storage.js';

const firebaseConfig = {
    apiKey:            'AIzaSyDbM6Dc8KEnRgWuK2owVhMXAY87aZNBIDA',
    authDomain:        'check20-77406.firebaseapp.com',
    projectId:         'check20-77406',
    storageBucket:     'check20-77406.firebasestorage.app',
    messagingSenderId: '906281015894',
    appId:             '1:906281015894:web:838a990002ffb93a8a79f7',
};

// Firestore with a disk cache (IndexedDB), so writes made offline - chat lines,
// token moves, notes on shared entries - survive closing the page and go out
// the next time any tab of the app is open. The multi-tab manager lets a table
// tab and a Companion tab share that cache. If the disk cache cannot start
// (private browsing, IndexedDB blocked or missing) this falls back to the plain
// in-memory instance, which is what the app used before, and says so once.
// The SDK also falls back by itself if IndexedDB fails after this call.
function openFirestore(app) {
    try {
        if (typeof indexedDB === 'undefined' || !indexedDB) throw new Error('IndexedDB is not available');
        return initializeFirestore(app, {
            localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
        });
    } catch (err) {
        console.warn('[ARC] Firestore disk cache unavailable, using memory cache (offline writes are lost if the page closes):', err);
        // initializeFirestore throws if the instance already exists; getFirestore returns it.
        return getFirestore(app);
    }
}

const app     = initializeApp(firebaseConfig);
const db      = openFirestore(app);
const auth    = getAuth(app);
const storage = getStorage(app);

// Expose db + Firestore helpers immediately (uid filled in after auth resolves)
window.__arc = {
    db, uid: null, isAnonymous: false, user: null,
    doc, setDoc, getDoc, collection, onSnapshot, serverTimestamp, updateDoc, deleteDoc,
    query, orderBy, limit, getDocs, writeBatch, where, arrayUnion, arrayRemove,
    // The shop's buys and sales (scripts/check20/shoproom.js): all or nothing.
    runTransaction,
    // Forge Pocket's Try again: wake the link after a long time with no signal.
    enableNetwork,
    auth, GoogleAuthProvider, linkWithPopup, signInWithPopup,
    signInWithRedirect, getRedirectResult, signInAnonymously, signOut,
    onAuthStateChanged, updateProfile, deleteUser,

    // Storage: battlemaps and token art. Firestore holds the URL, never the
    // bytes — a document is capped at 1MB and a map is many times that.
    storage, storageRef, uploadBytesResumable, getDownloadURL, deleteObject,
    listAll, getMetadata,

    // A real account, not a leftover anonymous session. Anything that touches
    // other people (rooms, chat, cloud saves) gates on this; solo play does not.
    isSignedIn() { return !!this.user && !this.isAnonymous; },

    // A room's chat, newest first: the one query every reader uses (the
    // Companion sheet, its chat watcher, its Narrator page, the table).
    // Only messages with a real server time. Until 2026-11-27 the table's
    // cleaner flattened the serverTimestamp marker into a plain map, and
    // Firestore sorts a map above every timestamp, so those filled the newest
    // 60 in random order and pushed the phone's own posts out. A range filter
    // matches one type only, so this leaves them out.
    roomChatQuery(room, n) {
        return query(collection(db, 'rooms', room, 'chat'),
            where('postedAt', '>', new Date(0)), orderBy('postedAt', 'desc'), limit(n));
    },
};

// ── AUTH BOOTSTRAP ────────────────────────────────────────────────────────────
// Previously this called signInAnonymously() unconditionally, so every visitor
// got a throwaway uid. Now the session is whatever is already cached - which is
// what lets a signed-in user open the app offline, since onAuthStateChanged
// resolves from local persistence without touching the network.
//
// `arc:firebase-ready` still fires exactly once, and still fires even when
// nobody is signed in (detail.uid === null). Every listener already guards on
// uid, so signed-out simply means the room/chat features stay dormant.
// Later transitions - signing in, signing out - fire `arc:auth-changed`.

let _readyFired = false;

function applyUser(user) {
    const arc = window.__arc;
    arc.user        = user || null;
    arc.uid         = user ? user.uid : null;
    arc.isAnonymous = user ? !!user.isAnonymous : false;
}

onAuthStateChanged(auth, user => {
    applyUser(user);
    const detail = {
        uid:         window.__arc.uid,
        isAnonymous: window.__arc.isAnonymous,
        signedIn:    window.__arc.isSignedIn(),
        displayName: user?.displayName || '',
    };

    if (!_readyFired) {
        _readyFired = true;
        document.dispatchEvent(new CustomEvent('arc:firebase-ready', { detail }));
    }
    document.dispatchEvent(new CustomEvent('arc:auth-changed', { detail }));
}, err => {
    console.error('[ARC] auth state failed:', err);
    if (!_readyFired) {
        _readyFired = true;
        document.dispatchEvent(new CustomEvent('arc:firebase-ready', {
            detail: { uid: null, isAnonymous: false, signedIn: false, displayName: '' },
        }));
    }
});

// Completes a signInWithRedirect() started on a previous page load. Harmless
// when no redirect is pending; it resolves to null.
getRedirectResult(auth).catch(err => {
    if (err?.code !== 'auth/no-auth-event') console.error('[ARC] redirect result:', err);
});
