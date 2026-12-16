/* Every key the table listens for, in one table.

   The keys were a literal in `tools.js` and a hand-written list in the README,
   which is two places to change and one of them always lags. This is the only
   place now: the handler reads it, the card is built from it, and a key with
   no description cannot exist because the description is how it is declared.

   ── The scheme ───────────────────────────────────────────────────────────

   First letter of the thing, wherever the letter is free. `S`elect, `P`an,
   `R`uler, `T`oken, `D`raw, `L` place (it was Lamp; lamps are on the
   Place palette now, B18), `E`rase, `M`ap.

   Two collisions and how they went:

     Ruler vs Rooms  — both R. Ruler won it, because measuring happens every
                       few minutes of a fight and rooms are built once. The
                       room builder took `B`, which is what the rail already
                       calls that group: the building tools.
     Map the window vs Map the layer — `M` opens the window, which is where
                       everything about the map now lives, including which
                       layer it is on.

   `V` and `H` still work. They were the keys for a year, Photoshop and every
   other editor use them, and a key that costs nothing to keep should not be
   taken away from the fingers that already know it. */

/* A tool, by key. `alias` keys do the same thing and stay out of the card, so
   the reference reads as one key per row rather than a list of synonyms. */
export const TOOL_KEYS = {
  s: 'select', p: 'pan', r: 'ruler',
  t: 'token', d: 'draw', b: 'rooms', l: 'place', e: 'erase',
  // Kept: these were the keys before, and V is every editor's Select.
  v: 'select', h: 'pan',
};

const ALIASES = new Set(['v', 'h']);

/* The narrator's windows. Letters where one is free, numbers always — a row
   of panels is a row of numbers in every application that has one. */
export const WINDOW_KEYS = {
  m: 'map', i: 'init', y: 'layers',
  1: 'init', 2: 'layers', 3: 'map', 4: 'monsters', 5: 'gens',
};

const WINDOW_ALIASES = new Set(['1', '2', '3', '4', '5']);

/* Undo and redo, with Ctrl (or Cmd). Both redo keys, because half the world
   learnt Ctrl+Y and the other half Ctrl+Shift+Z and neither is wrong. Shift
   is part of the key here, unlike the tools, so it is spelt into the name. */
export const HISTORY_KEYS = { z: 'undo', 'shift+z': 'redo', y: 'redo' };

/** 'undo', 'redo' or undefined, for a keydown. Alt leaves it alone. */
export function historyFor(e) {
  if (!e || !(e.ctrlKey || e.metaKey) || e.altKey) return undefined;
  const k = String(e.key).toLowerCase();
  return HISTORY_KEYS[(e.shiftKey ? 'shift+' : '') + k];
}

/* What the card says. Grouped the way a hand reaches for them, not
   alphabetically. `player` marks what a player keeps; everything else is the
   narrator's and is left out of their card rather than listed and refused. */
export const HOTKEYS = [
  ['Pointer', [
    ['S', 'Select and move', true],
    ['P', 'Pan the map', true],
    ['R', 'Ruler: measure', true],
    ['V, H', 'Select, Pan: the old keys, still good', true],
  ]],
  ['Building', [
    ['T', 'Token'],
    ['D', 'Draw'],
    ['B', 'Build rooms and doors'],
    ['L', 'Place objects: torches, lamps, furniture, your own image'],
    ['E', 'Erase'],
  ]],
  ['Panels', [
    ['M', 'The Map window'],
    ['I', 'Initiative', true],
    ['Y', 'Layers'],
    ['1 … 5', 'Initiative, Layers, Map, Monsters, Generators'],
  ]],
  ['The selection', [
    ['Arrows', 'Nudge one cell', true],
    ['Shift + arrows', 'Nudge a tenth of a cell', true],
    ['Delete', 'Remove the selection', true],
    ['Ctrl + A', 'Select everything you may move'],
    ['Ctrl + C, Ctrl + V', 'Copy the selected monsters and tokens, paste fresh copies beside them'],
  ]],
  ['Changing your mind', [
    ['Ctrl + Z', 'Undo a move, a delete, a drawing, or the map\'s place'],
    ['Ctrl + Shift + Z, Ctrl + Y', 'Redo'],
  ]],
  ['The map', [
    ['Drag empty space', 'Selection box', true],
    ['Ctrl + drag', 'Add to the selection'],
    ['Middle or right drag', 'Pan, whatever the tool', true],
    ['Right click or long press', 'A token\'s menu', true],
    ['Wheel', 'Zoom', true],
    ['Double-click empty map', 'Ping', true],
    ['Shift + drag', 'Measure, from any tool', true],
    ['Alt + double-click a token', 'Straight to the full sheet', true],
    ['Alt + drag, in Rooms', 'Remove instead of add: cut cells, take off the walls the drag crosses (trial)'],
  ]],
  ['Drawing', [
    ['Click, click, click', 'Polygon corners'],
    ['Click the first corner', 'Close the polygon'],
    ['Double-click', 'Close the polygon'],
  ]],
  ['Everywhere', [
    ['?', 'This card', true],
    ['Enter', 'Finish a polygon, or a ruler path', true],
    ['Escape', 'Drop a polygon, then the ruler, then the selection, then close things', true],
  ]],
];

/** The tool a key means, or undefined. */
export const toolFor = key => TOOL_KEYS[String(key).toLowerCase()];

/** The window a key means, or undefined. */
export const windowFor = key => WINDOW_KEYS[String(key).toLowerCase()];

