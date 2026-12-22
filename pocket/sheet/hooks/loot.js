// Loot tier hooks: the pool-weight widget (a pool listed twice is twice as likely)
// and a header action that swaps retired rarity names for their replacements.
(function () {
    const POOLS = ['item', 'medicine', 'weapon', 'armor', 'enchanted'];
    const CFG = {
        item:      { label: 'Item',      color: '#8899aa', desc: 'from items.json' },
        medicine:  { label: 'Medicine',  color: '#44bb88', desc: 'generated procedurally' },
        weapon:    { label: 'Weapon',    color: '#cc5544', desc: 'from weapons.json' },
        armor:     { label: 'Armor',     color: '#aa7744', desc: 'from armor.json' },
        enchanted: { label: 'Enchanted', color: '#aa77cc', desc: 'from enchanted.json + generated' },
    };
    const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    SHEET_HOOKS.loot = {
        actions: [{
            label: 'Replace retired rarities', icon: 'refresh-cw',
            run(entry, idx) {
                const retired = FORGE_VOCAB.retiredRarities();
                const cur = Array.isArray(entry.rarities) ? entry.rarities : [];
                if (!cur.some(r => retired[r])) return;
                const next = [];
                for (const r of cur) { const v = retired[r] || r; if (!next.includes(v)) next.push(v); }
                updateField(idx, 'rarities', next);
                renderEditor();
            },
        }],
        widgets: {
            lootPools: {
                render(value) {
                    const pools = Array.isArray(value) ? value : [];
                    const total = pools.length || 1;
                    const badge = (p, color, label) => {
                        const n = pools.filter(x => x === p).length;
                        return `<span class="loot-pool" style="--pc:${color}">${esc(label)} ×${n} <span class="loot-pct">${Math.round(n / total * 100)}%</span>`
                            + `<button type="button" class="loot-minus" data-pool="${esc(p)}" aria-label="Remove one ${esc(p)}">−</button></span>`;
                    };
                    const known = POOLS.filter(p => pools.includes(p)).map(p => badge(p, CFG[p].color, CFG[p].label)).join('');
                    // pools outside the known five stay visible and removable
                    const odd = [...new Set(pools.filter(x => !POOLS.includes(x)))].map(p => badge(p, '#999', p)).join('');
                    const adds = POOLS.map(p => `<button type="button" class="sh-chip add loot-plus" data-pool="${p}" title="${CFG[p].desc}">+ ${p}</button>`).join('');
                    const warn = pools.length ? '' : `<div class="sh-warn">No pools set: this tier will never drop anything.</div>`;
                    return `<div class="loot-pools">${known}${odd}</div>${warn}<div class="loot-adds">${adds}</div>`;
                },
                bind(el, ctx) {
                    const set = next => ctx.commit(ctx.path, next, ctx.field, { structural: true });
                    const cur = () => [...(ctx.entry[ctx.path] || [])];
                    el.querySelectorAll('.loot-plus').forEach(b => b.addEventListener('click', () => set([...cur(), b.dataset.pool])));
                    el.querySelectorAll('.loot-minus').forEach(b => b.addEventListener('click', () => {
                        const a = cur(); const i = a.lastIndexOf(b.dataset.pool);
                        if (i !== -1) a.splice(i, 1);
                        set(a);
                    }));
                },
            },
        },
    };
})();
