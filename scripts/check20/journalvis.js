/* Who may read a journal entry, written once for the VTT and the Companion.

   An entry has one `visibility`:

     'narrator'        the Narrator alone (the default, and every old entry)
     'party'           everyone at the table
     'player:{uid}'    the Narrator and that one player

   Anything else, including no field at all, reads as 'narrator'. That default
   is the point: a table saved last month must not start handing its secrets
   out because a field it never had is missing, or because a word is misspelt.

   Two fields beside it are memory for the controls, not rules:
     shareTo     the last audience it was shared with, so the eye toggle puts
                 it back where it was rather than always on the party
     shareName   the player's name when shareTo is a player, so the control
                 can still say who it is when they are not in the room

   A viewer is { narrator: bool, uid: string }. The Narrator's own Player view
   is { narrator: false, uid: '' }: it sees the party's entries only, because a
   preview that shows more than a player sees is not previewing anything.

   No DOM and no Firebase, so the tests check it and the Companion can read it
   through window.Check20 (batch 7). */

export const JOURNAL_NARRATOR = 'narrator';
export const JOURNAL_PARTY = 'party';
export const PLAYER_PREFIX = 'player:';

/* A Firebase uid is 1 to 128 characters with no slash. Anything outside that
   is not somebody, so it shares with nobody. */
const UID_RE = /^[^/\s]{1,128}$/;
export const isUid = u => typeof u === 'string' && UID_RE.test(u);

/** The visibility string for one player. '' when the uid is not a uid. */
export const forPlayer = uid => (isUid(uid) ? PLAYER_PREFIX + uid : '');

/** The player a visibility names, or ''. */
export function playerOf(vis) {
  if (typeof vis !== 'string' || !vis.startsWith(PLAYER_PREFIX)) return '';
  const uid = vis.slice(PLAYER_PREFIX.length);
  return isUid(uid) ? uid : '';
}

/** Any value, as one of the three. Unknown is the Narrator's. */
export function cleanVisibility(vis) {
  if (vis === JOURNAL_PARTY) return JOURNAL_PARTY;
  const uid = playerOf(vis);
  return uid ? PLAYER_PREFIX + uid : JOURNAL_NARRATOR;
}

/** An entry's visibility, cleaned. */
export const visibilityOf = j => cleanVisibility(j?.visibility);

export const sharedWithParty = j => visibilityOf(j) === JOURNAL_PARTY;

/** Shared with anybody at all: the party or one player. */
export const isShared = j => visibilityOf(j) !== JOURNAL_NARRATOR;

/** May this viewer read this entry? */
export function canSee(j, viewer = {}) {
  if (viewer?.narrator) return true;
  const vis = visibilityOf(j);
  if (vis === JOURNAL_PARTY) return true;
  const uid = playerOf(vis);
  return !!uid && uid === viewer?.uid;
}

/**
 * The entries a screen may list.
 *
 * `viewer` is { narrator, uid }. A plain boolean is still taken, as it was
 * before batch 6: true is a player nobody can name (Player view), false is
 * the Narrator. The Narrator's list is the journal itself, so edits land on it.
 */
export function entriesFor(entries, viewer) {
  const v = typeof viewer === 'boolean' ? { narrator: !viewer, uid: '' } : (viewer || {});
  if (v.narrator) return entries || [];
  return (entries || []).filter(j => canSee(j, v));
}

/**
 * Bring an entry saved by any earlier build to today's shape. Safe to run on
 * every load and every paint: on an entry already migrated it changes nothing.
 *
 * Before batch 6 the only field was `visibility`, 'narrator' or 'party' or
 * missing. Missing is written out as 'narrator' so a saved file says what it
 * means. A `shareTo` that is not an audience is dropped.
 */
export function migrateEntry(j) {
  if (!j || typeof j !== 'object') return j;
  const vis = visibilityOf(j);
  if (j.visibility !== vis) j.visibility = vis;
  if ('shareTo' in j) {
    const to = cleanVisibility(j.shareTo);
    if (to === JOURNAL_NARRATOR) delete j.shareTo; else j.shareTo = to;
  }
  if (!playerOf(j.shareTo) && !playerOf(j.visibility)) delete j.shareName;
  else if ('shareName' in j) j.shareName = String(j.shareName || '');
  return j;
}

export const migrateJournal = list => {
  (list || []).forEach(migrateEntry);
  return list;
};

/**
 * The Share control: set who may read it. A player needs their name, for the
 * control and the chat line. Returns the new visibility.
 */
export function setShare(j, vis, name = '') {
  const v = cleanVisibility(vis);
  j.visibility = v;
  if (v !== JOURNAL_NARRATOR) {
    j.shareTo = v;
    if (playerOf(v)) j.shareName = String(name || j.shareName || '');
    else delete j.shareName;
  }
  return v;
}

/** The toggle: hide it (the Narrator's again) or show it to whoever it was shared with last. */
export function toggleShown(j) {
  if (isShared(j)) {
    j.shareTo = visibilityOf(j);
    j.visibility = JOURNAL_NARRATOR;
  } else {
    const to = cleanVisibility(j.shareTo);
    j.visibility = to === JOURNAL_NARRATOR ? JOURNAL_PARTY : to;
  }
  return j.visibility;
}

/** Who it is shared with, in words: "Narrator", "Party", or the player's name. */
export function audienceLabel(j) {
  const vis = visibilityOf(j);
  if (vis === JOURNAL_PARTY) return 'Party';
  if (playerOf(vis)) return String(j?.shareName || '') || 'One player';
  return 'Narrator';
}

/**
 * The one chat line a Show leaves. A player-only entry is not named in it:
 * the room's chat is read by everyone, so the title stays between the
 * Narrator and that player. '' when there is nobody to show it to.
 */
export function showLine(j) {
  const vis = visibilityOf(j);
  const title = String(j?.title || '').trim() || 'a journal entry';
  if (vis === JOURNAL_PARTY) return `Shown to the party: ${title}`;
  if (playerOf(vis)) return `Shown to ${String(j?.shareName || '') || 'one player'}: a journal entry`;
  return '';
}

/** The values a player's room listener asks for, which the rules allow them. */
export const roomQueryValues = uid => (isUid(uid) ? [JOURNAL_PARTY, PLAYER_PREFIX + uid] : [JOURNAL_PARTY]);

/* ---- Show, arriving ----

   A Show to one player is a `shownAt` stamp on the room's journal document,
   which only that player (and the Narrator) can read. A reader pops the entry
   up when the stamp is new to it, fresh, and not on the first snapshot, so
   arriving at a table does not replay the evening's reveals. Same rule as the
   room-wide handout popup. */

export const SHOW_FRESH_MS = 30000;

/** A Firestore timestamp, a number, or nothing, as milliseconds (0 for nothing). */
export function stampMs(at) {
  if (at && typeof at.toMillis === 'function') return at.toMillis();
  const n = +at;
  return Number.isFinite(n) ? n : 0;
}

/**
 * Should this snapshot of an entry pop up? `seen` is the key last popped for
 * it ('' for none), `first` whether this is the listener's first snapshot.
 * Returns the key to remember, and whether to pop.
 */
export function showDue(id, data, { seen = '', first = false, now = Date.now() } = {}) {
  const at = stampMs(data?.shownAt);
  if (!id || !at) return { key: seen, pop: false };
  const key = `${id}:${at}`;
  if (key === seen) return { key, pop: false };
  return { key, pop: !first && now - at <= SHOW_FRESH_MS };
}

/** A player's pip on the Share buttons: up to two initials, '?' for no name. */
export function pipInitials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const two = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
  return two.toUpperCase();
}
