// ===== Monster Book =====
let bookData = [];
let bookFiltered = [];
let activeGroupFilter = "";
let bookEditMode = false;
const STORAGE_KEY          = "monsterbook_custom";
const STORAGE_KEY_OVERRIDE = "monsterbook_overrides";

function getCustomEntries() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
    catch { return []; }
}
function saveCustomEntries(entries) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}
function getOverrides() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY_OVERRIDE) || "{}"); }
    catch { return {}; }
}
function saveOverrides(overrides) {
    localStorage.setItem(STORAGE_KEY_OVERRIDE, JSON.stringify(overrides));
}

// The monster's features, the old flat "main feature" included but never twice
// (scripts/check20/monsterfeatures.js, loaded as a module before this file).
const getFeatureList = m => window.Check20Monster.monsterFeatureList(m);

function toggleEditMode() {
    bookEditMode = !bookEditMode;
    document.body.classList.toggle("book-edit-mode", bookEditMode);
    const btn = document.getElementById("btnEditMode");
    if (btn) btn.classList.toggle("active", bookEditMode);
}

async function loadMonsterBook() {
    try {
        const res = await fetch("data/monsterbook.json");
        const jsonData = await res.json();
        const overrides = getOverrides();
        const custom = getCustomEntries().map(m => ({ ...m, _custom: true }));
        const base = jsonData.map(m => overrides[m.name] ? { ...m, ...overrides[m.name] } : m);
        bookData = [...base, ...custom];
        bookFiltered = [...bookData];
        populateBookFilters();
        renderBookList();
        initialSelection();
    } catch (e) {
        console.error("Failed to load monsterbook.json:", e);
        document.getElementById("bookList").innerHTML = `<p class="mb-empty">Failed to load monster book.</p>`;
    }
}

// A hash (#dire_wolf) or ?open=Name from search opens that monster; otherwise
// the desktop opens the first one and a phone opens none.
function initialSelection() {
    const hash = decodeURIComponent(location.hash.slice(1));
    const open = new URLSearchParams(location.search).get("open");
    if ((hash && openMonsterByName(hash, { hash: false })) || (open && openMonsterByName(open, { hash: false }))) return;
    bookSel = null;
    if (!PHONE.matches && bookOrder.length) selectMonster(bookOrder[0], { hash: false });
    else { renderDetail(); syncOpenState(); }
}

// ── Monster types grouped by origin ──────────────────────────────────────────
// A type (Undead, Brute...) mixes monsters of several origins, so each type is
// filed under the origin most of its monsters share. Ties go to whichever
// origin comes first in the canonical order (ORIGINS_ALL in origin-colors.js).
let groupOriginMap = new Map();

function originRank(key) {
    const i = ORIGINS_ALL.indexOf(key);
    return i === -1 ? ORIGINS_ALL.length + 1 : i;
}

function buildGroupOrigins() {
    const tally = new Map();
    bookData.forEach(m => {
        if (!m._group) return;
        const o = originClass(m.origin);
        if (!tally.has(m._group)) tally.set(m._group, new Map());
        const t = tally.get(m._group);
        t.set(o, (t.get(o) || 0) + 1);
    });
    groupOriginMap = new Map();
    tally.forEach((counts, group) => {
        const best = [...counts.entries()]
            .sort((a, b) => b[1] - a[1] || originRank(a[0]) - originRank(b[0]))[0][0];
        groupOriginMap.set(group, best);
    });
}

const groupOrigin = group => groupOriginMap.get(group) || "none";

// origin first, then type name; "Other" last
function compareGroups(a, b) {
    if (a === "Other") return 1;
    if (b === "Other") return -1;
    return originRank(groupOrigin(a)) - originRank(groupOrigin(b)) || a.localeCompare(b);
}

function populateBookFilters() {
    const uniq = key => [...new Set(bookData.map(m => m[key]).filter(Boolean))].sort();
    buildGroupOrigins();

    // Group pills, clustered under their origin
    const pillContainer = document.getElementById("filterBookGroup");
    if (pillContainer) {
        const pill = g => `<button class="group-pill${activeGroupFilter === g ? " active" : ""}" data-group="${g}">${g || "All"}</button>`;
        const byOrigin = new Map();
        uniq("_group").sort(compareGroups).forEach(g => {
            const o = groupOrigin(g);
            if (!byOrigin.has(o)) byOrigin.set(o, []);
            byOrigin.get(o).push(g);
        });
        pillContainer.innerHTML = pill("") + [...byOrigin].map(([o, groups]) =>
            `<div class="book-origin-group" style="--pill-accent: var(--origin-${o})" title="${originLabel(o)}">
                <span class="book-origin-label">${originLabel(o)}</span>${groups.map(pill).join("")}
            </div>`
        ).join("");
        pillContainer.querySelectorAll(".group-pill").forEach(btn => {
            btn.addEventListener("click", () => {
                activeGroupFilter = btn.dataset.group === activeGroupFilter ? "" : btn.dataset.group;
                pillContainer.querySelectorAll(".group-pill").forEach(b =>
                    b.classList.toggle("active", b.dataset.group === activeGroupFilter)
                );
                filterBook();
            });
        });
    }

    function fill(id, values, placeholder) {
        const el = document.getElementById(id);
        if (!el) return;
        const cur = el.value;
        el.innerHTML = `<option value="">${placeholder}</option>`;
        values.forEach(v => {
            const o = document.createElement("option");
            o.value = v; o.textContent = v;
            el.appendChild(o);
        });
        if (cur) el.value = cur;
    }
    fill("filterBookOrigin", uniq("origin"), "All Origins");
    fill("filterBookSize",   uniq("size"),   "Any Size");
    fill("filterBookRarity", uniq("rarity"), "Any Rarity");
}

function clearBookFilters() {
    document.getElementById("bookSearch").value = "";
    activeGroupFilter = "";
    ["filterBookOrigin", "filterBookSize", "filterBookRarity"]
        .forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
    document.querySelectorAll(".group-pill").forEach(b =>
        b.classList.toggle("active", b.dataset.group === "")
    );
    filterBook();
}

// The page: a list of every monster (left) and the open monster's page (right).
// On a phone the open page takes the bottom of the screen and the list stays above.
let bookSel = null;     // the book's own entry for the open monster
let bookVar = 0;        // which of its variations is showing
let bookOrder = [];     // the listed monsters, in list order
const PHONE = window.matchMedia("(max-width: 860px)");

const bookEsc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const bookSlug = name => (typeof codexSlug === "function" ? codexSlug(name) : String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "_"));
const SIZE_LETTER = { Tiny: "T", Small: "S", Medium: "M", Large: "L", Giant: "G", Monolithic: "Mo" };
const variationsOf = m => (Array.isArray(m?.variations) ? m.variations : []);
/* The page's hash: the monster, or its variation's name once one is showing. */
const hashFor = (m, i) => "#" + bookSlug(variationsOf(m).length > 1 && variationsOf(m)[i]?.name || m.name);
const resolveBook = (m, i) => variationsOf(m).length ? window.Check20Monster.resolveVariation(m, i) : m;

function bookQuery() {
    return (document.getElementById("bookSearch")?.value || "").trim().toLowerCase();
}

function filterBook() {
    const q  = bookQuery();
    const oF = document.getElementById("filterBookOrigin")?.value || "";
    const sF = document.getElementById("filterBookSize")?.value   || "";
    const rF = document.getElementById("filterBookRarity")?.value || "";

    // the whole entry is searched, so variation and feature names match too
    bookFiltered = bookData.filter(m => {
        if (q              && !JSON.stringify(m).toLowerCase().includes(q)) return false;
        if (activeGroupFilter && (m._group || "") !== activeGroupFilter)    return false;
        if (oF             && (m.origin || "") !== oF)                      return false;
        if (sF             && (m.size   || "") !== sF)                      return false;
        if (rF             && (m.rarity || "") !== rF)                      return false;
        return true;
    });
    renderBookList();
    if (!PHONE.matches) {
        if (!bookFiltered.length) { bookSel = null; renderDetail(); }
        else if (!bookFiltered.includes(bookSel)) selectMonster(bookOrder[0], { hash: false });
        else markActiveRow(false);
    } else if (bookSel) markActiveRow(false);
}

/* Art over a type's header (S21). Pictures in assets/, web copies where big. */
const GROUP_ART = {
    Construct: { src: "assets/images/Constructs.png", alt: "Constructs" },
    Dragon: { src: "assets/web/images/Check20%20Dragons%202.webp", alt: "Dragons", top: true },
};

function renderBookList() {
    const list = document.getElementById("bookList");
    bookOrder = [];
    if (!bookFiltered.length) {
        list.innerHTML = `<p class="mb-empty">No monsters found.</p>`;
        return;
    }

    const groups = new Map();
    bookFiltered.forEach(m => {
        const key = m._group || m.origin || "Other";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(m);
    });

    list.innerHTML = "";
    [...groups.keys()].sort(compareGroups).forEach(key => {
        const sec = document.createElement("section");
        sec.className = "mb-group";
        const header = document.createElement("h3");
        header.className = "mb-group-head";
        header.textContent = `${key}  (${groups.get(key).length})`;
        sec.appendChild(header);
        const art = GROUP_ART[key];
        if (art) {
            const img = document.createElement("img");
            img.className = "mb-group-art" + (art.top ? " mb-group-art--top" : "");
            img.src = art.src;
            img.alt = art.alt;
            img.loading = "lazy";
            img.decoding = "async";
            sec.appendChild(img);
        }
        groups.get(key).forEach(m => { bookOrder.push(m); sec.appendChild(createBookRow(m)); });
        list.appendChild(sec);
    });
    markActiveRow(false);
}

function groupAccentColor(group) {
    if (!group) return null;
    let hash = 0;
    for (let i = 0; i < group.length; i++) {
        hash = ((hash << 5) - hash) + group.charCodeAt(i);
        hash |= 0;
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue}, 55%, 30%)`;
}

const accentOf = m => (m.origin ? originColor(m.origin) : groupAccentColor(m._group)) || "";

function createBookRow(m) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "mb-row";
    row._monster = m;
    const accent = accentOf(m);
    if (accent) row.style.setProperty("--row-accent", accent);
    const nVar = variationsOf(m).length;
    const sub = [m.origin && originLabel(m.origin), m.rarity, nVar ? `${nVar} variation${nVar === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ");
    row.innerHTML = `
        <span class="mb-row-main">
            <span class="mb-row-name">${m.emoji ? `<span class="mb-row-emoji" aria-hidden="true">${bookEsc(m.emoji)}</span>` : ""}${bookEsc(m.name)}${m._custom ? ' <span class="mb-custom-badge">custom</span>' : ""}</span>
            <span class="mb-row-sub">${bookEsc(sub)}</span>
        </span>
        ${m.pl != null ? `<span class="mb-row-pl">PL ${bookEsc(m.pl)}</span>` : ""}
        ${m.size ? `<span class="mb-row-size" title="${bookEsc(m.size)}">${bookEsc(SIZE_LETTER[m.size] || m.size[0])}</span>` : ""}`;
    row.addEventListener("click", () => selectMonster(m));
    return row;
}

/* Which variation a monster opens on: the one a search names, else its own. */
function landingVariation(m) {
    const q = bookQuery();
    if (q && variationsOf(m).length && !String(m.name).toLowerCase().includes(q)) {
        const i = window.Check20Monster.findVariation(m, q);
        if (i >= 0) return i;
    }
    return window.Check20Monster.defaultVariationIndex(m);
}

function markActiveRow(scroll) {
    const list = document.getElementById("bookList");
    let active = null;
    list.querySelectorAll(".mb-row").forEach(r => {
        const on = r._monster === bookSel;
        r.classList.toggle("active", on);
        if (on) active = r;
    });
    if (!active || !scroll) return;
    const head = list.querySelector(".mb-group-head")?.offsetHeight || 0;
    const r = active.getBoundingClientRect(), b = list.getBoundingClientRect();
    if (r.top < b.top + head) list.scrollTop += r.top - b.top - head;
    else if (r.bottom > b.bottom) list.scrollTop += r.bottom - b.bottom;
}

/* The tab's open state: on a phone it gives the page the bottom of the screen
   and hides the tab row and filters; desktop always shows both panes. */
function syncOpenState() {
    const open = !!bookSel;
    document.getElementById("tab-monsterbook")?.classList.toggle("mb-open", open);
    document.body.classList.toggle("mb-open", open);
}

function selectMonster(m, opts = {}) {
    if (!m) return;
    bookSel = m;
    bookVar = opts.vi != null ? opts.vi : landingVariation(m);
    renderDetail();
    syncOpenState();
    markActiveRow(true);
    if (opts.hash !== false) history.replaceState(null, "", hashFor(m, bookVar));
}

function closeMonster() {
    bookSel = null;
    renderDetail();
    syncOpenState();
    markActiveRow(false);
    history.replaceState(null, "", location.pathname + location.search);
}

/* Open a monster by name (or by a variation's name); true if the book has it. */
function openMonsterByName(name, opts = {}) {
    const want = String(name || "").trim().toLowerCase();
    if (!want) return false;
    let found = bookData.find(b => String(b.name).toLowerCase() === want);
    if (found) { selectMonster(found, opts); return true; }
    for (const b of bookData) {
        const i = variationsOf(b).findIndex(v => String(v.name).toLowerCase() === want);
        if (i >= 0) { selectMonster(b, { ...opts, vi: i }); return true; }
    }
    found = bookData.find(b => bookSlug(b.name) === bookSlug(name));
    if (found) { selectMonster(found, opts); return true; }
    for (const b of bookData) {
        const i = variationsOf(b).findIndex(v => bookSlug(v.name) === bookSlug(name));
        if (i >= 0) { selectMonster(b, { ...opts, vi: i }); return true; }
    }
    return false;
}

function renderDetail(keepScroll) {
    const pane = document.getElementById("bookDetail");
    const scroll = keepScroll ? pane.scrollTop : 0;
    if (!bookSel) {
        pane.innerHTML = `<p class="mb-empty">${bookFiltered.length ? "Pick a monster from the list." : "No monsters found."}</p>`;
        return;
    }
    const base = bookSel;
    const vars = variationsOf(base);
    if (bookVar >= vars.length) bookVar = 0;
    const m = resolveBook(base, bookVar);

    const moveParts = [];
    if (m.walk)  moveParts.push(`Walk ${m.walk}ft`);
    if (m.fly)   moveParts.push(`Fly ${m.fly}ft`);
    if (m.swim)  moveParts.push(`Swim ${m.swim}ft`);
    if (m.climb) moveParts.push(`Climb ${m.climb}ft`);
    const moveText = moveParts.join(" · ") || "-";

    const pl = m.pl != null ? Number(m.pl) : null;
    const tiles = [];
    if (pl != null) tiles.push(["PL", pl], ["Wounds", pl * pl]);
    if (m.check_physical != null) tiles.push(["Physical", m.check_physical]);
    if (m.check_mental != null) tiles.push(["Mental", m.check_mental]);
    if (pl != null) tiles.push(["Actions", Math.max(1, Math.ceil(pl / 4))]);

    const meleeAtk  = m.melee  || m.melee_attack  || null;
    const rangedAtk = m.ranged || m.ranged_attack || null;
    const spellAtk  = m.spell  || null;
    const attackLine = (atk, label) => atk?.name
        ? `<div class="mb-attack"><strong>${label}:</strong> ${bookEsc(atk.name)}${atk.damage ? ` - ${bookEsc(atk.damage)}` : ""}${(atk.type || atk.damage_type) ? ` <em>${bookEsc(atk.type || atk.damage_type)}</em>` : ""}${atk.range === "Reach" ? ` <em>Reach</em>` : ""}</div>`
        : "";

    const defensesHTML = window.Check20Monster.DEFENSE_KINDS.map(k => {
        const list = window.Check20Monster.defensesOf(m)[k.key];
        return list.length ? `<div class="mb-defense" title="${bookEsc(k.rule)}"><strong>${bookEsc(k.label)}</strong> ${list.map(bookEsc).join(", ")}</div>` : "";
    }).join("");

    const featuresHTML = getFeatureList(m).map(f => {
        const meta = [f.type, f.range].filter(Boolean).join(" · ");
        return `<div class="mb-feature${f._variation ? " mb-feature--variation" : ""}">
            <div class="mb-feature-head"><strong>${bookEsc(f.name)}</strong>${meta ? `<span class="mb-feature-meta">${bookEsc(meta)}</span>` : ""}${f._variation ? `<span class="mb-feature-tag">this variation</span>` : ""}</div>
            <p class="mb-feature-body">${parseLinks(f.effect || "")}</p>
        </div>`;
    }).join("");

    const spellsHTML = Array.isArray(m.spells) && m.spells.length ? `
        <div class="mb-section-label">Spells · MN: ${m.check_mental != null ? m.check_mental * 2 : "-"}</div>
        ${m.spells.map(s => `
            <details class="mb-spell-entry">
                <summary><span class="spell-arrow">▶</span> <strong>${bookEsc(s.name)}</strong> <span class="mb-spell-meta">${bookEsc([s.manner, s.transmission].filter(Boolean).join(" · "))}</span></summary>
                <ul class="mb-spell-effects">
                    ${(s.effects || []).map(e => `<li><span class="mb-intent">${bookEsc(e.intent)}${e.cost ? ` (${bookEsc(e.cost)} MN)` : ""}</span> - ${bookEsc([e.range, e.damage ? e.damage + (e.type ? " " + e.type : "") : ""].filter(Boolean).join(" · "))}${e.effect ? ": " + parseLinks(e.effect) : ""}</li>`).join("")}
                </ul>
            </details>`).join("")}` : "";

    const tags = [
        m._group  ? `<span class="mb-tag mb-tag-group">${bookEsc(m._group)}</span>`   : "",
        m.origin  ? `<span class="mb-tag mb-tag-origin">${bookEsc(m.origin)}</span>`  : "",
        m.rarity  ? `<span class="mb-tag mb-tag-rarity">${bookEsc(m.rarity)}</span>`  : "",
        m.size    ? `<span class="mb-tag mb-tag-size">${bookEsc(m.size)}</span>`      : "",
        m.silver  ? `<span class="mb-tag mb-tag-silver" title="Silvered weapons matter to this creature">🜛 Silver</span>` : "",
        m._custom ? `<span class="mb-tag mb-tag-size">custom</span>` : "",
    ].join("");

    pane.innerHTML = `
        <div class="mb-sticky-bar">
            <span class="mb-sticky-name">${bookEsc(m.name)}</span>
            <button type="button" class="mb-close">Close</button>
        </div>
        <article class="mb-page" style="--hero:${bookEsc(accentOf(m))}">
            <header class="mb-hero">
                ${m.art ? `<img class="mb-hero-art" src="${bookEsc(m.art)}" alt="" onerror="this.remove()">` : m.emoji ? `<span class="mb-hero-emoji" aria-hidden="true">${bookEsc(m.emoji)}</span>` : ""}
                <div class="mb-hero-text">
                    <h2 class="mb-title">${bookEsc(m.name)}</h2>
                    <div class="mb-tags">${tags}</div>
                </div>
            </header>
            ${vars.length ? `<div class="mb-vars"><span class="mb-section-label">Variations</span>${vars.map((v, i) =>
                `<button type="button" class="mb-var-btn${i === bookVar ? " active" : ""}" data-vi="${i}" aria-pressed="${i === bookVar}">${bookEsc(v.name)}</button>`).join("")}</div>` : ""}
            ${tiles.length ? `<div class="mb-tiles">${tiles.map(([k, v]) => `<div class="mb-tile"><span class="mb-tile-v">${bookEsc(v)}</span><span class="mb-tile-k">${k}</span></div>`).join("")}</div>` : ""}
            <div class="mb-detail">
                <div class="mb-meta-row">
                    <span><strong>Move:</strong> ${moveText}</span>
                    ${m.environment ? `<span><strong>Env:</strong> ${bookEsc(m.environment)}</span>`       : ""}
                    ${m.behavior    ? `<span><strong>Behavior:</strong> ${bookEsc(m.behavior)}</span>`     : ""}
                    ${m.lairType    ? `<span><strong>Lair:</strong> ${bookEsc(m.lairType)}</span>`         : ""}
                    ${m.motivation  ? `<span><strong>Motif:</strong> ${bookEsc(m.motivation)}</span>`      : ""}
                </div>
                ${m.description ? `<p class="mb-description">${parseLinks(m.description)}</p>` : ""}
                ${(meleeAtk?.name || rangedAtk?.name || spellAtk?.name) ? `<div class="mb-attacks">${attackLine(meleeAtk, "Melee")}${attackLine(rangedAtk, "Ranged")}${attackLine(spellAtk, "Spell")}</div>` : ""}
                ${defensesHTML ? `<div class="mb-defenses" aria-label="Defenses">${defensesHTML}</div>` : ""}
                ${featuresHTML ? `<div class="mb-features">${featuresHTML}</div>` : ""}
                ${spellsHTML   ? `<div class="mb-spells">${spellsHTML}</div>`     : ""}
                ${m.lore ? `<p class="mb-lore">${parseLinks(m.lore)}</p>` : ""}
                <div class="mb-actions">
                    <button class="btn-edit-row">⚙</button>
                    ${base._custom ? `<button class="btn-remove btn-delete-row">Delete</button>` : ""}
                    <button class="btn-chat-card">✦ Chat</button>
                    <button class="btn-roll20-card">⬡ Roll20</button>
                </div>
            </div>
        </article>`;

    pane.querySelector(".mb-close").addEventListener("click", closeMonster);
    pane.querySelectorAll(".mb-var-btn").forEach(b => b.addEventListener("click", () => {
        bookVar = Number(b.dataset.vi);
        history.replaceState(null, "", hashFor(base, bookVar));
        renderDetail(true);
    }));
    pane.querySelector(".btn-edit-row").addEventListener("click", () => {
        const card = document.createElement("div");
        card.className = "monster-card mb-editcard";
        pane.innerHTML = "";
        pane.appendChild(card);
        openCardEdit(card, base);
    });
    if (base._custom) {
        pane.querySelector(".btn-delete-row").addEventListener("click", () => deleteCustomMonster(base.name));
    }
    pane.querySelector(".btn-chat-card").addEventListener("click", function () { copyMonsterForChat(m, this); });
    pane.querySelector(".btn-roll20-card").addEventListener("click", function () { copyMonsterForRoll20(m, this); });
    pane.scrollTop = scroll;
}

/* Arrow Up/Down in the list moves the selection (desktop). */
function bookArrowKey(e) {
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || PHONE.matches || e.altKey || e.ctrlKey || e.metaKey) return;
    if (document.getElementById("tab-monsterbook")?.hidden || !bookOrder.length) return;
    const t = e.target;
    if (t.closest?.("textarea, select, #bookDetail") || (t.tagName === "INPUT" && t.id !== "bookSearch")) return;
    e.preventDefault();
    const i = bookOrder.indexOf(bookSel);
    const next = bookOrder[Math.max(0, Math.min(bookOrder.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
    if (!next || next === bookSel) return;
    selectMonster(next);
    if (t.classList?.contains("mb-row")) {
        [...document.querySelectorAll("#bookList .mb-row")].find(r => r._monster === next)?.focus({ preventScroll: true });
    }
}

// ===== Monster Link Utilities =====

function parseLinks(text) {
    if (!text) return "";
    // parseDice first so [[...]] are gone before the single-bracket link matcher runs
    const diced = typeof parseDice === 'function' ? parseDice(String(text)) : String(text);
    return diced.replace(/(?<!\[)\[([^\[\]]+)\](?!\])/g, (_, name) =>
        `<span class="monster-link" data-target="${name.replace(/"/g, "&quot;")}">${name}</span>`
    );
}

function sanitizeForRoll20(str) {
    return (str || '').replace(/\[\[(.*?)\]\]/g, '($1)').replace(/@\{([^|}]+)[^}]*\}/g, '$1');
}

function buildMonsterPacket(m) {
    const meleeAtk  = m.melee  || m.melee_attack  || {};
    const rangedAtk = m.ranged || m.ranged_attack  || {};
    // The first feature (the old main one) is the packet's primary, the rest are extras.
    const [f0 = {}, ...extraFeatures] = getFeatureList(m);
    return {
        name:           m.name            || "Unknown Monster",
        size:           m.size            || "",
        type:           m.origin          || "",
        description:    m.description     || "",
        environment:    m.environment     || "",
        behavior:       m.behavior        || "",
        silver:         m.silver          || undefined,
        motivation:     m.motivation      || "",
        pl:             m.pl              ?? 1,
        check_physical: m.check_physical  ?? 0,
        check_mental:   m.check_mental    ?? 0,
        move_walk:      m.walk            ?? 0,
        move_fly:       m.fly             ?? 0,
        move_swim:      m.swim            ?? 0,
        move_climb:     m.climb           ?? 0,
        melee:  { name: meleeAtk.name  || "", damage: meleeAtk.damage  || "1d6", type: meleeAtk.type  || meleeAtk.damage_type  || "", equipped: !!meleeAtk.equipped },
        ranged: { name: rangedAtk.name || "", damage: rangedAtk.damage || "1d6", type: rangedAtk.type || rangedAtk.damage_type || "", equipped: !!rangedAtk.equipped },
        spell:  m.spell ? { name: m.spell.name || "", damage: m.spell.damage || "", type: m.spell.type || m.spell.damage_type || "" } : null,
        feature: {
            name:   f0.name   || "",
            action: f0.type   || "Action",
            range:  f0.range  || "Melee",
            effect: sanitizeForRoll20(f0.effect || ""),
            damage: f0.damage || "",
        },
        features: extraFeatures.map(f => ({
            name:   f.name   || "",
            action: f.type   || "Action",
            range:  f.range  || "Melee",
            effect: sanitizeForRoll20(f.effect || ""),
            damage: f.damage || "",
        })),
        spells: Array.isArray(m.spells) ? m.spells : [],
        mana_max: m.check_mental != null ? m.check_mental * 2 : 0,
    };
}

function extractLinkedNames(m) {
    const blob = [
        m.description, m.lore, m.motivation, m.feature_effect,
        ...(Array.isArray(m.features) ? m.features.map(f => f.effect) : [])
    ].filter(Boolean).join(" ");
    const names = new Set();
    for (const match of blob.matchAll(/\[([^\]]+)\]/g)) names.add(match[1]);
    names.delete(m.name);
    return [...names];
}

// ===== Chat Copy =====
function stripHtml(str) {
    return String(str || "").replace(/<[^>]+>/g, "");
}

function copyMonsterForChat(m, btn) {
    const lines = [];

    lines.push(`**${(m.name || "Unknown Monster").toUpperCase()}**`);

    const identity = [m.size, m.origin, m.rarity].filter(Boolean).join(" · ");
    if (identity) lines.push(identity);

    const envBeh = [m.environment, m.behavior].filter(Boolean).join(" · ");
    if (envBeh) lines.push(envBeh);
    if (m.motivation) lines.push(`Motivation: ${m.motivation}`);

    const pl   = m.pl            ?? 0;
    const phys = m.check_physical ?? 0;
    const ment = m.check_mental   ?? 0;
    if (pl) {
        lines.push("");
        lines.push(`PL ${pl}  (PHY ${phys} / MNT ${ment})  •  MN: ${ment * 2} max`);
    }

    const moveParts = [
        m.walk  && `Walk ${m.walk}`,
        m.fly   && `Fly ${m.fly}`,
        m.swim  && `Swim ${m.swim}`,
        m.climb && `Climb ${m.climb}`,
    ].filter(Boolean);
    if (moveParts.length) lines.push(`Move: ${moveParts.join(" / ")}`);

    // Attacks
    const meleeAtk  = m.melee  || m.melee_attack  || null;
    const rangedAtk = m.ranged || m.ranged_attack  || null;
    const atkLines  = [];
    const fmtAtk = (atk, label) => {
        if (!atk?.name) return;
        const dmg  = [atk.damage, atk.type || atk.damage_type].filter(Boolean).join(" ");
        atkLines.push(`${label}: ${atk.name}${dmg ? " - " + dmg : ""}`);
    };
    fmtAtk(meleeAtk,  "Melee");
    fmtAtk(rangedAtk, "Ranged");
    if (m.spell?.name) fmtAtk(m.spell, "Spell");
    if (atkLines.length) { lines.push(""); lines.push("**ATTACKS**"); atkLines.forEach(a => lines.push(a)); }

    // Features - support both legacy fields and features array
    const featList = getFeatureList(m);

    featList.forEach(f => {
        const meta = [f.type, f.range, f.damage, f.duration].filter(Boolean).join(" · ");
        lines.push("");
        lines.push(`**${f.name || "Feature"}**${meta ? `  [${meta}]` : ""}`);
        if (f.effect) lines.push(stripHtml(f.effect));
    });

    // Spells
    if (Array.isArray(m.spells) && m.spells.length) {
        lines.push("");
        lines.push(`**SPELLS** (MN: ${ment * 2} max)`);
        m.spells.forEach(s => {
            const spellMeta = [s.manner, s.transmission].filter(Boolean).join(" · ");
            lines.push(`${s.name || "Spell"}${spellMeta ? ` (${spellMeta})` : ""}`);
            (s.effects || []).forEach(e => {
                const cost  = e.cost ?? "?";
                const parts = [
                    e.intent ? `${e.intent} (${cost} MN)` : null,
                    e.range  || null,
                    e.damage ? e.damage + (e.type ? " " + e.type : "") : null,
                ].filter(Boolean).join(" · ");
                lines.push(`  ${parts}${e.effect ? " - " + stripHtml(e.effect) : ""}`);
            });
        });
    }

    if (m.description) { lines.push(""); lines.push(stripHtml(m.description)); }

    const text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();

    const flash = () => {
        btn.textContent  = "✓ Copied!";
        btn.disabled     = true;
        setTimeout(() => { btn.textContent = "✦ Chat"; btn.disabled = false; }, 2000);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(flash).catch(() => fallbackCopy(text, flash));
    else fallbackCopy(text, flash);
}

// ===== Roll20 Export =====
function copyMonsterForRoll20(m, btn) {
    const mainCmd    = `!importmonster ${JSON.stringify(buildMonsterPacket(m))}`;
    const linkedCmds = extractLinkedNames(m)
        .map(name => bookData.find(b => b.name === name))
        .filter(Boolean)
        .map(linked => `!importmonster ${JSON.stringify(buildMonsterPacket(linked))}`);

    const allCmds = [mainCmd, ...linkedCmds].join("\n");
    const count   = 1 + linkedCmds.length;

    const flash = () => {
        btn.textContent = count > 1 ? `✓ ${count} monsters!` : "✓ Copied!";
        btn.style.background = "var(--green-2)";
        btn.style.color = "var(--gold)";
        btn.disabled = true;
        setTimeout(() => {
            btn.textContent = "⬡ Roll20";
            btn.style.background = "";
            btn.style.color = "";
            btn.disabled = false;
        }, 2000);
    };

    if (navigator.clipboard) {
        navigator.clipboard.writeText(allCmds).then(flash).catch(() => fallbackCopy(allCmds, flash));
    } else {
        fallbackCopy(allCmds, flash);
    }
}

function fallbackCopy(text, callback) {
    const el = document.createElement("textarea");
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
    callback();
}

// ===== Inline Card Editor =====
function openCardEdit(card, m) {
    card.classList.add("editing");

    const meleeAtk  = m.melee  || m.melee_attack  || {};
    const rangedAtk = m.ranged || m.ranged_attack  || {};

    const featList = getFeatureList(m);

    // Builds one editable feature row (innerHTML only - values set via JS after)
    function featRowHtml() {
        return `<li class="ce-feat-row" style="padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.07)">
            <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-bottom:3px">
                <input class="ce-fi-name"  type="text" placeholder="Feature name" style="flex:1;min-width:80px;font-weight:600">
                <input class="ce-fi-type"  type="text" placeholder="Type"  style="width:72px">
                <input class="ce-fi-range" type="text" placeholder="Range" style="width:58px">
                <button class="ce-rm-feat" style="background:transparent;border:1px solid #6a2020;color:#c46060;border-radius:3px;padding:1px 6px;cursor:pointer;font-size:0.78em;flex-shrink:0">✕</button>
            </div>
            <textarea class="ce-fi-effect" rows="2" placeholder="Effect..." style="width:100%;resize:vertical"></textarea>
        </li>`;
    }

    card.innerHTML = `
        <button class="card-edit-cog" title="Cancel edit" style="color:#d46060;opacity:1">⚙</button>

        <input class="ce-name" type="text" placeholder="Name *"
            style="font-size:1.05em;font-weight:bold;width:100%;margin-bottom:7px">

        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px">
            <input class="ce-group"  type="text" placeholder="Group"  style="flex:1;min-width:80px">
            <input class="ce-origin" type="text" placeholder="Origin" style="flex:1;min-width:80px">
            <select class="ce-size"   style="flex:1">
                <option value="">- Size -</option>
                <option>Tiny</option><option>Small</option><option>Medium</option>
                <option>Large</option><option>Giant</option><option>Monolithic</option>
            </select>
            <select class="ce-rarity" style="flex:1">
                <option value="">- Rarity -</option>
                <option>Common</option><option>Uncommon</option><option>Rare</option>
                <option>Epic</option><option>Legendary</option>
            </select>
        </div>

        <textarea class="ce-description" rows="2" placeholder="Description..."
            style="width:100%;margin-bottom:6px;resize:vertical"></textarea>

        <div class="info-mon" style="flex-direction:column;gap:5px;margin-bottom:6px">
            <div style="display:flex;gap:5px;flex-wrap:wrap">
                <span><strong>Env</strong> <input class="ce-environment" type="text" style="width:88px"></span>
                <span><strong>Behav</strong> <input class="ce-behavior" type="text" style="width:88px"></span>
                <span><strong>Motiv</strong> <input class="ce-motivation" type="text" style="width:88px"></span>
                <label title="Silvered weapons matter to this creature"><input class="ce-silver" type="checkbox"> <strong>Silver</strong></label>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap">
                <span><strong>Walk</strong> <input class="ce-walk"  type="number" min="0" style="width:46px"></span>
                <span><strong>Fly</strong>  <input class="ce-fly"   type="number" min="0" style="width:46px"></span>
                <span><strong>Swim</strong> <input class="ce-swim"  type="number" min="0" style="width:46px"></span>
                <span><strong>Climb</strong><input class="ce-climb" type="number" min="0" style="width:46px"></span>
            </div>
        </div>

        <div class="pl-chips" style="margin-bottom:6px">
            <div class="pl-bubble">
                <span class="pl-seg pl-seg-pl"><strong>PL</strong> <input class="ce-pl"       type="number" min="1" style="width:38px"></span>
                <span class="pl-seg pl-seg-ph"><strong>Ph</strong> <input class="ce-physical"  type="number" min="0" style="width:38px"></span>
                <span class="pl-seg pl-seg-mt"><strong>Mt</strong> <input class="ce-mental"    type="number" min="0" style="width:38px"></span>
            </div>
        </div>

        <div class="info-mon" style="flex-direction:column;gap:4px;margin-bottom:6px">
            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
                <strong style="width:52px">Melee:</strong>
                <input class="ce-melee-name"   type="text" placeholder="name"   style="flex:2;min-width:70px">
                <input class="ce-melee-damage" type="text" placeholder="dmg"    style="width:44px">
                <input class="ce-melee-type"   type="text" placeholder="type"   style="width:70px">
            </div>
            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
                <strong style="width:52px">Ranged:</strong>
                <input class="ce-ranged-name"   type="text" placeholder="name"   style="flex:2;min-width:70px">
                <input class="ce-ranged-damage" type="text" placeholder="dmg"    style="width:44px">
                <input class="ce-ranged-type"   type="text" placeholder="type"   style="width:70px">
            </div>
        </div>

        <div class="feature-block" style="margin-bottom:6px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
                <span style="font-size:0.75em;font-weight:bold;letter-spacing:0.1em;text-transform:uppercase;color:var(--gold);opacity:0.7">Features</span>
                <button class="ce-add-feat" style="font-size:0.78em;background:transparent;border:1px solid var(--teal-soft);color:var(--cream,#f0e6cc);border-radius:3px;padding:2px 8px;cursor:pointer">+ Add</button>
            </div>
            <ul class="ce-feats-list" style="padding:0;margin:0;list-style:none">
                ${featList.map(() => featRowHtml()).join("")}
            </ul>
        </div>

        <textarea class="ce-lore" rows="2" placeholder="Lore..."
            style="width:100%;font-style:italic;opacity:0.75;resize:vertical;margin-bottom:8px"></textarea>

        <div style="display:flex;gap:6px">
            <button class="ce-save button">Save</button>
            <button class="ce-cancel button" style="background:var(--teal-deep)">Cancel</button>
        </div>
    `;

    // ── Populate via JS (no escaping needed) ──────────────────────────────────
    const q = s => card.querySelector(s);
    q(".ce-name").value        = m.name        || "";
    q(".ce-group").value       = m._group      || "";
    q(".ce-origin").value      = m.origin      || "";
    q(".ce-size").value        = m.size        || "";
    q(".ce-rarity").value      = m.rarity      || "";
    q(".ce-description").value = m.description || "";
    q(".ce-environment").value = m.environment || "";
    q(".ce-behavior").value    = m.behavior    || "";
    q(".ce-silver").checked    = !!m.silver;
    q(".ce-motivation").value  = m.motivation  || "";
    q(".ce-walk").value        = m.walk        || 0;
    q(".ce-fly").value         = m.fly         || 0;
    q(".ce-swim").value        = m.swim        || 0;
    q(".ce-climb").value       = m.climb       || 0;
    q(".ce-pl").value          = m.pl             ?? "";
    q(".ce-physical").value    = m.check_physical ?? "";
    q(".ce-mental").value      = m.check_mental   ?? "";
    q(".ce-melee-name").value   = meleeAtk.name   || "";
    q(".ce-melee-damage").value = meleeAtk.damage  || "";
    q(".ce-melee-type").value   = meleeAtk.type || meleeAtk.damage_type || "";
    q(".ce-ranged-name").value   = rangedAtk.name   || "";
    q(".ce-ranged-damage").value = rangedAtk.damage  || "";
    q(".ce-ranged-type").value   = rangedAtk.type || rangedAtk.damage_type || "";
    q(".ce-lore").value        = m.lore        || "";

    card.querySelectorAll(".ce-feat-row").forEach((li, i) => {
        const f = featList[i] || {};
        li.querySelector(".ce-fi-name").value   = f.name   || "";
        li.querySelector(".ce-fi-type").value   = f.type   || "";
        li.querySelector(".ce-fi-range").value  = f.range  || "";
        li.querySelector(".ce-fi-effect").value = f.effect || "";
    });

    // ── Cancel / cog ─────────────────────────────────────────────────────────
    const cancel = () => renderDetail();
    q(".card-edit-cog").addEventListener("click", cancel);
    q(".ce-cancel").addEventListener("click", cancel);

    // ── Add / remove features ─────────────────────────────────────────────────
    const featsList = q(".ce-feats-list");
    function wireRemove(li) {
        li.querySelector(".ce-rm-feat").addEventListener("click", () => li.remove());
    }
    card.querySelectorAll(".ce-feat-row").forEach(wireRemove);
    q(".ce-add-feat").addEventListener("click", () => {
        const li = document.createElement("li");
        li.className = "ce-feat-row";
        li.style.cssText = "padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.07)";
        li.innerHTML = featRowHtml().replace(/^<li[^>]*>/, "").replace(/<\/li>$/, "");
        featsList.appendChild(li);
        wireRemove(li);
    });

    // ── Save ──────────────────────────────────────────────────────────────────
    q(".ce-save").addEventListener("click", () => {
        const get    = s => q(s)?.value.trim() || "";
        const getNum = s => { const v = parseInt(q(s)?.value); return isNaN(v) ? undefined : v; };

        const name = get(".ce-name");
        if (!name) { q(".ce-name").focus(); return; }

        const features = [];
        card.querySelectorAll(".ce-feat-row").forEach(li => {
            const n = li.querySelector(".ce-fi-name")?.value.trim()   || "";
            const e = li.querySelector(".ce-fi-effect")?.value.trim() || "";
            if (n || e) features.push({
                name:   n,
                type:   li.querySelector(".ce-fi-type")?.value.trim()  || undefined,
                range:  li.querySelector(".ce-fi-range")?.value.trim() || undefined,
                effect: e || undefined,
            });
        });

        const meleeName  = get(".ce-melee-name");
        const rangedName = get(".ce-ranged-name");

        const entry = {
            name,
            _group:         get(".ce-group")       || undefined,
            origin:         get(".ce-origin")      || undefined,
            size:           get(".ce-size")        || undefined,
            rarity:         get(".ce-rarity")      || undefined,
            environment:    get(".ce-environment") || undefined,
            behavior:       get(".ce-behavior")    || undefined,
            silver:         q(".ce-silver")?.checked || undefined,
            motivation:     get(".ce-motivation")  || undefined,
            description:    get(".ce-description") || undefined,
            lore:           get(".ce-lore")        || undefined,
            pl:             getNum(".ce-pl"),
            check_physical: getNum(".ce-physical"),
            check_mental:   getNum(".ce-mental"),
            walk:           getNum(".ce-walk"),
            fly:            getNum(".ce-fly"),
            swim:           getNum(".ce-swim"),
            climb:          getNum(".ce-climb"),
            melee_attack:   meleeName  ? { name: meleeName,  damage: get(".ce-melee-damage"),  damage_type: get(".ce-melee-type")  } : undefined,
            ranged_attack:  rangedName ? { name: rangedName, damage: get(".ce-ranged-damage"), damage_type: get(".ce-ranged-type") } : undefined,
            features:       features.length ? features : undefined,
            // a custom entry is saved whole, so it keeps what this editor has no field for
            variations:     m._custom ? m.variations : undefined,
            art:            m._custom ? m.art : undefined,
            lairType:       m._custom ? m.lairType : undefined,
            spell:          m._custom ? m.spell : undefined,
            spells:         m._custom ? m.spells : undefined,
        };
        Object.keys(entry).forEach(k => { if (entry[k] === undefined) delete entry[k]; });

        if (m._custom) {
            const custom = getCustomEntries();
            const idx = custom.findIndex(e => e.name === m.name);
            if (idx !== -1) custom[idx] = entry; else custom.push(entry);
            saveCustomEntries(custom);
            const bookEntry = { ...entry, _custom: true };
            const bi = bookData.findIndex(e => e._custom && e.name === m.name);
            if (bi !== -1) bookData[bi] = bookEntry;
            const fi = bookFiltered.findIndex(e => e._custom && e.name === m.name);
            if (fi !== -1) bookFiltered[fi] = bookEntry;
            bookSel = bookEntry;
        } else {
            const existing = bookData.find(e => !e._custom && e.name === m.name) || {};
            const merged = { ...existing, ...entry };
            const overrides = getOverrides();
            if (name !== m.name) delete overrides[m.name];
            overrides[name] = entry;
            saveOverrides(overrides);
            const bi = bookData.findIndex(e => !e._custom && e.name === m.name);
            if (bi !== -1) bookData[bi] = merged;
            const fi = bookFiltered.findIndex(e => !e._custom && e.name === m.name);
            if (fi !== -1) bookFiltered[fi] = merged;
            bookSel = merged;
        }
        renderBookList();
        renderDetail();
        history.replaceState(null, "", "#" + bookSlug(bookSel.name));
    });
}

function deleteCustomMonster(name) {
    if (!confirm(`Delete "${name}"?`)) return;
    const custom = getCustomEntries().filter(m => m.name !== name);
    saveCustomEntries(custom);
    loadMonsterBook();
}

function exportMonsterBook() {
    // Export the full book (base + overrides + custom), stripped of internal flags
    const clean = bookData.map(({ _custom, ...m }) => m);
    const blob = new Blob([JSON.stringify(clean, null, 4)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "monsterbook.json";
    a.click();
    URL.revokeObjectURL(a.href);
}

// ===== Add from Generator =====

function _parseMovementText(text) {
    if (!text) return {};
    const out = {};
    const patterns = { walk: /Walk[:\s]+(\d+)\s*ft/i, fly: /Fly[:\s]+(\d+)\s*ft/i,
                       swim: /Swim[:\s]+(\d+)\s*ft/i, climb: /Climb[:\s]+(\d+)\s*ft/i };
    for (const [key, re] of Object.entries(patterns)) {
        const m = text.match(re);
        if (m) out[key] = parseInt(m[1]);
    }
    return out;
}

const _cap = s => s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : s;

function addToBookFromGenerator(mon) {
    const dash = v => (!v || v === "-") ? undefined : v;

    const moveFb = _parseMovementText(mon.movementText);

    const features = (mon.features || [])
        .filter(f => f && (f.name || f.effect || f.text))
        .map(f => {
            if (f.name || f.effect) {
                return {
                    name:     f.name           || "Feature",
                    type:     _cap(f.action)   || undefined,
                    range:    _cap(f.range)    || undefined,
                    effect:   f.effect         || undefined,
                    duration: _cap(f.duration) || undefined,
                    damage:   _cap(f.damage)   || undefined,
                };
            }
            // Old format - parse from text: "Name (meta): effect"
            const text = f.text || "";
            const colonIdx = text.indexOf(":");
            if (colonIdx > -1) {
                const beforeColon = text.slice(0, colonIdx).trim();
                const parenIdx = beforeColon.indexOf("(");
                const name = (parenIdx > -1 ? beforeColon.slice(0, parenIdx) : beforeColon).trim();
                const effect = text.slice(colonIdx + 1).trim();
                return { name: name || "Feature", effect: effect || undefined };
            }
            return { name: text || "Feature" };
        })
        .map(f => { Object.keys(f).forEach(k => f[k] === undefined && delete f[k]); return f; });

    const mov = mon.movement || {};
    const entry = {
        name:        mon.name || "Unnamed Creature",
        _group:      dash(mon.baseType || mon.infoLine) || undefined,
        origin:      (mon.origins?.filter(Boolean).join(" / ")) || undefined,
        size:        dash(mon.size)        || undefined,
        rarity:      dash(mon.rarity)      || undefined,
        environment: dash(mon.environment) || undefined,
        behavior:    dash(mon.behavior)    || undefined,
        silver:      mon.silver            || undefined,
        motivation:  dash(mon.motivation)  || undefined,
        lairType:    dash(mon.lairType)    || undefined,
        description: dash(mon.description) || undefined,
        walk:        mov.walk  || mon.moveWalk  || moveFb.walk  || 0,
        fly:         mov.fly   || mon.moveFly   || moveFb.fly   || 0,
        swim:        mov.swim  || mon.moveSwim  || moveFb.swim  || 0,
        climb:       mov.climb || mon.moveClimb || moveFb.climb || 0,
        features:    features.length ? features : undefined,
        pl:          mon.pl     || undefined,
        melee:       mon.melee  || undefined,
        ranged:      mon.ranged || undefined,
        spell:       mon.spell  || undefined,
        spells:      (Array.isArray(mon.spells) && mon.spells.length) ? mon.spells : undefined,
    };

    Object.keys(entry).forEach(k => {
        if (entry[k] === "" || entry[k] === 0 || entry[k] === undefined) delete entry[k];
    });

    const custom = getCustomEntries();
    custom.push(entry);
    saveCustomEntries(custom);

    if (bookData.length > 0) {
        const added = { ...entry, _custom: true };
        bookData.push(added);
        bookFiltered = [...bookData];
        renderBookList();
        selectMonster(added);
    }

    showTab("monsterbook");
}
window.addToBookFromGenerator = addToBookFromGenerator;

document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add("mb-fixed");
    loadMonsterBook();

    // ===== Monster Link Tooltip & Navigation =====
    const tip = document.createElement("div");
    tip.id = "monster-link-tooltip";
    document.body.appendChild(tip);

    function showTip(name, e) {
        // a main entry, else a variation (a [Demon Hand] link shows the hand, not "Not in book")
        const want = String(name).toLowerCase();
        let found = bookData.find(b => String(b.name).toLowerCase() === want);
        for (const b of found ? [] : bookData) {
            const i = variationsOf(b).findIndex(v => String(v.name).toLowerCase() === want);
            if (i >= 0) { found = resolveBook(b, i); break; }
        }
        if (!found) {
            tip.innerHTML = `<span class="mlt-name">${name}</span><span class="mlt-miss">Not in book</span>`;
        } else {
            const moves = [];
            if (found.walk)  moves.push(`Walk ${found.walk}ft`);
            if (found.fly)   moves.push(`Fly ${found.fly}ft`);
            if (found.swim)  moves.push(`Swim ${found.swim}ft`);
            if (found.climb) moves.push(`Climb ${found.climb}ft`);
            const featList = getFeatureList(found);
            const featNames = featList.map(f => f.name).filter(Boolean).join(", ");
            tip.innerHTML = `
                <span class="mlt-name">${found.name}</span>
                ${(found.size || found.rarity) ? `<span class="mlt-row">${[found.size, found.rarity].filter(Boolean).join(" · ")}</span>` : ""}
                ${found.pl != null ? `<span class="mlt-row">PL ${found.pl}${found.check_physical != null ? ` · Ph ${found.check_physical}` : ""}${found.check_mental != null ? ` · Mt ${found.check_mental}` : ""}</span>` : ""}
                ${moves.length ? `<span class="mlt-row">${moves.join(" · ")}</span>` : ""}
                ${featNames ? `<span class="mlt-feat">⚔ ${featNames}</span>` : ""}
            `;
        }
        tip.style.display = "flex";
        moveTip(e);
    }

    function moveTip(e) {
        const x = e.clientX + 16;
        const y = e.clientY + 16;
        tip.style.left = `${Math.min(x, window.innerWidth  - (tip.offsetWidth  || 220) - 8)}px`;
        tip.style.top  = `${Math.min(y, window.innerHeight - (tip.offsetHeight || 120) - 8)}px`;
    }

    const out = document.getElementById("bookDetail");

    // a monster link opens that monster
    out.addEventListener("click", e => {
        const link = e.target.closest(".monster-link");
        if (!link) return;
        if (openMonsterByName(link.dataset.target)) tip.style.display = "none";
    });

    out.addEventListener("mouseover", e => {
        const link = e.target.closest(".monster-link");
        if (link) showTip(link.dataset.target, e);
    });
    out.addEventListener("mousemove", e => {
        if (e.target.closest(".monster-link")) moveTip(e);
    });
    out.addEventListener("mouseout", e => {
        if (!e.relatedTarget?.closest?.(".monster-link")) tip.style.display = "none";
    });

    document.addEventListener("keydown", bookArrowKey);
    window.addEventListener("hashchange", () => {
        const h = decodeURIComponent(location.hash.slice(1));
        if (h && bookSel && hashFor(bookSel, bookVar) !== "#" + bookSlug(h)) openMonsterByName(h, { hash: false });
    });
    // a window that crosses the phone width: a desktop never sits with nothing open
    PHONE.addEventListener("change", () => {
        if (!PHONE.matches && !bookSel && bookOrder.length) selectMonster(bookOrder[0], { hash: false });
        syncOpenState();
    });
});

// ===== Tab switching =====
function showTab(tab) {
    document.getElementById("tab-generator").hidden = tab !== "generator";
    document.getElementById("tab-monsterbook").hidden = tab !== "monsterbook";
    document.querySelectorAll("#monster-tabs .tab-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    // the book fills the window with two panes; the generator is a plain page
    document.body.classList.toggle("mb-fixed", tab === "monsterbook");
    document.body.classList.toggle("mb-open", tab === "monsterbook" && !!bookSel);
    if (tab === "monsterbook" && !bookData.length) loadMonsterBook();
}
