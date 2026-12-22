// Monster sheet hooks (monsterbook.json, monstertype.json). Ports what the classic
// editor-monster.js does beyond plain fields; that file stays loaded, so its
// helpers (copyForChat, copyForRoll20, buildFeaturePool, matchDamageType,
// loadSpellsData/spellsData, spellCost, getMonsterSchema) are reused as globals.
(function () {
    'use strict';
    const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const blank = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
    const lc = s => String(s || '').trim().toLowerCase();
    const isBook = e => !!e && ('walk' in e || 'feature_name' in e || 'pl' in e || 'melee_attack' in e);

    // spells.json, for the spell autofills (classic loaded it when its picker opened).
    if (typeof loadSpellsData === 'function') loadSpellsData();
    const spellNamed = name => (typeof spellsData !== 'undefined' ? spellsData : []).find(s => lc(s.name) === lc(name));

    // ── Weapon autofill (melee_attack / ranged_attack name -> damage, damage_type) ──
    const weaponNamed = name => {
        const w = (typeof state !== 'undefined' && state.weapons) || {};
        return [...(w.melee || []), ...(w.ranged || [])].find(x => lc(x.name) === lc(name));
    };

    // ── Spell attack autofill: same name on another monster's spell attack, else a damaging intent in spells.json ──
    function spellAttackMatch(name, entry) {
        if (!lc(name)) return null;
        const other = state.data.find(m => m !== entry && m.spell && lc(m.spell.name) === lc(name));
        if (other) return { damage: other.spell.damage || '', damage_type: other.spell.damage_type || '' };
        const s = spellNamed(name);
        const eff = s && (s.effects || []).find(e => e.damage);
        if (eff) return { damage: eff.damage, damage_type: matchDamageType(eff.damageType || eff.type || '') };
        return null;
    }

    // ── Feature autofill: a name another monster already uses fills this feature's empty fields ──
    function featureMatch(name, item) {
        if (!lc(name) || typeof buildFeaturePool !== 'function') return null;
        // Skip this very feature so a fresh name doesn't match itself.
        const saved = item.name; item.name = '';
        const hit = buildFeaturePool().find(f => lc(f.name) === lc(name));
        item.name = saved;
        return hit || null;
    }
    const fillFeature = key => (v, item) => {
        if (!blank(item[key])) return item[key];
        const f = featureMatch(v, item);
        return f && f[key] ? f[key] : item[key];
    };

    // ── Spell list autofill from spells.json (classic: the "Add spell" picker) ──
    const fillSpell = key => (v, item) => {
        if (!blank(item[key])) return item[key];
        const s = spellNamed(v);
        return s && s[key] ? s[key] : item[key];
    };
    function spellEffects(v, item) {
        const cur = item.effects;
        const untouched = blank(cur) || (cur.length === 1 && !cur[0].effect && !cur[0].damage);
        const s = spellNamed(v);
        if (!s || !untouched || !(s.effects || []).length) return cur;
        return s.effects.map(e => ({
            intent: e.intent, cost: spellCost(e.intent), range: e.range || '', area: e.area || '',
            damage: '', type: '', effect: e.effect || '',
        }));
    }

    // ── Steppers shared by the two widgets ──
    const stepper = (key, val, { min, step, num = true, label }) => `
        <div class="mon-cell">
            <span class="mon-cell-label">${esc(label)}</span>
            <span class="sh-num">
                <button type="button" class="sh-step" data-mon-step="${-step}" data-mon-key="${esc(key)}" aria-label="Decrease ${esc(label)}">${icon('minus', { size: 14 })}</button>
                <input class="sh-input mono" ${num ? 'type="number" inputmode="decimal"' : 'type="text"'} ${min !== undefined ? `min="${min}"` : ''} step="${step}"
                    data-mon-key="${esc(key)}" value="${esc(val ?? '')}" aria-label="${esc(label)}">
                <button type="button" class="sh-step" data-mon-step="${step}" data-mon-key="${esc(key)}" aria-label="Increase ${esc(label)}">${icon('plus', { size: 14 })}</button>
            </span>
        </div>`;

    // Movement keys differ by file: monsterbook walk/fly/swim/climb (numbers, never
    // below 0); monstertype base movement/fly/swim/climb and add movementAdd/...
    // (numbers or words such as "None", "Equal to movement"; deltas may be negative).
    function movementKeys(entry) {
        if (isBook(entry)) return { keys: ['walk', 'fly', 'swim', 'climb'], min: 0 };
        if (entry._group === 'add' || 'movementAdd' in entry) return { keys: ['movementAdd', 'flyAdd', 'swimAdd', 'climbAdd'] };
        return { keys: ['movement', 'fly', 'swim', 'climb'] };
    }
    const MOVE_LABELS = ['Walk', 'Fly', 'Swim', 'Climb'];
    const isNumeric = v => typeof v === 'number' || /^-?\d+(\.\d+)?$/.test(String(v).trim());

    // ── PL budget (classic updatePL / updatePhysical / updateMental) ──
    function budget(entry, which, value) {
        const pl0 = entry.pl ?? 6;
        if (which === 'pl') {
            const pl = Math.max(1, Math.round(value) || 1);
            const phys = Math.min(entry.check_physical ?? 0, pl);
            return { pl, check_physical: phys, check_mental: pl - phys };
        }
        const v = Math.max(0, Math.min(pl0, Math.round(value) || 0));
        return which === 'check_physical' ? { pl: pl0, check_physical: v, check_mental: pl0 - v } : { pl: pl0, check_physical: pl0 - v, check_mental: v };
    }
    const budgetSummary = e => {
        const pl = e.pl ?? 6, phys = e.check_physical ?? 3, ment = e.check_mental ?? 3;
        return { sum: `${phys} + ${ment} = ${phys + ment} / ${pl}`, warn: phys + ment !== pl,
            derived: `Actions ${Math.max(1, Math.floor(pl / 4))} · Threat ${Math.floor(pl / 2)} · Mana ${ment * 2}` };
    };

    function bindSteppers(el, onValue) {
        el.addEventListener('click', ev => {
            const b = ev.target.closest('[data-mon-step]');
            if (!b) return;
            const input = el.querySelector(`input[data-mon-key="${b.dataset.monKey}"]`);
            const cur = parseFloat(input.value) || 0;
            onValue(b.dataset.monKey, cur + Number(b.dataset.monStep), input, true);
        });
        el.addEventListener('change', ev => {
            const input = ev.target.closest('input[data-mon-key]');
            if (input) onValue(input.dataset.monKey, input.value, input, false);
        });
    }

    SHEET_HOOKS.monster = {
        derive: {
            weaponDamage: (v, c) => { const w = weaponNamed(v); return w ? (w.damage || '') : c.damage; },
            weaponDamageType: (v, c) => { const w = weaponNamed(v); return w ? matchDamageType(w.damageType) : c.damage_type; },
            spellAttackDamage: (v, c, e) => { const m = spellAttackMatch(v, e); return m ? m.damage : c.damage; },
            spellAttackDamageType: (v, c, e) => { const m = spellAttackMatch(v, e); return m ? m.damage_type : c.damage_type; },
            featureType: fillFeature('type'),
            featureRange: fillFeature('range'),
            featureDamage: fillFeature('damage'),
            featureDuration: fillFeature('duration'),
            featureEffect: fillFeature('effect'),
            spellManner: fillSpell('manner'),
            spellTransmission: fillSpell('transmission'),
            spellEffects,
            intentCost: value => FORGE_VOCAB.extraMap('spellIntentCosts')[lc(value)] ?? 0,
        },
        actions: [
            { label: 'Copy for chat', icon: 'message-square', run: (e, idx) => { copyForChat(idx, null); showToast('Copied for chat', 'success'); } },
            { label: 'Copy Roll20 import', icon: 'clipboard', run: (e, idx) => { copyForRoll20(idx, null); showToast('Copied !importmonster command', 'success'); } },
        ],
        widgets: {
            movement: {
                render(value, ctx) {
                    const e = ctx.entry;
                    const { keys, min } = movementKeys(e);
                    return `<div class="mon-steppers">${keys.map((k, i) => {
                        const v = e[k];
                        return stepper(k, v, { min, step: 5, num: v === undefined || isNumeric(v) || v === '', label: MOVE_LABELS[i] });
                    }).join('')}</div>`;
                },
                bind(el, ctx) {
                    const { min } = movementKeys(ctx.entry);
                    bindSteppers(el, (key, raw, input, stepped) => {
                        const orig = ctx.entry[key];
                        let v;
                        if (stepped || isNumeric(raw)) v = parseFloat(raw) || 0;
                        else if (String(raw).trim() === '') v = typeof orig === 'string' ? '' : 0;
                        else v = String(raw);           // monstertype words ("Hover") stay words
                        if (typeof v === 'number' && min !== undefined) v = Math.max(min, v);
                        input.value = v;
                        ctx.commit(key, v, null);
                    });
                },
            },
            budget: {
                // Only monsterbook carries the PL budget (classic showed it there only).
                render(value, ctx) {
                    const e = ctx.entry;
                    if (!isBook(e)) return '';
                    const s = budgetSummary(e);
                    return `<div class="mon-steppers">
                        ${stepper('pl', e.pl ?? 6, { min: 1, step: 1, label: 'PL' })}
                        ${stepper('check_physical', e.check_physical ?? 3, { min: 0, step: 1, label: 'Physical' })}
                        ${stepper('check_mental', e.check_mental ?? 3, { min: 0, step: 1, label: 'Mental' })}
                    </div>
                    <div class="mon-budget-sum${s.warn ? ' warn' : ''}">${esc(s.sum)}</div>
                    <div class="mon-budget-derived">${esc(s.derived)}</div>`;
                },
                bind(el, ctx) {
                    bindSteppers(el, (key, raw) => {
                        const e = state.data[ctx.idx];
                        const next = budget(e, key, parseFloat(raw));
                        for (const k of ['pl', 'check_physical', 'check_mental']) if (e[k] !== next[k]) ctx.commit(k, next[k], null);
                        for (const k of ['pl', 'check_physical', 'check_mental']) { const i = el.querySelector(`input[data-mon-key="${k}"]`); if (i) i.value = next[k]; }
                        const s = budgetSummary(e);
                        const sum = el.querySelector('.mon-budget-sum');
                        sum.textContent = s.sum; sum.classList.toggle('warn', s.warn);
                        el.querySelector('.mon-budget-derived').textContent = s.derived;
                    });
                },
            },
        },
    };
})();
