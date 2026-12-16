/* Table mood: a colour scheme the Narrator sets for the whole table
   (one-sheet S13).

   A spooky forest, a flame prison, an ice castle: a few presets and a custom
   pair. It is stored on the room document as `mood` so the table and every
   Companion in the room pick it up; the Narrator's table writes it from the
   table mood, which a scene can set: each scene keeps its own mood, and
   switching to it makes it the table's (moodOnArrive); a scene with none
   leaves the table's as it is. It
   tints each app's frame and backdrop (styles/mood.css); a player's own
   character colours stay theirs on their sheet, and roll cards are never
   tinted. Text in a mood colour goes through the same readability clamp as a
   character's colours (accent.js). A player can switch it off for
   themselves, on this device (MOOD_OFF_KEY, the same switch for the table
   and the Companion, which share the site's storage).

     { key, a1, a2 }   key is a preset's, or 'custom' with its own pair

   Pure apart from the two small DOM helpers at the end (applyMoodVars, and
   moodOff/setMoodOff, which read and write localStorage when there is one). */

import { normaliseHex, accentVars } from './accent.js';

/** The presets: [key, name, a1 (frame), a2 (glow and labels)]. */
export const MOODS = Object.freeze([
  { key: 'forest', name: 'Haunted forest', a1: '#2f5a3a', a2: '#8fae6a' },
  { key: 'flame', name: 'Flame prison', a1: '#9a3a1e', a2: '#f08a3a' },
  { key: 'ice', name: 'Ice castle', a1: '#5f8fb0', a2: '#cfe8f5' },
  { key: 'crypt', name: 'Crypt', a1: '#4e4466', a2: '#a99bc4' },
  { key: 'sea', name: 'Storm at sea', a1: '#24566a', a2: '#7fb7c4' },
  { key: 'desert', name: 'Sunbaked', a1: '#9a7432', a2: '#e8c77a' },
  { key: 'blood', name: 'Blood moon', a1: '#7a1f2b', a2: '#d0606a' },
].map(m => Object.freeze(m)));

export const MOOD_KEYS = MOODS.map(m => m.key);

/** The mood as stored, or null for none. A preset takes its own colours, so an
    old or edited pair cannot drift from its name; 'custom' needs both. */
export function normaliseMood(m) {
  if (!m || typeof m !== 'object') return null;
  const preset = MOODS.find(p => p.key === m.key);
  if (preset) return { key: preset.key, a1: preset.a1, a2: preset.a2 };
  if (m.key !== 'custom') return null;
  const a1 = normaliseHex(m.a1), a2 = normaliseHex(m.a2);
  return a1 && a2 ? { key: 'custom', a1, a2 } : null;
}

/** What a mood is called. */
export const moodName = m => {
  const n = normaliseMood(m);
  return !n ? 'None' : n.key === 'custom' ? 'Custom' : MOODS.find(p => p.key === n.key).name;
};

/** The mood the table wears after switching to a scene: that scene's own if it
    has one, else the mood as it was (a scene with none leaves it alone). */
export const moodOnArrive = (sceneMood, currentMood) => normaliseMood(sceneMood) || normaliseMood(currentMood);

export const sameMood = (a, b) => JSON.stringify(normaliseMood(a)) === JSON.stringify(normaliseMood(b));

/**
 * The CSS variables a mood sets: --mood-a1 and --mood-a2 with their -dim,
 * -mid, -text-dark and -text-light (accent.js, so text is clamped for each
 * theme), and --mood-veil, the backdrop's tint at the edges. Null for none.
 */
export function moodVars(m) {
  const n = normaliseMood(m);
  if (!n) return null;
  const vars = accentVars({ a1: n.a1, a2: n.a2 }, { a1: '--mood-a1', a2: '--mood-a2' });
  const v = parseInt(n.a1.slice(1), 16);
  vars['--mood-veil'] = `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},0.28)`;
  return vars;
}

const MOOD_VAR_NAMES = ['--mood-veil', ...['--mood-a1', '--mood-a2'].flatMap(s =>
  ['', '-dim', '-mid', '-text-dark', '-text-light'].map(x => s + x))];

/* ---- the DOM ---- */

export const MOOD_OFF_KEY = 'arc-mood-off';

/** Has this viewer switched the table mood off on this device? */
export function moodOff() {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(MOOD_OFF_KEY) === '1'; }
  catch { return false; }
}

export function setMoodOff(off) {
  try { if (off) localStorage.setItem(MOOD_OFF_KEY, '1'); else localStorage.removeItem(MOOD_OFF_KEY); }
  catch { /* private mode: it holds for this visit only */ }
}

/**
 * Wear `mood` on `root` (the page's <html>), or none: the variables, the
 * class c20-mood that styles/mood.css keys on, and data-mood for the name.
 * Switched off by this viewer, it wears none. Returns what it applied.
 */
export function applyMoodVars(root, mood, off = moodOff()) {
  if (!root?.style) return null;
  const vars = off ? null : moodVars(mood);
  for (const k of MOOD_VAR_NAMES) root.style.removeProperty(k);
  if (vars) for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.classList?.toggle('c20-mood', !!vars);
  if (vars) root.setAttribute?.('data-mood', normaliseMood(mood).key);
  else root.removeAttribute?.('data-mood');
  return vars;
}
