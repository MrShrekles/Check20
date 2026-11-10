/* Reading Mana and the spellcasting check out of class text (D13).

   Nothing in class-new.json or classes.json says "this class has 6 Mana" as a
   number. It says it in prose — "Spirit is your Spellcasting check. You have 6
   Mana." — so the companion has always read it out with regexes, and Gaslight
   asked the narrator to type it in instead. D13 settled it: reading it is the
   default, shown with where it came from, and the typed number stays as the
   override. These are the companion's regexes, moved here and tightened.

   Tightened, because the companion's caught more than it meant to. Its
   catch-all "+N Mana" also matched "restore +3 Mana" (every Merchant's token),
   "give one ally +2 Mana", "regain +1 Mana" and "+1 Mana per round to allies",
   each of which it added to the maximum. So the text is read a sentence at a
   time, and a sentence about getting Mana back, handing it out, or only
   having it while something is true, is skipped. What is left is the pool
   itself. Conditional pools ("While in a natural environment, you gain +2
   maximum Mana") are skipped on purpose: they are the narrator's to apply,
   and the override is there for it.

   The data is passed in rather than loaded here, so this file has no idea
   where it came from and the tests can hand it the real thing. */

import { checkKey, checkLabel } from './rules.js';

/* "Mana", and the older "spell points" wording, which no class uses any more
   but older homebrew still might. */
const MANA = String.raw`(?:mana|spell\s*points?)`;

/* A sentence with any of these is about Mana moving, not about how much you
   hold. */
const NOT_A_POOL = /\b(?:regain|regains|restore|restores|recover|recovers|give|gives|steal|steals|spend|spends|per round|when|whenever|while|if)\b/i;

/* The pool, in the forms the data uses. First match per sentence wins, so
   "You have an additional +3 Mana" is counted once, not by two patterns. */
const POOL = [
  new RegExp(String.raw`\byou have (?:an additional )?\+?(\d+) (?:maximum |max )?${MANA}`, 'i'),
  new RegExp(String.raw`\b(?:gain|get|have) (?:an additional )?\+?(\d+) (?:maximum |max )?${MANA}`, 'i'),
  new RegExp(String.raw`\+(\d+) (?:maximum |max )?${MANA}`, 'i'),
];

const EQUAL_TO = new RegExp(String.raw`${MANA} equal to your (\w+)`, 'i');

/* "Intellect is your Spellcasting check." The narrower "your spellcasting
   check for these spells is Intellect" (Aberrant, Ironclad) is a second pool
   for one origin of magic, not the character's casting check, so it is not
   matched. */
const CASTS_ON = /\b(agility|crafting|stealth|strength|survival|influence|intellect|luck|observation|spirit) is your spellcasting check\b/i;

const textOf = d => Array.isArray(d) ? d.join(' ') : String(d ?? '');
/* No lookbehind here: an older phone's Safari cannot parse one, and one regex
   it cannot parse fails the whole module. */
const sentences = t => t.replace(/([.!?])\s+/g, '$1\n').split('\n').map(s => s.trim()).filter(Boolean);

/**
 * The text a character's Mana and casting check can come from, in the order
 * it is read: the path, then the talent, then the class's own features. Each
 * piece says where it came from, for the sheet to show.
 *
 * Opening steps (step 0) count as soon as the path or talent is chosen; later
 * steps count only when held — a Careward is an Intellect spellcaster from
 * its first bought step, not before.
 *
 * @param {object} o
 * @param {string} [o.className]      for naming class features
 * @param {object[]} [o.classFeatures] classes.json's features for the class
 * @param {object} [o.path]           the class-new.json path entry
 * @param {object} [o.talent]         the class-new.json talent entry
 * @param {(entryName: string, index: number) => boolean} [o.held]
 *        is the step at this index of this entry held? (table indexing)
 * @returns {{ text: string, from: string }[]}
 */
export function spellcastingSources({ className = '', classFeatures = [], path = null, talent = null, held = () => false } = {}) {
  const out = [];
  for (const [entry, kind] of [[path, 'path'], [talent, 'talent']]) {
    if (!entry?.name) continue;
    (entry[kind]?.steps || []).forEach((s, i) => {
      if (Number(s?.step) !== 0 && !held(entry.name, i)) return;
      const text = textOf(s?.description);
      if (text) out.push({ text, from: `${entry.name}, step ${Number(s.step) || 0}` });
    });
  }
  const cls = className ? className[0].toUpperCase() + className.slice(1) : 'Class';
  for (const f of classFeatures || []) {
    const text = textOf(f?.description);
    if (text) out.push({ text, from: `${cls}: ${f.name || 'feature'}` });
  }
  return out;
}

/**
 * Mana read out of the sources.
 * @returns {{ pool: number, parts: {amount: number, from: string}[],
 *             statBased: { from: string, check: string|null } | null }}
 *   `statBased` is "Mana equal to your …": `check` is the named check, or null
 *   for "your spellcasting check", which the caller resolves.
 */
export function detectMana(sources) {
  const parts = [];
  let statBased = null;
  for (const src of sources || []) {
    for (const s of sentences(src.text)) {
      if (NOT_A_POOL.test(s)) continue;
      const eq = s.match(EQUAL_TO);
      if (eq) {
        if (!statBased) statBased = { from: src.from, check: checkKey(eq[1]) };
        continue;
      }
      for (const re of POOL) {
        const m = s.match(re);
        if (m) { parts.push({ amount: parseInt(m[1], 10), from: src.from }); break; }
      }
    }
  }
  return { pool: parts.reduce((n, p) => n + p.amount, 0), parts, statBased };
}

/**
 * The spellcasting check read out of the sources: the first one that names
 * it. Null when nothing does, which means Spirit — the glossary's "usually
 * Spirit" — and each app says so.
 * @returns {{ key: string, label: string, from: string } | null}
 */
export function detectCastingCheck(sources) {
  for (const src of sources || []) {
    const m = src.text.match(CASTS_ON);
    if (m) {
      const key = checkKey(m[1]);
      if (key) return { key, label: checkLabel(key), from: src.from };
    }
  }
  return null;
}

/** Both at once, from the same sources, which is how both apps want them. */
export function detectSpellcasting(sources) {
  return { mana: detectMana(sources), cast: detectCastingCheck(sources) };
}

/* ---- armor without its penalties (S6b A7) ----
   The Tank's Heavy ("suffer no penalties from wearing armor") and the
   Warlord's Armor step say it the same way. Read from the same sources as
   Mana, so a step counts once it is held. */
const NO_ARMOR_PENALTY = /\bno penalt(?:y|ies) (?:from|for) (?:wearing )?armou?r\b/i;

/** The first source that frees this character from armor's penalties, or null.
    @returns {{ from: string } | null} */
export function detectNoArmorPenalty(sources) {
  for (const src of sources || []) if (NO_ARMOR_PENALTY.test(src?.text || '')) return { from: src.from };
  return null;
}
