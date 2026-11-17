/* Web copies of the site's pictures (spec S12).

   tools/shrink-images.py writes a small WebP of every picture in
   assets/species/ to assets/web/species/, same name, .webp. Pages that show a
   species picture pass its path through webImage() so visitors download the
   small copy; the original stays where it is (art is never moved out).
   Only assets/species/ is mapped, because only that folder is guaranteed a
   copy of every file (a test checks it). The VTT and Companion sheets use the
   same folder through scripts/check20/speciesart.js (speciesWebArt). */
function webImage(src) {
  const m = /^((?:\.\.\/)*)assets\/species\/([^?#]+?)(?:\.(?:jpe?g|png|gif|webp))?$/i.exec(String(src || ''));
  return m ? `${m[1]}assets/web/species/${m[2]}.webp` : src;
}
