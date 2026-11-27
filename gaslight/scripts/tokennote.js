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

import { playerNoteOf, setPlayerNote, PLAYER_NOTE_MAX, noteReadable as noteReadableRule } from '../../scripts/check20/tokennotes.js';
import { forPlayers } from '../../scripts/check20/tokenhealth.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The note, trimmed, or '' when there is none. */
export const noteOf = it => String(it?.note ?? '').trim();

export const hasNote = it => !!noteOf(it);

/* May whoever is looking read this token's note? `noteReadable(it, asPlayer,
   ownCharId)`, with asPlayer `isPlayerMode() || state.playerView`. Moved to
   scripts/check20/tokennotes.js in B14b, where the player's own note (B14b)
   reads by the same rule; re-exported so nothing that imported it moved. */
export { noteReadable } from '../../scripts/check20/tokennotes.js';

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
 *
 * Given the layers, it also leaves out everything on a layer the table cannot
 * see — one switched off, one marked narrator-only, or one that is not there.
 * Hiding a layer hid the drawing, not the data: the ambush, the trap and the
 * secret door all went to every phone in the board document, and anyone who
 * opened the console could read them. Nothing on such a layer is drawn or lights
 * a room for a player (render.js and computeLight skip them the same way), so
 * dropping them changes nothing a player can see.
 *
 * What a VISIBLE token carries: its stat block still goes. Its health goes
 * only when players may see it (ruled 2026-11-15, R10): the party's own
 * tokens and minions, and any token the Narrator ticked "Show health to
 * players" on. For the rest the wounds, damage taken and armor are left out
 * of the document (scripts/check20/tokenhealth.js forPlayers).
 *
 * One exception each way. A token a player has claimed always goes: it is
 * theirs, and a board without it makes their browser think the narrator has
 * never heard of them and publish it again. And a hidden token that is in the
 * turn order goes as a bare marker — id, layer, and whether it is a foe —
 * because a player's screen works the order out from the tokens (which foes
 * act as one group, which are hidden). Without the marker the grouping would
 * come out different there, the turn index would point at someone else, and
 * the hidden one would lose its ??? and show its name.
 *
 * @param {object[]} items
 * @param {object[]} [layers]  without them, every item goes, as it always did
 * @param {Set<string>} [inOrder]  ids of items the turn order names
 */
export function shareableItems(items = [], layers = null, inOrder = null) {
  const seen = layers && new Set(layers.filter(L => L && L.visible && !L.narrator).map(L => L.id));
  const out = [];
  for (const it of items || []) {
    /* A Narrator-only item (B4) is held back the same way a hidden group's
       items are, layers or no layers. */
    if (it && !it.playerUid && (it.narrator || (seen && !seen.has(it.layerId)))) {
      // Only a token takes a turn; a map or a drawing never needs a marker.
      if (it.kind === 'token' && inOrder?.has(it.id)) out.push(orderMarker(it));
      continue;
    }
    if (!it || it.playerUid) { out.push(it); continue; }
    const shown = forPlayers(it);            // health a player may not see stays here (R10)
    if (shown.note === undefined) { out.push(shown); continue; }
    const { note, ...rest } = shown;
    out.push(rest);
  }
  return out;
}

/** What the order needs of a token the table cannot see, and nothing else. */
const orderMarker = it => ({
  id: it.id, kind: it.kind, layerId: it.layerId,
  // Still Narrator-only on the far side, or it would be drawn there (B4).
  ...(it.narrator ? { narrator: true } : {}),
  ...(it.charId ? { charId: it.charId } : {}),
  ...(it.monster || it.stat ? { foe: true } : {}),
});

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

/** Does the token carry either note, the Narrator's or the player's? */
export const hasAnyNote = it => hasNote(it) || !!playerNoteOf(it);

/**
 * Every note the hover plate shows, as its lines: the Narrator's first, under
 * a ✎, then the player's own (B14b), under "✎ Player:". The same reading rule
 * for both, `noteReadable`: the Narrator always, a player on their own token
 * only. Nothing for a viewer the rule keeps out.
 */
export function plateNoteLines(it, asPlayer, ownCharId) {
  if (!it || !noteReadableRule(it, asPlayer, ownCharId)) return [];
  const out = [];
  noteLines(noteOf(it)).forEach((l, i) => out.push(i ? l : `✎ ${l}`));
  noteLines(playerNoteOf(it), 38, 2).forEach((l, i) => out.push(i ? l : `✎ Player: ${l}`));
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
  // Folded by default to keep the card tight (hand check 2026-11-27); the
  // fold shows the first words, and stays open across the card's rebuilds.
  const first = String(it.note || '').split(/\r?\n/)[0].slice(0, 40);
  return `<details class="tcnote tcfold"${noteOpen ? ' open' : ''}>
      <summary>Note${first ? `: <i>${esc(first)}</i>` : ''}</summary>
      <textarea data-note rows="2" spellcheck="true" placeholder="${esc(hint)}"
        title="${esc(hint)}">${esc(it.note || '')}</textarea>
    </details>`;
}

let noteOpen = false;

/**
 * Wire the box. Commits on change, which is blur: committing per keystroke
 * would mean the card's next rebuild takes the field out from under the
 * caret. It does not rebuild the card itself, so a click on a button below
 * that caused the blur still lands.
 */
export function wireNote(root, it, changed) {
  const box = root.querySelector('[data-note]');
  if (!box) return;
  const fold = box.closest('details');
  fold?.addEventListener('toggle', () => { noteOpen = fold.open; if (fold.open) box.focus(); });
  box.addEventListener('change', () => { setNote(it, box.value); changed(); });
  // Escape puts it back, the way the name field does.
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') { box.value = it.note || ''; box.blur(); e.stopPropagation(); }
  });
}

/* ---- the player's own note (B14b) ----

   `it.playerNote`, written by the player whose token it is and nobody else,
   and read by the rule above. The rules and the trip through the player's
   moves document are scripts/check20/tokennotes.js. */

/**
 * The player's note on a token card:
 *   - the player on their own token: a one-line box
 *   - the Narrator: the note, read-only, when there is one
 *   - anyone else: nothing
 *
 * @param {object} it
 * @param {{editable: boolean, readable: boolean}} who
 */
export function playerNoteHTML(it, { editable, readable }) {
  if (!readable) return '';
  const text = playerNoteOf(it);
  if (!editable) {
    return text ? `<div class="tcnote ro tcpnote" title="The player's own note on their token">${esc(text)}</div>` : '';
  }
  const hint = 'Your note on your token: the Narrator sees it in the order.';
  return `<div class="tcnote tcpnote">
      <input type="text" data-pnote maxlength="${PLAYER_NOTE_MAX}" spellcheck="true"
        placeholder="${esc(hint)}" title="${esc(hint)}" value="${esc(text)}">
    </div>`;
}

/**
 * Wire the player's box. Commits on change (blur or Enter); `send(text)` is
 * what tells the room (sync.js publishMyNote).
 */
export function wirePlayerNote(root, it, send) {
  const box = root.querySelector('[data-pnote]');
  if (!box) return;
  box.addEventListener('change', () => { if (setPlayerNote(it, box.value)) send(playerNoteOf(it)); });
  box.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); box.blur(); }
    if (e.key === 'Escape') { box.value = playerNoteOf(it); box.blur(); e.stopPropagation(); }
  });
}
