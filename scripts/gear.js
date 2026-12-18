// ─── Gear Page - Weapons / Armor / Items / Enchanted ─────────────────────────

const WEAPON_CATEGORY_COLORS = {
    melee:   '#8c2020',
    ranged:  '#205080',
    firearm: '#604010',
    magic:   '#5020a0',
};

const ARMOR_CATEGORY_COLORS = {
    armor:  '#4a5a2a',
    shield: '#2a5a5a',
};

const ITEM_CATEGORY_COLORS = {
    'Food & Drink':        '#7a4a10',
    'Tools & Equipment':   '#4a4a4a',
    'Musical Instruments': '#6a2a6a',
    'Fashion':             '#8a3060',
    'Communication':       '#20607a',
    'Potions & Salves':    '#2a6a3a',
    'Miscellaneous':       '#605020',
};

// Reuses the weapon/armor hues where a type maps onto one, so an enchanted
// Weapon reads as the same family as the melee rows on the weapons tab.
const ENCHANTED_TYPE_COLORS = {
    Amulet:  '#5020a0',
    Armor:   '#4a5a2a',
    Gear:    '#4a4a4a',
    Item:    '#605020',
    Lantern: '#7a5a10',
    Weapon:  '#8c2020',
};

const WEAPON_ICONS = {
    melee:   '/assets/icons/sword.svg',
    ranged:  '/assets/icons/bow-arrow.svg',
    firearm: '/assets/icons/handgun.svg',
    magic:   '/assets/icons/wand.svg',
};

const ITEM_ICONS = {
    'Food & Drink':        '🍖',
    'Tools & Equipment':   '🔧',
    'Musical Instruments': '🎵',
    'Fashion':             '👒',
    'Communication':       '📡',
    'Potions & Salves':    '🧪',
    'Miscellaneous':       '⭐',
};

const ENCHANTED_ICONS = {
    'Amulet':  '🔮',
    'Armor':   '🛡',
    'Gear':    '⚙',
    'Item':    '📦',
    'Lantern': '🕯',
    'Weapon':  '⚔',
};

const gearState = {
    weapons:  { data: [], activeCategory: 'all', activeRarities: [], activeOrigins: [], sort: 'category' },
    armor:    { data: [], activeCategory: 'all', activeHefty: [],    activeOrigins: [], sort: 'name' },
    items:    { data: [], activeCategory: 'all',                      activeOrigins: [], sort: 'category' },
    enchanted:{ data: [], activeType: 'all',                          sort: 'name' },
};

// ─── Origin (S5) ─────────────────────────────────────────────────────────────
// A chip on each row (not for Pure), and a row of origin buttons on each tab,
// built from the origins the data actually has. originChip, originsIn and
// originClass come from scripts/origin-colors.js.
const matchOrigin = (state, x) => state.activeOrigins.length === 0 || originList(x.origin).some(o => state.activeOrigins.includes(originClass(o)));

function buildOriginToggles(tab, containerId, render) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    const state = gearState[tab];
    wrap.innerHTML = '<span class="control-label">Origin</span>' + originsIn(state.data).map(k =>
        `<button data-origin="${k}">${originLabel(k)}</button>`).join('');
    wrap.addEventListener('click', e => {
        const btn = e.target.closest('[data-origin]');
        if (!btn) return;
        btn.classList.toggle('active');
        const k = btn.dataset.origin, i = state.activeOrigins.indexOf(k);
        if (i === -1) state.activeOrigins.push(k); else state.activeOrigins.splice(i, 1);
        render();
    });
}

// ─── Damage scoring ───────────────────────────────────────────────────────────
function parseDamageScore(dmg) {
    if (!dmg) return 0;
    const s = String(dmg).trim();
    if (/^\d+$/.test(s)) return parseInt(s);
    const m = s.match(/^(\d+)d(\d+)(!?)([+-]\d+)?/i);
    if (!m) return 0;
    const n = +m[1], d = +m[2], exploding = m[3] === '!', bonus = m[4] ? +m[4] : 0;
    const base = n * (d + 1) / 2;
    // Exploding dice: multiply avg by d/(d-1)
    return (exploding && d > 1 ? base * d / (d - 1) : base) + bonus;
}

function damageGroup(score) {
    if (score <= 0)  return 'Special';
    if (score <= 3)  return 'Light  (avg ≤3)';
    if (score <= 8)  return 'Standard  (avg 4–8)';
    if (score <= 14) return 'Heavy  (avg 9–14)';
    return 'Powerful  (avg 15+)';
}

// Ladder lives in data/vocab.json - see scripts/arc-vocab.js
function normalizeRarity(r) { return ARC_VOCAB.normalizeRarity(r); }
function rarityOrder(r)     { return ARC_VOCAB.rarityRank(r); }

function highlightText(text, term) {
    if (!term || !text) return text || '';
    const safe = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return String(text).replace(new RegExp(`(${safe})`, 'gi'), '<mark>$1</mark>');
}

function flashButton(btn, msg) {
    const orig = btn.textContent;
    btn.textContent = msg;
    btn.classList.add('copied');
    setTimeout(() => { btn.textContent = orig; btn.classList.remove('copied'); }, 1400);
}

// ─── Search (one box for all three tabs) ─────────────────────────────────────
// The box lives in gear.html above the tabs' own toolbars. The old one was in
// the sidebar and went away with it, which left this page with no search.
// NPC gear (npc: true in the data) stays hidden until Show NPC is pressed.
let showNpc = false;

const SEARCH_FIELDS = ['name', 'line', 'category', 'description', 'effect', 'featureName', 'featureEffect', 'damageType', 'properties'];

function searchTerm() {
    return document.getElementById('gear-search-input')?.value.toLowerCase().trim() || '';
}

const textMatch = (x, term) => !term || SEARCH_FIELDS.some(f => String(x[f] || '').toLowerCase().includes(term));
const npcOk = x => showNpc || !x.npc;

// While searching, a name that matches comes before a description that does.
function nameFirst(list, term) {
    const rank = x => { const n = x.name.toLowerCase(); return n.startsWith(term) ? 0 : n.includes(term) ? 1 : 2; };
    return list.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

function renderAll() {
    renderWeapons();
    renderArmor();
    renderItems();
    renderEnchanted();
}

const TAB_GRIDS = { weapons: 'weapon-grid', armor: 'armor-grid', items: 'item-grid' };
const hitsIn = tab => document.querySelectorAll(`#${TAB_GRIDS[tab]} .spell-row`).length;

// How many hits each tab has, a jump to a tab that has some, and a line for
// what this page does not list (enchanted items, hidden NPC gear).
function afterSearch() {
    const term = searchTerm();
    const hits = {};
    for (const tab of Object.keys(TAB_GRIDS)) {
        hits[tab] = hitsIn(tab);
        const badge = document.querySelector(`[data-hits="${tab}"]`);
        if (badge) badge.textContent = term ? String(hits[tab]) : '';
    }
    const note = document.getElementById('gear-search-note');
    if (!term) { if (note) note.hidden = true; return; }

    const active = document.querySelector('#gear-tabs .tab-btn.active')?.dataset.tab;
    if (active && !hits[active]) {
        const other = Object.keys(TAB_GRIDS).find(tab => hits[tab]);
        if (other) showTab(other, false);
    }
    if (!note) return;

    const ench = gearState.enchanted.data.filter(it => textMatch(it, term)
        || (it.tags || []).some(t => String(t).toLowerCase().includes(term)));
    const npc = showNpc ? 0 : ['weapons', 'armor', 'items']
        .reduce((n, tab) => n + gearState[tab].data.filter(x => x.npc && textMatch(x, term)).length, 0);
    const parts = [];
    if (!hits.weapons && !hits.armor && !hits.items) parts.push('Nothing here matches.');
    if (ench.length) {
        parts.push(`Enchanted: ${nameFirst(ench, term).slice(0, 3)
            .map(it => `<a href="enchanted.html?open=${encodeURIComponent(it.name)}">${it.name}</a>`).join(', ')}${ench.length > 3
            ? ` and <a href="enchanted.html">${ench.length - 3} more</a>` : ''}.`);
    }
    if (npc) parts.push(`${npc} NPC ${npc === 1 ? 'entry' : 'entries'} hidden.`);
    note.innerHTML = parts.join(' ');
    note.hidden = !parts.length;
}

function setNpc(on) {
    showNpc = on;
    const btn = document.getElementById('gear-npc-toggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? 'Hide NPC' : 'Show NPC';
}

function initSearch() {
    document.getElementById('gear-search-input')?.addEventListener('input', () => { renderAll(); afterSearch(); });
    document.getElementById('gear-npc-toggle')?.addEventListener('click', () => { setNpc(!showNpc); renderAll(); afterSearch(); });
}

// gear.html?open=Soul Jar Mace: show the tab that has it before the rows are
// drawn. codex-ui.js then opens the row and scrolls to it. ?tab=armor works too.
function openFromLink() {
    const params = new URLSearchParams(window.location.search);
    const name = (params.get('open') || '').toLowerCase();
    if (name) {
        for (const tab of Object.keys(TAB_GRIDS)) {
            const found = gearState[tab].data.find(x => x.name.toLowerCase() === name);
            if (!found) continue;
            if (found.npc) setNpc(true);
            showTab(tab, false);
            return;
        }
    }
    const tab = params.get('tab');
    if (tab && TAB_GRIDS[tab]) showTab(tab, false);
}

// ─── Tab switching ─────────────────────────────────────────────────────────────
function showTab(tab, remember = true) {
    document.querySelectorAll('#gear-tabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.tab-content').forEach(p => p.classList.toggle('active', p.id === `tab-${tab}`));
    if (remember) sessionStorage.setItem('activeGearTab', tab);
}

function initTabs() {
    document.querySelectorAll('#gear-tabs .tab-btn').forEach(btn => {
        btn.addEventListener('click', () => showTab(btn.dataset.tab));
    });
    const saved = sessionStorage.getItem('activeGearTab');
    if (saved) document.querySelector(`#gear-tabs .tab-btn[data-tab="${saved}"]`)?.click();
}

// ─── Toolbar collapsibles ─────────────────────────────────────────────────────
function initToolbars() {
    // Open on a desktop. On a phone the open drawer covered the list, so it starts shut.
    const startOpen = !window.matchMedia('(max-width: 680px)').matches;
    document.querySelectorAll('.gear-toolbar').forEach(toolbar => {
        const col = toolbar.querySelector('.toolbar-collapsible');
        const chevron = toolbar.querySelector('.toolbar-toggle-chevron');
        col.classList.toggle('open', startOpen);
        if (chevron) chevron.textContent = startOpen ? '▲' : '▼';

        toolbar.querySelector('.toolbar-toggle-btn').addEventListener('click', () => {
            const open = col.classList.toggle('open');
            chevron.textContent = open ? '▲' : '▼';
        });
    });
}

// ─── Properties reference toggles ──────────────────────────────────────────────
function initRefToggles() {
    document.querySelectorAll('.toolbar-ref-toggle').forEach(btn => {
        const panel = document.getElementById(btn.dataset.refTarget);
        if (!panel) return;
        btn.addEventListener('click', () => {
            const open = panel.hidden;
            panel.hidden = !open;
            btn.setAttribute('aria-expanded', String(open));
        });
    });
}

// ─── Expand / Collapse All ────────────────────────────────────────────────────
function initExpandCollapse() {
    document.querySelectorAll('.gear-expand-all').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.closest('.tab-content').querySelectorAll('.spell-row').forEach(r => {
                r.classList.add('open');
                r.querySelector('.spell-row-arrow').textContent = '▼';
            });
        });
    });
    document.querySelectorAll('.gear-collapse-all').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.closest('.tab-content').querySelectorAll('.spell-row').forEach(r => {
                r.classList.remove('open');
                r.querySelector('.spell-row-arrow').textContent = '▶';
            });
        });
    });
}

// ─── Group render helper ──────────────────────────────────────────────────────
function appendGroupHeader(container, label, count) {
    const h = document.createElement('h3');
    h.className = 'spell-group-header';
    h.textContent = `${label}  (${count})`;
    container.appendChild(h);
}

function makeRow(headHTML, detailHTML, onCopy) {
    const row = document.createElement('div');
    row.className = 'spell-row';

    const head = document.createElement('div');
    head.className = 'spell-row-head';
    head.innerHTML = `<span class="spell-row-arrow">▶</span>${headHTML}`;
    head.addEventListener('click', () => {
        const open = row.classList.toggle('open');
        head.querySelector('.spell-row-arrow').textContent = open ? '▼' : '▶';
    });

    const detail = document.createElement('div');
    detail.className = 'spell-row-detail';
    detail.innerHTML = detailHTML;

    if (onCopy) {
        const actions = document.createElement('div');
        actions.className = 'spell-row-actions';
        const copyBtn = document.createElement('button');
        copyBtn.className = 'copy-gear';
        copyBtn.textContent = 'Copy';
        copyBtn.addEventListener('click', e => { e.stopPropagation(); onCopy(e.target); });
        actions.appendChild(copyBtn);
        detail.appendChild(actions);
    }

    row.appendChild(head);
    row.appendChild(detail);
    return row;
}

function renderGrouped(list, container, keyFn, rowBuilder, term) {
    const groups = new Map();
    list.forEach(item => {
        const k = keyFn(item);
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(item);
    });
    groups.forEach((items, k) => {
        if (k !== null) appendGroupHeader(container, k, items.length);
        items.forEach(item => container.appendChild(rowBuilder(item, term)));
    });
}

// ═══════════════════════════════════════════════════════════════════════════════
// WEAPONS
// ═══════════════════════════════════════════════════════════════════════════════
function initWeaponFilters() {
    document.querySelectorAll('#weapon-category-toggles .gear-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#weapon-category-toggles .gear-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            gearState.weapons.activeCategory = btn.dataset.filter;
            renderWeapons();
        });
    });
    document.querySelectorAll('#weapon-rarity-toggles button').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.classList.toggle('active');
            const r = btn.dataset.rarity, arr = gearState.weapons.activeRarities;
            const i = arr.indexOf(r);
            if (i === -1) arr.push(r); else arr.splice(i, 1);
            renderWeapons();
        });
    });
    document.querySelectorAll('#weapon-sort-toggles button').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#weapon-sort-toggles button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            gearState.weapons.sort = btn.dataset.sort;
            renderWeapons();
        });
    });
}

function renderWeapons() {
    const { activeCategory, activeRarities, sort } = gearState.weapons;
    const term = searchTerm();
    const container = document.getElementById('weapon-grid');

    let list = gearState.weapons.data.filter(w => {
        const matchCat    = activeCategory === 'all' || w.category === activeCategory;
        const matchRarity = activeRarities.length === 0 || activeRarities.includes(normalizeRarity(w.rarity));
        return npcOk(w) && matchCat && matchRarity && textMatch(w, term) && matchOrigin(gearState.weapons, w);
    });

    container.innerHTML = '';
    document.getElementById('weapon-count').textContent = `${list.length} Weapons`;

    if (term) {
        nameFirst(list, term).forEach(w => container.appendChild(buildWeaponRow(w, term)));

    } else if (sort === 'name') {
        list.sort((a, b) => a.name.localeCompare(b.name));
        list.forEach(w => container.appendChild(buildWeaponRow(w, term)));

    } else if (sort === 'category') {
        list.sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name));
        renderGrouped(list, container,
            w => (w.category || 'Unknown').charAt(0).toUpperCase() + w.category.slice(1),
            buildWeaponRow, term);

    } else if (sort === 'damage') {
        list.sort((a, b) => parseDamageScore(a.damage) - parseDamageScore(b.damage));
        renderGrouped(list, container,
            w => damageGroup(parseDamageScore(w.damage)),
            buildWeaponRow, term);

    } else if (sort === 'cost') {
        list.sort((a, b) => (a.cost || 0) - (b.cost || 0));
        list.forEach(w => container.appendChild(buildWeaponRow(w, term)));
    }
}

function buildWeaponRow(w, term) {
    const rarityNorm = normalizeRarity(w.rarity);
    const catColor = WEAPON_CATEGORY_COLORS[w.category] || 'var(--teal)';
    const iconSrc = WEAPON_ICONS[w.category];
    const iconHtml = iconSrc
        ? `<img src="${iconSrc}" class="gear-row-icon" title="${w.category}" alt="${w.category}">`
        : '';

    const headHTML = `
        ${iconHtml}
        <span class="spell-row-name">${highlightText(w.name, term)}</span>
        <span class="spell-row-tags">
            <span class="gear-tag gear-tag--rarity gear-rarity--${rarityNorm.replace(' ', '-')}">${w.rarity || 'Common'}</span>
            ${w.npc ? '<span class="gear-tag gear-tag--npc">NPC</span>' : ''}
            ${originChip(w.origin)}
        </span>
        ${w.cost != null ? `<span class="spell-row-cost">${w.cost} <span class="gear-gp">gp</span></span>` : ''}
        <span class="gear-dmg-pill">${w.damage || '-'}${w.damageType ? ` <em class="gear-dmg-type">${w.damageType}</em>` : ''}</span>`;

    const propChips = w.properties
        ? w.properties.split(',').map(p => p.trim()).filter(Boolean)
            .map(p => `<span class="wc-prop-chip">${p}</span>`).join('')
        : '<span class="wc-prop-chip wc-prop-chip--none">-</span>';

    const checkChips = w.check
        ? w.check.split(',').map(c => c.trim()).filter(Boolean)
            .map(c => `<span class="wc-check-chip">${c}</span>`).join('')
        : '';

    const detailHTML = `
        <div class="weapon-card" style="--wc-color:${catColor}">
            <div class="weapon-card-header">
                <div class="weapon-card-dmg-block">
                    <span class="wc-label">Damage</span>
                    <span class="weapon-card-dmg">${highlightText(w.damage || '-', term)}${w.damageType ? ` <em>${w.damageType}</em>` : ''}</span>
                </div>
                <div class="weapon-card-quick-stats">
                    ${w.range    ? `<div class="wc-quick-stat"><span class="wc-label">Range</span><span>${w.range}</span></div>` : ''}
                    ${w.bulk != null ? `<div class="wc-quick-stat"><span class="wc-label">Bulk</span><span>${w.bulk}</span></div>` : ''}
                    ${w.cost != null ? `<div class="wc-quick-stat"><span class="wc-label">Cost</span><span>${w.cost} <b class="gear-gp">gp</b></span></div>` : ''}
                </div>
            </div>
            <div class="weapon-card-body">
                <div class="weapon-card-row">
                    <span class="wc-label">Properties</span>
                    <div class="wc-chips">${propChips}</div>
                </div>
                ${checkChips ? `<div class="weapon-card-row">
                    <span class="wc-label">Check</span>
                    <div class="wc-chips">${checkChips}</div>
                </div>` : ''}
                ${w.featureName ? `<div class="weapon-card-feature">
                    <span class="wc-feature-name">${highlightText(w.featureName, term)}</span>
                    ${w.featureEffect ? `<p class="weapon-card-desc" style="margin-top:.25rem">${highlightText(w.featureEffect, term)}</p>` : ''}
                </div>` : ''}
                ${w.description ? `<p class="weapon-card-desc">${highlightText(w.description, term)}</p>` : ''}
            </div>
        </div>`;

    const row = makeRow(headHTML, detailHTML, btn => {
        const text = `**${w.name}** (${w.category})\nDamage: ${w.damage || '-'} ${w.damageType || ''} · Range: ${w.range || '-'}\nProperties: ${w.properties || '-'}\n${w.description || ''}`.trim();
        navigator.clipboard.writeText(text).then(() => flashButton(btn, 'Copied!'));
    });
    const catAccent = WEAPON_CATEGORY_COLORS[w.category];
    if (catAccent) row.style.setProperty('--row-accent', catAccent);
    return row;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ARMOR
// ═══════════════════════════════════════════════════════════════════════════════
function initArmorFilters() {
    document.querySelectorAll('#armor-category-toggles .gear-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#armor-category-toggles .gear-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            gearState.armor.activeCategory = btn.dataset.filter;
            renderArmor();
        });
    });
    document.querySelectorAll('#armor-hefty-toggles button').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.classList.toggle('active');
            const h = btn.dataset.hefty, arr = gearState.armor.activeHefty;
            const i = arr.indexOf(h);
            if (i === -1) arr.push(h); else arr.splice(i, 1);
            renderArmor();
        });
    });
    document.querySelectorAll('#armor-sort-toggles button').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#armor-sort-toggles button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            gearState.armor.sort = btn.dataset.sort;
            renderArmor();
        });
    });
}

function renderArmor() {
    const { activeCategory, activeHefty, sort } = gearState.armor;
    const term = searchTerm();
    const container = document.getElementById('armor-grid');

    let list = gearState.armor.data.filter(a => {
        const matchCat   = activeCategory === 'all' || a.category === activeCategory;
        const matchHefty = activeHefty.length === 0  || activeHefty.includes((a.hefty || 'no').toLowerCase());
        return npcOk(a) && matchCat && matchHefty && textMatch(a, term) && matchOrigin(gearState.armor, a);
    });

    if (sort === 'name')  list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'armor') list.sort((a, b) => (b.armor || 0) - (a.armor || 0));
    if (sort === 'cost')  list.sort((a, b) => (a.cost || 0) - (b.cost || 0));
    if (term) nameFirst(list, term);

    // A line (Glass Duster, Dragonscale Longcoat) is one row with a pick per
    // variation, where the first of them sorted. One match shows as itself.
    const groups = [];
    const byLine = new Map();
    for (const a of list) {
        const key = String(a.line || '').trim().toLowerCase();
        if (key && byLine.has(key)) { byLine.get(key).push(a); continue; }
        const g = [a];
        if (key) byLine.set(key, g);
        groups.push(g);
    }

    container.innerHTML = '';
    document.getElementById('armor-count').textContent = `${groups.length} Pieces`;
    groups.forEach(g => container.appendChild(g.length > 1 ? buildArmorLine(g, term) : buildArmorRow(g[0], term)));
}

// The stats, feature and description of one armor: a row's open part.
function armorDetailHTML(a, term) {
    const stats = [
        a.movePenalty  ? `<span><strong>Move Penalty</strong> ${a.movePenalty}</span>`  : '',
        a.checkPenalty ? `<span><strong>Penalty</strong> ${a.checkPenalty}</span>`       : '',
        a.checkBonus   ? `<span><strong>Bonus</strong> ${a.checkBonus}</span>`           : '',
        a.bulk != null ? `<span><strong>Bulk</strong> ${a.bulk}</span>`                  : '',
        a.cost != null ? `<span><strong>Cost</strong> ${a.cost} <span class="gear-gp">gp</span></span>` : '',
        a.rarity       ? `<span><strong>Rarity</strong> ${a.rarity}</span>`              : '',
    ].filter(Boolean);
    const how = [a.featureType, +a.featureCost ? `${+a.featureCost} Armor` : ''].filter(Boolean).join(', ');
    return `
            <div class="gear-stat-row">${stats.join('')}</div>
            ${a.featureName ? `<div class="weapon-card-feature">
                <span class="wc-feature-name">${highlightText(a.featureName, term)}</span>${how ? ` <span class="gear-feature-how">${how}</span>` : ''}
                ${a.featureEffect ? `<p class="gear-feature-text">${highlightText(a.featureEffect, term)}</p>` : ''}
            </div>` : ''}
            ${a.description ? `<p class="gear-desc">${highlightText(a.description, term)}</p>` : ''}`;
}

const armorCopyText = a => [
    `**${a.name}**`,
    `Armor: ${a.armor} · Hefty: ${a.hefty || 'no'}`,
    a.checkPenalty ? `Penalty: ${a.checkPenalty}` : '',
    a.checkBonus ? `Bonus: ${a.checkBonus}` : '',
    a.featureName ? `${a.featureName}: ${a.featureEffect || ''}` : '',
].filter(Boolean).join('\n');

// One row for a line of variations: pick one to see it.
function buildArmorLine(g, term) {
    const want = (new URLSearchParams(window.location.search).get('open') || '').toLowerCase();
    let pick = Math.max(0, g.findIndex(a => a.name.toLowerCase() === want));
    const first = g[0];
    const costs = g.map(a => +a.cost).filter(Number.isFinite);
    const lo = Math.min(...costs), hi = Math.max(...costs);
    const costText = costs.length ? (lo === hi ? `${lo}` : `${lo}-${hi}`) : '';
    const iconHtml = first.category === 'armor'
        ? `<img src="/assets/icons/kevlar-vest.svg" class="gear-row-icon" title="${first.category}" alt="${first.category}">`
        : '🛡';

    const headHTML = `
        <span class="gear-row-icon-wrap">${iconHtml}</span>
        <span class="spell-row-name">${highlightText(first.line, term)}</span>
        <span class="spell-row-tags">
            <span class="gear-tag gear-tag--line">${g.length} kinds</span>
            ${first.hefty === 'yes' ? '<span class="gear-tag gear-tag--hefty">Hefty</span>' : ''}
            ${originChip(first.origin)}
        </span>
        <span class="spell-row-cost">Armor ${first.armor ?? '-'}${costText ? ` · ${costText} <span class="gear-gp">gp</span>` : ''}</span>`;

    const pills = g.map((a, i) => `<button type="button" class="gear-variant${i === pick ? ' is-on' : ''}" data-variant="${i}">${highlightText(a.name, term)}</button>`).join('');
    const detailHTML = `
        <div class="gear-detail-block">
            <div class="gear-variants" role="group" aria-label="Kinds">${pills}</div>
            <div class="gear-variant-body">${armorDetailHTML(g[pick], term)}</div>
        </div>`;

    const row = makeRow(headHTML, detailHTML, btn => {
        navigator.clipboard.writeText(armorCopyText(g[pick])).then(() => flashButton(btn, 'Copied!'));
    });
    // A search link to one variation ("Red Scale Longcoat") opens this row.
    row.dataset.names = g.map(a => a.name.toLowerCase()).join('|');
    row.querySelector('.gear-variants').addEventListener('click', e => {
        const b = e.target.closest('[data-variant]');
        if (!b) return;
        e.stopPropagation();
        pick = +b.dataset.variant;
        row.querySelectorAll('.gear-variant').forEach(x => x.classList.toggle('is-on', x === b));
        row.querySelector('.gear-variant-body').innerHTML = armorDetailHTML(g[pick], term);
    });
    const catAccent = ARMOR_CATEGORY_COLORS[first.category];
    if (catAccent) row.style.setProperty('--row-accent', catAccent);
    return row;
}

function buildArmorRow(a, term) {
    const iconSrc = a.category === 'armor' ? '/assets/icons/kevlar-vest.svg' : null;
    const iconHtml = iconSrc
        ? `<img src="${iconSrc}" class="gear-row-icon" title="${a.category}" alt="${a.category}">`
        : '🛡';

    const headHTML = `
        <span class="gear-row-icon-wrap">${iconHtml}</span>
        <span class="spell-row-name">${highlightText(a.name, term)}</span>
        <span class="spell-row-tags">
            ${a.hefty === 'yes' ? '<span class="gear-tag gear-tag--hefty">Hefty</span>' : ''}
            ${a.npc ? '<span class="gear-tag gear-tag--npc">NPC</span>' : ''}
            ${originChip(a.origin)}
        </span>
        <span class="spell-row-cost">Armor ${a.armor ?? '-'}${a.cost != null ? ` · ${a.cost} <span class="gear-gp">gp</span>` : ''}</span>`;

    const detailHTML = `
        <div class="gear-detail-block">${armorDetailHTML(a, term)}
        </div>`;

    const row = makeRow(headHTML, detailHTML, btn => {
        navigator.clipboard.writeText(armorCopyText(a)).then(() => flashButton(btn, 'Copied!'));
    });
    const catAccent = ARMOR_CATEGORY_COLORS[a.category];
    if (catAccent) row.style.setProperty('--row-accent', catAccent);
    return row;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MUNDANE ITEMS
// ═══════════════════════════════════════════════════════════════════════════════
function initItemFilters() {
    document.querySelectorAll('#item-category-toggles .gear-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#item-category-toggles .gear-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            gearState.items.activeCategory = btn.dataset.filter;
            renderItems();
        });
    });
    document.querySelectorAll('#item-sort-toggles button').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#item-sort-toggles button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            gearState.items.sort = btn.dataset.sort;
            renderItems();
        });
    });
}

function renderItems() {
    const { activeCategory, sort } = gearState.items;
    const term = searchTerm();
    const container = document.getElementById('item-grid');

    let list = gearState.items.data.filter(it => {
        const matchCat   = activeCategory === 'all' || it.category === activeCategory;
        return npcOk(it) && matchCat && textMatch(it, term) && matchOrigin(gearState.items, it);
    });

    if (sort === 'name')     list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'category') list.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    if (sort === 'cost')     list.sort((a, b) => (a.cost || 0) - (b.cost || 0));
    if (term) nameFirst(list, term);

    container.innerHTML = '';
    document.getElementById('item-count').textContent = `${list.length} Items`;

    if (sort === 'category' && !term) {
        renderGrouped(list, container, it => it.category, buildItemRow, term);
    } else {
        list.forEach(it => container.appendChild(buildItemRow(it, term)));
    }
}

function buildItemRow(it, term) {
    const icon = ITEM_ICONS[it.category] || '📦';
    const rarityNorm = normalizeRarity(it.rarity);
    const headHTML = `
        <span class="gear-row-icon-wrap gear-row-icon--emoji">${icon}</span>
        <span class="spell-row-name">${highlightText(it.name, term)}</span>
        <span class="spell-row-tags">
            <span class="gear-tag gear-tag--cat">${it.category}</span>
            <span class="gear-tag gear-tag--rarity gear-rarity--${rarityNorm.replace(' ', '-')}">${ARC_VOCAB.rarityLabel(it.rarity)}</span>
            ${it.npc ? '<span class="gear-tag gear-tag--npc">NPC</span>' : ''}
            ${originChip(it.origin)}
        </span>
        <span class="spell-row-cost">${it.cost != null ? `${it.cost} <span class="gear-gp">gp</span>` : '-'}</span>`;

    // effect is the rules text, description is flavour - separate fields in
    // items.json so the sheet can read the mechanics without parsing prose.
    const mods = [it.checkBonus, it.checkPenalty].filter(Boolean).join(' · ');
    const detailHTML = `
        <div class="gear-detail-block">
            ${it.bulk ? `<div class="gear-stat-row"><span><strong>Bulk</strong> ${it.bulk}</span></div>` : ''}
            ${mods ? `<div class="gear-stat-row"><span><strong>Checks</strong> ${mods}</span></div>` : ''}
            ${it.effect ? `<p class="gear-effect">${highlightText(it.effect, term)}</p>` : ''}
            ${it.description ? `<p class="gear-desc">${highlightText(it.description, term)}</p>` : ''}
        </div>`;

    const row = makeRow(headHTML, detailHTML, btn => {
        const text = [`**${it.name}** (${it.category})`, `Cost: ${it.cost || '-'} gp`,
                      it.effect, it.description].filter(Boolean).join('\n');
        navigator.clipboard.writeText(text).then(() => flashButton(btn, 'Copied!'));
    });
    const catAccent = ITEM_CATEGORY_COLORS[it.category];
    if (catAccent) row.style.setProperty('--row-accent', catAccent);
    return row;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ENCHANTED ITEMS
// ═══════════════════════════════════════════════════════════════════════════════
function initEnchantedFilters() {
    document.querySelectorAll('#enchanted-type-toggles .gear-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#enchanted-type-toggles .gear-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            gearState.enchanted.activeType = btn.dataset.filter;
            renderEnchanted();
        });
    });
    document.querySelectorAll('#enchanted-sort-toggles button').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#enchanted-sort-toggles button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            gearState.enchanted.sort = btn.dataset.sort;
            renderEnchanted();
        });
    });
}

function renderEnchanted() {
    const { activeType, sort } = gearState.enchanted;
    const term = searchTerm();
    const container = document.getElementById('enchanted-grid');
    if (!container) return;   // enchanted items have their own page now

    let list = gearState.enchanted.data.filter(it => {
        const matchType   = activeType === 'all' || it.type === activeType;
        const matchSearch = !term || it.name.toLowerCase().includes(term)
            || (it.effect || '').toLowerCase().includes(term)
            || (it.description || '').toLowerCase().includes(term);
        return matchType && matchSearch;
    });

    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'type') list.sort((a, b) => (a.type || '').localeCompare(b.type || '') || a.name.localeCompare(b.name));

    container.innerHTML = '';
    document.getElementById('enchanted-count').textContent = `${list.length} Items`;

    if (sort === 'type') {
        renderGrouped(list, container, it => it.type || 'Unknown', buildEnchantedRow, term);
    } else {
        list.forEach(it => container.appendChild(buildEnchantedRow(it, term)));
    }
}

function buildEnchantedRow(it, term) {
    const icon = ENCHANTED_ICONS[it.type] || '✨';
    const checkTags = (it.tags || []).slice(0, 3).map(t =>
        `<span class="gear-tag gear-tag--item-tag">${t}</span>`).join('');

    const headHTML = `
        <span class="gear-row-icon-wrap gear-row-icon--emoji">${icon}</span>
        <span class="spell-row-name">${highlightText(it.name, term)}</span>
        <span class="spell-row-tags">
            <span class="gear-tag gear-tag--type">${it.type || '-'}</span>
            ${it.check ? `<span class="gear-tag gear-tag--check">${it.check}</span>` : ''}
            ${checkTags}
        </span>`;

    /* An item with no art shows the pixel sword (S21). */
    const artHTML = it.image
        ? `<img src="${it.image}" class="codex-art" loading="lazy" decoding="async" alt="${it.name}" onerror="this.parentElement.remove()">`
        : `<img src="assets/images/no-image-pixel-sword.png" class="codex-art codex-art--none" loading="lazy" decoding="async" alt="" onerror="this.parentElement.remove()">`;

    const detailHTML = `
        <div class="gear-detail-block">
            ${artHTML ? `<div class="codex-art-wrap">${artHTML}</div>` : ''}
            ${it.description ? `<p class="gear-desc gear-desc--flavor">${highlightText(it.description, term)}</p>` : ''}
            ${it.effect ? `
                <div class="gear-item-section">
                    <span class="gear-item-label">Effect</span>
                    <p class="gear-desc">${highlightText(it.effect, term)}</p>
                </div>` : ''}
            ${it.upgrade ? `
                <div class="gear-item-section gear-item-section--upgrade">
                    <span class="gear-item-label gear-item-label--upgrade">Upgrade</span>
                    <p class="gear-desc">${highlightText(it.upgrade, term)}</p>
                </div>` : ''}
        </div>`;

    const row = makeRow(headHTML, detailHTML, btn => {
        const text = `**${it.name}** (${it.type})\n${it.description || ''}\nEffect: ${it.effect || '-'}\n${it.upgrade ? `Upgrade: ${it.upgrade}` : ''}`.trim();
        navigator.clipboard.writeText(text).then(() => flashButton(btn, 'Copied!'));
    });
    const typeAccent = ENCHANTED_TYPE_COLORS[it.type];
    if (typeAccent) row.style.setProperty('--row-accent', typeAccent);
    return row;
}

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    initTabs();
    initToolbars();
    initRefToggles();
    initCodexSize();
    initExpandCollapse();
    initWeaponFilters();
    initArmorFilters();
    initItemFilters();
    initEnchantedFilters();
    initSearch();

    const [weapons, armor, items, enchanted] = await Promise.all([
        fetch('data/weapons.json').then(r => r.json()),
        fetch('data/armor.json').then(r => r.json()),
        fetch('data/items.json').then(r => r.json()),
        fetch('data/enchanted.json').then(r => r.json()),
    ]);

    gearState.weapons.data   = weapons;
    gearState.armor.data     = armor;
    gearState.items.data     = items;
    gearState.enchanted.data = enchanted;

    buildOriginToggles('weapons', 'weapon-origin-toggles', renderWeapons);
    buildOriginToggles('armor', 'armor-origin-toggles', renderArmor);
    buildOriginToggles('items', 'item-origin-toggles', renderItems);

    openFromLink();
    renderAll();
    afterSearch();   // a phone can put typed text back when you return to the page
});
