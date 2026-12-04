// ── Roll20 [[expression]] → readable badge ─────────────────────────────────
// Call parseDice(text) before setting innerHTML anywhere [[...]] may appear.
function parseDice(text) {
    if (!text) return text;
    return String(text).replace(/\[\[([^\]]+)\]\]/g, (_, inner) => {
        const expr = inner.trim()
            .replace(/@\{pl\}/gi, 'PL')
            .replace(/\s*\*\s*/g, '×')
            .replace(/\s*\+\s*/g, '+')
            .replace(/\s*-\s*/g, '-')
            .trim();
        return ` <span class="dice-expr">${expr}</span> `;
    });
}

// ── Glossary tooltips ────────────────────────────────────────────────────────
// Wraps glossary terms in page text with <span class="tooltip">, so hovering
// shows the definition. One combined regex, one pass over text nodes, and a
// MutationObserver so rows that pages render later (the codex grids) get
// tooltips too.
//
// Matching is case-sensitive on purpose: the rules capitalise game terms
// ("Pinned", "Half-Action"), while everyday words ("help", "light", "small")
// stay plain. Longest terms win, so "Close Range Disadvantage" beats
// "Disadvantage".
(function glossaryTooltips() {
    // Never decorate inside these: site chrome, controls, headings, code, and
    // anything already wrapped.
    const SKIP = [
        'script', 'style', 'noscript', 'template', 'textarea', 'input', 'select', 'option',
        'button', 'a', 'code', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        '[contenteditable]', '.tooltip', '.codex-toolbar', '.deco-tabrow',
        '#header-placeholder', '#sidebar-placeholder', '#sidebar-strip', '#footer-placeholder',
    ].join(',');

    let pattern = null;     // RegExp over every term
    const defs = new Map(); // term → tooltip text
    let observer = null;
    let pending = new Set();
    let scheduled = false;

    const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const idle = window.requestIdleCallback || (cb => setTimeout(cb, 50));

    function decorate(root) {
        if (!pattern || !root || !root.isConnected) return;
        const host = root.nodeType === Node.TEXT_NODE ? root.parentElement : root;
        if (!host || host.closest(SKIP)) return;

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
                return node.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            },
        });

        const hits = [];
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            pattern.lastIndex = 0;
            if (pattern.test(n.nodeValue)) hits.push(n);
        }

        for (const node of hits) {
            const text = node.nodeValue;
            const frag = document.createDocumentFragment();
            let last = 0;
            pattern.lastIndex = 0;
            for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
                if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
                const span = document.createElement('span');
                span.className = 'tooltip';
                span.dataset.tooltip = defs.get(m[1]);   // dataset escapes for us
                span.textContent = m[1];
                frag.appendChild(span);
                last = m.index + m[1].length;
            }
            if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
            node.replaceWith(frag);
        }
    }

    // Our own edits trigger the observer too, so pause it while we write.
    function flush() {
        scheduled = false;
        const roots = [...pending];
        pending = new Set();
        observer.disconnect();
        roots.forEach(decorate);
        observer.observe(document.body, { childList: true, subtree: true });
    }

    function queue(node) {
        pending.add(node);
        if (!scheduled) { scheduled = true; idle(flush); }
    }

    async function init() {
        if (document.body.dataset.pageTitle === 'Glossary') return; // the page is the definitions
        try {
            const resp = await fetch('/data/glossary.json');
            if (!resp.ok) return;
            const glossary = await resp.json();
            glossary.forEach(e => {
                if (!e.term || !e.definition) return;
                defs.set(e.term, e.duration ? `${e.definition} - ${e.duration}` : e.definition);
            });
        } catch {
            return; // no glossary, no tooltips; the page is fine without them
        }
        if (!defs.size) return;

        const terms = [...defs.keys()].sort((a, b) => b.length - a.length).map(escapeRe);
        pattern = new RegExp(`(?<![\\w-])(${terms.join('|')})(?![\\w-])`, 'g');

        observer = new MutationObserver(records => {
            for (const r of records) r.addedNodes.forEach(n => {
                if (n.nodeType === Node.ELEMENT_NODE || n.nodeType === Node.TEXT_NODE) queue(n);
            });
        });
        queue(document.body);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
