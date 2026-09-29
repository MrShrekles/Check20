/* Folder paths. No DOM, so the tests can reach every rule in here.

   A folder is one string on the thing being filed, with `/` between the
   levels: "Act One/The Inn" is The Inn inside Act One. That is the same trick
   a file path uses and it is here for the same reasons — there is no tree to
   keep in step, no orphan when the last entry leaves a level, and a table
   saved before nesting existed is already a valid one-level path.

   The cost of a string is that a person can type anything into it, and this
   module is where that stops being a problem. It went wrong exactly once and
   the failure is worth remembering:

   **Typing `/` made a level whose name was the empty string.** Collapsing that
   row put `''` into the set of shut folders, and "is this folder inside a shut
   one" was asking `name.startsWith('' + '/')` — which is false — but also
   `name === ''`, and every top-level folder's PARENT is `''`. So one blank row,
   collapsed, hid every folder on the board and everything in them. Nothing was
   deleted; a refresh brought it all back. It looked exactly like deletion,
   which is worse than being deleted loudly.

   Two rules prevent the whole class:

     1. A path is cleaned on the way in. Empty segments cannot exist, so a
        blank level cannot exist.
     2. `isUnder` says an empty parent contains nothing. "Top level" is not a
        folder, so it can never be shut. */

export const SEP = '/';
export const UNFILED = 'Unfiled';

/* Deep enough for Act / Chapter / Scene / a spare, and shallow enough that a
   row is still readable at the sidebar's width. */
export const MAX_DEPTH = 4;

/**
 * A path, as it is allowed to be stored.
 *
 * Trims each level, drops the empty ones, and caps the depth. So `/` is
 * nothing, `Act One//Inn` is `Act One/Inn`, and ` / Lore / ` is `Lore`.
 * Returns '' for anything that amounts to no folder at all; the caller turns
 * that into UNFILED if it wants a name.
 */
export function cleanPath(raw) {
  return String(raw ?? '')
    .split(SEP)
    .map(s => s.trim())
    .filter(Boolean)
    .slice(0, MAX_DEPTH)
    .join(SEP);
}

/** Where a thing is filed, always a name. */
export const folderOf = it => cleanPath(it?.folder) || UNFILED;

/** How deep, for the indent. Unfiled is not nested in anything. */
export const depthOf = name => (name === UNFILED ? 0 : cleanPath(name).split(SEP).length - 1);

/** The last level: what a row shows, since the ones above it are above it. */
export const leafOf = name => (name === UNFILED ? name : cleanPath(name).split(SEP).pop() || name);

/** The parent path, or '' at the top level. */
export const parentOf = name => (name === UNFILED ? '' : cleanPath(name).split(SEP).slice(0, -1).join(SEP));

/**
 * Every level of a path, outermost first.
 * "Act One/The Inn" needs an "Act One" row even if nothing is filed directly
 * in it, or The Inn appears at the top with a slash in its name.
 */
export function prefixesOf(name) {
  if (name === UNFILED) return [UNFILED];
  const parts = cleanPath(name).split(SEP).filter(Boolean);
  return parts.map((_, i) => parts.slice(0, i + 1).join(SEP));
}

/**
 * Is `name` this folder or inside it?
 *
 * **An empty parent contains nothing.** The top level is not a folder, so it
 * cannot be collapsed, cannot be renamed and cannot swallow the board. This
 * one line is the fix for the bug in the note above.
 */
export function isUnder(name, parent) {
  if (!parent || parent === UNFILED || !name) return false;
  return name === parent || name.startsWith(parent + SEP);
}

/**
 * A path with one of its levels renamed.
 *
 * Renaming "Act One" to "Act Two" has to carry "Act One/The Inn" with it, or
 * the inn is orphaned into a top-level folder with a slash in its name.
 * Returns the path unchanged when the rename does not touch it.
 */
export function renamedPath(path, from, to) {
  const p = cleanPath(path);
  const f = cleanPath(from);
  if (!p || !f || !isUnder(p, f)) return p;

  /* A rename names a level; it does not move one. Typing a slash into the
     field would otherwise silently re-file the folder somewhere else, so only
     the first level of what was typed is taken — "a/b/c" names it "a". Moving
     a folder is dragging it onto another, which is a gesture you can see. */
  const leaf = cleanPath(to).split(SEP)[0] || '';
  if (!leaf) return p;

  const parent = parentOf(f);
  const next = parent ? parent + SEP + leaf : leaf;
  return cleanPath(next + p.slice(f.length));
}

/**
 * Every folder to show for a set of things, in the order they first appear,
 * with Unfiled last.
 *
 * First appearance rather than alphabetical, so "Prologue, Chapter 1,
 * Chapter 2" stays in that order — which is the order somebody chose and
 * alphabetical gets badly wrong.
 */
export function folderNamesFor(list) {
  const out = [];
  let unfiled = false;
  for (const it of list) {
    const f = folderOf(it);
    if (f === UNFILED) { unfiled = true; continue; }
    for (const p of prefixesOf(f)) if (!out.includes(p)) out.push(p);
  }
  return unfiled ? [...out, UNFILED] : out;
}

/** Filed exactly here, not in a folder inside this one. */
export const filedIn = (list, name) => list.filter(it => folderOf(it) === name);

/** Everything at or under this folder, which is what a row's count means. */
export const filedUnder = (list, name) => (name === UNFILED
  ? filedIn(list, name)
  : list.filter(it => isUnder(folderOf(it), name)));
