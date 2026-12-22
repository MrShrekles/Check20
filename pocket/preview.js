/* ─── preview.js: live preview harness ────────────────────────────────────────
   Loaded by preview.html, which the Forge shell embeds in an iframe. The shell
   (preview-pane.js) builds the query string from a registry entry's `preview`
   object in config/files.json and posts { entry } on select and on edits.
   This page loads the SITE's own stylesheets and renderer scripts, so what you
   see is what the site draws.

   Registry shape (all paths must start with /shared/ or /shared-styles/):
     "preview": {
         "scripts":        ["../scripts/origin-colors.js", "../scripts/curses-render.js"],
         "styles":         ["../styles/main.css", ...],
         "render":         "renderCurseRow",        // global fn(entry) -> HTML string or DOM node
         "prepare":        "normalizeSpecies",      // optional global fn(arrayOfEntries) -> array
         "container":      "curse-sections",        // optional id for the wrapper element
         "containerClass": "species-sections",      // optional class for that wrapper
         "gridWrap":       true                     // optional: rows sit in <div class="spell-grid">
     }

   ── What I learned about the site renderers (read before adding an adapter) ──
   1. Most renderers return a DOM node (document.createElement('div.spell-row')),
      not a string. The harness accepts both. Rows start collapsed and several
      build their detail lazily on the first click, so after rendering we click
      the row head once to open it.
   2. Row renderers expect the entry AFTER the page's *-data.js loader has
      normalised it, not the raw JSON:
        curses-render      needs entry.type ('curse'|'disease'); the Forge entry has it.
        unions-render      raw is fine (slug is optional here).
        vehicles-render    raw is fine, but rarityKey is missing, so the rarity chip
                           loses its colour class (cosmetic).
        progression        renderProgRow lives in enchanted-render.js; raw is fine.
        species-render     needs slug, lineageKey, rarityKey, regionList, features[].
                           normalizeSpecies() in species-data.js produces those, so
                           use "prepare": "normalizeSpecies".
        enchanted-render   needs slug, color, tags[], checks[], damageArmor, which
                           enchanted-data.js builds INLINE inside loadEnchanted (no
                           function to call). SKIPPED.
        class-codex-render needs classKey/originKey/kind/kindLabel plus globals
                           (classState, CLASS_CORES, CLASS_ORDER) from a data module
                           class.html does not even load (it uses class-loader.js). SKIPPED.
   3. Globals the renderers lean on:
        originClass()/originColor()  scripts/origin-colors.js (reads --origin-* CSS
                                     tokens, which codex-ui.css @imports)
        makeCodexImage()/codexSlug() scripts/codex-ui.js (enchanted only)
        esc / vehEsc / escapeHTML    defined inside each *-render.js, nothing to load
        GOD_MAP                      species linkifyDesc() guards with typeof; without
                                     species-data's loadGods() god names stay plain text
   4. CSS: every site page loads main.css (variables, body), codex-ui.css (the
      .spell-row pattern and origin tokens), spells.css, then a page file.
      Some rules are scoped by container id (#prog-sections .spell-row in
      enchanted.css), which is what "container" is for. species.css styles
      .species-sections, hence "containerClass".
   5. The renderers' own `render*(items)` page functions need page DOM (#x-count,
      #x-no-results) and are not used. Only the row renderers are.
   6. Images use page-relative URLs (assets/...), which 404 here; the renderers
      already hide broken images.
   ─────────────────────────────────────────────────────────────────────────── */

(function () {
    var params = new URLSearchParams(location.search);
    var cfg = {
        scripts: params.getAll('script'),
        styles: params.getAll('style'),
        render: params.get('render') || '',
        prepare: params.get('prepare') || '',
        container: params.get('container') || '',
        containerClass: params.get('containerClass') || '',
        gridWrap: params.get('gridWrap') === '1'
    };

    var root = document.getElementById('root');
    var ready = false;
    var pending = null;       // entry that arrived before the scripts finished loading
    var hasPending = false;

    // Only the site's own folders; the query string is not a way to load arbitrary code.
    function allowed(p) {
        return /^\/shared(-styles)?\/[\w./-]+$/.test(p) && p.indexOf('..') === -1;
    }

    function showError(msg) {
        var box = document.createElement('pre');
        box.className = 'preview-error';
        box.textContent = msg;
        root.replaceChildren(box);
    }

    function loadStyle(href) {
        return new Promise(function (resolve) {
            var l = document.createElement('link');
            l.rel = 'stylesheet';
            l.href = href;
            l.onload = l.onerror = function () { resolve(); };   // a missing sheet should not block the rest
            document.head.appendChild(l);
        });
    }

    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = src;
            s.onload = function () { resolve(); };
            s.onerror = function () { reject(new Error('Could not load ' + src)); };
            document.head.appendChild(s);
        });
    }

    function render(entry) {
        if (!entry) { root.replaceChildren(); return; }
        var y = window.scrollY;
        try {
            var fn = window[cfg.render];
            if (typeof fn !== 'function') throw new Error('Render function "' + cfg.render + '" is not defined by the loaded scripts.');
            var input = entry;
            if (cfg.prepare) {
                var prep = window[cfg.prepare];
                if (typeof prep !== 'function') throw new Error('Prepare function "' + cfg.prepare + '" is not defined by the loaded scripts.');
                input = prep([entry])[0];
            }
            var out = fn(input);

            var host = document.createElement(cfg.container ? 'section' : 'div');
            if (cfg.container) host.id = cfg.container;
            if (cfg.containerClass) host.className = cfg.containerClass;
            var target = host;
            if (cfg.gridWrap) {
                target = document.createElement('div');
                target.className = 'spell-grid';
                host.appendChild(target);
            }
            if (typeof out === 'string') target.innerHTML = out;
            else if (out && out.nodeType) target.appendChild(out);
            else throw new Error('Render function returned nothing displayable.');

            root.replaceChildren(host);

            // Rows start collapsed (and some build their body on first click): open once.
            var head = root.querySelector('.spell-row-head');
            if (head && !root.querySelector('.spell-row.open')) head.click();
        } catch (err) {
            showError((err && err.stack) || String(err));
        }
        window.scrollTo(0, y);
    }

    window.addEventListener('message', function (ev) {
        if (ev.origin !== location.origin || ev.source !== window.parent) return;
        if (!ev.data || typeof ev.data !== 'object' || !('entry' in ev.data)) return;
        if (!ready) { pending = ev.data.entry; hasPending = true; return; }
        render(ev.data.entry);
    });

    function boot() {
        var bad = cfg.scripts.concat(cfg.styles).filter(function (p) { return !allowed(p); });
        if (bad.length) return showError('Refused to load: ' + bad.join(', '));
        if (!cfg.render) return showError('No render function configured for this file.');

        Promise.all(cfg.styles.map(loadStyle))
            .then(function () {
                // Scripts in order: later ones use globals from earlier ones.
                return cfg.scripts.reduce(function (p, src) {
                    return p.then(function () { return loadScript(src); });
                }, Promise.resolve());
            })
            .then(function () {
                ready = true;
                if (hasPending) render(pending);
                if (window.parent !== window) window.parent.postMessage({ previewReady: true }, location.origin);
            })
            .catch(function (err) { showError(err.message || String(err)); });
    }

    boot();
})();
