/* Check20 origins and their colours.

   Ported from scripts/origin-colors.js so the VTT tags paths, talents and
   species the same way the website does. The values here are that file's
   fallback palette; the site reads them from origin-tokens.css, which this app
   does not load.

   Moved here from gaslight/scripts/origins.js in one-sheet S4 (that file now
   re-exports this one). Pure. */

export const ORIGINS = [
  'pure', 'arcane', 'tech', 'crystal', 'nature', 'vozian',
  'chrono', 'chaos', 'malform', 'death', 'elemental', 'dragon', 'divine',
  'void',
];

/** Written but not yet surfaced on the site. Content can still carry them. */
export const ORIGINS_STAGED = [];

export const ORIGINS_ALL = [...ORIGINS, ...ORIGINS_STAGED];

/** Valid tag states rather than origins a thing can have. */
const ORIGIN_SPECIAL = ['fey', 'all', 'none'];

/** Sources that map onto the closest canonical origin. */
const ORIGIN_ALIAS = {
  celestial: 'divine', basic: 'pure',
  infernal: 'dragon', undead: 'crystal',
};

const ORIGIN_COLOR = {
  pure: 'darkslategray', arcane: 'darkcyan', tech: 'darkblue',
  crystal: 'rgb(79, 0, 0)', nature: '#1b7a41', vozian: '#502379',
  chrono: '#8a5408', chaos: '#331f0e', life: '#6b2a6a',
  elemental: '#275c65', dragon: '#ff5500', divine: '#7a4000',
  malform: '#7eaa44', death: 'rgb(23, 23, 41)', void: 'black',
  fey: '#aa44aa', all: '#ffffff', none: '#999999',
};

export function originKey(source) {
  const key = String(source || '').trim().toLowerCase();
  if (ORIGINS_ALL.includes(key) || ORIGIN_SPECIAL.includes(key)) return key;
  return ORIGIN_ALIAS[key] || 'none';
}

export const originColor = source => ORIGIN_COLOR[originKey(source)] || ORIGIN_COLOR.none;

/** An origin as it is printed: Title Case, whatever case the data holds. */
export function originLabel(source) {
  const s = String(source || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '';
}

/** Nothing, Pure and no known origin are left blank on an item (the tag and the paper agree). */
const plainOrigin = source => !String(source || '').trim() || ['pure', 'none'].includes(originKey(source));

/** The same rule as originTag, as plain words for paper: "Arcane, Void"; '' for Pure or nothing. */
export function originText(source) {
  return String(source || '').split(',').map(s => s.trim()).filter(s => s && !plainOrigin(s)).map(originLabel).join(', ');
}

/**
 * The small tag on an inventory row (S5): the origin's name on its colour.
 * Pure, and nothing, draw none: Pure is the standard and a tag on every plain
 * sword is noise. The two palest origins take dark text (class `light`).
 */
export function originTag(source) {
  const parts = String(source || '').split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length > 1) return parts.map(originTag).join('');   // "Arcane, Void" is two tags
  if (plainOrigin(source)) return '';
  const key = originKey(source);
  const label = escapeText(originLabel(source));
  const light = key === 'divine' || key === 'all' ? ' light' : '';
  return `<span class="origintag${light}" style="background:${originColor(source)}" title="Origin: ${label}">${label}</span>`;
}

const escapeText = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
