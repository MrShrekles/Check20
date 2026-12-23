// Built by scripts/build-pocket.js. Do not edit: edit shek-forge/pocket/sw-template.js.
const CACHE = 'forge-pocket-1798062895864';
const APP = ["./","a11y.js","app.js","changes.js","conflicts.js","context-menu.css","context-menu.js","dashboard.js","editor-class.js","editor-curses.js","editor-enchanted-item.js","editor-enchanted.js","editor-gear.js","editor-generic.js","editor-glossary.js","editor-hexgen.js","editor-item.js","editor-loot.js","editor-medicine.js","editor-monster.js","editor-progression.js","editor-qc-shared.js","editor-quest.js","editor-species.js","editor-spell.js","editor-surge.js","editor-tablemode.js","editor-toolbar.js","editor-traps.js","editor-unions.js","editor-vehicles.js","editor-worldbuilding.js","entry-keys.js","forge-codex.css","forge-icon.svg","forge-vocab.js","god-ranks.html","icons-data.js","icons.js","index.html","manifest.webmanifest","mobile.js","monster-forge.html","monster-forge.js","normalize.js","palette.js","pocket-inbox.css","pocket-inbox.js","preview-pane.js","preview.html","preview.js","raw-mode.js","refs.js","settings.js","sheet/hooks/class.css","sheet/hooks/class.js","sheet/hooks/glossary.js","sheet/hooks/item.js","sheet/hooks/loot.css","sheet/hooks/loot.js","sheet/hooks/monster.css","sheet/hooks/monster.js","sheet/hooks/progression.js","sheet/hooks/species.js","sheet/hooks/spell.js","sheet/hooks/surge.js","sheet/hooks/union.js","sheet/hooks/vehicle.js","sheet/insert-bar.js","sheet/lines-view.css","sheet/lines-view.js","sheet/lines.js","sheet/normalize.js","sheet/picker.js","sheet/sheet.css","sheet/sheet.js","sheet/sources.js","shell-actions.js","styles.css","tokens.css","ui.css","config/schemas/armor.json","config/schemas/class.json","config/schemas/condition.json","config/schemas/curse.json","config/schemas/enchantedgen.json","config/schemas/enchantedItem.json","config/schemas/glossary.json","config/schemas/god.json","config/schemas/index.json","config/schemas/item.json","config/schemas/lines-business.json","config/schemas/loot.json","config/schemas/medicine.json","config/schemas/monster.json","config/schemas/progression.json","config/schemas/quest.json","config/schemas/README.md","config/schemas/species.json","config/schemas/spell.json","config/schemas/surge.json","config/schemas/traps.json","config/schemas/union.json","config/schemas/vehicle.json","config/schemas/weapon.json","config/schemas/worldbuilding.json","config/schemas/_drafts/armor.json","config/schemas/_drafts/business.json","config/schemas/_drafts/class.json","config/schemas/_drafts/classes.json","config/schemas/_drafts/conditions.json","config/schemas/_drafts/curse.json","config/schemas/_drafts/damage.json","config/schemas/_drafts/enchanted.json","config/schemas/_drafts/enchantedItem.json","config/schemas/_drafts/glossary.json","config/schemas/_drafts/gods.json","config/schemas/_drafts/hexgen.json","config/schemas/_drafts/item.json","config/schemas/_drafts/loot.json","config/schemas/_drafts/medicine.json","config/schemas/_drafts/monsterbase.json","config/schemas/_drafts/monsterbook.json","config/schemas/_drafts/monstermod.json","config/schemas/_drafts/monstertype.json","config/schemas/_drafts/progression.json","config/schemas/_drafts/quest.json","config/schemas/_drafts/species.json","config/schemas/_drafts/spell.json","config/schemas/_drafts/surge.json","config/schemas/_drafts/traps.json","config/schemas/_drafts/union.json","config/schemas/_drafts/vehicle.json","config/schemas/_drafts/vocab.json","config/schemas/_drafts/weapon.json","config/schemas/_drafts/worldbuilding.json","pocket-shim.js","pocket-ui.js","pocket.css","forge-lib.js","fonts/cinzel/400.css","fonts/cinzel/files/cinzel-latin-ext-400-normal.woff2","fonts/cinzel/files/cinzel-latin-400-normal.woff2","fonts/cinzel/600.css","fonts/cinzel/files/cinzel-latin-ext-600-normal.woff2","fonts/cinzel/files/cinzel-latin-600-normal.woff2","fonts/cinzel/700.css","fonts/cinzel/files/cinzel-latin-ext-700-normal.woff2","fonts/cinzel/files/cinzel-latin-700-normal.woff2","fonts/share-tech-mono/400.css","fonts/share-tech-mono/files/share-tech-mono-latin-400-normal.woff2","fonts/atkinson-hyperlegible/400.css","fonts/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-400-normal.woff2","fonts/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2","fonts/atkinson-hyperlegible/700.css","fonts/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-700-normal.woff2","fonts/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2","fonts/atkinson-hyperlegible/400-italic.css","fonts/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-400-italic.woff2","fonts/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-italic.woff2","pocket-data.json","../scripts/firebase.js","../styles/origin-tokens.css","../scripts/god-tiers.js","../scripts/origin-colors.js","../scripts/arc-vocab.js","../scripts/curses-render.js","../styles/main.css","../scripts/vendor/firebase/firebase-app.js","../scripts/vendor/firebase/firebase-auth.js","../scripts/vendor/firebase/firebase-firestore.js","../scripts/vendor/firebase/firebase-storage.js"];
const DATA = ["../data/armor.json","../data/business.json","../data/class-new.json","../data/classes.json","../data/conditions.json","../data/curses.json","../data/damage.json","../data/enchanted.json","../data/enchantedgen.json","../data/glossary.json","../data/gods.json","../data/hexgen.json","../data/items.json","../data/loot.json","../data/loyalty-scenes.json","../data/medicine.json","../data/monsterbase.json","../data/monsterbook.json","../data/monstermod.json","../data/monstertype.json","../data/progression.json","../data/quest.json","../data/species.json","../data/spells.json","../data/surges.json","../data/traps.json","../data/unions.json","../data/vehicles.json","../data/vocab.json","../data/weapons.json","../data/worldbuilding.json"];
// Forge Pocket's service worker (the build puts CACHE, APP and DATA above this).
// Every page, script, font and data file is kept on the phone at install, so Pocket
// opens and edits on a plane. App files: the copy kept wins (a rebuild makes a new
// cache). Data files: the network wins when there is signal, so a fresh publish
// shows; with none, or a signal too weak to answer in a few seconds, the kept copy.
//
// Messages to the pages (every window of this site, controlled or not):
//   {type:'pocket-cache-progress', done, total}  while installing, about every 10 files
//   {type:'pocket-update-waiting'}  a new build is ready but waits, because a page is
//                                   open (answer with {type:'pocket-skip-waiting'} to
//                                   switch now, then reload)
//   {type:'pocket-update-ready'}    a new build took over from an old one: reload
//   {type:'pocket-offline-ready'|'pocket-offline-missing', missing}  answer to
//                                   {type:'pocket-check'}

const ALL = [...APP, ...DATA];
const PROGRESS_EVERY = 10;   // files between progress messages
const POOL = 6;              // files fetched at once (phones dislike hundreds)
const DATA_WAIT = 4000;      // ms to wait for the network before using the kept data

const pages = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
async function tell(msg) { for (const c of await pages()) c.postMessage(msg); }
const asUrl = u => new URL(u, self.registration.scope).href;

// Counts finished files and speaks every PROGRESS_EVERY, and at the start and the end.
function makeProgress(total, send) {
    let done = 0;
    const say = () => send({ type: 'pocket-cache-progress', done, total });
    return { start: say, tick() { done++; if (done % PROGRESS_EVERY === 0 || done === total) say(); } };
}

// Runs fn over items, `size` at a time.
async function pool(items, size, fn) {
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
        while (i < items.length) await fn(items[i++]);
    }));
}

// cache: 'reload' skips the browser's own HTTP cache, so a rebuild never keeps a stale copy.
async function keep(cache, u) {
    const res = await fetch(new Request(asUrl(u), { cache: 'reload' }));
    if (!res.ok) throw new Error(u + ' ' + res.status);
    await cache.put(asUrl(u), res);
}

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        const progress = makeProgress(ALL.length, tell);
        const failed = [];
        progress.start();
        await pool(ALL, POOL, async u => {
            try { await keep(cache, u); }
            catch (e) {
                // No signal for this one: reuse the copy an older build kept, if any.
                const old = await caches.match(asUrl(u), { ignoreSearch: true });
                if (old) await cache.put(asUrl(u), old); else failed.push(u);
            }
            progress.tick();
        });

        const running = !!self.registration.active;
        // A half-filled cache must not replace a whole one: stop, the old build stays,
        // and the browser tries again on the next visit. A first install keeps what it got
        // (the ready check reports the rest, and a file is kept when it is first used).
        if (failed.length && running) { await caches.delete(CACHE); throw new Error('Forge Pocket: ' + failed.length + ' files not kept'); }

        // Taking over swaps the cache under pages that are already open (they hold old
        // scripts and would fetch new ones), which can break an edit in progress. So with
        // an older build running and a page open, wait: tell the page, and switch when it
        // asks, or when every page is closed. Otherwise there is nothing to break.
        if (running && (await pages()).length) tell({ type: 'pocket-update-waiting' });
        else self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const old = (await caches.keys()).filter(k => k.startsWith('forge-pocket-') && k !== CACHE);
        await Promise.all(old.map(k => caches.delete(k)));
        await self.clients.claim();
        if (old.length) await tell({ type: 'pocket-update-ready' });
    })());
});

const isData = url => DATA.some(d => new URL(d, self.registration.scope).pathname === url.pathname);

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (isData(url)) {
        const net = fetch(req).then(res => {
            if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
            return res;
        });
        event.waitUntil(net.catch(() => { }));
        event.respondWith((async () => {
            const wait = new Promise(r => setTimeout(() => r(null), DATA_WAIT));
            const first = await Promise.race([net.catch(() => null), wait]);
            if (first) return first;
            const hit = await caches.match(req, { ignoreSearch: true });
            return hit || net.catch(() => Response.error());
        })());
        return;
    }
    event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
    })));
});

self.addEventListener('message', event => {
    const type = event.data && event.data.type;
    if (type === 'pocket-skip-waiting') { self.skipWaiting(); return; }
    // "Works offline" in the status line: every kept file is really there.
    if (type !== 'pocket-check') return;
    caches.open(CACHE).then(c => Promise.all(ALL.map(u => c.match(asUrl(u), { ignoreSearch: true }))))
        .then(hits => {
            const missing = hits.filter(h => !h).length;
            event.source && event.source.postMessage({ type: missing ? 'pocket-offline-missing' : 'pocket-offline-ready', missing });
        });
});
