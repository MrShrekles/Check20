let npcData = {};
let speciesData = { species: [], dragonTypes: [] };
let classData = null;

// Every NPC likes and dislikes someone (S25): a lineage or a class, rolled by
// the shared rules (scripts/check20/shop.js, put on window.Check20Shop by the page).
function rollNpcTastes() {
    const S = window.Check20Shop;
    if (!S) return "";
    return S.tastesLine(S.rollTastes(S.tastePools(speciesData, classData)));
}

// Resolves once both data files are in; card species pickers wait on this.
const npcDataReady = Promise.all([
    fetch("data/worldbuilding.json").then(res => res.json()),
    fetch("data/species.json").then(res => res.json()),
    fetch("data/classes.json").then(res => res.json()).catch(() => null)
]).then(([worldbuilding, species, classes]) => {
    npcData = worldbuilding;
    speciesData = species;
    classData = classes;
}).catch(err => console.error("❌ Error loading data:", err));

// All name styles "Auto" can roll from when no region/species override applies.
// "fantasy" stays the original 6-letter syllable generator.
const ALL_NAME_STYLES = ["fantasy", "twenties", "victorian", "goblin"];

const REGIONS = {
    none:       { label: "Any Region",  nameStyles: [],                   excludeLineages: [],              lowWeight: [],              highWeight: [] },
    ostrio:     { label: "Ostrio",      nameStyles: ["twenties","fantasy"], excludeLineages: ["Chitnari","Jotun"], lowWeight: ["Strigoi","Symbiotes"], highWeight: [] },
    kingslands: { label: "Kingslands",  nameStyles: ["victorian"],         excludeLineages: ["Chitnari"],    lowWeight: ["Jotun","Dragon"],       highWeight: ["Strigoi","Symbiotes"] },
    khunfaris:  { label: "Khunfaris",   nameStyles: [],                   excludeLineages: ["Strigoi"],     lowWeight: [],              highWeight: [] },
};

// Rarity-weighted selector
const rarityWeight = (species) => {
    switch ((species.rarity || "").toLowerCase()) {
        case "now": return 100;
        case "common": return 30;
        case "uncommon": return 16;
        case "rare": return 8;
        case "very rare": return 4;
        case "legendary": return 2;
        case "unique": return 1;
        default: return 5;
    }
};

function regionWeightFn(regionKey) {
    const cfg = REGIONS[regionKey];
    if (!cfg) return rarityWeight;
    return (species) => {
        if (cfg.excludeLineages.includes(species.lineage)) return 0;
        let w = rarityWeight(species);
        if (cfg.lowWeight.includes(species.lineage))  w *= 0.15;
        if (cfg.highWeight.includes(species.lineage)) w *= 4;
        return w;
    };
}

const weightedRandom = (list, weightFn) => {
    const pool = [];
    list.forEach(item => {
        const weight = Math.floor(weightFn(item) * 10); // support decimals
        for (let i = 0; i < weight; i++) pool.push(item);
    });
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : list[Math.floor(Math.random() * list.length)];
};

const getRandomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];
const capitalize = str => str.charAt(0).toUpperCase() + str.slice(1);
const titleCase = s => s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/ \w/g, c => c.toUpperCase()) : '';

function formatTextWithBreaks(str) {
    return (str || "").replace(/\n/g, "<br>");
}

function formatSpecies(s) {
    const name = titleCase(s.name || "Unknown");
    const lineage = s.lineage || "";
    const option = s.option || "";

    if (option && lineage) return `${capitalize(option)} ${name}`;
    if (lineage && lineage.toLowerCase() !== name.toLowerCase()) return `${capitalize(lineage)} - ${name}`;
    return name;
}

// Stable identity for a species entry, so a card can remember which one it uses.
const speciesKey = (s) => `${s.lineage || ""}|${s.option || ""}|${s.name || ""}`;
const findSpeciesByKey = (key) => speciesData.species.find(s => speciesKey(s) === key);

const DRAGON_LINEAGES = ["kobari", "drakonari"];
const isDragonSpecies = (s) => DRAGON_LINEAGES.includes((s && s.name || "").toLowerCase());

function extractFeature(species) {
    const features = [];

    // species.json flat format: feature_name / feature_effect / fetAction / fetCheck etc.
    if (species.feature_name) {
        let line = species.feature_name;
        if (species.feature_effect) line += `: ${species.feature_effect}`;
        const tags = [];
        if (species.fetAction)   tags.push(species.fetAction);
        if (species.fetCheck)    tags.push(`Check: ${species.fetCheck}`);
        if (species.fetRange)    tags.push(`Range: ${species.fetRange}`);
        if (species.fetDuration) tags.push(`Duration: ${species.fetDuration}`);
        if (tags.length) line += ` [${tags.join(' · ')}]`;
        features.push(line);
    }

    if (species['sub-fet-name']) {
        let sub = species['sub-fet-name'];
        if (species['sub-fet-effect']) sub += `: ${species['sub-fet-effect']}`;
        features.push(sub);
    }

    // Legacy format (species.json array)
    if (!features.length && species.features) {
        if (Array.isArray(species.features)) {
            return species.features.flatMap(f => {
                const baseDesc = `${f.name}: ${f.description}`;
                const optionLines = Array.isArray(f.options)
                    ? f.options.map(opt => `<b> ${opt.name}:</b> ${opt.effect}`)
                    : [];
                return [baseDesc, ...optionLines];
            });
        }
        return [species.features];
    }

    return features;
}

// Writes species name + features onto an NPC-shaped object. Used both at
// generation time and when the species is swapped on an existing card.
// dragonName: "" rolls a new dragon type, a name reuses that one.
function applySpecies(target, species, dragonName) {
    target.speciesKey = speciesKey(species);
    target.speciesName = formatSpecies(species);
    target.features = extractFeature(species);
    target.dragonName = "";

    if (isDragonSpecies(species) && speciesData.dragonTypes && speciesData.dragonTypes.length) {
        const dragon = speciesData.dragonTypes.find(d => d.name === dragonName)
            || getRandomItem(speciesData.dragonTypes);
        target.dragonName = dragon.name;
        target.speciesName += ` (${dragon.name})`;
        if (dragon.features) target.features.push(`🐉 ${dragon.features}`);
    }
    return target;
}

let npcIdCounter = 0;
const nextNpcId = () => `npc-${Date.now().toString(36)}-${(npcIdCounter++).toString(36)}`;

class NPC {
    constructor() {
        this.id = nextNpcId();
        const regionKey = document.getElementById("region-filter")?.value || "none";
        const species = weightedRandom(speciesData.species, regionWeightFn(regionKey));
        applySpecies(this, species, "");

        const selectedStyle = document.getElementById("name-style")?.value || "auto";
        let style;
        if (selectedStyle !== "auto") {
            style = selectedStyle;
        } else if (species.namingStyle) {
            style = species.namingStyle;
        } else {
            const regionStyles = REGIONS[regionKey]?.nameStyles || [];
            // No region/species override: roll across every naming style, not just fantasy.
            style = getRandomItem(regionStyles.length ? regionStyles : ALL_NAME_STYLES);
        }
        this.name = generateName(style);
        this.affinity = `${getRandomItem(npcData.affinities)} from ${getRandomItem(npcData.habitats)}`;
        this.religion = getRandomItem(npcData.gods);
        this.item = getRandomItem(npcData.signatureItems);
        this.motivation = getRandomItem(npcData.motivations);
        this.tastes = rollNpcTastes();
    }
}

function generateName(style = "fantasy") {
    const n = npcData.names;
    if (style === "twenties" || style === "victorian") {
        return `${getRandomItem(n[`${style}-first`])} ${getRandomItem(n[`${style}-last`])}`;
    }
    if (style === "goblin") {
        return getRandomItem(n["goblin-prefix"]) + getRandomItem(n["goblin-suffix"]);
    }
    // fantasy syllable gen
    const first = getRandomItem(n["fantasy-start"]);
    const core  = getRandomItem(n["fantasy-core"]);
    const last  = getRandomItem(n["fantasy-end"]);
    let middle = core;
    if (middle && first.endsWith(middle[0])) middle = middle.substring(1);
    if (middle && middle.endsWith(last[0]))  middle = middle.slice(0, -1);
    return first + middle + last;
}

function splitFeaturesString(str) {
    const [name, ...rest] = str.split(":");
    const effect = rest.join(":").trim();
    return {
        name: name.trim(),
        effect: effect || ""
    };
}

function npcRecord(npc) {
    return {
        id: npc.id,
        name: npc.name,
        speciesKey: npc.speciesKey || "",
        speciesName: npc.speciesName,
        dragonName: npc.dragonName || "",
        features: npc.features,
        affinity: npc.affinity,
        religion: npc.religion,
        item: npc.item,
        motivation: npc.motivation,
        tastes: npc.tastes || "",
    };
}

function persistNpcs() {
    localStorage.setItem("check20-npc-cards", JSON.stringify(savedNpcs));
}

function syncSavedNpc(npc) {
    const idx = savedNpcs.findIndex(n => n.id === npc.id);
    if (idx >= 0) savedNpcs[idx] = npcRecord(npc);
    persistNpcs();
}

// Species dropdown, grouped by lineage and sorted for scanning.
function buildSpeciesOptions(selectEl, currentKey) {
    const byLineage = new Map();
    speciesData.species.forEach(s => {
        const lineage = s.lineage || "Other";
        if (!byLineage.has(lineage)) byLineage.set(lineage, []);
        byLineage.get(lineage).push(s);
    });

    selectEl.innerHTML = "";
    const known = currentKey && findSpeciesByKey(currentKey);
    if (!known) {
        // Old saved cards have no species key — keep the select neutral.
        const ph = document.createElement("option");
        ph.value = "";
        ph.textContent = "Change species…";
        selectEl.appendChild(ph);
    }

    [...byLineage.keys()].sort().forEach(lineage => {
        const group = document.createElement("optgroup");
        group.label = lineage;
        byLineage.get(lineage)
            .slice()
            .sort((a, b) => formatSpecies(a).localeCompare(formatSpecies(b)))
            .forEach(s => {
                const opt = document.createElement("option");
                opt.value = speciesKey(s);
                opt.textContent = formatSpecies(s);
                group.appendChild(opt);
            });
        selectEl.appendChild(group);
    });

    selectEl.value = known ? currentKey : "";
}

function buildDragonOptions(selectEl, currentName) {
    selectEl.innerHTML = "";
    (speciesData.dragonTypes || []).forEach(d => {
        const opt = document.createElement("option");
        opt.value = d.name;
        opt.textContent = d.name;
        selectEl.appendChild(opt);
    });
    if (currentName) selectEl.value = currentName;
}

function createNpcCard(npc) {
    const div = document.createElement("div");
    div.className = "monster-card";

    div.innerHTML = `
    <h1 contenteditable="true">${npc.name}</h1>
    <b class="npc-species-name">${npc.speciesName}</b>
    <div class="npc-features"></div>
    <div class="npc-species-controls">
        <select class="gen-select npc-species-select" title="Change species"></select>
        <select class="gen-select npc-dragon-select" title="Dragon type" hidden></select>
        <button class="npc-species-reroll" title="Roll a different species">🎲</button>
    </div>
    <hr>
    <p><strong>Affinity:</strong> ${npc.affinity}</p>
    <p><strong>Religion:</strong> ${npc.religion}</p>
    <p><strong>Signature Item:</strong> ${npc.item}</p>
    <p><strong>Motivation:</strong> ${npc.motivation}</p>
    ${npc.tastes ? `<p><strong>Tastes:</strong> ${npc.tastes}</p>` : ""}
    <div class="button-row">
        <button class="gc-seed npc-seed-quest">→ Quest</button>
        <button class="gc-pin npc-pin" title="Pin to Session Board">📌</button>
        <button class="copy-npc">Copy</button>
        <button class="delete-monster">Remove</button>
    </div>
`;

    const speciesNameEl = div.querySelector(".npc-species-name");
    const featuresEl    = div.querySelector(".npc-features");
    const speciesSelect = div.querySelector(".npc-species-select");
    const dragonSelect  = div.querySelector(".npc-dragon-select");
    const rerollBtn     = div.querySelector(".npc-species-reroll");

    function renderSpecies() {
        speciesNameEl.textContent = npc.speciesName;
        featuresEl.innerHTML = npc.features.map(f => {
            const { name, effect } = splitFeaturesString(f);
            return `<p><strong>${name}</strong>: ${formatTextWithBreaks(effect)}</p>`;
        }).join("");
        const showDragon = !!npc.dragonName;
        dragonSelect.hidden = !showDragon;
        if (showDragon) buildDragonOptions(dragonSelect, npc.dragonName);
    }
    renderSpecies();

    function swapSpecies(species, dragonName) {
        if (!species) return;
        applySpecies(npc, species, dragonName);
        renderSpecies();
        speciesSelect.value = npc.speciesKey;
        syncSavedNpc(npc);
    }

    npcDataReady.then(() => buildSpeciesOptions(speciesSelect, npc.speciesKey));

    speciesSelect.addEventListener("change", () => {
        swapSpecies(findSpeciesByKey(speciesSelect.value), "");
    });

    dragonSelect.addEventListener("change", () => {
        swapSpecies(findSpeciesByKey(npc.speciesKey), dragonSelect.value);
    });

    rerollBtn.addEventListener("click", () => {
        const regionKey = document.getElementById("region-filter")?.value || "none";
        swapSpecies(weightedRandom(speciesData.species, regionWeightFn(regionKey)), "");
    });

    div.querySelector("h1").addEventListener("input", (e) => {
        npc.name = e.target.textContent.trim();
        syncSavedNpc(npc);
    });

    div.querySelector(".delete-monster").addEventListener("click", () => {
        div.remove();
        savedNpcs = savedNpcs.filter(n => n.id !== npc.id);
        persistNpcs();
    });

    div.querySelector(".npc-seed-quest").addEventListener("click", () => {
        document.dispatchEvent(new CustomEvent("worldgen:seed-quest", { detail: { giver: npc.name } }));
    });

    const pinBtn = div.querySelector(".npc-pin");
    pinBtn.addEventListener("click", () => {
        document.dispatchEvent(new CustomEvent("worldgen:pin", { detail: {
            type: "npc",
            data: {
                name: npc.name,
                speciesName: npc.speciesName,
                features: npc.features,
                affinity: npc.affinity,
                religion: npc.religion,
                item: npc.item,
                motivation: npc.motivation,
                tastes: npc.tastes || "",
            },
        }}));
        pinBtn.textContent = "✓";
        pinBtn.disabled = true;
    });

    // Copy button
    div.querySelector(".copy-npc").addEventListener("click", () => {
        const copyBtn = div.querySelector(".copy-npc");
        const controls = div.querySelector(".npc-species-controls");
        const buttonRow = div.querySelector(".button-row");

        // Temporarily hide controls so they stay out of the copied text
        controls.style.display = "none";
        buttonRow.style.display = "none";

        const text = div.innerText.trim();

        controls.style.display = "";
        buttonRow.style.display = "";

        navigator.clipboard.writeText(text).then(() => {
            copyBtn.textContent = "Copied!";
            setTimeout(() => (copyBtn.textContent = "Copy"), 1500);
        });
    });

    return div;
}

let savedNpcs = JSON.parse(localStorage.getItem("check20-npc-cards") || "[]");

document.addEventListener("DOMContentLoaded", () => {
    const outputEl = document.getElementById("npc-output");

    // Older saves have no id/speciesKey — backfill so cards stay editable.
    savedNpcs = savedNpcs.map(npc => ({
        ...npc,
        id: npc.id || nextNpcId(),
        speciesKey: npc.speciesKey || "",
        dragonName: npc.dragonName || "",
        features: (npc.features || []).map(f => `${f}`),
    }));
    persistNpcs();
    savedNpcs.forEach(npc => outputEl.prepend(createNpcCard({ ...npc })));

    document.getElementById("generate-npc").addEventListener("click", () => {
        const count = parseInt(document.getElementById("batch-npc")?.value || "1", 10);
        for (let i = 0; i < count; i++) {
            const npc = new NPC();
            outputEl.prepend(createNpcCard(npc));
            savedNpcs.push(npcRecord(npc));
        }
        persistNpcs();
    });

    document.getElementById("clear-npcs").addEventListener("click", () => {
        localStorage.removeItem("check20-npc-cards");
        savedNpcs = [];
        outputEl.innerHTML = "";
    });
});
