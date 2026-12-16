/* The table mood on the table (one-sheet S13).

   The table has one live mood (`state.settings.mood`, saved with the table).
   Each scene keeps its own (`scene.mood`): setting the mood while a scene is
   open saves it to that scene, and switching to a scene that has one makes it
   the table's (a scene with none leaves the table's as it is). The Map window
   has the controls (mappanel.js). The table publishes its mood to the room
   document as `mood` (sync.js), which every Companion and every player's table
   in the room wears. A player's table wears the room's, never its own. The rules and the
   colours are scripts/check20/mood.js; this only knows where the table keeps
   them. Each viewer can switch it off in Settings. */

import { state } from './state.js';
import { isPlayerMode } from './session.js';
import { normaliseMood, moodOnArrive, applyMoodVars } from '../../scripts/check20/mood.js';

/* What the room document said, for a player. */
let roomMood = null;

const openScene = () => (state.scenes || []).find(s => s.id === state.sceneId) || null;

/** The table's live mood, or null. */
export const tableMood = () => normaliseMood(state.settings?.mood);

/** The open scene's own mood, or null. */
export const sceneMood = () => normaliseMood(openScene()?.mood);

/** The mood this table wears and, for the Narrator, publishes. */
export const currentMood = () => (isPlayerMode() ? roomMood : tableMood());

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

/** The Narrator's: set the table's mood (null for none). The open scene keeps
    it as its own, so coming back to the scene brings it back; none clears the
    scene's own too. */
export function setMood(m) {
  const n = normaliseMood(m);
  state.settings.mood = n;
  const sc = openScene();
  if (sc) { if (n) sc.mood = { ...n }; else delete sc.mood; }
  refreshMood();
}

/** The Narrator's: forget the open scene's own mood ("table default"). The
    table's mood stays as it is until something sets it. */
export function clearSceneMood() {
  const sc = openScene();
  if (sc) delete sc.mood;
}

/** The Narrator's table has switched to a scene: its own mood, if it has one,
    becomes the table's. A player's table follows the room instead. */
export function arriveMood() {
  if (isPlayerMode() || !state.settings) return;
  state.settings.mood = moodOnArrive(openScene()?.mood, state.settings.mood);
}
