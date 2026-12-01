# Safety signals: X-card and Narrator whisper

Proposal, 2026-12-01 (Phase 4B). Nothing is built. Your calls are at the end.

## What exists today

- **Chat** is read by everyone in the room and every message names its sender. Neither signal can go there.
- **A Narrator whisper mostly exists.** A journal entry shared with one player is private (the Firestore rules enforce it), Show pops it up on that player's table or Companion, and they can answer on its thread (280 characters a line). It takes four steps (new entry, write, share, Show), Show tells the whole chat "Shown to Bryn: a journal entry", and a reply only appears in the journal.
- **A player cannot start a private message.** A token note is in the data every screen downloads, and chat Report goes to the site admins, not the table.
- **No stop signal** of any kind.

## How I would build it

- **X-card:** a button on every screen. It writes one field on the room document, `safety: { at }`, with no name in it. Every screen already listens to that document, so it can show at once. The Narrator clears it.
- **Whisper:** a Whisper button on a player's row. Type and Send: it makes a journal entry shared with that player, files it under Whispers, Shows it, and posts no chat line. Their reply goes on the thread and raises a toast for the Narrator.

Neither needs a rules change. The limits that come with that:

- Anyone signed in who has the room code could set the X field, as with other writes to the room document.
- "Narrator only" for the X would be hidden by the apps, not enforced: every screen can read the room document.
- A player could answer a whisper but not start one. Starting one needs a new `whispers` collection, a rules change and a rules publish.
- Both need a room and sign-in. A card on the table still works when the app does not.

## Layout 1: always in reach (recommended)

```
Companion top bar     Bryn   ABC123    [Init] [ X ] [gear]
Table top bar         ...                     [ X ]

When pressed, every screen:
+------------------------------------------+
|  X-card. Pause, and change course.  [OK] |
+------------------------------------------+

Narrator, Party row   Bryn   5/9    [Whisper] [View sheet]
Player                the handout pop-up, with a [Reply] line
```

One tap from any tab, and the whisper starts where the Narrator already looks. It costs one more button on a narrow phone bar.

## Layout 2: in the chat

```
Chat box      [ message ...................... ] [Send] [shield]

shield menu   X-card (no name)
              Message the Narrator

Private cards show in the chat log on those two screens only.
```

One home for anything said, and nothing new on the bars. But the X takes two taps and only from Chat, a private card can be read over a shoulder or mistaken for a public line, and "Message the Narrator" needs the rules change.

## Firestore cost

Six screens (five players and the Narrator). The free tier gives 20,000 writes and 50,000 reads a day.

| Action | Writes | Reads |
|---|---|---|
| X-card pressed | 1 | 6 |
| Narrator clears it | 1 | 6 |
| Whisper sent | 1 | 2 |
| Reply | 1 | 2 |
| Either, through a new `whispers` collection | 1 | 2, plus 1 per screen when it starts listening |

A heavy night (5 X-cards, 30 whispers, 30 replies) is about 70 writes and 180 reads: under half of one percent of a day.

## Your calls

1. **Who sees the X?** Everyone, so the table stops together (recommended), or the Narrator alone (private only with a rules change).
2. **Anonymous?** Yes (recommended): nothing stored says who pressed it.
3. **May a player start a whisper?** Replies only at first (recommended), or from the start (rules change and publish).
4. **Chat line for a whisper?** None (recommended).
5. **Layout 1 or 2?** 1 (recommended).
