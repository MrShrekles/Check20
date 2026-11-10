/* One row, wherever a character's things are listed.

   Gear and features were doing the same job in two shapes. Gear had round
   icons in a line; features had a 72px column of words. Swapping tabs changed
   what the panel *was*, which is the kind of difference that makes an app feel
   like several apps sewn together.

   The companion settles the argument, because it has had one answer the whole
   time: **the same three buttons for both.** Roll, send to chat, edit — icons,
   in a row, at the right end. A feature and a sword are both "a thing you have
   that does something", so they look like the same kind of thing.

   ── What goes on a button, and what does not ────────────────────────────

   The old rule here was "a label that states a value stays a word", which is
   why a feature's buttons said `Influence` and `2d6 + PL`. That was solving
   the wrong problem. Those facts belong in the **tags** — where they already
   were, printed twice — and the button only has to say what pressing it does.

   So: the tags carry the nouns, the buttons carry the verbs, and a verb that
   everybody at a table already knows is an icon.

   Moved here from gaslight/scripts/rowcard.js in one-sheet S4 (that file now
   re-exports this one) so both apps can draw the same row. */

import { esc } from './html.js';

/* The verbs. `attack` and `roll` are drawn apart on purpose: one is a sword
   and the other is a die, and a weapon's attack is not the same gesture as
   rolling a feature's check even though both end in a d20. */
export const ROW_ICONS = {
  attack: '<svg viewBox="0 0 24 24"><path d="M20 4v4L10 18"/><path d="M16 4h4"/><path d="M7 12.5 11.5 17"/><path d="M8.6 15.4 5 19"/><path d="M5 19 3.5 20.5"/></svg>',
  roll: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.3"/><circle cx="15" cy="15" r="1.3"/><circle cx="15" cy="9" r="1.3"/><circle cx="9" cy="15" r="1.3"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2.5-6z"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14.5 5.5 18.5 9.5"/></svg>',
};

/**
 * One round button.
 *
 * @param {string} act    which icon, and the value of the data attribute
 * @param {string} title  what pressing it does, in words, for the tooltip and
 *                        for anybody reading with their ears
 * @param {object} [opts]
 * @param {string} [opts.attr]  the data attribute the panel listens on
 * @param {string} [opts.value] the attribute's value, when it is not `act`
 * @param {string} [opts.cls]   an extra class, for the one that stands out
 */
export function rowAct(act, title, { attr = 'data-act', value = act, cls = '' } = {}) {
  return `<button class="rowact${cls ? ' ' + cls : ''}" ${attr}="${esc(value)}"
    title="${esc(title)}" aria-label="${esc(title)}">${ROW_ICONS[act] || ''}</button>`;
}

/** The cluster at the right end. Empty entries are dropped, so a caller can
    write the whole set and let the ones that do not apply fall out. */
export const rowActs = (...buttons) =>
  `<div class="actside rowacts">${buttons.filter(Boolean).join('')}</div>`;

/**
 * The tags under a name: what it costs, what it rolls, what it does.
 *
 * One line, truncated, with the whole of it on hover. They used to be chips
 * that wrapped, so a crossbow was four lines tall while a potion was two and a
 * list of six had six different heights. A row should be a band.
 */
export function rowTags(parts) {
  const text = (parts || []).filter(Boolean).join('; ');
  if (!text) return '';
  return `<p class="rowmeta" title="${esc(text)}">${esc(text)}</p>`;
}
