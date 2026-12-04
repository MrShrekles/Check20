/* Chat moderation, borrowed whole from the companion.

   The room's chat is one log shared by every app that joins it, and the
   companion sends nothing into it without three checks: a muted or banned
   account cannot send, the word filter (`automod-wordlist.js`) blocks and
   sanctions what it catches, and nobody sends more than twenty messages a
   minute. Gaslight wrote into the same log with none of them, so the table
   was the way round every rule the phone enforced.

   The checks are not copied here. `table.html` loads the companion's own
   `scripts/chat-cards.js` and its word list as classic scripts, and this
   module calls the globals they define — so a word added to the list, or a
   change to how long a strike lasts, reaches both apps at once. A second copy
   is how the two drifted apart in the first place.

   Everything degrades to "allowed" when those scripts are not there or there
   is no room: offline, the chat is this browser's own notebook and there is
   nobody to protect. */

import { session } from './session.js';

const g = () => globalThis;
const inRoom = () => !!session.room && !!g().__arc?.uid;

/** False while this account is muted or banned. */
export function canSend() {
  if (!inRoom() || typeof g().arcCanSendChat !== 'function') return true;
  return g().arcCanSendChat();
}

/** Why not, in the companion's words. Empty when sending is allowed. */
export const banMessage = () =>
  typeof g().arcBanMessage === 'function' ? g().arcBanMessage() : '';

/**
 * The word filter. False means the message was caught: it must not be sent,
 * and the companion's gate has already applied the strike and said so.
 */
export async function passesFilter(text, author) {
  if (!inRoom() || typeof g().arcAutomodGate !== 'function') return true;
  return g().arcAutomodGate(text, session.room, author || null);
}

/** Twenty a minute, counted with the companion's own counter. */
export function underRateLimit() {
  if (!inRoom() || typeof g().arcRateLimitOk !== 'function') return true;
  return g().arcRateLimitOk();
}

/**
 * Report, the companion's flow. Its flag and reason picker (built by
 * `buildReportControl`, wired in chat-cards.js) dispatch `chat-report` with the
 * message's room id; this finds the table's copy of that message and hands it
 * to `arcSubmitReport`, which writes the same report the phone's narrator
 * page writes, into the queue The Seven read.
 * @param {(rid: string) => object|null} find  the message with that room id
 */
export function initReports(find) {
  document.addEventListener('chat-report', ({ detail }) => {
    if (!inRoom() || typeof g().arcSubmitReport !== 'function') return;
    const msg = find(detail?.chatMsgId);
    if (msg) g().arcSubmitReport(session.room, msg, detail.reason, detail.reasonNote);
  });
}

/** The muted/banned banner above the chat box, with the appeal button. */
export function initBanNotice(containerId) {
  if (typeof g().arcInitBanNotice === 'function') g().arcInitBanNotice(containerId);
}
