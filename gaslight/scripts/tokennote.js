/* A note on a token.

   "This one is the doppelganger", "owes the party 40 gold", "trapped: Obs 12".
   The things a narrator wants to remember about one particular token and has
   nowhere to put but the journal, which is a click and a search away from the
   map it is about.

   It is `it.note`, free text on the item. That is the whole storage story:
   items ride in `state.items`, so the note saves with the table, survives a
   scene switch (`items` is a SCENE_FIELD) and reaches the room with the board,
   without a line of new plumbing.

   **Who may read it.** The narrator, always. A player, only on their own
   token — the note on the Brute is the narrator's business, and a note on a
   player's token is usually something they ought to know ("you are marked by
   the cult"). Player view counts as a player, the same as everywhere else, so
   a narrator can check what the table sees.

   Hiding it on the screen is not enough on its own, because the board is one
   document and every player downloads all of it. So `shareableItems` takes the
   note off every token no player owns before the board is published. A
   player's own token keeps its note; the others' notes never leave the
   narrator's machine.

   No DOM: the rules and the markup are strings, so the tests can reach them. */

const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The note, trimmed, or '' when there is none. */
export const noteOf = it => String(it?.note ?? '').trim();

export const hasNote = it => !!noteOf(it);

/**
 * May whoever is looking read this token's note?
 * @param {object} it
 * @param {boolean} asPlayer  `isPlayerMode() || state.playerView`
 * @param {string} ownCharId  the id a player's own token is bound to
 */
export const noteReadable = (it, asPlayer, ownCharId) =>
  !asPlayer || (!!it?.charId && it.charId === ownCharId);

/** Set or clear. An empty note is taken off the item rather than kept as an
    empty string, so a token that never had one looks like one that never did. */
export function setNote(it, text) {
  const v = String(text ?? '').replace(/\s+$/, '');
  if (v.trim()) it.note = v;
  else delete it.note;
  return it;
}

/**
 * The board's items as a player may receive them: every note dropped except on
 * a token a player has claimed. Copies only what it changes, so the narrator's
 * own items are never touched.
 */
export function shareableItems(items = []) {
  return items.map(it => {
    if (!it || it.note === undefined || it.playerUid) return it;
    const { note, ...rest } = it;
    return rest;
  });
}

/**
 * The note broken into lines for the hover plate, which is a canvas and does
 * not wrap. Breaks on words, keeps the writer's own line breaks, and stops
 * after `max` lines with an ellipsis rather than covering the map.
 */
export function noteLines(text, width = 38, max = 3) {
  const out = [];
  for (const para of String(text || '').split(/\r?\n/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const w = word.length > width ? word.slice(0, width - 1) + '…' : word;
      if (line && (line + ' ' + w).length > width) { out.push(line); line = w; }
      else line = line ? `${line} ${w}` : w;
    }
    if (line) out.push(line);
  }
  if (out.length > max) {
    const kept = out.slice(0, max);
    kept[max - 1] = kept[max - 1].replace(/\s*\S*$/, '') + ' …';
    return kept;
  }
  return out;
}

/**
 * The note on a token card. Three shapes:
 *   - the narrator: a box to write in, saying who else will read it
 *   - a player looking at their own token: the note, read-only
 *   - anyone else: nothing at all, not even an empty box
 *
 * @param {object} it
 * @param {{editable: boolean, readable: boolean}} who
 */
export function noteHTML(it, { editable, readable }) {
  if (!readable) return '';
  const text = noteOf(it);
  if (!editable) {
    return text ? `<div class="tcnote ro" title="The narrator's note on your token">${esc(text)}</div>` : '';
  }
  const hint = it.playerUid
    ? "A note on this token. Its player can read it."
    : 'A note on this token. Only you can read it.';
  return `<div class="tcnote">
      <textarea data-note rows="2" spellcheck="true" placeholder="${esc(hint)}"
        title="${esc(hint)}">${esc(it.note || '')}</textarea>
    </div>`;
}

/**
 * Wire the box. Commits on change, which is blur: committing per keystroke
 * would mean the card's next rebuild takes the field out from under the
 * caret. It does not rebuild the card itself, so a click on a button below
 * that caused the blur still lands.
 */
export function wireNote(root, it, changed) {
  const box = root.querySelector('[data-note]');
  if (!box) return;
  box.addEventListener('change', () => { setNote(it, box.value); changed(); });
  // Escape puts it back, the way the name field does.
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') { box.value = it.note || ''; box.blur(); e.stopPropagation(); }
  });
}
