/* A monster's features, each shown once.

   A monster in data/monsterbook.json has a "main feature" in flat fields
   (feature_name, feature_type, feature_range, feature_effect, feature_duration,
   feature_damage) and, since 2026-12-11, the same feature copied into its
   `features` list as well. The flat fields stay for now. Every reader that
   lists a monster's features asks here, so the main feature is not drawn
   twice.

   The one rule: the flat fields are skipped when `features` already has an
   entry with the same name (trimmed, any case). Otherwise they come first, as
   they always have.

   Pure: no DOM, no storage. The website reaches it as window.Check20Monster
   (a module script loaded before the page's own); the Companion through
   window.Check20 (bridge.js). */

const sameName = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/** The flat main-feature fields as a feature entry, or null when the monster has none. */
export function legacyMainFeature(m) {
  if (!m || !(m.feature_name || m.feature_effect)) return null;
  return {
    name: m.feature_name, type: m.feature_type, range: m.feature_range,
    damage: m.feature_damage, duration: m.feature_duration, effect: m.feature_effect,
  };
}

/** Every feature of a monster, once: the flat main feature first unless `features` already holds it. */
export function monsterFeatureList(m) {
  const list = Array.isArray(m?.features) ? m.features : [];
  const main = legacyMainFeature(m);
  if (!main) return [...list];
  const copied = main.name && list.some(f => sameName(f?.name, main.name));
  return copied ? [...list] : [main, ...list];
}

if (typeof window !== 'undefined') window.Check20Monster = { ...(window.Check20Monster || {}), legacyMainFeature, monsterFeatureList };
