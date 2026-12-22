// ── Loot Editor ───────────────────────────────────────────────────────────────
// loot.json is now a config-only file: just tiers with pool weights and rarities.
// Items are drawn at runtime from items.json, weapons.json, armor.json,
// enchanted.json, and medicine.json - no static lists here.

const LOOT_POOLS = ['item', 'medicine', 'weapon', 'armor', 'enchanted'];
const LOOT_POOL_CFG = {
    item:      { icon: '🗡', label: 'Item',      color: '#8899aa', desc: 'from items.json'      },
    medicine:  { icon: '⚗', label: 'Medicine',  color: '#44bb88', desc: 'generated procedurally' },
    weapon:    { icon: '⚔', label: 'Weapon',    color: '#cc5544', desc: 'from weapons.json'    },
    armor:     { icon: '🛡', label: 'Armor',     color: '#aa7744', desc: 'from armor.json'      },
    enchanted: { icon: '✧', label: 'Enchanted', color: '#aa77cc', desc: 'from enchanted.json + gen' },
};

// The rarity ladder comes from vocab.json; retired tiers are only shown when a tier still has one.

function escL(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// ── QUALITY CHECK ─────────────────────────────────────────────────────────────
function lootFindIssues(data) {
    const out = [];
    data.forEach((e, i) => {
        if (!lootIsTier(e)) return;
        if (Number(e.min) > Number(e.max)) out.push({ index: i, message: 'PL min is greater than PL max' });
        if (!(e.pools || []).length) out.push({ index: i, message: 'No pools set - this tier will never drop anything' });
    });
    return out;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// loot.json is { "tiers": [...] }, so entries carry no _group; older shapes tagged them.
function lootIsTier(e)     { return !e._group || e._group === 'tiers'; }
function lootTiers()       { return state.data.filter(lootIsTier); }
function lootTierIndices() { return state.data.map((e,i) => lootIsTier(e) ? i : -1).filter(i => i >= 0); }

// ── Render ────────────────────────────────────────────────────────────────────

function renderLootEditor() {
    const tiers   = lootTiers();
    const tierIdx = lootTierIndices();

    const tiersHtml = tiers.map((t, ti) => {
        const si = tierIdx[ti];

        // Pool weight summary
        const poolCounts = {};
        LOOT_POOLS.forEach(p => { poolCounts[p] = 0; });
        (t.pools || []).forEach(p => { if (poolCounts[p] !== undefined) poolCounts[p]++; });
        const total = (t.pools || []).length || 1;

        const poolBadges = LOOT_POOLS.filter(p => poolCounts[p] > 0).map(p => {
            const pct = Math.round((poolCounts[p] / total) * 100);
            const cfg = LOOT_POOL_CFG[p];
            return `<span class="loot-pool-badge" style="background:${cfg.color}22;color:${cfg.color};border:1px solid ${cfg.color}44">
                ${cfg.icon} ${p} ×${poolCounts[p]} <span style="opacity:.55">(${pct}%)</span>
                <button class="loot-pool-remove" title="Remove one ${p}" data-si="${si}" data-pool="${p}">−</button>
            </span>`;
        }).join('');

        const addBtns = LOOT_POOLS.map(p => {
            const cfg = LOOT_POOL_CFG[p];
            return `<button class="loot-pool-add btn btn-sm" data-si="${si}" data-pool="${p}" style="color:${cfg.color}" title="${cfg.desc}">+${p}</button>`;
        }).join('');

        // Rarities editor
        const currentRarities = t.rarities || [];
        const retired = FORGE_VOCAB.retiredRarities();
        const rarityChips = FORGE_VOCAB.rarities().map(r => {
            const on = currentRarities.includes(r);
            return `<button class="loot-rarity-btn${on ? ' is-on' : ''}" data-si="${si}" data-rarity="${escL(r)}">${escL(r)}</button>`;
        }).join('') + currentRarities.filter(r => retired[r]).map(r =>
            `<button class="loot-rarity-btn is-on" data-si="${si}" data-retired="${escL(r)}" title="Click to replace with ${escL(retired[r])}">${escL(r)} (retired → ${escL(retired[r])})</button>`
        ).join('');

        const warnings = lootFindIssues(state.data).filter(w => w.index === si).map(w => w.message);
        const warnHtml = warnings.length
            ? `<div style="padding:4px 8px;font-size:10px;color:#dd7755;background:rgba(200,80,40,.1);border-radius:3px;margin-bottom:6px;">⚠ ${warnings.map(escL).join(' · ')}</div>`
            : '';

        return `<div class="loot-tier-card" data-si="${si}">
            ${warnHtml}
            <div class="loot-tier-head">
                <div class="loot-tier-label-wrap">
                    <label class="loot-mini-label">Label</label>
                    <input class="field-input loot-field" data-si="${si}" data-field="label" value="${escL(t.label || '')}" />
                </div>
                <div class="loot-tier-range">
                    <label class="loot-mini-label">PL Range</label>
                    <div class="loot-inline">
                        <input class="field-input loot-num" type="number" min="1" data-si="${si}" data-field="min" value="${escL(t.min ?? 1)}" />
                        <span class="loot-sep">–</span>
                        <input class="field-input loot-num" type="number" min="1" data-si="${si}" data-field="max" value="${escL(t.max ?? 99)}" />
                    </div>
                </div>
                <div class="loot-tier-rolls">
                    <label class="loot-mini-label">Rolls</label>
                    <input class="field-input loot-num" type="number" min="0" data-si="${si}" data-field="rolls" value="${escL(t.rolls ?? 1)}" />
                </div>
                <div class="loot-tier-bonus">
                    <label class="loot-mini-label">Bonus roll chance</label>
                    <input class="field-input loot-num" type="number" min="0" max="1" step="0.05" data-si="${si}" data-field="bonus" value="${escL(t.bonus ?? 0)}" />
                </div>
                <div class="loot-tier-gold">
                    <label class="loot-mini-label">Gold per PL (min–max)</label>
                    <div class="loot-inline">
                        <input class="field-input loot-num" type="number" min="0" data-si="${si}" data-field="goldMin" value="${escL(t.goldMin ?? 1)}" />
                        <span class="loot-sep">–</span>
                        <input class="field-input loot-num" type="number" min="0" data-si="${si}" data-field="goldMax" value="${escL(t.goldMax ?? 10)}" />
                        <span class="loot-sep" style="font-size:10px;opacity:.6">× PL</span>
                    </div>
                </div>
                <button class="te-remove loot-tier-del" data-si="${si}" title="Delete tier">✕</button>
            </div>

            <div class="loot-tier-section-label">Pool weights <span style="opacity:.5;font-size:10px">(weapons &amp; armor filtered by Rarities below)</span></div>
            <div class="loot-tier-pools">
                <div class="loot-pools-row">${poolBadges || '<span style="opacity:.4;font-size:11px">No pools set</span>'}</div>
                <div class="loot-add-pools">${addBtns}</div>
            </div>

            <div class="loot-tier-section-label">Rarities <span style="opacity:.5;font-size:10px">(applies to weapons &amp; armor)</span></div>
            <div class="loot-rarities">${rarityChips}</div>
        </div>`;
    }).join('');

    const legend = LOOT_POOLS.map(p => {
        const cfg = LOOT_POOL_CFG[p];
        return `<span class="loot-legend-item"><span style="color:${cfg.color}">${cfg.icon} ${cfg.label}</span> <span style="opacity:.45;font-size:10px">- ${cfg.desc}</span></span>`;
    }).join('');

    return `<div class="loot-editor">
        <div class="loot-source-legend">${legend}</div>
        <div class="forge-section">
            <div class="section-header">
                <span class="section-title">⚡ Tiers</span>
                <button class="btn btn-sm btn-primary" id="loot-add-tier">+ Add Tier</button>
            </div>
            <div class="loot-tiers">${tiersHtml || '<p class="muted" style="padding:8px">No tiers defined.</p>'}</div>
        </div>
    </div>`;
}

// ── After-render wiring ───────────────────────────────────────────────────────

function lootAfterRender() {
    const fe = document.getElementById('fieldEditor');
    if (!fe) return;

    // Numeric & text tier fields
    fe.querySelectorAll('.loot-field, .loot-num').forEach(inp => {
        inp.addEventListener('change', () => {
            const si  = parseInt(inp.dataset.si, 10);
            const val = inp.type === 'number' ? Number(inp.value) : inp.value.trim();
            updateField(si, inp.dataset.field, val);
        });
    });

    // Rarity toggles
    fe.querySelectorAll('.loot-rarity-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const si  = parseInt(btn.dataset.si, 10);
            if (btn.dataset.retired) {   // swap a retired tier for its replacement
                const old = btn.dataset.retired, repl = FORGE_VOCAB.retiredRarities()[old];
                const next = (state.data[si].rarities || []).filter(x => x !== old);
                if (!next.includes(repl)) next.push(repl);
                updateField(si, 'rarities', next);
                renderEditor();
                return;
            }
            const r   = btn.dataset.rarity;
            const cur = [...(state.data[si].rarities || [])];
            const idx = cur.indexOf(r);
            if (idx === -1) cur.push(r); else cur.splice(idx, 1);
            updateField(si, 'rarities', cur);
            btn.classList.toggle('is-on', !btn.classList.contains('is-on'));
        });
    });

    // Pool weight add
    fe.querySelectorAll('.loot-pool-add').forEach(btn => {
        btn.addEventListener('click', () => {
            const si  = parseInt(btn.dataset.si, 10);
            const cur = [...(state.data[si].pools || [])];
            cur.push(btn.dataset.pool);
            updateField(si, 'pools', cur);
            renderEditor();
        });
    });

    // Pool weight remove
    fe.querySelectorAll('.loot-pool-remove').forEach(btn => {
        btn.addEventListener('click', () => {
            const si  = parseInt(btn.dataset.si, 10);
            const cur = [...(state.data[si].pools || [])];
            const idx = cur.lastIndexOf(btn.dataset.pool);
            if (idx !== -1) cur.splice(idx, 1);
            updateField(si, 'pools', cur);
            renderEditor();
        });
    });

    // Delete tier
    fe.querySelectorAll('.loot-tier-del').forEach(btn => {
        btn.addEventListener('click', async () => {
            const si = parseInt(btn.dataset.si, 10);
            const ok = await confirm2('Delete this tier?', 'Delete', 'btn-danger');
            if (!ok) return;
            state.data.splice(si, 1);
            markUnsaved();
            renderEntryList();
            renderEditor();
        });
    });

    // Add tier
    fe.querySelector('#loot-add-tier')?.addEventListener('click', () => {
        const tiers    = lootTiers();
        const lastMax  = tiers.length ? (tiers[tiers.length - 1].max ?? 1) : 0;
        const firstIdx = lootTierIndices()[0] ?? 0;
        state.data.splice(firstIdx, 0, {
            label: 'New Tier',
            min: lastMax + 1, max: lastMax + 4,
            rolls: 1, bonus: 0.3, goldMin: 1, goldMax: 5,
            rarities: ['common'],
            pools: ['item', 'item', 'medicine'],
        });
        markUnsaved();
        renderEntryList();
        renderEditor();
    });
}

// ── Registration ──────────────────────────────────────────────────────────────

registerEditor('loot', {
    entryTitle: (e) => `${e.label || 'Unnamed'} (PL ${e.min}–${e.max})`,
    entryRow: (e) => ({
        name:   e.label || 'Unnamed Tier',
        meta:   `PL ${e.min}–${e.max} · ${e.rolls} roll${e.rolls !== 1 ? 's' : ''} · ${(e.pools||[]).length} pool slots`,
        badges: [{ label: 'tier', color: '#e8c060' }],
    }),
    groupKey:  (data) => data.some(e => e._group) ? '_group' : null,
    newEntry:  () => ({ label: 'New Tier', min: 1, max: 5, rolls: 1, bonus: 0.3, goldMin: 1, goldMax: 5, rarities: ['common'], pools: ['item', 'medicine'] }),
    qcCount: (data) => lootFindIssues(data).length,
    render:      () => renderLootEditor(),
    afterRender: () => lootAfterRender(),
    headerActions: () => `<span style="opacity:.45;font-size:11px">Items drawn live from items.json · weapons.json · armor.json · enchanted.json · medicine.json</span>`,
});
