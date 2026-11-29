/* Loyalty scenes (spec S16): reading data/loyalty-scenes.json.

   Every line there has a plain `text`, which the printed d6 tables show as it
   is, and may have a `fill`, the same line with {variables} for the generator.

   Pure: no DOM, no storage. Also on `window` for the website's classic scripts. */

import { fillVars } from './fill.js';

/** One check as words: "Luck", "Strength (holding your drink)", "any Physical check". */
export function checkText(c) {
  if (typeof c === 'string') return c;
  if (c?.any !== undefined) return `any ${c.any ? c.any + ' ' : ''}check${c.note ? ' ' + c.note : ''}`;
  return c?.check ? c.check + (c.note ? ` (${c.note})` : '') : '';
}

export const checksText = list => (list || []).map(checkText).filter(Boolean).join(', ');

/** A table line for the generator: its `fill` with variables rolled, or its plain text. */
export const filledLine = (entry, lookups) => (entry?.fill ? fillVars(entry.fill, lookups) : String(entry?.text ?? ''));

const any = (list, rng) => (list?.length ? list[Math.floor(rng() * list.length)] : null);

/**
 * Roll a scene from a tier ('quick', 'involved', 'group'). A scene with a Who
 * You Meet or Consequences table rolls one line of each, filled.
 * @returns {null | {tier, scene, twist: string, meet: string, consequence: string}}
 */
export function rollScene(data, tierId, lookups = {}, rng = Math.random) {
  const tier = data?.tiers?.find(t => t.id === tierId);
  const scene = any(tier?.scenes, rng);
  if (!scene) return null;
  const meet = any(scene.meet, rng), cons = any(scene.consequences, rng);
  return {
    tier, scene,
    twist: any(scene.twists, rng) || '',
    meet: meet ? filledLine(meet, lookups) : '',
    consequence: cons ? filledLine(cons, lookups) : '',
  };
}

if (typeof window !== 'undefined') window.Check20Scenes = { rollScene, checkText, checksText, filledLine };
