/* Reactions on a chat message, and the two bits of flavour that came with
   them.

   The companion app has had all of this for a while and gaslight had none of
   it, which meant a reaction added on somebody's phone was invisible at the
   table and the laptop could not answer. The wire format here is the
   companion's, field for field, for the same reason the loot pile is: the
   phones are already using it.

     rooms/{CODE}/chat/{id}.reactions   { '👍': [uid, uid], '🔥': [uid] }
     rooms/{CODE}.lastReaction          { chatMsgId, anim, by, at }

   The first is a record — it stays on the message and everyone sees the
   count. The second is a **broadcast**: one emoji, animated once on everyone's
   screen, leaving nothing behind. They are different things and they are kept
   apart deliberately. A table wants both: a thumbs-up that is still there
   tomorrow, and a skull that spins across six screens and is gone.

   ── Offline ──────────────────────────────────────────────────────────────

   A table with no room still gets reactions; they just stay in this browser.
   They ride in `state.chat`, so they save and load with the table and need
   nothing of their own. That is worth more than refusing: a solo narrator
   marking the roll that killed somebody is using the feature for what it is
   for. `LOCAL_UID` is who you are when nobody else is there. */

import { session } from './session.js';

const arc = () => window.__arc;
const live = () => !!(arc()?.db && session.room);

/* The picker's eight, which are the companion's eight in its order.

   The PICKER is a local choice; the WIRE is not. A reaction is stored as
   `reactions.{emoji}`, so any emoji at all works on a phone and in this app
   whether or not it is in anybody's picker - which is what makes the set below
   safe to change. A table that reacts mostly with a rat should be able to put
   one where the heart was without the counts on their phones breaking. */
export const DEFAULT_REACTION_EMOJI = ['👍', '❤️', '😂', '😮', '💀', '🔥', '⚔️', '🎲'];

const PICKER_KEY = 'gaslight.reactions';

/**
 * Split a line of typed emoji into the set to offer.
 *
 * Whitespace between them is optional, because nobody types it: the splitter
 * walks by grapheme, which keeps a compound emoji - a flag, a skin tone, a
 * joined family - in one piece instead of tearing it into code points.
 *
 * A piece is kept when it is an emoji and nothing else, which is exactly the
 * question `isEmojiOnly` already answers - so it is asked rather than asked
 * again differently. Testing for a pictograph here instead looked right and
 * silently dropped every flag: a regional indicator is not Extended_
 * Pictographic, which is the same gap `isEmojiOnly` was written to close.
 *
 * Words are therefore dropped and their emoji kept. Capped at twelve: the
 * picker is one row, and a second row is a palette rather than a shortcut.
 */
export function parsePicker(text) {
  const t = String(text ?? '');
  if (!t.trim()) return [];
  const pieces = typeof Intl?.Segmenter === 'function'
    ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t)].map(x => x.segment)
    : [...t];
  const out = [];
  for (const g of pieces) {
    const e = g.trim();
    if (!isEmojiOnly(e)) continue;
    if (!out.includes(e)) out.push(e);
    if (out.length >= 12) break;
  }
  return out;
}

/** The set this browser offers. Per browser, like the theme: which eight you
    reach for is about you, not about the campaign. */
export function reactionEmoji() {
  try {
    const saved = parsePicker(localStorage.getItem(PICKER_KEY) || '');
    if (saved.length) return saved;
  } catch { /* private mode */ }
  return DEFAULT_REACTION_EMOJI;
}

/** Keep a typed set, or clear it back to the default. Returns what took. */
export function setReactionEmoji(text) {
  const next = parsePicker(text);
  try {
    if (next.length) localStorage.setItem(PICKER_KEY, next.join(''));
    else localStorage.removeItem(PICKER_KEY);
  } catch { /* private mode */ }
  return next.length ? next : DEFAULT_REACTION_EMOJI;
}

/* The six animations, as the companion names them. The names matter: they are
   written into `lastReaction.anim` and read by every other screen, so a
   seventh invented here would arrive on a phone as nothing at all. */
export const ANIMS = [
  ['dance', '💃'], ['spin', '🌀'], ['shake', '🫨'],
  ['boing', '🪀'], ['pop', '💥'], ['flip', '🔄'],
];

/** Who you are to a reaction. Signed in, or this browser on its own. */
export const LOCAL_UID = 'local';
export const myUid = () => arc()?.uid || LOCAL_UID;

/* ---- the rules, which the tests can reach ---- */

/**
 * Is this message nothing but emoji?
 *
 * Such a message is drawn big, which is the companion's single best bit of
 * flavour and costs nothing: somebody answering a roll with 💀 has said
 * something, and saying it at body-text size buries it.
 *
 * The regex strips everything an emoji can be built out of: the pictograph
 * itself, a skin-tone modifier, the pair of regional indicators that make a
 * flag, the variation selectors, the zero-width joiner that binds a compound
 * one together, and whitespace. Anything left means there were words too, and
 * a message with words in it is a message.
 *
 * **Not `\p{Emoji_Component}`**, which would be the obvious one-property
 * answer and is wrong: it includes the ASCII digits and `#` and `*`, because
 * those are the bases of the keycap emoji. Using it would make "123" an
 * emoji-only message and draw it at 34px.
 */
export function isEmojiOnly(text) {
  const t = String(text ?? '').trim();
  if (!t) return false;
  return t.replace(
    /\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|️|︎|‍|\s/gu,
    '').length === 0;
}

/**
 * Add or remove one person's reaction, in place.
 *
 * A toggle rather than two calls, because pressing the same chip twice is how
 * everyone expects to take it back. An emoji nobody is left on is **deleted**
 * rather than kept as an empty list — a zero chip is a chip saying nothing,
 * and the row fills up with them within a session.
 *
 * @returns true if it was added, false if it was taken away.
 */
export function toggleReaction(m, emoji, uid) {
  m.reactions ||= {};
  const list = m.reactions[emoji] || [];
  const at = list.indexOf(uid);
  if (at >= 0) {
    list.splice(at, 1);
    if (list.length) m.reactions[emoji] = list;
    else delete m.reactions[emoji];
    if (!Object.keys(m.reactions).length) delete m.reactions;
    return false;
  }
  m.reactions[emoji] = [...list, uid];
  return true;
}

/** Has this person reacted with that emoji? */
export const reacted = (m, emoji, uid) => !!m?.reactions?.[emoji]?.includes(uid);

/**
 * The chips to draw: emoji and how many, in the order they were first used.
 *
 * First use rather than most-used, so a chip does not jump along the row every
 * time somebody presses it. A row that reorders itself under the pointer is a
 * row you misclick.
 */
export function chipsOf(m) {
  const r = m?.reactions;
  if (!r) return [];
  return Object.entries(r)
    .filter(([, uids]) => Array.isArray(uids) && uids.length)
    .map(([emoji, uids]) => ({ emoji, count: uids.length, uids }));
}

/* ---- the room ---- */

/**
 * Put a reaction on the record.
 *
 * The local copy changes first and the write follows, so the chip answers the
 * press immediately — a reaction that waits for a round trip feels broken on a
 * table with one bar of signal. A failed write is logged and left: the next
 * snapshot of that document is the truth and will correct it.
 */
export function sendReaction(m, emoji) {
  const uid = myUid();
  const added = toggleReaction(m, emoji, uid);
  if (!live() || !m.rid) return added;      // local table, local reaction

  const a = arc();
  a.updateDoc(
    a.doc(a.db, 'rooms', session.room, 'chat', m.rid),
    { [`reactions.${emoji}`]: added ? a.arrayUnion(uid) : a.arrayRemove(uid) },
  ).catch(err => console.warn('[gaslight] reaction:', err));
  return added;
}

/**
 * Throw an animation at every screen in the room.
 *
 * On the room document rather than on the message, because it is not a
 * property of the message — it is a thing that happened once. Carrying `at`
 * means a screen joining later can tell a live reaction from one that fired
 * ten minutes ago and not replay the whole evening on arrival.
 */
export function broadcastAnim(rid, anim) {
  if (!live() || !rid) return false;
  const a = arc();
  a.updateDoc(a.doc(a.db, 'rooms', session.room), {
    lastReaction: { chatMsgId: rid, anim, by: a.uid || '', at: Date.now() },
  }).catch(err => console.warn('[gaslight] animation:', err));
  return true;
}

/* How long after it was sent an animation is still worth playing. The
   companion uses four seconds and the two have to agree, or one screen
   replays something the other has forgotten. */
export const ANIM_FRESH_MS = 4000;

/** Is this broadcast recent enough, and somebody else's? */
export function shouldPlay(r, uid = myUid(), nowMs = Date.now()) {
  if (!r?.chatMsgId || !r?.anim || !r?.at) return false;
  if (r.by && r.by === uid) return false;    // you already saw your own, locally
  return nowMs - r.at <= ANIM_FRESH_MS;
}

