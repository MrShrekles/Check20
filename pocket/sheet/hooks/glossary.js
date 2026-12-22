// Glossary sheet hooks: the category field suggests per-type hints (config/vocab-extra.json
// glossaryCategoryHints) plus categories already used in the file, as the classic editor did.
SHEET_HOOKS.glossary = {
    widgets: {
        categoryHints: {
            render(value, ctx) {
                const type = (ctx.entry && ctx.entry.type) || '';
                const hints = (FORGE_VOCAB.extraMap('glossaryCategoryHints')[type] || []);
                const used = [...new Set(state.data.map(e => e.category).filter(Boolean))].sort();
                const opts = [...new Set([...hints, ...used])];
                return `<input class="sh-input" type="text" list="gloss-cat-dl" value="${escAttr(value ?? '')}" placeholder="${escAttr(hints[0] || 'Category...')}" autocomplete="off">`
                    + `<datalist id="gloss-cat-dl">${opts.map(c => `<option value="${escAttr(c)}">`).join('')}</datalist>`;
            },
            bind(el, ctx) {
                const input = el.querySelector('input');
                if (input) input.addEventListener('input', () => ctx.commit(ctx.path, input.value, ctx.field));
            },
        },
    },
};
