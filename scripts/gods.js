(async function () {
    const DATA_URL = '/data/gods.json';
    /* Pictures (2026-12-23): slug to path, written by tools/god-images.py into
       assets/gods/art.json. A god's own `image` field wins. No entry, no
       request: the card shows its sigil tile instead of a missing picture. */
    const ART_URL = '/assets/gods/art.json';
    const $ = s => document.querySelector(s);
    const COLLATE = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

    // Canonical realm buckets - maps any location string → canonical realm label
    const REALM_MAP = {
        'universal': 'Universal',
        'prime': 'Prime', 'all': 'Prime',
        'fey': 'Fey', 'fey spring': 'Fey', 'spring': 'Fey', 'summer': 'Fey', 'winter': 'Fey',
        'celestial': 'Celestial', 'celestia': 'Celestial',
        'eclipse': 'Eclipse',
        'dreamsea': 'Dreamsea',
        'ordealis': 'Ordealis',
        'void': 'Void', 'the void': 'Void', 'realm of void': 'Void',
        'abyss': 'Abyss',
        // places on the material plane file under Prime; add new ones here
        'ostrio': 'Prime', 'kingslands': 'Prime', 'dwelfmire': 'Prime', 'khunfaris': 'Prime',
    };
    const REALM_ORDER = ['Universal', 'Prime', 'Fey', 'Celestial', 'Eclipse', 'Dreamsea', 'Ordealis', 'Void', 'Abyss', 'Other'];

    // Lineage values that are not real god names
    const NON_GOD_LINEAGES = new Set(['self', 'primordial', 'alien', 'the 7', '']);

    // ---------- Load ----------
    let gods = [];
    let godArt = {};
    try {
        const r = await fetch(ART_URL, { cache: 'no-store' });
        if (r.ok) godArt = await r.json();
    } catch (_) { /* no pictures yet: every card gets its tile */ }
    try {
        const res = await fetch(DATA_URL, { cache: 'no-store' });
        const raw = await res.json();
        gods = (Array.isArray(raw) ? raw : raw.gods || []).map(normalize);
    } catch (e) {
        console.error('Failed to load gods.json:', e);
        $('#list').innerHTML = `<div class="card">Failed to load data.</div>`;
        return;
    }

    // ---------- Lookup maps ----------
    const bySlug = new Map(gods.map(g => [g.slug, g]));
    const godsBySlug = bySlug;

    // ---------- Family links (self-correcting) ----------
    // A parent/child link counts if EITHER side records it: the child's
    // `lineage` or the parent's `children`. Names are matched loosely, because
    // entries are titled "Hamsa, Soul Archfey" but referred to as "Hamsa", and
    // spellings drift (Bosk / Bøsk, Heimdall / Heimdallr). Anything that still
    // doesn't resolve is listed in the browser console so the data can be fixed.
    const resolveName = buildResolver(gods);
    const parentsMap = new Map();   // childSlug  → Set(parentSlug)
    const childrenMap = new Map();  // parentSlug → [childSlug]
    const linkSides = new Map();    // "parent>child" → Set('lineage' | 'children')
    const unresolved = [];

    const link = (parent, child, side) => {
        if (!parent || !child || parent === child) return;
        const key = parent.slug + '>' + child.slug;
        if (!linkSides.has(key)) {
            linkSides.set(key, new Set());
            if (!parentsMap.has(child.slug)) parentsMap.set(child.slug, new Set());
            parentsMap.get(child.slug).add(parent.slug);
            if (!childrenMap.has(parent.slug)) childrenMap.set(parent.slug, []);
            childrenMap.get(parent.slug).push(child.slug);
        }
        linkSides.get(key).add(side);
    };

    gods.forEach(g => {
        g.lineageRefs = splitRefs(g.rawLineage).map(ref => ({ ref, god: resolveName(ref) }));
        g.lineageRefs.forEach(({ ref, god }) => god ? link(god, g, 'lineage') : unresolved.push(`${g.name}: parent "${ref}"`));
        splitRefs(g.rawChildren).forEach(ref => {
            const kid = resolveName(ref);
            kid ? link(g, kid, 'children') : unresolved.push(`${g.name}: child "${ref}"`);
        });
    });

    const oneSided = [...linkSides].filter(([, sides]) => sides.size === 1).map(([key, sides]) => {
        const [p, c] = key.split('>').map(sl => bySlug.get(sl).name);
        return sides.has('lineage') ? `${p} → ${c} (only in ${c}'s lineage)` : `${p} → ${c} (only in ${p}'s children)`;
    });
    if (oneSided.length || unresolved.length) {
        console.groupCollapsed(`Important Creatures: ${oneSided.length} links auto-connected, ${unresolved.length} names not found`);
        if (oneSided.length) console.log('Auto-connected (recorded on one side only):\n  ' + oneSided.join('\n  '));
        if (unresolved.length) console.log('Not found (no matching creature):\n  ' + unresolved.join('\n  '));
        console.groupEnd();
    }

    // ---------- Elements ----------
    const q = $('#q'), linSel = $('#lin'), sortSel = $('#sort'), tierSel = $('#tier'),
        clearBtn = $('#clear'), list = $('#list'), count = $('#count'),
        collapseAllBtn = $('#collapse-all'), treeWrap = $('#tree-wrap'),
        btnCard = $('#btn-card-view'), btnTree = $('#btn-tree-view');

    // ---------- Realm tabs ----------
    const presentRealms = [...new Set(gods.flatMap(g => g.realms))].sort(
        (a, b) => REALM_ORDER.indexOf(a) - REALM_ORDER.indexOf(b)
    );
    const realmTabBar = $('#realm-tabs');
    presentRealms.forEach(realm => {
        const btn = document.createElement('button');
        btn.className = 'realm-tab';
        btn.dataset.realm = realm;
        btn.textContent = realm;
        realmTabBar.appendChild(btn);
    });

    let activeRealm = '';
    realmTabBar.addEventListener('click', e => {
        const tab = e.target.closest('.realm-tab');
        if (!tab) return;
        activeRealm = tab.dataset.realm;
        realmTabBar.querySelectorAll('.realm-tab').forEach(t => t.classList.toggle('active', t === tab));
        scheduleRender();
    });

    // ---------- Lineage filter ----------
    [...childrenMap.keys()].map(sl => bySlug.get(sl))
        .sort((a, b) => COLLATE.compare(a.name, b.name))
        .forEach(p => { const o = document.createElement('option'); o.value = p.slug; o.textContent = p.name; linSel.appendChild(o); });
    const hasParent = (g, slug) => parentsMap.get(g.slug)?.has(slug);

    // ---------- Rank stats ----------
    const rankStats = (() => {
        const vals = gods.map(g => (typeof g.rank === 'number' ? g.rank : null)).filter(v => v != null);
        const min = vals.length ? Math.min(...vals) : 0;
        const max = vals.length ? Math.max(...vals) : 1;
        return { min, max: max === min ? min + 1 : max };
    })();

    // ---------- View state ----------
    let viewMode = 'card'; // 'card' | 'tree'

    btnCard.addEventListener('click', () => {
        viewMode = 'card';
        btnCard.classList.add('active');
        btnTree.classList.remove('active');
        list.style.display = '';
        treeWrap.style.display = 'none';
        collapseAllBtn.style.display = '';
        scheduleRender();
    });

    btnTree.addEventListener('click', () => {
        viewMode = 'tree';
        btnTree.classList.add('active');
        btnCard.classList.remove('active');
        list.style.display = 'none';
        treeWrap.style.display = '';
        collapseAllBtn.style.display = 'none';
        renderTree();
    });

    // ---------- Collapse All ----------
    collapseAllBtn.addEventListener('click', () => {
        document.querySelectorAll('.card').forEach(c => {
            c.classList.add('collapsed');
            const btn = c.querySelector('button[data-act="toggle"]');
            if (btn) btn.textContent = 'Show';
        });
    });

    // ---------- Events ----------
    [q, linSel, sortSel, tierSel].forEach(el => el && el.addEventListener('input', scheduleRender));
    clearBtn.addEventListener('click', () => {
        q.value = ''; linSel.value = ''; sortSel.value = 'rank'; if (tierSel) tierSel.value = '';
        activeRealm = '';
        realmTabBar.querySelectorAll('.realm-tab').forEach((t, i) => t.classList.toggle('active', i === 0));
        document.querySelectorAll('.card').forEach(c => { c.classList.remove('collapsed'); c.style.outline = ''; });
        scheduleRender();
    });

    // Card button delegation
    list.addEventListener('click', e => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const g = godsBySlug.get(btn.dataset.slug);
        const card = btn.closest('.card');
        if (!g || !card) return;

        if (btn.dataset.act === 'copy') {
            navigator.clipboard.writeText(buildClean(g));
            btn.textContent = 'Copied!'; setTimeout(() => btn.textContent = 'Copy', 900);
            card.style.outline = '2px solid #4caf50';
        } else if (btn.dataset.act === 'toggle') {
            const collapsed = card.classList.toggle('collapsed');
            btn.textContent = collapsed ? 'Show' : 'Hide';
        }
    });

    // Smooth-scroll data-goto links
    document.addEventListener('click', e => {
        const goto = e.target.closest('[data-goto]');
        if (!goto) return;
        e.preventDefault();
        // If in tree mode, switch to card view first
        if (viewMode === 'tree') {
            btnCard.click();
            setTimeout(() => scrollToCard(goto.dataset.goto), 50);
        } else {
            scrollToCard(goto.dataset.goto);
        }
    });

    function scrollToCard(slug) {
        const target = document.getElementById(slug);
        if (target) {
            target.style.outline = '2px solid var(--theme)';
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setTimeout(() => target.style.outline = '', 1500);
        }
    }

    // ---------- Render loop (card view) ----------
    let raf = null;
    let lastRendered = [];
    function scheduleRender() { if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(render); }

    function render() {
        raf = null;
        if (viewMode === 'tree') { renderTree(); return; }

        const term = (q.value || '').trim().toLowerCase();
        const lin = linSel.value;

        let data = gods;
        if (activeRealm) data = data.filter(g => g.realms.includes(activeRealm));
        if (lin) data = data.filter(g => g.slug === lin || hasParent(g, lin));
        if (term) data = data.filter(g => g.hay.includes(term));
        const tierVal = tierSel ? tierSel.value : '';
        if (tierVal) data = data.filter(g => tierIdOf(g.rank) === tierVal);

        if (sortSel.value === 'rank') data = data.slice().sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
        else if (sortSel.value === 'origin') data = data.slice().sort((a, b) => (a.origins[0] || '').localeCompare(b.origins[0] || '') || a.name.localeCompare(b.name));
        else data = data.slice().sort((a, b) => a.name.localeCompare(b.name));

        lastRendered = data;
        count.textContent = `${data.length} / ${gods.length}`;

        const frag = document.createDocumentFragment();
        if (!data.length) {
            const div = document.createElement('div');
            div.className = 'card'; div.textContent = 'No matches.';
            frag.appendChild(div);
        } else {
            // Sorted by rank: a heading (name + description) opens each tier.
            let lastTier;
            for (const g of data) {
                if (sortSel.value === 'rank') {
                    const t = tierOf(g.rank);
                    const id = t ? t.id : 'gap';
                    if (id !== lastTier) { frag.appendChild(tierHeadNode(t)); lastTier = id; }
                }
                frag.appendChild(cardNode(g));
            }
        }
        list.replaceChildren(frag);
    }

    scheduleRender();

    // ---------- Card node ----------
    function cardNode(g) {
        const art = document.createElement('article');
        art.className = 'card';
        art.id = g.slug;
        art.style.cssText = rankStyle(g.rank) + originStyle(g);

        const head = document.createElement('div');
        head.className = 'head';
        head.innerHTML = `
    <div class="title">${g.name}</div>
    <div class="origin-pills">
      ${g.origins.map(o => {
            const key = originKey(o);
            return `<span class="origin-tag ${key}" data-origin="${key}">${o}</span>`;
        }).join('')}
    </div>`;
        art.appendChild(head);

        if (g.cover) {
            const img = document.createElement('img');
            img.className = 'cover'; img.loading = 'lazy'; img.alt = g.name; img.src = g.cover;
            img.onerror = () => img.replaceWith(sigilTile(g));
            art.appendChild(img);
        } else art.appendChild(sigilTile(g));

        art.insertAdjacentHTML('beforeend', `
    <div class="row meta">
      ${tierLabel(g.rank)} &bull; ${g.locations.join(', ') || '-'} &bull;
      ${lineageChips(g)}
    </div>
    <div class="row chips">${g.words.map(w => `<span class="chip">${w}</span>`).join('')}</div>
    <div class="row god-body collapsed">${g.desc}</div>
    <a class="read-more" role="button">Read full</a>
    <h4 class="children-head">Children</h4>
    ${renderChildren(g)}
    <div class="tools">
      <button data-act="copy"  data-slug="${g.slug}">Copy</button>
      <button data-act="toggle" data-slug="${g.slug}">Hide</button>
    </div>
  `);

        const body = art.querySelector('.god-body');
        const more = art.querySelector('.read-more');
        more.addEventListener('click', () => {
            const collapsed = body.classList.toggle('collapsed');
            more.textContent = collapsed ? 'Read full' : 'Show less';
        });
        if ((g.desc || '').length < 220) {
            body.classList.remove('collapsed');
            more.style.display = 'none';
        }

        // Hide children heading if no children
        if (!childrenMap.has(g.slug)) {
            art.querySelector('.children-head').style.display = 'none';
        }

        return art;
    }

    // ---------- Children chips ----------
    function renderChildren(g) {
        const kids = childrenMap.get(g.slug) || [];
        if (!kids.length) return '';
        const chips = kids.map(sl => {
            const c = bySlug.get(sl);
            if (!c) return '';
            return `<a class="chip chip-child" href="#${c.slug}" data-goto="${c.slug}">${c.name}</a>`;
        }).join('');
        return `<div class="row chips kids">${chips}</div>`;
    }

    // ---------- Tree view ----------
    function renderTree() {
        const term = (q.value || '').trim().toLowerCase();
        const lin = linSel.value;

        // Determine which gods to include
        let pool = gods;
        if (activeRealm) pool = pool.filter(g => g.realms.includes(activeRealm));
        if (lin) pool = pool.filter(g => g.slug === lin || hasParent(g, lin));
        if (term) pool = pool.filter(g => g.hay.includes(term));

        const poolSlugs = new Set(pool.map(g => g.slug));

        // Find roots: gods in pool whose lineages don't resolve to any god in pool
        const roots = pool.filter(g =>
            ![...(parentsMap.get(g.slug) || [])].some(sl => poolSlugs.has(sl))
        ).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));

        // Track placed slugs to avoid rendering the same node twice
        const placed = new Set();

        const container = document.createElement('div');
        container.className = 'tree-container';

        if (!pool.length) {
            container.innerHTML = '<p class="tree-empty">No gods match current filters.</p>';
        } else {
            const rootUl = buildTreeBranch(roots, poolSlugs, placed, 0);
            container.appendChild(rootUl);

            // Orphans: gods in pool not yet placed (e.g. multi-parent gods placed elsewhere already)
            const orphans = pool.filter(g => !placed.has(g.slug))
                .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
            if (orphans.length) {
                const orphanHead = document.createElement('div');
                orphanHead.className = 'tree-orphan-head';
                orphanHead.textContent = '- Other / Unknown Lineage -';
                container.appendChild(orphanHead);
                container.appendChild(buildTreeBranch(orphans, poolSlugs, placed, 0));
            }
        }

        count.textContent = `${pool.length} / ${gods.length}`;
        treeWrap.replaceChildren(container);
    }

    function buildTreeBranch(nodes, poolSlugs, placed, depth) {
        const ul = document.createElement('ul');
        ul.className = depth === 0 ? 'tree tree-root' : 'tree';

        for (const g of nodes) {
            if (placed.has(g.slug)) continue;
            placed.add(g.slug);

            const li = document.createElement('li');
            li.className = 'tree-item';

            // Node pill
            const node = document.createElement('div');
            node.className = 'tree-node';
            node.style.cssText = rankStyle(g.rank) + originStyle(g);
            node.innerHTML = `
        <a class="tree-name" href="#${g.slug}" data-goto="${g.slug}">${g.name}</a>
        <span class="tree-rank">${tierLabel(g.rank)}</span>
        ${g.origins.map(o => `<span class="origin-tag ${originKey(o)}">${o}</span>`).join('')}
      `;
            li.appendChild(node);

            // Recurse into children that are in the pool
            const kidSlugs = (childrenMap.get(g.slug) || []).filter(sl => poolSlugs.has(sl) && !placed.has(sl));
            if (kidSlugs.length) {
                const kids = kidSlugs.map(sl => bySlug.get(sl)).filter(Boolean)
                    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
                li.appendChild(buildTreeBranch(kids, poolSlugs, placed, depth + 1));
            }

            ul.appendChild(li);
        }
        return ul;
    }

    // ---------- Normalise ----------
    function normalize(g) {
        const words = split(g.words);
        const origins = split(g.origins ?? g.origin ?? g.tag);
        const locations = splitCSV(g.location);
        const lineages = splitCSV(g.lineage);
        const name = String(g.name || '').trim();
        const slugged = slug(name);

        // Map locations to canonical realms
        const realms = [...new Set(
            locations.map(l => REALM_MAP[l.toLowerCase()] || 'Other')
        )];

        const hay = (name + ' ' + words.join(' ') + ' ' +
            (g.desc || '') + ' ' + origins.join(' ') + ' ' +
            locations.join(' ') + ' ' + lineages.join(' ')
        ).toLowerCase();

        return { name, slug: slugged, words, desc: String(g.desc || '').trim(),
            rawLineage: String(g.lineage || ''), rawChildren: String(g.children || ''),
            cover: String(g.image || godArt[slugged] || '').trim(), locations, location: locations[0] || '',
            realms, locations, lineages, lineage: lineages[0] || '', origins, rank: numOrNull(g.rank), hay };
    }

    // ---------- Name resolver ----------
    function normName(s) {
        return String(s || '').toLowerCase()
            .replace(/ø/g, 'o').replace(/æ/g, 'ae')
            .normalize('NFD').replace(/[̀-ͯ]/g, '')
            .replace(/["“”'’]/g, '')
            .replace(/[^a-z0-9]+/g, ' ').trim()
            .replace(/^the /, '');
    }

    // every name a creature answers to: full name, before a comma, before "(",
    // the parenthetical, and its first word, unless another creature shares it
    function buildResolver(all) {
        const index = new Map(), clash = new Set();
        const add = (key, g) => {
            if (!key) return;
            if (index.has(key) && index.get(key) !== g) clash.add(key);
            else index.set(key, g);
        };
        all.forEach(g => {
            const n = g.name;
            add(normName(n), g);
            if (n.includes(',')) add(normName(n.split(',')[0]), g);
            if (n.includes('(')) { add(normName(n.split('(')[0]), g); add(normName((n.match(/\(([^)]*)\)/) || [])[1]), g); }
            add(normName(n.split(/[\s,(]/)[0]), g);
        });
        clash.forEach(k => index.delete(k));
        const keys = [...index.keys()];

        return function resolve(ref) {
            const raw = String(ref || '').trim();
            const n = normName(raw);
            if (!n || NON_GOD_LINEAGES.has(raw.toLowerCase())) return null;
            if (index.has(n)) return index.get(n);
            const quoted = raw.match(/"([^"]+)"/);                    // Jesus "Tiamat" Christ
            if (quoted && index.has(normName(quoted[1]))) return index.get(normName(quoted[1]));
            if (n.length < 5) return null;                            // too short to guess at
            const limit = n.length >= 9 ? 2 : 1;                      // small typos only
            let best = null, bestD = limit + 1, tie = false;
            for (const k of keys) {
                if (Math.abs(k.length - n.length) > limit) continue;
                const d = editDistance(n, k, limit);
                if (d < bestD) { best = index.get(k); bestD = d; tie = false; }
                else if (d === bestD && index.get(k) !== best) tie = true;
            }
            return best && !tie ? best : null;
        };
    }

    function editDistance(a, b, cap) {
        let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
        for (let i = 1; i <= a.length; i++) {
            const cur = [i];
            let rowMin = i;
            for (let j = 1; j <= b.length; j++) {
                cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
                rowMin = Math.min(rowMin, cur[j]);
            }
            if (rowMin > cap) return cap + 1;
            prev = cur;
        }
        return prev[b.length];
    }

    // split a name list on commas and line breaks; keep "Primus, King of Angels"
    // together when the joined form is itself a full creature name
    function splitRefs(v) {
        const parts = String(v || '').split(/[,\n;]/).map(s => s.trim()).filter(Boolean);
        const out = [];
        for (let i = 0; i < parts.length; i++) {
            const joined = i + 1 < parts.length ? `${parts[i]}, ${parts[i + 1]}` : null;
            if (joined && gods.some(g => normName(g.name) === normName(joined))) { out.push(joined); i++; }
            else out.push(parts[i]);
        }
        return out.filter(r => !NON_GOD_LINEAGES.has(r.toLowerCase()));
    }

    // ---------- Utilities ----------
    function buildClean(g) {
        return [
            `${g.name} (${tierLabel(g.rank)})`,
            `Origins: ${g.origins.join(', ') || '-'}`,
            `Lineage: ${g.lineages.join(', ') || '-'}`,
            `Location: ${g.locations.join(', ') || '-'}`,
            `Words: ${g.words.join(', ') || '-'}`,
            g.desc || ''
        ].join('\n');
    }

    // ---------- Tiers (scripts/god-tiers.js) ----------
    // A god's tier comes from its rank. Ranks between tiers show as "Unranked tier".
    function tierOf(rank) { return typeof godTier === 'function' ? godTier(rank) : null; }
    function tierIdOf(rank) { const t = tierOf(rank); return t ? t.id : 'gap'; }
    function tierLabel(rank) {
        const t = tierOf(rank);
        return `${t ? t.name : 'Unranked tier'} &middot; Rank ${rank ?? '-'}`;
    }
    function tierHeadNode(t) {
        const div = document.createElement('div');
        div.className = 'tier-head';
        div.innerHTML = t
            ? `<h2>${t.name}</h2><p>${t.blurb}</p>`
            : `<h2>Unranked tier</h2><p>These ranks fall between tiers.</p>`;
        return div;
    }
    if (tierSel && typeof GOD_TIERS !== 'undefined') {
        const used = new Set(gods.map(g => tierIdOf(g.rank)));
        GOD_TIERS.filter(t => used.has(t.id)).forEach(t => tierSel.add(new Option(t.name, t.id)));
        if (used.has('gap')) tierSel.add(new Option('Unranked tier', 'gap'));
    }

    function originKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }

    const RANK_COLOR = {
        MIN_RANK: 1, MAX_RANK: 500,
        HUE_START: 120, HUE_RANGE: 999,
        SAT_START: 50, SAT_END: 30,
        LIGHT_START: 30, LIGHT_END: 9
    };

    function rankStyle(rank) {
        if (rank === 999) return 'background-color:#000; border-color:#000;';
        if (rank === 0 || rank == null || isNaN(rank)) return 'background-color:var(--gold-deep); border-color:#d4af37;';
        const cfg = RANK_COLOR;
        const clamped = clamp(rank, cfg.MIN_RANK, cfg.MAX_RANK);
        const r = (clamped - cfg.MIN_RANK) / (cfg.MAX_RANK - cfg.MIN_RANK || 1);
        let hue = ((cfg.HUE_START + r * cfg.HUE_RANGE) % 500 + 360) % 360;
        const sat = cfg.SAT_START + (cfg.SAT_END - cfg.SAT_START) * r;
        const light = cfg.LIGHT_START + (cfg.LIGHT_END - cfg.LIGHT_START) * r;
        const H = Math.round(hue), S = Math.round(sat), L = Math.round(light);
        return `background-color:hsl(${H} ${S}% ${L}%); border-color:hsl(${H} ${Math.max(0,S-15)}% ${Math.max(0,L-12)}%);`;
    }

    // Origin tint: colours from origin-tokens.css. gods.css turns --origin-a/-b
    // into a wash over the rank colour. "all" (the Seven) and blanks stay untinted.
    function originStyle(g) {
        const keys = g.origins.map(originKey).filter(k => k && k !== 'all' && k !== 'none');
        if (!keys.length) return '';
        return ` --origin-a: var(--origin-${keys[0]}); --origin-b: var(--origin-${keys[1] || keys[0]});`;
    }

    // Lineage chips: every parent, whichever side recorded the link. Words that
    // aren't creatures ("Self", "Primordial") and names that match no one stay
    // as plain, unlinked chips.
    function lineageChips(g) {
        const parents = [...(parentsMap.get(g.slug) || [])].map(sl => bySlug.get(sl));
        const linked = parents.map(p =>
            `<a class="chip chip-lineage" href="#${p.slug}" data-goto="${p.slug}">${p.name.split(',')[0]}</a>`);
        const plain = g.lineageRefs.filter(r => !r.god).map(r => `<span class="chip chip-lineage">${r.ref}</span>`);
        const words = g.rawLineage.split(',').map(s => s.trim())
            .filter(s => s && NON_GOD_LINEAGES.has(s.toLowerCase()))
            .map(s => `<span class="chip chip-lineage">${s}</span>`);
        return [...linked, ...plain, ...words].join('');
    }

    // ---------- Random god ----------
    $('#random-god').addEventListener('click', () => {
        const pool = lastRendered.length ? lastRendered : gods;
        if (!pool.length) return;
        const g = pool[Math.floor(Math.random() * pool.length)];
        const card = document.getElementById(g.slug);
        if (!card) return;
        // Switch to card view if in tree mode
        if (viewMode === 'tree') btnCard.click();
        // Expand if collapsed
        card.classList.remove('collapsed');
        const body = card.querySelector('.god-body');
        const more = card.querySelector('.read-more');
        const toggleBtn = card.querySelector('button[data-act="toggle"]');
        if (body) body.classList.remove('collapsed');
        if (more) more.textContent = 'Show less';
        if (toggleBtn) toggleBtn.textContent = 'Hide';
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        card.style.outline = '2px solid var(--theme)';
        setTimeout(() => card.style.outline = '', 1800);
    });

    function split(v) { return v ? String(v).split(/[|,]/).map(s => s.trim()).filter(Boolean) : []; }
    function splitCSV(v) { return v ? String(v).split(',').map(s => s.trim()).filter(Boolean) : []; }
    function numOrNull(v) { const n = Number(v); return isNaN(n) ? null : n; }
    /* The stand-in for a picture not made yet: the god's initial on the card's
       own origin colours, the same size as a picture so the grid does not jump
       when art arrives. */
    function sigilTile(g) {
        const t = document.createElement('div');
        t.className = 'cover cover--sigil';
        t.setAttribute('aria-hidden', 'true');
        t.textContent = (g.name || '?').trim().charAt(0).toUpperCase();
        return t;
    }
    function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); }
    function uniq(a) { return [...new Set(a.filter(Boolean))].sort(COLLATE.compare); }
    function fillSelect(sel, arr) { arr.forEach(v => { const o = document.createElement('option'); o.value = o.textContent = v; sel.appendChild(o); }); }
    function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

})();
