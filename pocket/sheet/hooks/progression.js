// Progression sheet hooks: colour swatch, point budget vs step track, renumber action.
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

// Step numbers are display values the codex prints; the classic editor renumbered on every
// structural change. The sheet's list ops are generic, so the budget widget flags drift and
// offers a one-tap fix, and the entry menu has the same action.
const renumberSteps = entry => {
    let changed = false;
    (entry.steps || []).forEach((s, i) => { if (s.step !== i + 1) { s.step = i + 1; changed = true; } });
    return changed;
};
const budgetStatus = entry => {
    const steps = Array.isArray(entry.steps) ? entry.steps : [];
    const pts = Number(entry.points) || 0;
    const diff = pts - steps.length;
    const msg = diff === 0 ? `${pts} points for ${steps.length} steps: balanced`
        : diff > 0 ? `${diff} point${diff === 1 ? '' : 's'} left over (${pts} points, ${steps.length} steps)`
        : `${-diff} step${diff === -1 ? '' : 's'} over budget (${pts} points, ${steps.length} steps)`;
    const drift = steps.some((s, i) => s.step !== i + 1);
    return { msg, ok: diff === 0, drift };
};

const BUDGET_WIDGET = {
    render(value, ctx) {
        const st = budgetStatus(ctx.entry || {});
        return `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">`
            + `<input class="sh-input mono" type="number" data-bw="points" value="${value ?? ''}" style="width:90px">`
            + `<span data-bw="status" class="sh-help" style="${st.ok ? '' : 'color:#c0782a;'}">${st.msg}</span>`
            + (st.drift ? `<button type="button" class="btn btn-ghost" data-bw="renumber">Renumber steps</button>` : '')
            + `</div>`;
    },
    bind(el, ctx) {
        const input = el.querySelector('[data-bw="points"]');
        input.addEventListener('input', () => {
            ctx.commit(ctx.path, parseInt(input.value, 10) || 0, ctx.field);
            const st = budgetStatus(ctx.entry);
            const s = el.querySelector('[data-bw="status"]');
            s.textContent = st.msg; s.style.color = st.ok ? '' : '#c0782a';
        });
        const btn = el.querySelector('[data-bw="renumber"]');
        if (btn) btn.addEventListener('click', () => { renumberSteps(ctx.entry); ctx.commit('steps', ctx.entry.steps, null, { structural: true }); });
    },
};

SHEET_HOOKS.progression = {
    widgets: { color: COLOR_WIDGET, budget: BUDGET_WIDGET },
    actions: [{
        label: 'Renumber steps', icon: 'list-ordered',
        run: (entry, idx) => { if (renumberSteps(entry)) { markUnsaved(); renderEditor(); } },
    }],
};
})();
