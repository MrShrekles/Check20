/* The features a character's class and species give, as cards.

   Both apps list these; this is the one place that decides what is in the
   list, so a feature edited on the phone (key `class:<class>:<feature>`) is
   the same card at the table. Pure: the caller hands over the data it has
   loaded (classes.json features, a species entry) and draws the cards itself.

   A card is { key, name, effect, action, check, tag }, the fields the shared
   feature row reads. Order is the order the phone has always used: species
   feature, species sub-feature, then the class's own features. */

import { speciesFeatureKey, speciesSubKey, classFeatureKey } from './shape.js';

const text = d => Array.isArray(d) ? d.join(' ') : (d || '');

/** Class features from classes.json: `features` is that class's list, or null while loading. */
export function classFeatureList(classKey, features) {
  if (!classKey || !Array.isArray(features)) return [];
  return features.filter(f => f && f.name).map(f => ({
    key: classFeatureKey(classKey, f.name),
    name: f.name, effect: text(f.description), action: '', check: '', tag: 'Class',
  }));
}

/** Species feature and sub-feature from a species entry (species.json shape). */
export function speciesFeatureList(sp) {
  if (!sp) return [];
  const out = [];
  if (sp.feature_name) out.push({
    key: speciesFeatureKey(sp.name), name: sp.feature_name, effect: sp.feature_effect || '',
    action: sp.fetAction || '', check: sp.fetCheck || '', tag: 'Species',
  });
  if (sp['sub-fet-name']) out.push({
    key: speciesSubKey(sp.name), name: sp['sub-fet-name'], effect: sp['sub-fet-effect'] || '',
    action: '', check: '', tag: 'Species',
  });
  return out;
}

/* Species prose, the read-only lore both sheets show under Bio: the parts of
   species.json's `description` that are filled in, in the book's order.
   Returns [] when the species has none. */
const LORE_PARTS = [['physical', 'Physical'], ['environment', 'Environment'], ['culture', 'Culture'], ['lore', 'Lore']];
export function speciesLoreParts(sp) {
  const d = sp?.description;
  if (!d || typeof d !== 'object') return [];
  return LORE_PARTS
    .map(([key, label]) => ({ key, label, text: String(d[key] ?? '').trim() }))
    .filter(p => p.text);
}
