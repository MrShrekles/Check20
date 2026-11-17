# The VTT sheet as a window (design, agreed 2026-11-17)

The character sheet in the VTT stops being a column of icon buttons down the right edge (the rail) and becomes one window with the Companion's own navigation. The user's model is the Roll20 sheet popup: a window over the map that fades while you work the map, and can be popped out into its own browser window for a second screen.

Build spec: S14 in `docs/plans/build-specs.md`. Nothing here is built yet.

## What the user decided

- **Rolls go to chat**, as now. When a click needs the roll tray (Normal, Advantage, Disadvantage, modifiers), the tray opens **centred on the sheet**, in whichever window the sheet is in. The result still posts to chat.
- **Tabs are the Companion's**, the same names, order and inner tabs. The two apps should always be very similar, if not exactly the same.
- **Fade, not hide**, while the map is being used.
- **A player has one sheet window.**
- **The Narrator can open as many windows as they need** (several characters' sheets at once).
- **The basic resources sit at the top of every tab**: Wounds and Armor first, then Mana and the class resource. When the window is collapsed, that strip is what stays. You should never have to fight the sheet to find them.
- **The quick bar stays** along the bottom. Its Sheet button opens and closes the window.

## The window

```
+--------------------------------------------------------------+
| o Mara Voss   Human, Merchant, Nightshade      [pop] [-] [x] |  head: drag to move
| Wounds 12/18   Armor 5/5   Mana 3/4   Merchant Tokens 2/3    |  resource strip, on every tab
+--------------------------------------------------------------+
|   Play   |  Features & Inventory  |   Rules   |  Progression |  the Companion's nav
+--------------------------------------------------------------+
|   Play | Bio                         (inner tabs, as on the   |
|                                       Companion)             |
|   (the shared sheet sections both apps already draw)         |
|                                                          [/] |  resize corner
+--------------------------------------------------------------+
```

Tabs, from `companion/active-sheet.html` (its bottom nav), sheet parts only:

| Tab | Inner tabs |
|---|---|
| Play | Play, Bio |
| Features & Inventory | Class, Inventory, Spells |
| Rules | (none) |
| Progression | (none) |

The Companion's Chat and Journal tabs are not sheet tabs: the VTT has them in its sidebar already. If the Companion's nav changes later, the sheet window follows it.

The VTT's own Character block (place token, Initiative) stays at the top of Play, where it is now on Checks. A character still being created shows the creator in the body, with no tabs, as the rail does today.

## Docked, floating, collapsed

- It is a window of the existing window system (`gaslight/scripts/dock.js`), the same as Initiative, Layers and the Monster book. Drag it onto the right edge and it docks there (where the rail was); drag it off and it floats. Position, size and docked-or-floating are remembered per browser, as other windows are.
- Resizable, with a sensible minimum width so the shared sections are not crushed (start at about 360 px and check).
- Collapse (the window system's fold) leaves the head and the resource strip.
- Close, or the quick bar's Sheet button, shuts it. Opening it again lands on the tab last used.
- The roster and the token card open it on a named tab, as they open a rail section today (`openSheet(ch, section)` keeps its name and meaning).
- The icon column and its CSS go away.

## Fading while the map is used

- When a press starts on the map canvas (pan, zoom, dragging a token, measuring, drawing), every sheet window that sits over the map fades to about 15% opacity and stops catching the pointer, so a drag can pass straight over it. Docked or floating, both fade: both sit over the map.
- On release it comes back after a short beat (about 300 ms). Hovering the sheet brings it back at once.
- A mouse wheel zoom fades it too, and it returns a moment after the wheel stops.
- A popped-out sheet never fades: it is not over the map.
- One setting in Settings, Appearance: fade the sheet while using the map, on or off. Default on.
- The map takes its presses in one place, `gaslight/scripts/tools.js` (the canvas `pointerdown`, `pointerup` and `wheel` handlers), so a body class set there is enough for the CSS to do the fading.

## Popped out, for a second screen

- A pop out button in the head moves the sheet into its own browser window, opened by the table itself. It is the same live sheet drawn into a second window, not a copy, so nothing about saving or syncing changes.
- Closing that window puts the sheet back in the table, docked or floating as it was.
- Reloading the table closes the popped-out window (it cannot outlive the page that drew it). One click pops it out again.
- The tray, pickers, toasts and anything else the sheet opens appear in the sheet's own window, centred on the sheet.
- About 50 places in the sheet code assume the main page (`document.createElement`, `document.activeElement` for keeping focus, `document.elementFromPoint` for drag-to-reorder, click-outside listeners on `document`, `getElementById`). Each has to use the document the sheet is in. This is most of the work, which is why it is the second phase.
- The window needs the table's stylesheets and fonts copied in when it opens.
- A popup blocker allows it because it opens from a click.

## The Narrator

- The Narrator can open several sheet windows at once, one per character, and keep their read-only "View sheet" windows (`gaslight/scripts/sheetwin.js`) open as well.
- The read-only view uses the same frame: the same head, resource strip and tabs, read-only.
- A player always has exactly one.

## Phases

1. **The window** (about half a day): the window, the Companion's tabs, the resource strip, collapse, fade, remove the rail. A player's one window; the Narrator's several.
2. **Pop out** (about a day): the second browser window, and the roughly 50 main-page references.

Phase 1 is complete and useful without phase 2.

## Left to judgement while building

- Exact fade amount and delay (start at 15% and 300 ms).
- Minimum and default window size.
- Whether the resource strip shows a small bar or plain numbers (keep it tight; the HP bar keeps its strong green, orange and red).
