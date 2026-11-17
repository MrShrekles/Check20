/* Species art: which picture in assets/species/ belongs to a species.

   The art is named by hand, so the names are mixed: lower case slugs
   (devourer.jpg), capitalised (Shadowraith.jpg), accents kept (Rotjäger.jpg)
   or dropped (Inviere.jpg for Înviere), a space (Silent Guardians.jpg). The
   website's codex guesses assets/species/<slug>.jpg, which misses the
   capitalised and accented ones on a case-sensitive host. Here a species name
   and every file name are reduced to one key (accents dropped, lower case, a
   bracketed part and apostrophes dropped, anything else between letters a
   hyphen), and the file whose key matches is used with its exact spelling. A
   species with no listed file gets <key>.jpg, so a picture added later under
   that name shows without a code change; the card hides a picture that fails
   to load.

   SPECIES_ART is the image files in assets/species/, spelled as git has them
   (that is what a case-sensitive host serves). Add a name here when a new
   picture's name differs from its species' key.
   The path is made from this file's own URL, so it works from any page depth
   (gaslight/table.html, companion/*.html). Pictures load on demand; the
   Companion does not precache them.
   Notes: gaslight/docs/notes/fix-creation.md. */

export const SPECIES_ART = [
  'abyssal.jpg', 'Acid.jpg', 'air.jpg', 'alpha.jpg', 'Aquarion.jpg', 'arcane.jpg', 'ashen.jpg',
  'ashling.jpg', 'astraleon.jpg', 'avian.jpg', 'Avutie.jpg', 'black.jpg', 'breaker.jpg',
  'caprakin.jpg', 'centaur.jpg', 'Cervidae.jpg', 'chippoterian.jpg', 'Clothari.jpg',
  'cloudburst.jpg', 'coinerr.jpg', 'Colekin.jpg', 'corvus.jpg', 'Coyote.jpg', 'crane.jpg',
  'crokagator.jpg', 'crystal.jpg', 'daemontek.jpg', 'desert.jpg', 'Desolate.jpg', 'devourer.jpg',
  'dryad.jpg', 'duskwither.jpg', 'echo.jpg', 'Empyreans.jpg', 'Equinor.jpg', 'falken.jpg',
  'fire.jpg', 'forest.jpg', 'foxxin.jpg', 'frost.jpg', 'gorilla.jpg', 'green.jpg', 'grey.jpg',
  'Greyling.jpg', 'greystone.jpg', 'grim.jpg', 'haunted.jpg', 'hawk.jpg', 'hearthless.jpg',
  'hellhorn.jpg', 'hill.jpg', 'hippokin.jpg', 'icereaver.jpg', 'Infernalstone.jpg', 'Inviere.jpg',
  'jinra.jpg', 'jungle.jpg', 'kleinkind.jpg', 'lightning.jpg', 'maldios.jpg', 'minotaur.jpg',
  'mistfire.jpg', 'mono-grito.jpg', 'Moraltus.jpg', 'mosaic.jpg', 'mountain-orc.jpg',
  'mountain.jpg', 'muskila.jpg', 'nightvein.jpg', 'noble.jpg', 'oceanic.jpg', 'oraggian.jpg',
  'owl.jpg', 'paka-short-hair.jpg', 'palestone.jpg', 'papio.jpg', 'passerine.jpg', 'penguin.jpg',
  'Phoenix.jpg', 'predatory.jpg', 'primarch.jpg', 'purple.jpg', 'pyre.jpg', 'radiance.jpg',
  'raskalz.jpg', 'reaver.jpg', 'red.jpg', 'Rotjäger.jpg', 'rua.jpg', 'rustfiend.jpg', 'Sash.png',
  'satyr.jpg', 'Scarabkin.jpg', 'scorpikin.jpg', 'shackleborn.jpg', 'shadow.jpg',
  'Shadowraith.jpg', 'shadowspill.jpg', 'shard.jpg', 'Shujaa-Ash-Mane.jpg', 'shujaa-sun-mane.jpg',
  'Silent Guardians.jpg', 'smoke.jpg', 'soulshade.jpg', 'sov.jpg', 'Sovereign.jpg',
  'spiderkin.jpg', 'stone.jpg', 'Svarthel.jpg', 'teal.jpg', 'Thornspike.jpg', 'tikkin.jpg',
  'tinker.jpg', 'toxic.jpg', 'Tristete.jpg', 'Tărie.jpg', 'undine.jpg', 'ursakin.jpg',
  'Velorin.jpg', 'venom.jpg', 'Viridian.jpg', 'visala.jpg', 'vozian.jpg', 'vozurion.jpg',
  'warshade.jpg', 'water.jpg', 'yellow.jpg', 'zephyr.jpg',
];

/** One key for a species name or a file name: "Tristeţe" and "Tristete" meet. */
export function artKey(s) {
  return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const stem = f => String(f).replace(/\.[a-z0-9]+$/i, '');
const BY_KEY = new Map(SPECIES_ART.map(f => [artKey(stem(f)), f]));

/** Where the pictures are, from this module's own place in the site. */
export const ART_DIR = new URL('../../assets/species/', import.meta.url).href;

/** True when a listed picture matches the species. */
export const hasSpeciesArt = name => BY_KEY.has(artKey(name));

/** The file name for a species: the listed one, else "<key>.jpg"; '' for no name. */
export function speciesArtFile(name) {
  const key = artKey(name);
  if (!key) return '';
  return BY_KEY.get(key) || `${key}.jpg`;
}

/** Where the web copies are (spec S12, tools/shrink-images.py): every listed
    picture has a small WebP of the same name there. */
export const WEB_DIR = new URL('../../assets/web/species/', import.meta.url).href;

/** The small web copy for a species when its picture is listed; otherwise the
    original's URL, as speciesArt gives it ('' for no name). */
export function speciesWebArt(name, base = WEB_DIR) {
  const listed = BY_KEY.get(artKey(name));
  return listed ? base + encodeURIComponent(stem(listed) + '.webp') : speciesArt(name);
}

/** The picture's URL for a species ('' for no name). `base` ends in a slash. */
export function speciesArt(name, base = ART_DIR) {
  const file = speciesArtFile(name);
  return file ? base + encodeURIComponent(file) : '';
}
