/* Loyalty & NPCs: the character's own contacts and how far each trusts them.

   Moved in one-sheet S6: the block is drawn by the shared Bio section
   (scripts/check20/sheet/sections/bio.js), and the edits and the scale are
   scripts/check20/loyalty.js. This keeps the names the table's tests import.
   `ch.npcs`, an array of { name, loyalty, notes }, is the Companion's shape;
   the party's shared loyalty tracks are a different list on the room
   (party.js, the Party panel). */

export { addNpc, shiftNpc, setNpcNote, removeNpc } from '../../scripts/check20/loyalty.js';
