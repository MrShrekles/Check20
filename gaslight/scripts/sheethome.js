/* Which element a character's sheet window is in (S14 phase 2).

   Things the sheet opens (the roll tray, a hover tip, a toast) belong in the
   window the sheet is in. When the sheet is popped out that is another
   browser window's document, so they need to find it. sheet.js registers each
   window here; the tray reads it. Kept apart from sheet.js so the modules
   that need it do not import the sheet. */

const homes = new Map();

/** sheet.js: `where()` returns the sheet window's element for this character. */
export const setHome = (id, where) => { homes.set(id, where); };

export const dropHome = id => { homes.delete(id); };

/** The element a character's sheet is drawn in, or null when there is none. */
export const homeOf = id => homes.get(id)?.() || null;

/** The document that element is in: the table's, or a popped-out sheet's. */
export const docOf = el => el?.ownerDocument || (typeof document === 'undefined' ? null : document);
