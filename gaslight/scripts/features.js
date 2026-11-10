/* The Features panel: now the shared Features section (one-sheet S8).

   Identity (species, class, path, talent), the pickers, the feature cards with
   upgrade grouping, per-feature edits and Other Gains moved to
   scripts/check20/sheet/sections/features.js, which the Companion mounts too;
   what choosing does is scripts/check20/identity.js. This keeps the table's
   names, so the modules that import from here did not change: the lookups
   other panels use, the picker pieces character creation uses, and the panel
   itself, which mounts the section with the table's host (sheethost.js).

   What stays here is the table's own: where the rules read a character's class
   text from (setClassSources) and the data loading.
   Notes: gaslight/docs/notes/one-sheet-s8.md. */

import { get, load, speciesList } from './data.js';
import {
  pathsIn, talentsIn, pathEntryIn, talentEntryIn, stepsOfIn, classFeaturesIn, speciesEntryIn,
} from '../../scripts/check20/sheet/lookups.js';
import { setClassSources, stepKey } from './character.js';
import { spellcastingSources } from '../../scripts/check20/detect.js';
import { mountSection } from '../../scripts/check20/sheet/mount.js';
import {
  optionGridHtml, speciesLevel, resetFeaturePicker as resetPicker, openSpeciesDrill as openDrill,
} from '../../scripts/check20/sheet/sections/features.js';
import { CLASS_KEYS as SHARED_CLASS_KEYS, applySpecies as sharedApplySpecies } from '../../scripts/check20/identity.js';

let onChanged = () => { };
let hostFor = null;

/** `changed` redraws the rail; `makeHost(ch)` is the table's sheet host for a character (sheet.js). */
export function initFeatures(changedCallback, makeHost = null) {
  onChanged = changedCallback;
  hostFor = typeof makeHost === 'function' ? makeHost : null;
}

/** Everything the panel reads. Loaded lazily the first time it opens. */
export function ensureFeatureData() {
  return load('species', 'class-new', 'classes');
}

/* The lookups are in scripts/check20/sheet/lookups.js (one-sheet S4), shared
   with the Companion; these pass them the table's data cache. */
export const pathsFor = key => pathsIn(get('class-new'), key);
export const talentsFor = key => talentsIn(get('class-new'), key);

export const pathEntry = ch => pathEntryIn(get('class-new'), ch);
export const talentEntry = ch => talentEntryIn(get('class-new'), ch);

/* Where the rules read a character's Mana and casting check from (D13): the
   chosen path and talent, and the class's own features in classes.json. The
   rules themselves are in scripts/check20/; this only tells them where the
   text is. Null while class-new.json has not arrived, so reconcile() leaves
   Mana alone rather than clamping it to Spirit's share: and the first time
   that happens, the data is asked for, and the sheet redrawn when it lands. */
let askedForClassText = false;
setClassSources(ch => {
  if (!ch?.classKey) return [];
  if (!get('class-new')) {
    if (!askedForClassText) {
      askedForClassText = true;
      ensureFeatureData().then(() => onChanged(ch)).catch(() => { askedForClassText = false; });
    }
    return null;
  }
  const base = (get('classes') || []).find(c => String(c.name).toLowerCase() === ch.classKey);
  const held = { ...(ch.progression?.pathChecked || {}), ...(ch.progression?.talentChecked || {}) };
  return spellcastingSources({
    className: ch.classKey,
    classFeatures: base?.features || [],
    path: pathEntry(ch),
    talent: talentEntry(ch),
    held: (name, i) => !!held[stepKey(name, i)],
  });
});

/* What scripts/check20/shape.js needs to load a phone save exactly (G0.3):
   an entry's steps, found by name alone since a save may arrive before its
   class is known here, and a class's own features. Null until the data is
   loaded, which shape.js reads as "convert approximately, fix it later". */
export const stepsOf = (name, kind) => stepsOfIn(get('class-new'), name, kind);

export const classFeaturesOf = key => classFeaturesIn(get('classes'), key);

export const speciesEntry = ch => speciesEntryIn(get('species'), ch);

export const CLASS_KEYS = SHARED_CLASS_KEYS;

/* ---- the panel ---- */

/** The section, for this character, in a root that passes through to the rail. */
export function renderFeaturesPanel(ch) {
  const root = document.createElement('div');
  if (!hostFor) {
    root.className = 'sempty';
    root.textContent = 'The Features panel is not ready.';
    return root;
  }
  mountSection('features', root, hostFor(ch));
  return root;
}

/* ---- the pieces character creation draws with ---- */

/**
 * A grid of option cards (the shared markup), wired to `onPick`.
 * @param {{name: string, sub?: string, origin?: string, selected?: boolean, text?: string}[]} items
 */
export function optionGrid(items, onPick) {
  const wrap = document.createElement('div');
  wrap.innerHTML = optionGridHtml(items);
  const grid = wrap.firstElementChild;
  grid.querySelectorAll('[data-opt]').forEach(b => {
    const i = +b.dataset.opt;
    b.addEventListener('click', () => onPick(items[i], i));
  });
  return grid;
}

/**
 * Lineage -> option -> species, the same drill-down the panel uses (its model
 * is speciesLevel in the shared section). Shared by the panel and character creation.
 * @param {{lineage: string|null, option: string|null}} crumb  mutated as the user drills in
 * @param {string} selected  the species currently chosen, highlighted
 * @param {(species: object) => void} onPick  a species was chosen
 * @param {() => void} rerender  the crumb changed; draw again
 */
export function speciesDrill(crumb, selected, onPick, rerender) {
  const all = speciesList();
  const { items } = speciesLevel(all, crumb, selected);
  return optionGrid(items, it => {
    const { kind, value } = it.pick;
    if (kind === 'lineage') { crumb.lineage = value; rerender(); }
    else if (kind === 'option') { crumb.option = value; rerender(); }
    else onPick(all.find(s => s.name === value));
  });
}

/** Copy a species' identity and features onto a character (identity.js). */
export const applySpecies = sharedApplySpecies;

/** Leaving the panel closes any open picker. */
export const resetFeaturePicker = resetPicker;

/** Opens the species drill from its start. Bio's Change button reaches it
    through sheet.js (one-sheet S6). */
export const openSpeciesDrill = openDrill;
