// Bump CACHE whenever files are ADDED to the app. The activate handler purges
// every cache whose key differs, so a bump is what clears stale entries; without
// it, newly added files have no cached copy to fall back on when the network is
// flaky - which is exactly how the enchanted generator died on mobile.
const CACHE = 'arc20-v141';

// Everything network-first during active development.
// When data is stable, data/*.json can be moved back to cache-first for offline use.
const ALWAYS_FRESH = ['.html', '.js', '.css', '.json'];

// Warmed on install so they exist offline from the first load. Fetched one by
// one rather than cache.addAll(), which is atomic - a single 404 would abort the
// whole install and leave the worker with nothing.
const PRECACHE = [
    // Pages - everything solo play needs, so a fresh install that goes offline
    // before browsing around can still build and run a character.
    './home.html',
    './create-char.html',
    './active-sheet.html',
    './narrator.html',

    // Styles
    './styles/home.css',
    './styles/create-char.css',
    './styles/active-sheet.css',
    './styles/narrator.css',
    './styles/chat-toast.css',
    '../styles/tokens.css',
    // The shared Inventory section's look (one-sheet S5).
    '../styles/sheet/inventory.css',
    '../styles/sheet/shop.css',
    '../styles/sheet/bio.css',
    '../styles/sheet/play.css',
    '../styles/sheet/features.css',
    '../styles/sheet/spells.css',
    '../styles/sheet/progression.css',
    '../styles/sheet/rules.css',
    '../styles/sheet/pins.css',
    '../styles/mood.css',
    // One chat look for both apps, and the readable font's rules.
    '../styles/chat.css',

    // Scripts
    '../scripts/home.js',
    '../scripts/create-char.js',
    '../scripts/web-images.js',
    '../scripts/active-sheet.js',
    '../scripts/narrator.js',
    '../scripts/auth-gate.js',
    '../scripts/cloud-saves.js',
    '../scripts/arc-shared.js',

    // The Check20 rules, shared with Gaslight (G0.2). The sheet will not boot
    // without them, so they must be here offline from the first load.
    '../scripts/check20/bridge.js',
    '../scripts/check20/dice.js',
    '../scripts/check20/rules.js',
    '../scripts/check20/detect.js',
    '../scripts/check20/character.js',
    '../scripts/check20/shape.js',
    '../scripts/check20/inventory.js',
    '../scripts/check20/armorfeatures.js',
    '../scripts/check20/shop.js',
    '../scripts/check20/shoproom.js',
    '../scripts/check20/sheet/sections/shop.js',
    // One chat card and one roll tray for both apps (G0.6).
    '../scripts/check20/cards.js',
    '../scripts/check20/tray.js',
    '../scripts/check20/sheetview.js',
    '../scripts/check20/featurelist.js',
    '../scripts/check20/monsterfeatures.js',
    '../scripts/check20/monstervariations.js',
    '../scripts/check20/monsterdefenses.js',
    '../scripts/check20/invite.js',
    '../scripts/check20/accent.js',
    '../scripts/check20/durations.js',
    '../scripts/check20/charmerge.js',
    '../scripts/check20/resources.js',
    '../scripts/check20/recovery.js',
    '../scripts/check20/loyalty.js',
    '../scripts/check20/loyaltyscenes.js',
    '../scripts/check20/fill.js',
    '../scripts/check20/narratorset.js',
    // The shared sheet's mount seam and helpers (one-sheet S4), set by the
    // bridge as window.Check20Sheet.
    '../scripts/check20/sheet/lookups.js',
    '../scripts/check20/sheet/mount.js',
    '../scripts/check20/sheet/host.js',
    '../scripts/check20/sheet/redraw.js',
    '../scripts/check20/sheet/html.js',
    '../scripts/check20/sheet/rowcard.js',
    '../scripts/check20/sheet/reorder.js',
    '../scripts/check20/sheet/origins.js',
    '../scripts/check20/sheet/formulas.js',
    // The shared sections (S5: Inventory, S6: Bio), registered by the bridge.
    '../scripts/check20/sheet/sections/inventory.js',
    '../scripts/check20/sheet/sections/bio.js',
    '../scripts/check20/sheet/sections/loyalty.js',
    '../scripts/check20/sheet/editmode.js',
    '../scripts/check20/sheet/sections/play.js',
    '../scripts/check20/sheet/sections/features.js',
    '../scripts/check20/identity.js',
    // Species art is not precached (large): it loads on demand. This is the lookup.
    '../scripts/check20/speciesart.js',
    '../scripts/check20/othergains.js',
    '../scripts/check20/sheet/sections/spells.js',
    '../scripts/check20/sheet/sections/progression.js',
    '../scripts/check20/steps.js',
    '../scripts/check20/sheet/sections/rules.js',
    '../scripts/check20/rulesref.js',
    '../scripts/check20/pins.js',
    '../scripts/check20/mood.js',
    '../scripts/check20/sheet/pinbtn.js',
    '../scripts/check20/stances.js',
    '../scripts/check20/tokennotes.js',
    '../scripts/check20/toasttime.js',
    '../scripts/check20/initclaim.js',
    // The room journal, its offline copy and its thread (batch 7).
    '../scripts/check20/journalvis.js',
    '../scripts/check20/journalroom.js',
    '../scripts/check20/journalthread.js',

    // Firebase SDK is vendored so the worker can cache it - a gstatic copy is
    // cross-origin and gets skipped, which would break auth offline.
    '../scripts/firebase.js',
    '../scripts/vendor/firebase/firebase-app.js',
    '../scripts/vendor/firebase/firebase-auth.js',
    '../scripts/vendor/firebase/firebase-firestore.js',
    '../scripts/arc-vocab.js',
    '../scripts/chat-cards.js',
    '../scripts/chat-watch.js',
    '../scripts/notifications.js',
    '../scripts/analytics.js',
    '../scripts/automod-wordlist.js',
    '../scripts/tooltips.js',
    '../scripts/appearance.js',

    // Data the character wizard and sheet cannot open without
    '../data/species.json',
    '../data/classes.json',
    '../data/class-new.json',
    '../data/spells.json',
    '../data/conditions.json',
    '../data/damage.json',
    '../data/progression.json',
    '../data/worldbuilding.json',
    '../data/loyalty-scenes.json',

    // Icons. These are cache-first, but cache-first only helps if the file is
    // already in the cache - offline, an un-warmed icon 503s and renders as a
    // broken image. The nav bar is the visible casualty.
    './manifest.json',
    '../assets/icons/check20-app.png',
    '../assets/icons/favicon.png',
    '../assets/icons/chat.png',
    '../assets/icons/play.png',
    '../assets/icons/features.png',
    '../assets/icons/wax-tablet.png',
    '../assets/icons/reference.png',
    '../assets/icons/progression.png',
    '../assets/icons/roll.png',
    '../assets/icons/weapon.png',
    '../assets/icons/monster.png',
    '../assets/icons/worldbuilding.png',

    // Tooltips fetch this on every page
    '../data/glossary.json',

    // Data shared with the narrator tools
    '../data/vocab.json',
    '../data/items.json',
    '../data/weapons.json',
    '../data/armor.json',
    '../data/enchantedgen.json',
    '../data/medicine.json',
];

self.addEventListener('install', e => {
    e.waitUntil(
        caches.open(CACHE)
            .then(c => Promise.all(PRECACHE.map(
                url => fetch(url, { cache: 'reload' })
                    .then(res => (res && res.ok) ? c.put(url, res) : null)
                    .catch(() => null)          // a missing file must not block install
            )))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

// Never hand respondWith() an undefined - that throws and the request fails hard
// instead of degrading. A real Response lets the caller see a clean error.
function offlineFallback(request) {
    return caches.match(request).then(cached => cached || new Response(
        JSON.stringify({ error: 'offline', url: request.url }),
        { status: 503, statusText: 'Offline', headers: { 'Content-Type': 'application/json' } }
    ));
}

self.addEventListener('fetch', e => {
    if (!e.request.url.startsWith(self.location.origin)) return;
    if (e.request.method !== 'GET') return;

    const url   = new URL(e.request.url);
    const fresh = ALWAYS_FRESH.some(s => url.pathname.endsWith(s));

    if (fresh) {
        // Network-first for HTML, JS, CSS, JSON - always pick up code changes,
        // fall back to cache (then to a 503) when the network is unavailable.
        e.respondWith(
            fetch(e.request).then(res => {
                if (res && res.ok) {
                    const clone = res.clone();
                    caches.open(CACHE).then(c => c.put(e.request, clone));
                }
                return res;
            }).catch(() => offlineFallback(e.request))
        );
    } else {
        // Cache-first for everything else (images, fonts) - fast, updated on next load.
        e.respondWith(
            caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
                if (res && res.ok) {
                    const clone = res.clone();
                    caches.open(CACHE).then(c => c.put(e.request, clone));
                }
                return res;
            }).catch(() => offlineFallback(e.request)))
        );
    }
});
