/* Filling the {variables} in a generator line: "{person} owes you at {location}".

   One function for the question generators and the loyalty scene tables (spec
   S16). The website's generators are classic scripts, so it is also hung on
   `window`; load this file as a module before them.

   Pure: no DOM, no storage. */

const any = (list, rng) => (Array.isArray(list) && list.length ? list[Math.floor(rng() * list.length)] : '???');

/** The variables data/worldbuilding.json can fill, and the list each draws on. */
export const WORLD_VARS = {
  person: 'people', location: 'locations', object: 'objects',
  conflict: 'conflicts', motivation: 'motivations', faction: 'affinities',
};

/** `{ name: () => text }` for every world variable, from worldbuilding.json. */
export function worldLookups(wb, rng = Math.random) {
  return Object.fromEntries(Object.entries(WORLD_VARS).map(([k, list]) => [k, () => any(wb?.[list], rng)]));
}

/** Replace each {name} that has a lookup, rolled anew every time. Others stay as written. */
export function fillVars(template, lookups = {}) {
  return String(template ?? '').replace(/\{(\w+)\}/g,
    (whole, k) => (Object.hasOwn(lookups, k) ? String(lookups[k]()) : whole));
}

if (typeof window !== 'undefined') window.Check20Fill = { fillVars, worldLookups };
