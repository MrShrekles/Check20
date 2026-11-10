/* Finding things in the class and species data (one-sheet S4).

   Pulled out of gaslight/scripts/features.js, which read the table's data
   cache directly. Here the data is always passed in, never fetched, so both
   apps can call the same lookups with whatever they have loaded:

     classNew   class-new.json's `classes`: { tank: [entry, ...], ... }
                (each class's list may be an array or a keyed object)
     classes    classes.json's `classes`: [{ name: 'Tank', features }, ...]
     species    species.json's `species`: an array, or a keyed object

   features.js keeps its old exports as thin wrappers that pass `get(...)`.
   The Companion calls these through window.Check20 (scripts/check20/bridge.js).

   An entry is a path when `path.steps` has steps and a talent when
   `talent.steps` has; `draft` entries are unwritten scaffolds.

   Pure: no DOM, no storage, no network. */

/** Every entry of one class, drafts included. [] when the data is missing. */
export const allEntriesIn = (classNew, key) => Object.values(classNew?.[key] || {});

/** The written entries of one class: drafts left out. */
export const classEntriesIn = (classNew, key) => allEntriesIn(classNew, key).filter(e => !e.draft);

export const pathsIn = (classNew, key) => classEntriesIn(classNew, key).filter(e => e.path?.steps?.length);
export const talentsIn = (classNew, key) => classEntriesIn(classNew, key).filter(e => e.talent?.steps?.length);

/** A written entry of one class by name, or null. */
export const findEntryIn = (classNew, key, name) =>
  classEntriesIn(classNew, key).find(e => e.name === name) || null;

/** The character's chosen path entry, or null. `ch` needs classKey and pathName. */
export const pathEntryIn = (classNew, ch) =>
  (ch?.classKey && ch.pathName) ? findEntryIn(classNew, ch.classKey, ch.pathName) : null;

/** The character's chosen talent entry, or null. */
export const talentEntryIn = (classNew, ch) =>
  (ch?.classKey && ch.talentName) ? findEntryIn(classNew, ch.classKey, ch.talentName) : null;

/**
 * An entry's steps by name alone, across every class, drafts included (a save
 * may arrive before its class is known). `kind` is 'path' or 'talent'. Null
 * when the data is missing, the name is empty, or no entry has that name,
 * which scripts/check20/shape.js reads as "convert approximately, fix later".
 */
export function stepsOfIn(classNew, name, kind) {
  if (!classNew || !name) return null;
  for (const list of Object.values(classNew)) {
    for (const e of Object.values(list || {})) if (e?.name === name) return e?.[kind]?.steps || null;
  }
  return null;
}

/** A class's own features from classes.json, by lower-case key, or null. */
export const classFeaturesIn = (classes, key) =>
  (classes || []).find(c => String(c.name).toLowerCase() === key)?.features || null;

/** species.json's list as a plain array, whether it arrived as one or keyed. */
export const speciesListIn = species => Object.values(species || {});

/** The character's species entry by name, or null. */
export const speciesEntryIn = (species, ch) =>
  ch?.species ? speciesListIn(species).find(s => s.name === ch.species) || null : null;
