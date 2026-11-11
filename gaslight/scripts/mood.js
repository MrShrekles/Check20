/* The table mood on the table (one-sheet S13).

   The Narrator sets a mood for the whole table (`state.settings.mood`, saved
   with the table) and may give a scene its own (`scene.mood`, which wins while
   that scene is open). The Map window has the controls (mappanel.js). The
   table wears whichever applies and publishes it to the room document as
   `mood` (sync.js), which every Companion and every player's table in the room
   wears. A player's table wears the room's, never its own. The rules and the
   colours are scripts/check20/mood.js; this only knows where the table keeps
   them. Each viewer can switch it off in Settings. */

import { state } from './state.js';
import { isPlayerMode } from './session.js';
import { normaliseMood, effectiveMood, applyMoodVars } from '../../scripts/check20/mood.js';

/* What the room document said, for a player. */
let roomMood = null;

const openScene = () => (state.scenes || []).find(s => s.id === state.sceneId) || null;

/** The table-wide mood the Narrator set, or null. */
export const tableMood = () => normaliseMood(state.settings?.mood);

/** The open scene's own mood, or null. */
export const sceneMood = () => normaliseMood(openScene()?.mood);

/** The mood this table wears and, for the Narrator, publishes. */
export const currentMood = () => (isPlayerMode() ? roomMood : effectiveMood(openScene()?.mood, state.settings?.mood));

/** Wear it (or none, if this viewer switched it off). */
export function refreshMood() {
  if (typeof document === 'undefined') return null;
  return applyMoodVars(document.documentElement, currentMood());
}

/** A player's table: the room document's mood arrived. */
export function takeRoomMood(m) {
  roomMood = normaliseMood(m);
  refreshMood();
}

/** The Narrator's: set the table-wide mood (null for none). */
export function setTableMood(m) {
  state.settings.mood = normaliseMood(m);
  refreshMood();
}

/** The Narrator's: give the open scene its own mood (null: it follows the table's). */
export function setSceneMood(m) {
  const sc = openScene();
  if (!sc) return;
  const n = normaliseMood(m);
  if (n) sc.mood = n; else delete sc.mood;
  refreshMood();
}
