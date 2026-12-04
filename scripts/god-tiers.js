/* ─── god-tiers.js ───────────────────────────────────────────────────────────
   The god tier bands. A god's tier is worked out from its `rank` in gods.json;
   there is no tier field. Loaded by the site (gods.html, narrator) and by the
   Forge (served at /shared/god-tiers.js). Change a band here and every page
   follows. Ranks between bands (51-99, 201-299) are gaps: godTier() returns
   null for them and the Forge flags them in Alerts.
   ─────────────────────────────────────────────────────────────────────────── */
const GOD_TIERS = [
    { id: 'celestial', name: 'Celestial Beings', min: 0, max: 0,
      blurb: 'Galaxies and planets in the night sky. They cannot take a form on this world; they make up the universe. Their interest in our world is only with the gods, and they cannot perceive any single creature. Or so they say.' },
    { id: 'gods', name: 'Gods', min: 1, max: 50,
      blurb: 'Creatures of true power, able to change the world on a whim or on their death. Their words of power never shift and are ever powerful.' },
    { id: 'ascendants', name: 'Ascendants', min: 100, max: 200,
      blurb: 'Powerful creatures that fought their way to the top. Some were born something like a mortal, but now they are in the fight for divine dominance. They are immortal, and many are unkillable unless their words are stripped from them.' },
    { id: 'important', name: 'Important Creatures', min: 300, max: 500,
      blurb: 'Creatures of note, strong in their own right but killable by mortal means. Rarely by one mortal, but a group or union could take them out.' },
    { id: 'deceased', name: 'Deceased', min: 999, max: 999,
      blurb: 'Gods who have died.' },
];

function godTier(rank) {
    const r = typeof rank === 'number' ? rank : (rank === '' || rank == null || isNaN(+rank)) ? null : +rank;
    if (r == null) return null;
    return GOD_TIERS.find(t => r >= t.min && r <= t.max) || null;
}

if (typeof window !== 'undefined') Object.assign(window, { GOD_TIERS, godTier });
if (typeof module !== 'undefined') module.exports = { GOD_TIERS, godTier };
