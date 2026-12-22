// Surge sheet hooks: a die table is only usable if every face is covered exactly once, so show
// gaps and duplicate rolls for this entry's table (ported from the classic table-mode label).
SHEET_HOOKS.surge = {
    widgets: {
        coverage: {
            render(value, ctx) {
                const table = ctx.entry && ctx.entry.table;
                const rolls = state.data.filter(e => e.table === table).map(e => Number(e.roll)).filter(Number.isFinite);
                if (!rolls.length) return '';
                const max = Math.max(...rolls);
                const count = new Map();
                rolls.forEach(r => count.set(r, (count.get(r) || 0) + 1));
                const dupes = [...count].filter(([, n]) => n > 1).map(([r]) => r).sort((a, b) => a - b);
                const gaps = [];
                for (let i = 1; i <= max; i++) if (!count.has(i)) gaps.push(i);
                const cut = a => a.slice(0, 8).join(', ') + (a.length > 8 ? '...' : '');
                const parts = ['d' + max];
                if (gaps.length) parts.push(gaps.length + ' gap' + (gaps.length > 1 ? 's' : '') + ': ' + cut(gaps));
                if (dupes.length) parts.push('duplicate roll' + (dupes.length > 1 ? 's' : '') + ': ' + cut(dupes));
                if (!gaps.length && !dupes.length) parts.push('no gaps or duplicates');
                return `<div class="${gaps.length || dupes.length ? 'sh-warn' : 'sh-hint'}">${parts.join(' | ')}</div>`;
            },
        },
    },
};
