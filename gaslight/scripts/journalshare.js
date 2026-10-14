/* Who may read a journal entry. No DOM, so the tests check it.

   Every entry is the narrator's until they say otherwise. `visibility` is
   'narrator' or 'party', and anything else — including no field at all, which
   is every entry written before this existed — reads as 'narrator'. That
   default is the point: a table saved last month must not start handing its
   secrets out because a field it never had is missing.

   A player, and the narrator's Player view, are shown the party's entries and
   nothing else. Player view counts because a preview that shows more than a
   player sees is not previewing anything. */

export const JOURNAL_NARRATOR = 'narrator';
export const JOURNAL_PARTY = 'party';

/** 'party' only when it says so; everything else is the narrator's. */
export const visibilityOf = j => (j?.visibility === JOURNAL_PARTY ? JOURNAL_PARTY : JOURNAL_NARRATOR);

export const sharedWithParty = j => visibilityOf(j) === JOURNAL_PARTY;

/** The entries a screen may list. `asPlayer` is player mode or Player view. */
export const entriesFor = (entries, asPlayer) =>
  asPlayer ? (entries || []).filter(sharedWithParty) : (entries || []);

/** Flip one entry between the two, and say which it is now. */
export function toggleVisibility(j) {
  j.visibility = sharedWithParty(j) ? JOURNAL_NARRATOR : JOURNAL_PARTY;
  return j.visibility;
}
