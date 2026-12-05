/* The colour of each condition's dot on a token.

   data/conditions.json groups conditions into four kinds (Corpus, Cognition,
   Special, Major), which is too few to tell the dots on a token apart: eight
   Corpus conditions were all the same red. So each condition has its own
   colour, taken from the status colours in styles/tokens.css, and the kind
   decides only the family: warm for the body, cool for the mind.

   A canvas cannot read a CSS variable per frame, so the value is written here
   beside the token it came from; conditions-colors.test.mjs checks that each
   one still equals its token and that every condition in the data has a
   colour. A condition the data adds later and this table lacks falls back to
   the look its kind already had (conditions.js), so a new row never draws
   nothing.

   Every dot is outlined in a dark ink (a light one for the black Death dot),
   which keeps a pale fill readable on a light map and a dark one on a dark
   map. Pure: no DOM, no imports. */

/** The status colours, token name to its value in the dark theme. */
export const STATUS_TOKENS = Object.freeze({
  'danger': '#ff7a7a',
  'danger-deep': '#b41e1e',
  'warn': '#ff9060',
  'ok': '#7fd17f',
  'info': '#8fbde0',
  'arcane': '#b88ae0',
  'gold': '#daa520',
  'gold-dark': '#af8000',
  'gold-bright': '#ffd700',
  'cream': '#d9b382',
  'rust': '#a45e3b',
  'teal-text': '#7aa6a6',
  'text': '#fffaf0',
});

/** Condition name to the status token that colours its dot. Within a kind no
    two conditions share a token, so neighbours on a token differ. */
export const CONDITION_TOKEN = Object.freeze({
  // Corpus: the body
  Bleeding: 'danger-deep',
  Broken: 'rust',
  Concussion: 'warn',
  Coughing: 'ok',
  Dislocation: 'cream',
  Slowed: 'teal-text',
  Pinned: 'gold-dark',
  Prone: 'danger',
  // Cognition: the mind
  Blind: 'info',
  Charmed: 'arcane',
  Confused: 'gold',
  Deaf: 'teal-text',
  Fear: 'warn',
  // Special
  Intangible: 'teal-text',
  Invisible: 'text',
  // Major: the ones that end a turn or a character
  Stunned: 'gold-bright',
  Exhaustion: 'cream',
  Constrained: 'rust',
  Unconscious: 'arcane',
  Exposed: 'warn',
  Injured: 'danger',
  Death: null,
});

const INK = 'rgba(8,10,12,.75)';
const DEATH = { fill: '#111418', ink: 'rgba(225,215,195,.85)' };

/** The dot's look for a condition: { fill, ink }. `fallback` is what to
    return for a name this table does not know. */
export function conditionLook(name, fallback = { fill: STATUS_TOKENS.danger, ink: INK }) {
  if (!Object.hasOwn(CONDITION_TOKEN, name)) return fallback;
  const token = CONDITION_TOKEN[name];
  if (token === null) return DEATH;
  return { fill: STATUS_TOKENS[token], ink: INK };
}
