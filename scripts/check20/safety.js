/* Safety signals (S20, ruled 2026-12-01; proposal docs/plans/safety-signals.md).

   The X-card: anyone in the room presses X and every screen stops on one line.
   It is one field on the room document, `safety: { at }`, a time and nothing
   else, so nothing stored says who pressed it. Every screen already listens to
   that document. A player's OK hides it on their own screen; the Narrator's
   Clear takes the field away for everyone.

   The whisper: the Narrator writes to one player. It is a journal entry shared
   with that player only, filed under Whispers and Shown to them, with no line
   in the chat. They answer on the entry's thread; a player cannot start one.

   No DOM and no Firebase, so the tests load it; the VTT (gaslight/scripts/
   xcard.js, whisper.js) and the Companion (scripts/active-sheet.js, through
   window.Check20.safety) do the rest. */

import { stampMs, setShare, PLAYER_PREFIX } from './journalvis.js';

export const X_TEXT = 'X-card. Pause, and change course.';
/* An X nobody cleared stops showing after this long, so a table opened next
   week does not open on last week's X. */
export const X_FRESH_MS = 3 * 60 * 60 * 1000;

/** When the X went up, in ms; 0 when it is down. `room` is the room document. */
export const xAt = room => stampMs(room?.safety?.at);

/**
 * Should this screen show the X? `dismissed` is the `xAt` this screen said OK
 * to (0 for none).
 */
export function xShowing(room, dismissed = 0, now = Date.now()) {
  const at = xAt(room);
  return !!at && at !== dismissed && now - at <= X_FRESH_MS;
}

/**
 * A press on this screen shows at once with this screen's own time, then reads
 * back with the server's. An OK given to the first carries over to the second,
 * or the X would come back. Returns the dismissed time to keep.
 * @param {number} dismissed  what this screen said OK to
 * @param {number} localAt    this screen's own press time, 0 for none
 * @param {object} next       the room document as it now reads
 */
export const keepDismissal = (dismissed, localAt, next) =>
  (localAt && dismissed === localAt && xAt(next) ? xAt(next) : dismissed);

/* OK is kept on this device per room (2026-12-23), so a reload does not
   bring back an X it already said OK to. `store` is for tests. */
const okKey = code => `check20:xOk:${code || ''}`;
export function readXOk(code, store = globalThis.localStorage) {
  try { return +store?.getItem(okKey(code)) || 0; } catch { return 0; }
}
export function saveXOk(code, at, store = globalThis.localStorage) {
  try { if (at) store?.setItem(okKey(code), String(at)); else store?.removeItem(okKey(code)); } catch { /* private mode: memory only */ }
}

/** The room update that raises it. `stamp` is the caller's serverTimestamp(). */
export const xRaise = stamp => ({ safety: { at: stamp } });
/** The room update that clears it, for everyone. */
export const xClear = () => ({ safety: null });

/* ---- the raised hand (2026-12-01) ----
   Beside the X: a player raises a hand to be heard next. Not anonymous, the
   point is that the Narrator knows who. One field on the room document,
   `hands: { uid: { name, at } }`; a player writes only their own key, raising
   or lowering it. The Narrator lowers them all once seen. A hand left up goes
   stale with the X's clock. */

/** The hands up, oldest first: [{ uid, name, at }]. */
export function handsUp(room, now = Date.now()) {
  return Object.entries(room?.hands || {})
    .map(([uid, h]) => ({ uid, name: String(h?.name || 'A player'), at: stampMs(h?.at) || (h ? now : 0) }))
    .filter(h => h.at && now - h.at <= X_FRESH_MS)
    .sort((a, b) => a.at - b.at);
}

/** Is this uid's hand up? */
export const handIsUp = (room, uid, now = Date.now()) => handsUp(room, now).some(h => h.uid === uid);

/** The room update that raises `uid`'s hand. */
export const handRaise = (uid, name, stamp) => ({ [`hands.${uid}`]: { name: String(name || 'A player').slice(0, 60), at: stamp } });
/** The room update that lowers `uid`'s hand. */
export const handLower = uid => ({ [`hands.${uid}`]: null });
/** The Narrator's: every hand down. */
export const handsClear = () => ({ hands: null });

/** The hands as one line: "Ana, Bo". */
export const handsLine = hands => hands.map(h => h.name).join(', ');

/* ---- the whisper ---- */

export const WHISPERS = 'Whispers';
export const WHISPER_TITLE = 'From the Narrator';
export const WHISPER_MAX = 1000;

/** Is this journal entry (or its room document) a whisper? */
export const isWhisper = e => e?.folder === WHISPERS;

/**
 * A new whisper, as the Narrator's journal keeps it: shared with one player,
 * filed under Whispers. Null when there is nobody to send it to or nothing in it.
 */
export function whisperEntry({ id, uid, name = '', text = '' }) {
  const body = String(text || '').trim().slice(0, WHISPER_MAX);
  if (!id || !uid || !body) return null;
  const j = { id, title: WHISPER_TITLE, body, notes: [], folder: WHISPERS, open: false };
  setShare(j, PLAYER_PREFIX + uid, name);
  return j;
}

/**
 * The replies on a whisper's room document: how many lines people other than
 * `me` have written, who wrote the newest, and when. Compare `at`, not
 * `count`: each writer's lines are capped (THREAD_KEEP), so past the cap a new
 * reply drops an old one and the count stays put.
 */
export function whisperReplies(data, me = '') {
  const lines = Object.entries(data?.thread || {})
    .filter(([uid]) => uid !== me)
    .flatMap(([, list]) => (Array.isArray(list) ? list : []));
  const newest = lines.reduce((a, l) => ((+l?.at || 0) >= (+a?.at || 0) ? l : a), null);
  return { count: lines.length, who: String(newest?.who || 'A player'), at: +newest?.at || 0 };
}
