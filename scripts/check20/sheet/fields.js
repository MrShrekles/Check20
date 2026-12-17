/* The field register: every piece of character information, once (one-sheet
   stage 0).

   The Check20 sheet exists three times: the table's (gaslight/scripts), the
   Companion's (scripts/active-sheet.js) and paper (charsheet.html). The plan
   is one sheet, with the table's section modules moved into shared code and
   mounted by both apps. This list is the contract those sections are held to:
   what the information is, which section it belongs to, where it lives in the
   one shape (scripts/check20/shape.js), and which surfaces should carry it.

   Reading `surfaces`: each value is the TARGET, not today's state.
     true          this surface should carry the field
     false         not applicable to this surface
     'a reason'    deliberately not carried, with the reason ("apps only")
   Whether a surface carries a field today is what `evidence` is for: a regex
   searched in that surface's source (the paper's is searched in
   scripts/check20/sheet/paper.js and scripts/charsheet-page.js). A paper
   value of true always has a paper regex. gaslight/tests/sheet-fields.test.mjs
   reports every field that should be there and has no evidence, as a list of
   gaps: a gap on either app fails; a paper gap fails only if it is new (S22).

   `path` is dotted and names where the field lives on a character in the one
   shape. A derived field names the input it is worked out from. `path` is
   null only when the field is not character data at all (a reference table,
   a room document); `elsewhere` then says where it lives.

   Dropped for good and so not listed: Level (hidden everywhere; it still
   rides in the shape) and Specialization (paper only, a removed rule).

   Pure: no DOM, no storage, no network. */

export const SECTIONS = [
  { id: 'play', label: 'Play' },
  { id: 'features', label: 'Features' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'spells', label: 'Spells' },
  { id: 'progression', label: 'Progression' },
  { id: 'bio', label: 'Bio' },
  { id: 'loyalty', label: 'Loyalty' },
  { id: 'rules', label: 'Rules' },
  { id: 'room', label: 'Room' },
];

/* Where evidence is searched, relative to the repo root. A field may override
   these with `files: { vtt: [...] }`. */
export const EVIDENCE_FILES = {
  vtt: {
    play: ['gaslight/scripts/sheet.js', 'gaslight/scripts/recovery.js', 'gaslight/scripts/conditions.js',
      'gaslight/scripts/resources.js', 'gaslight/scripts/spells.js',
      // S7: Play is the shared section, its rules shared too.
      'scripts/check20/sheet/sections/play.js', 'scripts/check20/recovery.js', 'scripts/check20/resources.js'],
    features: ['gaslight/scripts/features.js', 'gaslight/scripts/resources.js', 'gaslight/scripts/sheet.js',
      // S8: Features is the shared section; its rules are shared too.
      'scripts/check20/sheet/sections/features.js', 'scripts/check20/identity.js', 'scripts/check20/othergains.js'],
    inventory: ['gaslight/scripts/gear.js', 'scripts/check20/sheet/sections/inventory.js', 'gaslight/scripts/sheethost.js'],
    // S9: Spells and Progression are shared sections; their rules are shared too.
    spells: ['gaslight/scripts/spells.js', 'scripts/check20/sheet/sections/spells.js', 'scripts/check20/character.js'],
    progression: ['gaslight/scripts/progression.js', 'gaslight/scripts/stepgain.js',
      'scripts/check20/sheet/sections/progression.js', 'scripts/check20/steps.js'],
    bio: ['gaslight/scripts/bio.js', 'scripts/check20/sheet/sections/bio.js', 'gaslight/scripts/sheet.js', 'gaslight/scripts/features.js',
      'scripts/check20/sheet/sections/features.js'],
    // S18: Loyalty is its own shared section; its rules are shared too.
    loyalty: ['gaslight/scripts/sheet.js', 'scripts/check20/sheet/sections/loyalty.js', 'scripts/check20/loyalty.js'],
    // S10: Rules is the shared section in the sidebar; its model is shared too.
    rules: ['gaslight/scripts/rulespane.js', 'scripts/check20/sheet/sections/rules.js', 'scripts/check20/rulesref.js'],
    room: ['gaslight/scripts/chat.js', 'gaslight/scripts/journal.js', 'gaslight/scripts/roster.js',
      'gaslight/scripts/loot.js', 'gaslight/scripts/partypanel.js', 'gaslight/scripts/sheet.js'],
  },
  companion: ['companion/active-sheet.html', 'scripts/active-sheet.js'],
  // The paper sheet: its model and HTML, and the page that loads it.
  paper: ['scripts/check20/sheet/paper.js', 'scripts/charsheet-page.js'],
};

/* The sheet sections both apps mount (one-sheet S5 to S10). Since S12 the
   Companion has no sheet code of its own for them, so its evidence for a field
   in one of these is the shared code: the same regex as the table's, searched
   in the shared files of that section (the scripts/check20/ entries above)
   plus the Companion's own page and script. The Room is still each app's
   own, and so are the rows listed in COMPANION_OWN. */
export const SHARED_SECTIONS = ['play', 'features', 'inventory', 'spells', 'progression', 'bio', 'loyalty', 'rules'];

/* Fields whose Companion evidence is not the table's regex: the topbar's
   Initiative is the page's own; Give goes through the page's host (the table's
   regex is its loot code); the shared Bio's Name field is data-bio (the
   table's regex is its own identity block). */
const COMPANION_OWN = new Map([
  ['initiative', null],                 // keep the row's own regex
  ['item.give', 'hostGive'],
  ['bio.name', 'data-bio="name"'],
]);

/* [id, section, label, path, kind, editable, vtt, companion, paper, evidence]
   evidence: [tableRegex, companionRegex, paperRegex]; null means none is looked for.
   A paper value of true needs a paper regex (the test fails without one).
   Regexes are case sensitive and written as strings. */
const T = true;
const ROWS = [
  // ---- Loyalty ----
  ['loyalty.party', 'loyalty', 'Party Loyalty', 'party', 'list', T, T, T, T, ['partyRows', 'partyRows', 'ps-party']],
  ['loyalty.contacts', 'loyalty', 'Contacts', 'npcs', 'list', T, T, T, T, ['addNpc', 'addNpc', 'ps-npcs']],
  ['loyalty.details', 'loyalty', 'Contact Details', 'npcs', 'list', T, T, T, T, ['setContactKind', 'setContactKind', 'contactKindLabel']],

  // ---- Play ----
  ['checks', 'play', 'Checks', 'checks', 'list', T, T, T, T, ['data-mod=', 'edit-mod-agi', 'ps-checks']],
  ['initiative', 'play', 'Initiative', 'checks', 'derived', false, T, T, 'rolled, not recorded', ['data-act="init"', 'js-roll-initiative', null]],
  ['move.mod', 'play', 'Move Mod', 'moveMod', 'number', T, T, T, T, ['data-mod-f="moveMod"', 'move-mod-input', 'reach\\.moveMod']],
  ['lowlight.mod', 'play', 'Low Light Mod', 'lowlightMod', 'number', T, T, T, T, ['data-mod-f="lowlightMod"', 'lowlight-mod-input', 'reach\\.lowlightMod']],
  ['movement', 'play', 'Movement', 'moveMod', 'derived', false, T, T, T, ['movement\\(ch\\)', '\\.movement\\(|\\.movementFrom\\(', 'reach\\.movement']],
  ['lowlight', 'play', 'Low Light', 'lowlightMod', 'derived', false, T, T, T, ['lowLight\\(ch\\)', '\\.lowLight\\(|\\.lowLightFrom\\(', 'reach\\.lowLight']],
  ['hp.current', 'play', 'Wounds', 'res.hp.current', 'number', T, T, T, T, ['res\\.hp\\.current', 'id="hp-current"', 'pair\\(v\\.wounds\\)']],
  ['hp.bonus', 'play', 'Wound Bonus', 'res.hp.bonus', 'number', T, T, T, 'printed in the Wounds maximum', ['res\\.hp\\.bonus', 'hp-bonus-input', null]],
  ['hp.max', 'play', 'Wounds Maximum', 'res.hp.max', 'derived', false, T, T, T, ['woundsMax', 'id="hp-max"', 'pair\\(v\\.wounds\\)']],
  ['damage.take', 'play', 'Take Damage', 'res.hp.current', 'derived', false, T, T, 'done by hand', ['sDmgApply', 'take-dmg-input', null]],
  ['damage.heal', 'play', 'Heal', 'res.hp.current', 'derived', false, T, T, 'done by hand', ['sHealApply', '\\.heal\\(|\\.healTo\\(', null]],
  ['armor.current', 'play', 'Armor', 'res.armor.current', 'number', T, T, T, T, ['res\\.armor\\.current', 'id="armor-current"', 'pair\\(v\\.armor\\)']],
  ['armor.max', 'play', 'Armor Maximum', 'res.armor.max', 'derived', T, T, T, T, ['res\\.armor\\.max', 'id="armor-max"', 'pair\\(v\\.armor\\)']],
  ['armor.bonus', 'play', 'Armor Bonus', 'res.armor.bonus', 'number', T, T, T, 'printed in the Armor maximum', ['res\\.armor\\.bonus', 'armor-bonus-input', null]],
  ['mana.current', 'play', 'Mana', 'res.mana.current', 'number', T, T, T, T, ['res\\.mana\\.current', 'MN-current', 'pair\\(v\\.mana\\)']],
  ['mana.max', 'play', 'Mana Maximum', 'res.mana.max', 'derived', false, T, T, T, ['manaMax', 'MN-max', 'pair\\(v\\.mana\\)']],
  ['mana.flat', 'play', 'Mana Override', 'res.mana.flat', 'number', T, T, T, 'printed in the Mana maximum', ['res\\.mana\\.flat', 'MN\\.flat', null]],
  ['mana.recover', 'play', 'Recover Mana', 'res.mana.current', 'derived', false, T, T, 'done by hand', ['askRecoverMana', 'btn-recover-mn', null]],
  ['classres.current', 'play', 'Class Resource', 'res.classRes.current', 'number', T, T, T, T, ['res\\.classRes\\.current', 'classRes-current', 'pair\\(v\\.classRes\\)']],
  ['classres.max', 'play', 'Class Resource Maximum', 'res.classRes.max', 'number', T, T, T, T, ['res\\.classRes\\.baseMax', 'class-res-max-input', 'pair\\(v\\.classRes\\)']],
  ['classres.label', 'play', 'Class Resource Name', 'res.classRes.label', 'text', T, T, T, T, ['res\\.classRes\\.label', 'class-res-label-input', 'v\\.classRes\\.label']],
  ['conditions', 'play', 'Conditions', 'conditions', 'list', T, T, T, T, ['conditionsBlock', 'renderConditions', 'ps-conds']],
  ['stance', 'play', 'Stance', 'stances', 'list', T, T, T, T, ['stanceOptions', 'stanceOptions', 'stances\\.held']],
  ['stance.cap', 'play', 'Stance Cap', 'stanceCap', 'number', T, T, T, T, ['setStanceCap', 'setStanceCap', 'stances\\.cap']],
  ['conditions.duration', 'play', 'Condition Duration', 'condRounds', 'list', T, T, T, T, ['condRounds|setDuration', 'condRounds|roundsLeft', 'f\\.condRounds']],
  ['press.used', 'play', 'Press On', 'recovery.pressOnUsed', 'number', T, T, T, T, ['pressOnUsed', 'btn-press-on', 'pressOnUsed']],
  ['press.uses', 'play', 'Press On Uses', 'recovery.poUses', 'number', T, T, T, T, ['poUses', 'po-uses-max', 'poUses']],
  ['press.resource', 'play', 'Press On Class Resource', 'recovery.poResource', 'number', T, T, T, T, ['poResource', 'po-resource', 'pressOnLine']],
  ['press.mana', 'play', 'Press On Mana', 'recovery.poMana', 'number', T, T, T, T, ['poMana', 'po-mana', 'pressOnLine']],
  ['press.armor', 'play', 'Press On Armor', 'recovery.poArmor', 'text', T, T, T, T, ['poArmor', 'po-armor', 'pressOnLine']],
  ['press.heal', 'play', 'Press On Healing', 'recovery.poHeal', 'text', T, T, T, T, ['poHeal', 'po-healing', 'pressOnLine']],
  ['press.desc', 'play', 'Press On Description', 'recovery.poDesc', 'text', T, T, T, T, ['poDesc', 'po-desc', 'pressOnLine']],
  ['rest.used', 'play', 'Long Rest', 'recovery.longRestUsed', 'toggle', T, T, T, T, ['longRestUsed', 'long-rest-1', 'longRest']],
  ['rest.desc', 'play', 'Long Rest Description', 'recovery.lrDesc', 'text', T, T, T, T, ['lrDesc', 'lr-desc', 'longRestLine']],
  ['rest.resource', 'play', 'Long Rest Class Resource', 'recovery.lrResource', 'text', T, T, T, T, ['lrResource', 'lrResource', 'longRestLine']],

  // ---- Features ----
  ['class', 'features', 'Class', 'classKey', 'text', T, T, T, T, ['data-pick', 'class-select', 'identity\\.class']],
  ['path', 'features', 'Path', 'pathName', 'text', T, T, T, T, ['data-pick', 'path-select', 'identity\\.path']],
  ['talent', 'features', 'Talent', 'talentName', 'text', T, T, T, T, ['data-pick', 'talent-select', 'identity\\.talent']],
  ['species.features', 'features', 'Species Features', 'speciesFeature', 'derived', false, T, T, T, ['speciesFeatureList', 'renderSpeciesView', 'F\\.cards']],
  ['class.features', 'features', 'Class Features', 'classKey', 'derived', false, T, T, T, ['classFeatureList', 'classFeatureList', 'F\\.cards']],
  ['path.features', 'features', 'Path Features', 'pathName', 'derived', false, T, T, T, ['pathEntry', 'renderClassView', 'F\\.cards']],
  ['talent.features', 'features', 'Talent Features', 'talentName', 'derived', false, T, T, T, ['talentEntry', 'renderClassView', 'F\\.cards']],
  ['feature.edits', 'features', 'Feature Edits', 'featureOverrides', 'list', T, T, T, 'printed as written', ['setOverride', 'featureOverrides', null]],
  ['resources.custom', 'features', 'Resources', 'res.custom', 'list', T, T, T, T, ['customResources|addCustomResource', 'renderCustomResPills', 'ps-resources']],
  ['gains.other', 'features', 'Other Gains', 'progression.otherGains', 'list', T, T, T, T, ['otherGains', 'renderOtherGains', 'otherGains']],

  // ---- Inventory ----
  ['equipped', 'inventory', 'Equipped', 'equipment', 'list', T, T, T, T, ['Equipped', 'renderEquipment', 'ps-weapons']],
  ['pack', 'inventory', 'Pack', 'equipment', 'list', T, T, T, T, ['Pack', 'renderInventory', 'ps-pack']],
  ['item.qty', 'inventory', 'Quantity', 'equipment', 'number', T, T, T, T, ['bumpQty', 'bumpQty', 'qty']],
  ['bulk', 'inventory', 'Bulk Carried', 'equipment', 'derived', false, T, T, T, ['bulkStatus', 'bulkStatus', 'f\\.bulk']],
  ['item.bonus', 'inventory', 'Move Bonus', 'equipment', 'number', T, T, T, 'counted in the Movement total', ['moveMod', 'inv-move-input', null]],
  ['item.favourite', 'inventory', 'Favourite Items', 'equipment', 'toggle', T, T, T, 'printed as written', ['\\.fav\\b', 'fav', null]],
  ['item.source', 'inventory', 'Item Source', 'equipment', 'derived', false, T, T, T, ['fromLabel|historyLines', 'historyLines', 'fromLabel']],
  ['item.origin', 'inventory', 'Item Origin', 'equipment', 'derived', false, T, T, T, ['originTag', 'originTag', 'originText']],
  ['item.give', 'inventory', 'Give', 'equipment', 'derived', false, T, T, 'apps only', ['giveTo', 'give-qty', null]],

  // ---- Spells ----
  ['spells.list', 'spells', 'Spells', 'classKey', 'derived', false, T, T, T, ['renderSpellsPanel', 'renderSpellsPanel', 'ps-spells']],
  ['spells.favourites', 'spells', 'Favourite Spells', 'favoriteSpells', 'list', T, T, T, T, ['favoriteSpells', 'favoriteSpells', 'm\\.spells']],
  ['spells.cast', 'spells', 'Spellcasting Check', 'classKey', 'derived', false, T, T, T, ['castingCheck', 'castingCheck', 'sp\\?\\.cast']],

  // ---- Progression ----
  ['xp', 'progression', 'Experience', 'progression.xp', 'number', T, T, T, T, ['Experience', 'xp-total-input', 'xp\\.total']],
  ['prog.path', 'progression', 'Path', 'progression.pathChecked', 'list', T, T, T, T, ['pathChecked', 'pathChecked', 'Path steps']],
  ['prog.talent', 'progression', 'Talent', 'progression.talentChecked', 'list', T, T, T, T, ['talentChecked', 'talentChecked', 'Talent steps']],
  ['prog.gains', 'progression', 'Step Gains', 'progression.gains', 'list', T, T, T, T, ['askStepGain', 'gains', 'st\\.gain']],
  ['prog.custom', 'progression', 'Custom Gains', 'progression.otherGains', 'list', T, T, T, T, ['otherGains', 'prog-gain-input', 'customGains']],

  // ---- Bio ----
  ['bio.name', 'bio', 'Name', 'name', 'text', T, T, T, T, ['data-idf="name"', 'char-name', 'f\\.bio\\.name']],
  ['bio.species', 'bio', 'Species', 'species', 'text', T, T, T, T, ['data-pick', 'renderSpeciesView|species-select', 'f\\.bio\\.species']],
  ['bio.size', 'bio', 'Size', 'size', 'text', T, T, T, T, ['"size"|\'size\'', 'char-size', 'f\\.bio\\.size']],
  ['bio.age', 'bio', 'Age', 'age', 'text', T, T, T, T, ['"age"|\'age\'', 'char-age', 'f\\.bio\\.age']],
  ['bio.diet', 'bio', 'Diet', 'diet', 'text', T, T, T, T, ['"diet"|\'diet\'', 'char-diet', 'f\\.bio\\.diet']],
  ['bio.language', 'bio', 'Language', 'language', 'text', T, T, T, T, ['"language"|\'language\'', 'char-language', 'f\\.bio\\.language']],
  ['bio.motivation', 'bio', 'Motivation', 'motivation', 'text', T, T, T, T, ['"motivation"|\'motivation\'', 'char-motivation', 'f\\.bio\\.motivation']],
  ['bio.trinket', 'bio', 'Trinket', 'trinket', 'text', T, T, T, T, ['"trinket"|\'trinket\'', 'char-trinket', 'f\\.bio\\.trinket']],
  ['bio.wealth', 'inventory', 'Wealth', 'wealth', 'number', T, T, T, T, ['"wealth"|\'wealth\'|data-wealth', 'char-wealth|data-wealth', 'f\\.bio\\.wealth']],
  ['bio.notes', 'bio', 'Notes', 'notes', 'text', T, T, T, T, ['bionotes', 'char-notes', 'f\\.bio\\.notes']],
  ['bio.lore', 'bio', 'Species Lore', 'species', 'derived', false, T, T, 'reading, not play: species lore stays in the Codex', ['speciesLore', 'lorepart|speciesLore', null]],
  ['bio.accent1', 'bio', 'Accent Color 1', 'theme.a1', 'colour', T, T, T, T, ['theme\\.a1|ch\\.theme = \\{ a1', 'theme\\.a1', 'f\\.theme\\.a1']],
  ['bio.accent2', 'bio', 'Accent Color 2', 'theme.a2', 'colour', T, T, T, T, ['theme\\.a2|ch\\.theme = \\{ a1, a2', 'theme\\.a2', 'f\\.theme\\.a2']],
  ['bio.token', 'bio', 'Token Color', 'color', 'colour', T, T, 'table only', false, ['data-idf="color"', null, null]],

  // ---- Rules ----
  ['rules.conditions', 'rules', 'Conditions Reference', null, 'derived', false, T, T, T, ['filterConditions', 'renderRefConditions', 'ref-conditions']],
  ['rules.damage', 'rules', 'Damage Tables', null, 'derived', false, T, T, T, ['filterTables', 'renderRefTables', 'ref-damage']],
  ['rules.actions', 'rules', 'Actions', null, 'derived', false, T, T, T, ['actionRows', 'renderRefActions', 'ref-actions']],

  // ---- Room ----
  ['room.chat', 'room', 'Chat', 'chat', 'list', T, T, T, 'apps only', ['addMsg', 'renderChat', null]],
  ['room.journal', 'room', 'Journal', null, 'list', T, T, T, 'apps only', ['journal', 'journal-session', null]],
  ['room.party', 'room', 'Party', null, 'list', T, T, T, 'apps only', ['renderRoster', 'renderPlayerParty', null]],
  ['room.cast', 'room', 'Cast', null, 'list', T, T, T, 'apps only', ['cast', 'renderPlayerCast', null]],
  ['room.handouts', 'room', 'Handouts', null, 'list', T, T, T, 'apps only', ['handout', 'renderPlayerHandouts', null]],
  ['room.pool', 'room', 'Party Inventory', null, 'list', T, T, T, 'apps only', ['addToPile', 'renderPlayerLoot', null]],
];

/* Where a field's evidence is searched when it is not its section's usual
   files. */
const FILES = {
  'resources.custom': {
    vtt: ['gaslight/scripts/resources.js', 'scripts/check20/resources.js', 'scripts/check20/sheet/sections/play.js'],
    companion: ['scripts/active-sheet.js', 'scripts/check20/resources.js', 'scripts/check20/sheet/sections/play.js'],
  },
};

/* Where a field with no path lives instead. */
const ELSEWHERE = {
  'rules.conditions': 'data/conditions.json',
  'rules.damage': 'data/damage.json',
  'rules.actions': 'the glossary and rules text',
  'room.journal': 'the room\'s journal documents',
  'room.party': 'the room\'s player list',
  'room.cast': 'the room\'s cast documents',
  'room.handouts': 'the room\'s handout documents',
  'room.pool': 'the room\'s party inventory documents',
};

export const FIELDS = ROWS.map(([id, section, label, path, kind, editable, vtt, companion, paper, ev]) => {
  const f = {
    id, section, label, path, kind, editable,
    surfaces: { vtt, companion, paper },
    evidence: { vtt: ev?.[0] ?? null, companion: ev?.[1] ?? null, paper: ev?.[2] ?? null },
  };
  // A shared section's field: the Companion shows it through the shared code (S12).
  if (SHARED_SECTIONS.includes(section) && companion === true) {
    if (!COMPANION_OWN.has(id)) f.evidence.companion = f.evidence.vtt;
    else if (COMPANION_OWN.get(id)) f.evidence.companion = COMPANION_OWN.get(id);
    f.sharedOnCompanion = id !== 'initiative';
  }
  if (path === null) f.elsewhere = ELSEWHERE[id] || 'not character data';
  if (FILES[id]) f.files = FILES[id];
  return f;
});

export const fieldsFor = section => FIELDS.filter(f => f.section === section);

/** Fields the surface should carry: its value is true. */
export const fieldsOn = surface => FIELDS.filter(f => f.surfaces[surface] === true);

/** The files evidence for a field is searched in, on a surface. */
export function evidenceFiles(f, surface) {
  if (surface === 'vtt') return f.files?.vtt || EVIDENCE_FILES.vtt[f.section] || [];
  if (surface === 'companion') {
    if (f.files?.companion) return f.files.companion;
    if (!f.sharedOnCompanion) return EVIDENCE_FILES.companion;
    const shared = (f.files?.vtt || EVIDENCE_FILES.vtt[f.section] || []).filter(p => p.startsWith('scripts/check20/'));
    return [...EVIDENCE_FILES.companion, ...shared];
  }
  if (surface === 'paper') return f.files?.paper || EVIDENCE_FILES.paper;
  return [];
}

/**
 * Fields a surface should carry that show no evidence in its source. `read`
 * is given a path relative to the repo root and returns the file's text (or
 * '' if it is missing); keeping the reading out of here keeps this file pure.
 * Since S12 any gap fails gaslight/tests/sheet-fields.test.mjs.
 * @returns {{ id: string, section: string, label: string, surface: string, why: string }[]}
 */
export function coverageGaps(surface, read) {
  const cache = new Map();
  const text = p => { if (!cache.has(p)) cache.set(p, read(p) || ''); return cache.get(p); };
  const gaps = [];
  for (const f of fieldsOn(surface)) {
    const re = f.evidence[surface];
    if (!re) continue;
    const files = evidenceFiles(f, surface);
    const rx = new RegExp(re);
    if (!files.some(p => rx.test(text(p)))) gaps.push({ id: f.id, section: f.section, label: f.label, surface, why: `/${re}/ not found in ${files.length} file(s)` });
  }
  return gaps;
}
