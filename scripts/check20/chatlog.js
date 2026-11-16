/* The chat as plain text: one message as one line (the table's toasts), and
   the whole log as a file to keep (a session log). Pure, shared.

   Messages are the apps' chat entries: { type, charName, label, total, crit,
   successes, noOutcome, results, text, kind, time, removed }. */

/** One message as one line. '' when there is nothing to say. */
export function chatLine(m = {}) {
  if (!m || typeof m !== 'object') return '';
  const who = m.charName ? `${m.charName}: ` : '';
  if (m.type === 'roll') {
    const crit = m.crit === 20 ? ': critical' : m.crit === 1 ? ': critical failure' : '';
    const n = m.successes ?? 0;
    const outcome = m.noOutcome ? '' : n ? `: ${n} success${n > 1 ? 'es' : ''}` : ': no success';
    return `${who}${m.label} ${m.total}${crit}${crit ? '' : outcome}`;
  }
  if (m.type === 'dice') return `${who}${m.label} ${m.total}`;
  if (m.type === 'table') return `${who}${m.label}: ${(m.results || []).map(r => r.result).join(', ')}`;
  if (m.type === 'note') return `${who}${m.label || 'Handout'}`;
  if (m.type === 'msg' || m.kind === 'msg') return `${who}${m.text ?? ''}`;
  return String(m.text || '');
}

/**
 * The whole log as text, oldest first: a heading, then "[time] line" for
 * each message with something to say. Removed messages are left out.
 */
export function chatLogText(messages, { title = 'Session log', date = '' } = {}) {
  const head = [title, date].filter(Boolean).join(', ');
  const lines = (Array.isArray(messages) ? messages : [])
    .filter(m => m && !m.removed)
    .map(m => {
      const line = chatLine(m).replace(/\s+/g, ' ').trim();
      if (!line) return '';
      return m.time ? `[${m.time}] ${line}` : line;
    })
    .filter(Boolean);
  return `${head}\n${'='.repeat(head.length)}\n\n${lines.join('\n')}\n`;
}

/** A file name for the log: the room or "table", and the date. */
export function chatLogFileName(room = '', date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(+date) ? date.toISOString().slice(0, 10) : 'log';
  const r = String(room || 'table').replace(/[^A-Za-z0-9_-]+/g, '').slice(0, 20) || 'table';
  return `session-${r}-${d}.txt`;
}

/* How much chat a screen holds (ruled 2026-11-15, R12): the last 300, and
   never more than 400 before the oldest are moved out to the full log. */
export const CHAT_SHOW = 300;
export const CHAT_MAX = 400;

/**
 * Trim a chat list in place once it passes `max`, down to its last `show`.
 * @returns {object[]} the messages taken off the front, oldest first ([] when
 *   nothing was trimmed). The caller puts them in the full log.
 */
export function trimChat(chat, show = CHAT_SHOW, max = CHAT_MAX) {
  if (!Array.isArray(chat) || chat.length <= max) return [];
  return chat.splice(0, chat.length - show);
}
