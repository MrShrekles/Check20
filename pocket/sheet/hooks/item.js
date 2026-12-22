// Item sheet hooks: check bonus/penalty text box that suggests "<check> +1" style values.
SHEET_HOOKS.item = {
    widgets: {
        checkMod: {
            render(value, ctx) {
                const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
                const sign = ctx.field.key === 'checkPenalty' ? '-' : '+';
                const used = [...new Set((state.data || []).map(e => e[ctx.field.key]).filter(Boolean))];
                const generated = [];
                for (const c of FORGE_VOCAB.checks()) for (const n of [1, 2, 3, 4]) generated.push(`${c} ${sign}${n}`);
                const opts = [...new Set([...used, ...generated])].slice(0, 400);
                return `<input class="sh-input" type="text" list="dl-checkmod-${esc(ctx.path)}" value="${esc(value)}" placeholder="${esc(ctx.field.placeholder || '')}" autocomplete="off">`
                    + `<datalist id="dl-checkmod-${esc(ctx.path)}">${opts.map(o => `<option value="${esc(o)}">`).join('')}</datalist>`;
            },
            bind(el, ctx) {
                const input = el.querySelector('input');
                if (input) input.addEventListener('input', () => ctx.commit(ctx.path, input.value, null));
            },
        },
    },
};
