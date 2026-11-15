/* Map batch mode: many images dropped at once, each its own scene.

   Pure, so the tests can check it: what each new scene is called. The
   dropping and the scenes themselves are scenes.js. */

/** A scene name from a file name: no extension, - and _ as spaces, tidied. */
export function sceneNameFromFile(fileName) {
  const base = String(fileName || '').replace(/^.*[\\/]/, '').replace(/\.[a-z0-9]{1,5}$/i, '');
  const s = base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s.slice(0, 60);
}

/**
 * Names for a batch of new scenes, one per file, none the same as a scene
 * already there or another in the batch ("Crypt", "Crypt 2"). A file with no
 * usable name is "Scene N", counted from `count` scenes already made.
 */
export function batchSceneNames(fileNames, taken = [], count = 0) {
  const used = new Set((taken || []).map(n => String(n).toLowerCase()));
  let n = count;
  return (fileNames || []).map(f => {
    n++;
    const base = sceneNameFromFile(f) || `Scene ${n}`;
    let name = base, k = 2;
    while (used.has(name.toLowerCase())) name = `${base} ${k++}`;
    used.add(name.toLowerCase());
    return name;
  });
}

/** The image files in a drop or a picker, in the order given. */
export const imageFiles = files => [...(files || [])].filter(f => String(f?.type || '').startsWith('image/'));
