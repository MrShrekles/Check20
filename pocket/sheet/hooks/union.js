// Union sheet hooks: colour swatch. (Slug follow-the-name was QC-only in the classic editor.)
(() => {
// Colour swatch widget: a native colour picker next to the hex text, both editing the same string.
const COLOR_WIDGET = {
    render(value) {
        const v = String(value ?? '').replace(/"/g, '&quot;');
        const hex = /^#[0-9a-f]{6}$/i.test(v) ? v : '#808080';
        return `<span style="display:flex;gap:8px;align-items:center"><input type="color" data-cw="pick" value="${hex}" aria-label="Pick colour" style="width:40px;height:32px;padding:0;border:1px solid var(--line,#888);border-radius:6px;background:none">`
            + `<input class="sh-input mono" type="text" data-cw="text" value="${v}" placeholder="#rrggbb" autocomplete="off" style="flex:1"></span>`;
    },
    bind(el, ctx) {
        const pick = el.querySelector('[data-cw="pick"]'), text = el.querySelector('[data-cw="text"]');
        if (!pick || !text) return;
        pick.addEventListener('input', () => { text.value = pick.value; ctx.commit(ctx.path, pick.value, ctx.field); });
        text.addEventListener('input', () => {
            if (/^#[0-9a-f]{6}$/i.test(text.value.trim())) pick.value = text.value.trim();
            ctx.commit(ctx.path, text.value, ctx.field);
        });
    },
};

SHEET_HOOKS.union = { widgets: { color: COLOR_WIDGET } };
})();
