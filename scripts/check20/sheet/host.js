/* What a sheet section asks of the app that mounts it (one-sheet stage 0).

   The table's section modules (gaslight/scripts/features.js, gear.js, and the
   rest) reach into the table for a handful of things: the character, a way to
   say "this changed", rolling, chat, toasts, loaded data, whether a fight is
   on, and the room (to give an item to someone). Each is listed here as one
   member of a plain object, the host, so that a section can be written once
   and mounted by the table and by the Companion alike. A section receives the
   host when it is mounted and touches nothing else of the app.

   The audit that produced this list is in gaslight/docs/notes/one-sheet-stage0.md.
   The sections already take their character as an argument and their change
   callback by injection (initGear(changed) and so on); this makes that
   explicit and adds the rest.

   The host

     getChar()                 the character, in the one shape (shape.js). The
                               section edits it in place, as the table's do,
                               then calls changed().
     changed(ch, what)         the character was edited. `what` is a short
                               hint ('res.hp', 'equipment', 'bio.name', ...)
                               the host may use to redraw less; it may be
                               ignored. The host reconciles derived numbers
                               (armor maximum, Pinned from bulk), saves, and
                               redraws. Called after every edit; never
                               debounced by the section. `what === 'text'`
                               means a text field mid-edit: the host saves
                               and does not redraw, so the keyboard and caret
                               stay where they are (S4).
     roll(spec, opts)          make a roll. `spec` is what rollCheck takes
                               (charName, label, mod, rollType, conditions,
                               attack, damage, ...). `opts` is trayModel's
                               (desc, costNote, warn, checks, ...). The host
                               shows its "ask before rolling" tray if it has
                               one, then rolls and posts. Returns nothing.
                               `opts.rolled(msg, out)`, when given, is called
                               with the posted roll once the dice have landed
                               (S7: Recover Mana needs the total), and the
                               tray's result `out` (S9: `out.spend === false`
                               when the player cast without Mana).
                               `opts.spend` { cost, optional } is passed to
                               the tray as it is. `opts.range` (B12), set on
                               attacks and spells, is the written range: a
                               host with a map offers a target pick.
     rollDice({label, formula})  a raw NdM+K roll, posted.
     say(entry)                post to the chat. `entry` is a chat message
                               without its time ({type: 'note', label, text,
                               parts, tags, rolls} or {type: 'sys', text});
                               the host stamps the time.
     toast(text)               a short message that fades.
     data(name)                a loaded data file ('spells', 'weapons',
                               'class-new', ...), or null while it loads.
     load(...names)            load them; resolves when all are there.
     inFight()                 true while an encounter is running (swapping
                               kit mid-fight costs an Off-Action).
     isNarrator()              true for the Narrator, who may edit anything.
     layout                    'pointer' or 'touch': a string, fixed for the
                               life of the mount. A section may size and space
                               by it; it must never hide a field by it.
     room()                    null when there is no live room, else
                               { uid, peers: [{ uid, name }] }.
     give(item, count, to)     send an item away: to = { kind: 'party' } or
                               { kind: 'player', uid, name }. Resolves true if
                               it was sent (the host has said why if not).

   Optional members (S6). checkHost does not ask for them; a section that
   uses one checks for it and leaves its control out when it is missing.

     pickSpecies(ch)           take the player to the shared Features chooser
                               with the species drill open (S8: the same card
                               chooser on both apps). Bio's Change button.
     previewAccent(pair)       show a colour pair { a1, a2 } while a colour
                               picker is dragged, before it is saved.
     printSheet(ch)            hand the character to the paper sheet
                               (charsheet.html) as the app always has.
     pin(pin)                  pin or unpin { kind, id, label } on the quick
                               bar (S11, the table only). With it, the
                               sections show their pin buttons (pinbtn.js).
     speaker()                 the name a chat post goes out as when it is
                               not the character's (S10: the table's Rules
                               pane posts as the chat box's speaker).
     countsRounds()            true when the app counts condition rounds
                               itself (the table's turn order does). Play
                               shows its own Round passed button only where
                               this is missing or false (S7).
     shop()                    the open shop and its room writes, or null
                               (S25; sections/shop.js says what it returns).
     turnKey()                 the turn running, `${round}:${turn}` from the
                               order, or '' with no fight (B11: a stance is
                               stamped with it, so the order can drop it as
                               the holder's next turn starts). Missing reads
                               as ''.

   Deliberately not here, because a section does not need them: the map, the
   token and its card, initiative, the roster, the rail and which section is
   open, drawing, undo, the player-mode gate. They stay in the app's shell.

   Pure: no DOM, no storage, no network. */

/** Members that are functions. */
export const HOST_FUNCTIONS = [
  'getChar', 'changed', 'roll', 'rollDice', 'say', 'toast', 'data', 'load',
  'inFight', 'isNarrator', 'room', 'give',
];

export const LAYOUTS = ['pointer', 'touch'];

/** Members a host may have; checkHost does not require them. */
export const HOST_OPTIONAL = ['pickSpecies', 'previewAccent', 'printSheet', 'countsRounds', 'speaker', 'pin', 'turnKey', 'shop'];

/**
 * Throws, naming every member that is missing or the wrong kind. Returns the
 * host so it can be used inline: `const h = checkHost(host)`.
 */
export function checkHost(host) {
  if (!host || typeof host !== 'object') throw new Error('sheet host: expected an object, got ' + (host === null ? 'null' : typeof host));
  const bad = [];
  for (const k of HOST_FUNCTIONS) if (typeof host[k] !== 'function') bad.push(`${k}() is missing`);
  for (const k of HOST_OPTIONAL) if (host[k] != null && typeof host[k] !== 'function') bad.push(`${k} must be a function when given`);
  if (!LAYOUTS.includes(host.layout)) bad.push(`layout must be 'pointer' or 'touch', not ${JSON.stringify(host.layout)}`);
  if (bad.length) throw new Error('sheet host: ' + bad.join('; '));
  return host;
}

/**
 * A host that does nothing, for tests. Every call is recorded in `calls` as
 * [name, ...args], and `ch` is the character getChar() returns. Override any
 * member by passing it in `over`.
 */
export function nullHost(ch = {}, over = {}) {
  const calls = [];
  const rec = (name, ret) => (...args) => { calls.push([name, ...args]); return typeof ret === 'function' ? ret(...args) : ret; };
  const host = {
    calls,
    getChar: rec('getChar', () => ch),
    changed: rec('changed'),
    roll: rec('roll'),
    rollDice: rec('rollDice'),
    say: rec('say'),
    toast: rec('toast'),
    data: rec('data', null),
    load: rec('load', Promise.resolve()),
    inFight: rec('inFight', false),
    isNarrator: rec('isNarrator', false),
    layout: 'pointer',
    room: rec('room', null),
    give: rec('give', Promise.resolve(false)),
    ...over,
  };
  return host;
}
