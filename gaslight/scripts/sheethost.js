/* The table as a sheet host (one-sheet S5).

   A shared sheet section (scripts/check20/sheet/sections/) reaches the app
   only through a host: the contract is scripts/check20/sheet/host.js. This is
   the table's side of it, one host per character, mapping each member onto
   what the table already does: the ask-before-rolling tray, the log, toasts,
   loaded data, the turn order for the fight flag, the room and the loot pile
   for giving, and the rail's own changed() for redrawing.

   The Companion's side is companionHost() in scripts/active-sheet.js. */

import { toast } from './dom.js';
import { get, load } from './data.js';
import { state } from './state.js';
import { session, isPlayerMode } from './session.js';
import { inTheRoom } from './sync.js';
import { addToPile, giveTo } from './loot.js';
import { rollCheck, postNote, addMsg, now, rollDice } from './chat.js';
import { askRoll } from './rolltray.js';
import { homeOf } from './sheethome.js';
import { tokenFor } from './targeting.js';
import { detach, qtyOf } from '../../scripts/check20/inventory.js';
import { glossaryEntries } from './glossary.js';
import { togglePin, MAX_PINS } from '../../scripts/check20/pins.js';
import { turnKey } from '../../scripts/check20/stances.js';

/* REF_ACTIONS is a top-level `const` in the classic script chat-cards.js:
   it lives in the page's global scope, not on `window`, so it is read by its
   bare name. The guard covers Node and the file not having loaded. */
const refActions = () => (typeof REF_ACTIONS !== 'undefined' ? REF_ACTIONS : null);   // eslint-disable-line no-undef

/** A data file for a section: the loader's cache, plus two that are not
    files the loader fetches. 'glossary' is also loaded at boot by glossary.js
    (for the hover terms), so either copy will do; 'actions' is REF_ACTIONS
    (S10, the Rules section). */
export function tableData(name) {
  if (name === 'actions') return refActions();
  if (name === 'glossary') {
    const g = get('glossary') ?? glossaryEntries();
    return Array.isArray(g) && g.length ? g : null;
  }
  return get(name) ?? null;
}

/* The room's Firebase handle, set by scripts/firebase.js; none in Node. */
const arc = () => (typeof window === 'undefined' ? null : window.__arc);

/** B12: an attack or a spell (the sections set `opts.range` on those) gets a
    target pick in the tray, measured from this character's token. */
export const aimed = (ch, opts) => (opts.range === undefined ? opts
  : { ...opts, aim: { range: opts.range, from: () => tokenFor(ch?.id) } });

/** A fight is running when the order has combatants. */
export const fightOn = () => (state.init?.list || []).length > 0;

/**
 * The host for one character. `changed` is the rail's funnel (sheet.js):
 * reconcile, redraw the rail, the roster, the token card and the map.
 */
export function tableHost(ch, changed = () => { }, homeId = ch?.id) {
  const host = {
    getChar: () => ch,
    /* 'text' is a field mid-edit (S6: Bio saves as the player types). The
       funnel would redraw the rail under the caret, and the autosave tick
       already notices the edit, so it is not called; the section calls
       changed() again, plainly, when the field is left. */
    changed: (c = ch, what) => (what === 'text' ? undefined : changed(c, what)),
    roll: (spec, opts) => askRoll(spec, { ...aimed(ch, opts || {}), home: homeOf(homeId) }, r => {
      const msg = rollCheck(r);
      // S7: what a roll's total buys (Recover Mana); S9: the tray's result
      // too, whose `spend` says whether a cast took its Mana.
      opts?.rolled?.(msg, r);
    }),
    rollDice: ({ label = '', formula = '' } = {}) => rollDice({ charName: ch.name || '', label, formula }),
    say(entry) {
      if (!entry || typeof entry !== 'object') return;
      if (entry.type === 'note') return postNote(entry);
      addMsg({ ...entry, time: now() });
    },
    toast: text => toast(text),
    /* S11: pin to the quick bar. With this member the sections show their
       pin buttons (scripts/check20/sheet/pinbtn.js). */
    pin(p) {
      const r = togglePin(ch, p);
      if (r === 'full') return toast(`The quick bar holds ${MAX_PINS}. Unpin one first.`);
      if (r) { toast(r === 'added' ? `${p.label} pinned to the quick bar` : `${p.label} unpinned`); changed(ch, 'pins'); }
    },
    data: tableData,
    load: (...names) => load(...names),
    inFight: fightOn,
    // The turn order counts condition rounds (initiative.js), so Play has no Round passed here.
    countsRounds: () => true,
    // B11: the turn a stance is taken in, so the order drops it at the holder's next turn.
    turnKey: () => turnKey(state.init?.round, state.init?.turn, fightOn()),
    isNarrator: () => !isPlayerMode(),
    layout: 'pointer',
    room() {
      const a = arc();
      if (!session.room || !a?.db) return null;
      return {
        uid: a.uid || '',
        peers: inTheRoom().filter(p => p.uid !== a.uid).map(p => ({ uid: p.uid, name: p.name || 'Player', player: p.player || '' })),
      };
    },
    /* Sent first; off the sheet only once loot.js says it went. */
    async give(item, count, to = { kind: 'party' }) {
      const a = arc();
      if (!session.room || !a?.db) { toast('Join a room to give items to your party.'); return false; }
      const me = ch.name || 'A player';
      const have = qtyOf(item);
      const n = Math.min(have, Math.max(1, Math.floor(+count) || have));
      const ok = to.kind === 'party'
        ? await addToPile(item, n, { via: 'party', fromName: me, fromUid: a.uid || '', toName: 'the party' })
        : await giveTo(to.uid, item, me, { count: n, toName: to.name });
      if (!ok) return false;                // loot.js has already said why
      const r = detach(ch, item, n, { name: me });
      if (r.swap && fightOn()) addMsg({ type: 'sys', text: r.swap, time: now() });
      const where = to.kind === 'party' ? 'the party inventory' : to.name;
      addMsg({ type: 'sys', text: `${me} gave ${item.name}${n > 1 ? ` x${n}` : ''} to ${where}.`, time: now() });
      toast(`${item.name}${n > 1 ? ` x${n}` : ''} given to ${where}`);
      changed(ch, 'equipment');
      return true;
    },
  };
  return host;
}
