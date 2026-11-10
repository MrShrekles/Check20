/* Mana recovery and a character's own resources. Moved to
   scripts/check20/resources.js in one-sheet S7, so the shared Play section
   and the Companion use the same rules; re-exported here under the same
   names for the rest of the table. */

export {
  manaRecovery, recoverMana, recoveryNote, canRecoverMana, customResources, addCustomResource, findCustomResource, stepCustomResource, setCustomResource, editCustomResource, removeCustomResource,
} from '../../scripts/check20/resources.js';
