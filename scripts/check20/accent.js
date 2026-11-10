/* A character's colour pair, in one place for both apps.

   The shape (scripts/check20/shape.js) carries `theme { a1, a2 }`: a first
   colour for chrome (borders, rules, rings) and a second for labels. Both
   apps read it; this module is the only code that decides what a pair means.

     normalisePair(theme)      the pair a character carries, or null
     accentVars(theme, names)  the CSS variables to set, as { '--name': value }
     readableOn(hex, bg, min)  a colour near `hex` that reads on `bg` at 4.5:1
     PRESETS, DEFAULTS         the choices the picker offers

   Words in an accent are the problem: a player can pick near-black or
   near-white, and the app has a dark and a light theme. So for each colour
   accentVars() also returns `-text-dark` and `-text-light`: the pick, with
   only its lightness moved (hue and saturation kept) until it reaches 4.5:1
   on the worst surface of that theme. Each app's CSS chooses between the two
   with the same [data-theme] switch tokens.css uses. Fills and borders use
   the raw pick; only text is clamped.

   Pure: no DOM, so it loads in Node for the tests and as a module or through
   window.Check20 (bridge.js). */

export const DEFAULTS = Object.freeze({ a1: '#4c6e6e', a2: '#b8860b' });

/* The worst surface text can land on, per theme: the lightest of the dark
   theme's panels and the darkest of the light theme's. tests/accent.test.mjs
   checks these against styles/tokens.css so they cannot drift. */
export const THEME_SURFACE = Object.freeze({ dark: '#323232', light: '#e9dfc6' });

export const MIN_CONTRAST = 4.5;

/* Ready-made pairs (first colour, second colour). The first is the app's own. */
export const PRESETS = Object.freeze([
  { name: 'Teal and gold', a1: '#4c6e6e', a2: '#b8860b' },
  { name: 'Ember',         a1: '#a8442a', a2: '#e0a030' },
  { name: 'Forest',        a1: '#3f7a4a', a2: '#b9a24a' },
  { name: 'Ocean',         a1: '#2f6f9f', a2: '#5fb5c8' },
  { name: 'Violet',        a1: '#6b4a9e', a2: '#c58fd6' },
  { name: 'Rose',          a1: '#a8405f', a2: '#e6a0b4' },
  { name: 'Ash',           a1: '#5c6068', a2: '#c4c8d0' },
  { name: 'Blood moon',    a1: '#8a1c2c', a2: '#e8d8b0' },
].map(p => Object.freeze(p)));

/** '#RRGGBB' lowercased, or null. Only six digits: values land in style attributes. */
export function normaliseHex(c) {
  return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c.trim()) ? c.trim().toLowerCase() : null;
}

/** The pair a character carries ({a1, a2} as #rrggbb), or null when it has none.
    A missing half takes the default; the older single `accent` is the first. */
export function normalisePair(theme) {
  const a1 = normaliseHex(theme?.a1 || theme?.accent), a2 = normaliseHex(theme?.a2);
  if (!a1 && !a2) return null;
  return { a1: a1 || DEFAULTS.a1, a2: a2 || DEFAULTS.a2 };
}

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG relative luminance of '#rrggbb'. */
export function luminance(hex) {
  const [r, g, b] = rgb(hex).map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two '#rrggbb' colours, 1 to 21. */
export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** '#rrggbb' to { h: 0-359, s: 0-100, l: 0-100 }. */
export function hexToHsl(hex) {
  const [r, g, b] = rgb(hex).map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  return { h: h % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
}

/** h 0-359, s and l 0-100, to '#rrggbb'. */
export function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const to = v => Math.max(0, Math.min(255, Math.round((v + m) * 255))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** `hex` with only its lightness moved, as little as it takes, until it
    reaches `min`:1 on `bg`. A dark surface lifts the colour, a light one
    sinks it; a colour that already reads is returned unchanged. */
export function readableOn(hex, bg, min = MIN_CONTRAST) {
  const c = normaliseHex(hex);
  const back = normaliseHex(bg);
  if (!c || !back) return c;
  if (contrast(c, back) >= min) return c;
  const { h, s, l } = hexToHsl(c);
  const up = luminance(back) < 0.18;         // light text on a dark surface
  for (let k = 1; k <= 100; k++) {
    const nl = up ? l + k : l - k;
    if (nl < 0 || nl > 100) break;
    const out = hslToHex(h, s, nl);
    if (contrast(out, back) >= min) return out;
  }
  return up ? '#ffffff' : '#000000';
}

/** The variables a pair sets, as { '--name': value }. `names` maps the two
    colours to the variable stem each app uses (the Companion's `--accent` and
    `--accent2`, the table's `--char-a1` and `--char-a2`). Per colour:
    stem, stem-dim, stem-mid (fills at 18% and 38%), stem-text-dark and
    stem-text-light (words, clamped for each theme). Null for no pair. */
export function accentVars(theme, names = { a1: '--accent', a2: '--accent2' }) {
  const pair = normalisePair(theme);
  if (!pair) return null;
  const out = {};
  for (const key of ['a1', 'a2']) {
    const stem = names[key], hex = pair[key];
    const [r, g, b] = rgb(hex);
    out[stem] = hex;
    out[`${stem}-dim`] = `rgba(${r},${g},${b},0.18)`;
    out[`${stem}-mid`] = `rgba(${r},${g},${b},0.38)`;
    out[`${stem}-text-dark`] = readableOn(hex, THEME_SURFACE.dark);
    out[`${stem}-text-light`] = readableOn(hex, THEME_SURFACE.light);
  }
  return out;
}

/** Set (or, with a null theme, clear) a pair's variables on `el`. */
export function applyAccentVars(el, theme, names = { a1: '--accent', a2: '--accent2' }) {
  if (!el) return null;
  const vars = accentVars(theme, names);
  const stems = [names.a1, names.a2];
  for (const stem of stems) {
    for (const suffix of ['', '-dim', '-mid', '-text-dark', '-text-light']) {
      if (!vars) el.style.removeProperty(stem + suffix);
    }
  }
  if (vars) for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  return vars;
}
