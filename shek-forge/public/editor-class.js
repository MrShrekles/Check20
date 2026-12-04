// editor-class.js - path & talent editor for class-new.json

// ── DOMAIN VALUES ─────────────────────────────────────────────────────────────
const CD = {
    classes:     ['tank', 'professional', 'support', 'merchant', 'mage'],
    origins:     ['', ...ORIGINS_ALL, 'fey'],
    // Getters, not arrays: FORGE_VOCAB loads after this script runs, so these are
    // read at render time. Existing values outside the list stay selected via
    // vocabSelectOptions ("(not in vocabulary)").
    get actions() { return ['', ...FORGE_VOCAB.extra('classStepActions')]; },
    get checks()  { return ['', ...FORGE_VOCAB.checks()]; },
    // Glossary ranges plus the non-glossary ones classes use for targeting.
    get ranges()  { return ['', ...new Set([...FORGE_VOCAB.ranges(), 'Self', 'Touch', 'Area', 'Known'])]; },
    damageTypes: ['', 'Impact', 'Piercing', 'Slashing', 'Acid', 'Eclipse', 'Fire', 'Fluid', 'Ice', 'Lightning', 'Solar', 'Thunder', 'Toxic', 'Nature', 'Psychic', 'Vozian', 'Healing'],
};

// Was a divergent copy - Arcane sat at #00aaaa here against darkcyan on the
// site. Now reads the one standard so the Forge matches what players see.
const CD_ORIGIN_COLORS = new Proxy({}, { get: (_, k) => originColor(String(k)) });

// ── AUTOCOMPLETE SCANNER ──────────────────────────────────────────────────────
function classUnique(field) {
    const vals = new Set();
    for (const entry of state.data) {
        for (const branch of ['path', 'talent']) {
            for (const step of (entry[branch]?.steps || [])) {
                const v = step[field];
                if (v && String(v).trim()) vals.add(String(v).trim());
            }
        }
    }
    return [...vals].sort();
}

// ── STEP HELPERS ──────────────────────────────────────────────────────────────
function classRemoveStep(entryIdx, branch, stepIdx) {
    const steps = state.data[entryIdx]?.[branch]?.steps;
    if (!Array.isArray(steps)) return;
    steps.splice(stepIdx, 1);
    steps.forEach((s, i) => { s.step = i; });
    markUnsaved();
    renderEditor();
}

function classReorderStep(entryIdx, branch, fromIdx, dir) {
    const steps = state.data[entryIdx]?.[branch]?.steps;
    if (!Array.isArray(steps)) return;
    const toIdx = fromIdx + dir;
    if (toIdx < 0 || toIdx >= steps.length) return;
    [steps[fromIdx], steps[toIdx]] = [steps[toIdx], steps[fromIdx]];
    steps.forEach((s, i) => { s.step = i; });
    markUnsaved();
    renderEditor();
}

function classAddStep(entryIdx, branch) {
    const entry = state.data[entryIdx];
    if (!entry?.[branch]) entry[branch] = { steps: [] };
    if (!Array.isArray(entry[branch].steps)) entry[branch].steps = [];
    const steps = entry[branch].steps;
    steps.push({
        step: steps.length,
        name: '', action: '', check: '', checkType: '', range: '',
        description: '', duration: '', damage: '', damageType: '', armor: '', condition: '',
    });
    markUnsaved();
    renderEditor();
    requestAnimationFrame(() => {
        document.querySelector('.extra-features-list:last-of-type .extra-feature:last-child')
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
}

// ── ACTION TYPE COLORS ────────────────────────────────────────────────────────
const CD_ACTION_COLORS = {
    'Resource':    '#4a7c59',
    'Action':      '#c8922a',
    'Half-Action': '#9a6e20',
    'Half Action': '#9a6e20', // legacy spelling, kept so existing data keeps its colour
    'Off-Action':  '#7755aa',
    'Off Action':  '#7755aa', // legacy spelling
    'Passive':     '#3d7a48',
    'Special':     '#b85c28',
    'Upgrade':     '#2e7faa',
};

// ── STEP RENDERER ─────────────────────────────────────────────────────────────
function renderClassStep(step, si, idx, branch, durId, condId, total) {
    const pp    = key => escAttr(`${branch}.steps.${si}.${key}`);
    const sel   = (opts, val) => opts.map(o =>
        `<option value="${escAttr(o)}"${o === (val ?? '') ? ' selected' : ''}>${escHtml(o) || '-'}</option>`
    ).join('');

    const actionColor = CD_ACTION_COLORS[step.action] || 'var(--border-bright)';

    // Step 0 opens the track rather than progressing it, so it gets its own look.
    const isOpener = Number(step.step ?? si) === 0;

    return `<div class="extra-feature${isOpener ? ' class-step-zero' : ''}" style="border-left:3px solid ${actionColor};">
        <div class="extra-feature-header">
            <span class="class-step-num">${step.step ?? si}</span>
            <input class="extra-feature-name field-input class-step-name" type="text"
                value="${escAttr(step.name || '')}"
                onchange="updateField(${idx},'${pp('name')}',this.value)" oninput="markUnsaved()"
                placeholder="Step name...">
            <button class="step-reorder-btn" title="Move up"
                onclick="classReorderStep(${idx},'${branch}',${si},-1)"
                ${si === 0 ? 'disabled' : ''}>▲</button>
            <button class="step-reorder-btn" title="Move down"
                onclick="classReorderStep(${idx},'${branch}',${si},1)"
                ${si === total - 1 ? 'disabled' : ''}>▼</button>
            <button class="extra-feature-delete"
                onclick="classRemoveStep(${idx},'${branch}',${si})">✕</button>
        </div>
        <div class="extra-feature-body">
            <div class="field-flex">
                <div class="field-wrap fw-sm">
                    <label class="field-label" style="display:flex;align-items:center;gap:4px;">
                        Action
                        ${!step.action ? '<span style="color:#cc5544;font-size:.7em;">⚠</span>' : ''}
                    </label>
                    <select class="field-input class-step-action" style="${!step.action ? 'border-color:#cc5544;' : ''}"
                        onchange="updateField(${idx},'${pp('action')}',this.value);renderEditor()">
                        ${vocabSelectOptions(CD.actions.filter(Boolean), step.action)}
                    </select>
                </div>
                <div class="field-wrap fw-md">
                    <label class="field-label">Check</label>
                    <select class="field-input"
                        onchange="updateField(${idx},'${pp('check')}',this.value)">
                        ${vocabSelectOptions(CD.checks.filter(Boolean), step.check)}
                    </select>
                </div>
                <div class="field-wrap fw-sm" title="Who makes this check?">
                    <label class="field-label" style="display:flex;align-items:center;gap:4px;">
                        Who rolls
                        ${!step.check ? '' : !step.checkType ? '<span style="color:#cc8833;font-size:.7em;">⚠</span>' : ''}
                    </label>
                    <select class="field-input" style="${step.checkType === 'enemy' ? 'border-color:#cc5544;color:#e08080;' : step.checkType === 'self' ? 'border-color:#55aa55;color:#80cc80;' : step.checkType === 'contested' ? 'border-color:#5599cc;color:#88ccff;' : step.checkType === 'unneeded' ? 'border-color:#666;color:#aaa;' : ''}"
                        onchange="updateField(${idx},'${pp('checkType')}',this.value);renderEditor()">
                        <option value=""           ${!step.checkType ? 'selected' : ''}>-</option>
                        <option value="self"       ${step.checkType === 'self'       ? 'selected' : ''}>Ally</option>
                        <option value="contested"  ${step.checkType === 'contested'  ? 'selected' : ''}>Contested</option>
                        <option value="enemy"      ${step.checkType === 'enemy'      ? 'selected' : ''}>Enemy</option>
                        <option value="unneeded"   ${step.checkType === 'unneeded'   ? 'selected' : ''}>Unneeded</option>
                    </select>
                </div>
                <div class="field-wrap fw-sm">
                    <label class="field-label">Range</label>
                    <select class="field-input"
                        onchange="updateField(${idx},'${pp('range')}',this.value)">
                        ${vocabSelectOptions(CD.ranges.filter(Boolean), step.range)}
                    </select>
                </div>
                <div class="field-wrap fw-lg">
                    <label class="field-label">Duration</label>
                    <input class="field-input" type="text" placeholder="Until end of turn"
                        list="${durId}" value="${escAttr(step.duration || '')}"
                        onchange="updateField(${idx},'${pp('duration')}',this.value)" oninput="markUnsaved()">
                </div>
                <div class="field-wrap fw-sm">
                    <label class="field-label">Condition</label>
                    <input class="field-input" type="text" placeholder="Stunned"
                        list="${condId}" value="${escAttr(step.condition || '')}"
                        onchange="updateField(${idx},'${pp('condition')}',this.value)" oninput="markUnsaved()">
                </div>
                <div class="field-wrap fw-xs">
                    <label class="field-label">Damage</label>
                    <input class="field-input mono" type="text" placeholder="1d6"
                        value="${escAttr(String(step.damage ?? ''))}"
                        onchange="updateField(${idx},'${pp('damage')}',this.value)" oninput="markUnsaved()">
                </div>
                <div class="field-wrap fw-sm">
                    <label class="field-label">Damage Type</label>
                    <select class="field-input"
                        onchange="updateField(${idx},'${pp('damageType')}',this.value)">
                        ${sel(CD.damageTypes, step.damageType)}
                    </select>
                </div>
                <div class="field-wrap fw-xs">
                    <label class="field-label">Armor</label>
                    <input class="field-input mono" type="text" placeholder="10"
                        value="${escAttr(String(step.armor ?? ''))}"
                        onchange="updateField(${idx},'${pp('armor')}',this.value)" oninput="markUnsaved()">
                </div>
                <div class="field-wrap fw-full">
                    <label class="field-label">Description</label>
                    <textarea class="field-input" rows="3" spellcheck="true"
                        onchange="updateField(${idx},'${pp('description')}',this.value)"
                        oninput="markUnsaved()">${escHtml(step.description || '')}</textarea>
                </div>
            </div>
        </div>
    </div>`;
}

// ── BRANCH SECTION (path or talent) ──────────────────────────────────────────
function renderClassBranch(entry, idx, branch) {
    const steps  = entry[branch]?.steps || [];
    const label  = branch.charAt(0).toUpperCase() + branch.slice(1);

    const durId  = `cd-dur-${idx}-${branch}`;
    const condId = `cd-cond-${idx}-${branch}`;

    const durOpts  = classUnique('duration').map(v  => `<option value="${escAttr(v)}">`).join('');
    const condOpts = classUnique('condition').map(v => `<option value="${escAttr(v)}">`).join('');
    const datalists = `<datalist id="${durId}">${durOpts}</datalist>
                       <datalist id="${condId}">${condOpts}</datalist>`;

    const items = steps.length
        ? steps.map((s, si) => renderClassStep(s, si, idx, branch, durId, condId, steps.length)).join('')
        : `<div class="extra-features-empty">No steps - click + Step to add one</div>`;

    return `<details class="forge-section forge-section-collapsible" open>
        <summary class="section-header section-header-split">
            <span>${label}
                <span style="opacity:0.4;font-size:9px;letter-spacing:0;">[${steps.length} steps]</span>
            </span>
            <button class="btn-section-add" onclick="event.preventDefault();classAddStep(${idx},'${branch}')">+ Step</button>
        </summary>
        ${datalists}
        <div class="extra-features-list">${items}</div>
    </details>`;
}

// ── MAIN RENDER ───────────────────────────────────────────────────────────────
function renderClassEntry(entry, idx) {
    const sel = (opts, val) => opts.map(o =>
        `<option value="${escAttr(o)}"${o === (val ?? '') ? ' selected' : ''}>${escHtml(o) || '-'}</option>`
    ).join('');

    const identitySection = `<div class="forge-section">
        <div class="section-header">Identity</div>
        <div class="section-body">
            <div class="field-flex">
                <div class="field-wrap fw-lg">
                    <label class="field-label">Name</label>
                    <input class="field-input"
                        style="font-family:'Cinzel',serif;letter-spacing:0.04em;"
                        type="text" value="${escAttr(entry.name || '')}"
                        onchange="updateField(${idx},'name',this.value)" oninput="markUnsaved()">
                </div>
                <div class="field-wrap fw-sm">
                    <label class="field-label">Class</label>
                    <select class="field-input"
                        onchange="updateField(${idx},'class',this.value);updateField(${idx},'_group',this.value);refreshGroups()">
                        ${sel(CD.classes, entry.class)}
                    </select>
                </div>
                <div class="field-wrap fw-sm">
                    <label class="field-label">Origin</label>
                    <select class="field-input"
                        onchange="updateField(${idx},'origin',this.value)">
                        ${sel(CD.origins, entry.origin)}
                    </select>
                </div>
                <div class="field-wrap fw-full">
                    <label class="field-label">Description</label>
                    <textarea class="field-input" rows="3" spellcheck="true"
                        onchange="updateField(${idx},'desc',this.value)"
                        oninput="markUnsaved()">${escHtml(entry.desc || '')}</textarea>
                </div>
            </div>
        </div>
    </div>`;

    return renderClassQualityCheck(entry, idx)
        + identitySection
        + renderClassBranch(entry, idx, 'path')
        + renderClassBranch(entry, idx, 'talent');
}

// ── QUALITY CHECKER ───────────────────────────────────────────────────────────

// Detects descriptions where an enemy/target is the one rolling
const ENEMY_FACING_RX = /\b(?:enemies|opponents?|targets?|each creature|all creatures|must make|succeed on|creatures?\s+(?:within|in|around|that)|they make|creature makes?|affected creatures?|hostile)\b/i;

// The 10 standard Physical + Mental checks that map to investable stats
const STANDARD_CHECKS = new Set([
    'Agility','Crafting','Stealth','Strength','Survival',       // Physical
    'Influence','Intellect','Luck','Observation','Spirit',       // Mental
]);

// AI-word and grammar lists are shared: QC_AI_WORDS / qcRunGrammarChecks (editor-qc-shared.js).
const CLASS_QC_TERMS = [
    [/\+\d+ stat\b/gi,   '+N stat',     '+N bonus',  'stat_term'],
    [/\bskill check\b/gi,'skill check', 'check',      'skill_check_term'],
    [/\bhit points\b/gi, 'hit points',  'wounds',     'hp_term'],
    [/\bspell slots?\b/gi,'spell slot', 'Mana',       'slot_term'],
    [/\bsaving throw\b/gi,'saving throw','check',     'save_term'],
];

const CLASS_QC = {
    conditions: [
        'Bleeding','Broken','Concussion','Coughing','Dislocation','Slowed',
        'Pinned','Prone','Blind','Charmed','Confused','Deaf','Fear',
        'Injured','Stunned','Exhaustion','Invisible','Intangible',
        'Constrained','Deafened','Death',
    ],
    checks: [
        'Agility','Crafting','Influence','Intellect','Luck','Observation',
        'Spirit','Stealth','Strength','Survival','Mental','Physical',
    ],
    // matches "for 1 minute", "until end of your next turn", etc.
    durationRx: /(?:for |lasts? |remains? for )([\w\s]+?(?:minute|round|hour|day)s?|until (?:the )?end of (?:your next turn|combat|the round|the turn)|until the start of your next turn|end of combat)/i,
};

let _qcIssues  = [];   // filled each render, used by click handlers
const CLASS_QC_NS = 'class', CLASS_QC_STORAGE_KEY = 'classQC_v1'; // legacy key, kept via editor-qc-shared.js

// Delegates to the shared ignore-list infrastructure in editor-qc-shared.js
// (same get/add/reset pattern every editor needs) while keeping the original
// localStorage key so previously-ignored issues aren't lost.
function _qcGetIgnored() { return qcGetIgnored(CLASS_QC_NS, CLASS_QC_STORAGE_KEY); }
function classQCIgnore(key) { qcIgnore(CLASS_QC_NS, key, CLASS_QC_STORAGE_KEY); }
function classQCUnignoreAll(entryName) { qcUnignoreAll(CLASS_QC_NS, entryName, CLASS_QC_STORAGE_KEY); }

function classQCApply(entryIdx, issueKey) {
    const issue = _qcIssues.find(i => i.key === issueKey);
    if (!issue?.fix) return;
    updateField(entryIdx, issue.fix.path, issue.fix.value);
    classQCIgnore(issueKey); // re-renders
}

function classQCAnalyze(entry) {
    // Draft scaffolds are knowingly empty - flagging every blank step would
    // bury the real issues under a few hundred phantom ones.
    if (entry.draft) return [];
    const ignored = _qcGetIgnored();
    const issues  = [];

    // All feature names in this entry (used for upgrade-by-reference detection)
    const allNames = new Set();
    for (const b of ['path','talent']) {
        for (const s of (entry[b]?.steps || [])) { if (s.name) allNames.add(s.name); }
    }

    for (const branch of ['path','talent']) {
        const steps = entry[branch]?.steps || [];
        for (let si = 0; si < steps.length; si++) {
            const step = steps[si];
            const desc  = step.description || '';

            const push = (code, label, detail, fix = null) => {
                const key = `${entry.name}::${branch}::${step.name}::${code}`;
                // fieldLabel: the badge the shared/sheet QC panel (qcRenderPanel) shows.
                const fieldLabel = `${branch === 'path' ? 'Path' : 'Talent'} ${si}${step.name ? ' · ' + step.name : ''}`;
                if (!ignored.has(key)) issues.push({ key, branch, si, step, code, label, detail, fix, fieldLabel, path: fix?.path || `${branch}.steps.${si}` });
            };

            // ── 1. Blank action field ────────────────────────────────────────
            if (!step.action) {
                const likelyUpgrade =
                    /\bwhen you (?:use |cast |activate )?[A-Z]/.test(desc) ||
                    /\s(?:II|III|IV|V|VI|VII)$/.test(step.name);
                push('empty_action', 'Missing action type', 'Action field is blank.',
                    likelyUpgrade ? { path: `${branch}.steps.${si}.action`, value: 'Upgrade', label: 'Set → Upgrade' } : null
                );
            }

            // ── 2. Conditions in description missing from field ──────────────
            const currConds = new Set(
                (step.condition || '').split(',').map(c => c.trim().toLowerCase()).filter(Boolean)
            );
            const newConds = CLASS_QC.conditions.filter(c =>
                new RegExp(`\\b${c}\\b`, 'i').test(desc) && !currConds.has(c.toLowerCase())
            );
            if (newConds.length) {
                const merged = step.condition
                    ? `${step.condition}, ${newConds.join(', ')}`
                    : newConds.join(', ');
                push('missing_condition', 'Condition in description not in field',
                    `Detected: ${newConds.join(', ')}`,
                    { path: `${branch}.steps.${si}.condition`, value: merged, label: 'Add to Field' }
                );
            }

            // ── 2b. Condition field references a term not in glossary.json ───
            const glossConditions = qcGetGlossaryTermsSync().conditions;
            if (step.condition && glossConditions.size) {
                const unknown = step.condition.split(',').map(c => c.trim()).filter(c => c && !glossConditions.has(c.toLowerCase()));
                if (unknown.length) {
                    push('unknown_condition', 'Condition not found in glossary.json',
                        `"${unknown.join(', ')}" doesn't match any condition term in glossary.json - check spelling.`, null);
                }
            }

            // ── 3. Check name in description but field empty ─────────────────
            if (!step.check) {
                const chkRx = new RegExp(`\\b(${CLASS_QC.checks.join('|')}) check\\b`, 'i');
                const chkM  = desc.match(chkRx);
                if (chkM) {
                    const isTargetSave = ENEMY_FACING_RX.test(desc);
                    const note = isTargetSave ? ' (looks like an enemy save - verify before applying)' : '';
                    push('missing_check', 'Check in description, field empty',
                        `Detected "${chkM[1]} check"${note}.`,
                        { path: `${branch}.steps.${si}.check`, value: chkM[1], label: 'Add Check' }
                    );
                }
            }

            // ── 3b. Check field set but checkType not tagged ─────────────────
            if (step.check && STANDARD_CHECKS.has(step.check) && !step.checkType) {
                const detectedEnemy = ENEMY_FACING_RX.test(desc);
                push('untagged_check', 'Check type not set (self or enemy?)',
                    `"${step.check}" check is filled but "Who rolls" is unset. ${detectedEnemy ? 'Description looks enemy-facing.' : 'Description looks like your own roll.'}`,
                    { path: `${branch}.steps.${si}.checkType`, value: detectedEnemy ? 'enemy' : 'self',
                      label: `Set: ${detectedEnemy ? 'Enemy' : 'Ally'}` }
                );
            }

            // ── 4. Duration in description but field empty ───────────────────
            if (!step.duration) {
                const durM = desc.match(CLASS_QC.durationRx);
                if (durM) {
                    const cleaned = durM[1].charAt(0).toUpperCase() + durM[1].slice(1);
                    push('missing_duration', 'Duration in description, field empty',
                        `Detected: "${cleaned}"`,
                        { path: `${branch}.steps.${si}.duration`, value: cleaned, label: 'Apply' }
                    );
                }
            }

            // ── 4b. Summon rules (shared with every other editor) ────────────
            for (const hit of qcCheckSummon(desc, step.duration)) {
                push(hit.code, hit.label, hit.detail, null);
            }

            // ── 5. Damage dice in description but damage field empty ─────────
            if (!step.damage) {
                const diceM = desc.match(/\[?\[?(\d+d\d+)\]?\]?/);
                if (diceM) {
                    push('missing_damage', 'Damage dice in description, field empty',
                        `Detected: "${diceM[1]}"`,
                        { path: `${branch}.steps.${si}.damage`, value: diceM[1], label: 'Apply' }
                    );
                }
            }

            // ── 6. Damage set without a type, or type set without damage ────────
            const hasDmg  = step.damage  !== '' && step.damage  !== undefined && step.damage  !== null;
            const hasType = step.damageType !== '' && step.damageType !== undefined && step.damageType !== null;
            if (hasDmg && !hasType) {
                const typeList = CD.damageTypes.filter(Boolean);
                const typeRx   = new RegExp(`\\b(${typeList.join('|')})\\s+damage\\b`, 'i');
                const typeM    = desc.match(typeRx);
                const detected = typeM ? typeList.find(t => t.toLowerCase() === typeM[1].toLowerCase()) : null;
                push('damage_no_type', 'Damage value has no damage type',
                    `Damage is "${step.damage}" but Damage Type is empty.${detected ? ` Detected: ${detected}` : ''}`,
                    detected ? { path: `${branch}.steps.${si}.damageType`, value: detected, label: `Apply ${detected}` } : null
                );
            }
            if (hasType && !hasDmg) {
                push('type_no_damage', 'Damage type set but no damage value',
                    `Damage Type is "${step.damageType}" but Damage field is empty.`,
                    null
                );
            }

            // ── 7. Roman-numeral name suffix but action isn't Upgrade ────────
            if (step.action && step.action !== 'Upgrade' && /\s(?:II|III|IV|V|VI|VII)$/.test(step.name)) {
                push('upgrade_by_name', 'Name suggests Upgrade but action differs',
                    `"${step.name}" looks like a follow-up feature, but action is "${step.action}".`,
                    { path: `${branch}.steps.${si}.action`, value: 'Upgrade', label: 'Set → Upgrade' }
                );
            }

            // ── 7. Description says "When you use [Feature]" but not Upgrade ─
            if (step.action !== 'Upgrade') {
                for (const name of allNames) {
                    if (name === step.name || name.length < 4) continue;
                    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    if (new RegExp(`\\bwhen you (?:use (?:the )?|cast |activate )?${escaped}\\b`, 'i').test(desc)) {
                        push('upgrade_by_ref', `References "${name}" - may be an Upgrade`,
                            `"When you … ${name}" found in description, action is "${step.action || '(blank)'}".`,
                            { path: `${branch}.steps.${si}.action`, value: 'Upgrade', label: 'Set → Upgrade' }
                        );
                        break;
                    }
                }
            }
            // ── 8. Grammar heuristics ───────────────────────────────────────
            for (const hit of qcRunGrammarChecks(desc)) {
                push(`grammar_${hit.code}`, hit.label, hit.detail(hit.match), null);
            }

            // ── 9. AI language + terminology ────────────────────────────────
            const aiHits = QC_AI_WORDS.filter(w => new RegExp(`\\b${w}\\b`, 'i').test(desc));
            if (aiHits.length) {
                push('ai_words', 'AI-sounding language detected',
                    `Flagged: ${aiHits.map(h => `"${h}"`).join(', ')}. Rewrite without these words.`, null);
            }

            if (/[a-z,] - [a-z]/i.test(desc)) {
                push('em_dash', 'Em dash substitute found (" - ")',
                    'Contains " - " used as a sentence connector. Rewrite the sentence without the dash.', null);
            }

            for (const [rx, bad, good, code] of CLASS_QC_TERMS) {
                const m = desc.match(rx);
                if (m) {
                    push(`term_${code}`, `Wrong term: "${bad}" should be "${good}"`,
                        `Found "${m[0]}". Use "${good}" instead.`, null);
                }
            }
        }
    }

    return issues;
}

function renderClassQualityCheck(entry, idx) {
    const issues = classQCAnalyze(entry);
    _qcIssues = issues;

    const TYPE_COLOR = {
        empty_action:        '#cc5544',
        missing_condition:   '#cc8833',
        unknown_condition:   '#cc5544',
        missing_check:       '#cc8833',
        missing_duration:    '#7788bb',
        summon_no_duration:              '#cc5544',
        summon_permanent_no_death_rule:  '#cc5544',
        summon_no_recovery_cost:         '#cc8833',
        missing_damage:      '#7788bb',
        damage_no_type:      '#cc5544',
        type_no_damage:      '#cc5544',
        upgrade_by_name:     '#44aacc',
        upgrade_by_ref:      '#44aacc',
        untagged_check:      '#cc8833',
        // contested is valid, no QC color needed
        ai_words:            '#9955bb',
        em_dash:             '#9955bb',
        grammar_repeat_word: '#3399aa',
        grammar_double_space:'#3399aa',
        term_stat_term:      '#cc8833',
        term_skill_check_term:'#cc8833',
        term_hp_term:        '#cc8833',
        term_slot_term:      '#cc8833',
        term_save_term:      '#cc8833',
    };

    const body = issues.length === 0
        ? `<div class="class-qc-empty">✓ No issues detected.</div>`
        : `<div class="class-qc-list">${issues.map(issue => {
            const branchLbl  = issue.branch === 'path' ? 'PATH' : 'TALENT';
            const typeColor  = TYPE_COLOR[issue.code] || '#888888';
            const fixBtn = issue.fix
                ? `<button class="btn btn-green btn-qc-xs"
                       onclick="classQCApply(${idx},'${escAttr(issue.key)}')"
                   >${escHtml(issue.fix.label)}</button>`
                : '';
            const ignBtn = issue.code === 'untagged_check'
                ? `<button class="btn btn-ghost btn-qc-xs"
                       onclick="updateField(${idx},'${escAttr(`${issue.branch}.steps.${issue.si}.checkType`)}','unneeded');classQCIgnore('${escAttr(issue.key)}')"
                   >Unneeded</button>`
                : issue.code === 'empty_action'
                ? ''
                : `<button class="btn btn-ghost btn-qc-xs"
                       onclick="classQCIgnore('${escAttr(issue.key)}')"
                   >Ignore</button>`;
            return `<div class="class-qc-issue" style="border-left:3px solid ${typeColor};">
                <div class="class-qc-card-hd">
                    <span class="class-qc-badge">${escHtml(branchLbl)} ${issue.si}</span>
                    <span class="class-qc-name">${escHtml(issue.step.name || '(unnamed)')}</span>
                </div>
                <div class="class-qc-card-bd">
                    <div class="class-qc-type" style="color:${typeColor};">${escHtml(issue.label)}</div>
                    <div class="class-qc-detail">${escHtml(issue.detail)}</div>
                    <div class="class-qc-actions">${fixBtn}${ignBtn}</div>
                </div>
            </div>`;
        }).join('')}</div>`;

    const badge = issues.length > 0
        ? `<span class="class-qc-cnt class-qc-cnt-warn">${issues.length}</span>`
        : `<span class="class-qc-cnt class-qc-cnt-ok">✓</span>`;

    return `<details class="forge-section forge-section-qc" ontoggle="qcTogglePanel(this)" ${qcPanelOpen(issues.length > 0) ? 'open' : ''}>
        <summary class="section-header section-header-split forge-qc-summary">
            <span class="forge-qc-title">Quality Check ${badge}</span>
            <button class="btn btn-ghost btn-qc-xs"
                onclick="event.preventDefault();classQCUnignoreAll('${escAttr(entry.name)}')">Reset Ignored</button>
        </summary>
        ${body}
    </details>`;
}

// ── REGISTER ──────────────────────────────────────────────────────────────────
registerEditor('class', {
    groupKey: () => '_group',

    entryTitle: entry => entry.name || '(unnamed)',

    entryRow: (entry) => {
        const pathSteps   = entry.path?.steps?.length   ?? 0;
        const talentSteps = entry.talent?.steps?.length ?? 0;
        const origin      = entry.origin || '';
        const color       = CD_ORIGIN_COLORS[origin] || '#666';
        const issueCount  = classQCAnalyze(entry).length;
        const badges = [];
        if (origin) badges.push({ label: origin, color });
        // Scaffolded but unwritten - hidden from the site until the flag comes off.
        if (entry.draft) badges.push({ label: 'DRAFT', color: '#3d6ea8' });
        if (issueCount > 0) badges.push({ label: `⚠ ${issueCount}`, color: '#cc7733' });
        return {
            name:   entry.name || '(unnamed)',
            meta:   `${pathSteps}p · ${talentSteps}t`,
            badges,
        };
    },

    headerActions: (entry) => {
        const cls    = entry.class || '';
        const origin = entry.origin || '';
        const color  = CD_ORIGIN_COLORS[origin] || '#666';
        if (!cls && !origin) return '';
        return `<div style="font-family:'Share Tech Mono',monospace;font-size:9px;padding:4px 10px;
                    border:1px solid var(--border);border-radius:2px;color:${color};
                    align-self:center;letter-spacing:0.08em;text-transform:uppercase;">
                    ${escHtml(cls)}${origin ? ' · ' + origin : ''}
                </div>`;
    },

    render: renderClassEntry,

    qcCount: (data) => data.reduce((n, e) => n + classQCAnalyze(e).length, 0),

    newEntry: (group) => ({
        _group: group || 'tank',
        class:  group || 'tank',
        name:   '',
        origin: '',
        desc:   '',
        path:   { steps: [{ step: 0, name: '', action: 'Resource', check: '', checkType: '', range: '', description: '', duration: '', damage: '', damageType: '', armor: '', condition: '' }] },
        talent: { steps: [] },
    }),
});
