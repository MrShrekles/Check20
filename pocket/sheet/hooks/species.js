// Species sheet hooks: the classic per-description "Copy" buttons become entry-menu actions,
// and lifespan keeps its stored type (number, or text such as "Immortal").
(function () {
    const copy = (entry, key) => {
        const text = String((entry.description && entry.description[key]) || '');
        if (!text.trim()) return;
        if (navigator.clipboard) navigator.clipboard.writeText(text);
        if (typeof toast === 'function') toast('Copied ' + key);
    };
    const act = (key, label) => ({ label: 'Copy ' + label, icon: 'copy', run: entry => copy(entry, key) });
    const attr = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    SHEET_HOOKS.species = {
        actions: [act('physical', 'Physical'), act('environment', 'Environment'), act('culture', 'Culture'), act('lore', 'Lore')],
        widgets: {
            lifespan: {
                render: v => `<input class="sh-input mono" type="text" data-ls="1" value="${attr(v)}">`,
                bind(el, ctx) {
                    const inp = el.querySelector('[data-ls]');
                    inp.addEventListener('change', () => {
                        const raw = inp.value.trim();
                        const n = Number(raw);
                        ctx.commit(ctx.path, raw !== '' && isFinite(n) ? n : raw, ctx.field);
                    });
                    inp.addEventListener('input', () => { if (typeof markUnsaved === 'function') markUnsaved(); });
                },
            },
        },
    };
})();
