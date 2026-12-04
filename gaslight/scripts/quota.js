/* What the room is actually costing, measured rather than guessed.

   "How many people can be in a room" has no answer from the architecture
   diagram. The listeners are all live snapshots, so what a table costs depends
   on how much the narrator moves things, how much the party talks, and how
   many screens are reading it — and the only honest way to answer is to count
   the real traffic on a real table.

   ── What is counted, and why wrapping ────────────────────────────────────

   This wraps `window.__arc` once, at boot, rather than calling a counter at
   each of the dozen places that read or write. A counter sprinkled through
   call sites undercounts the moment somebody adds a thirteenth, and a meter
   that undercounts is worse than no meter: it is false confidence about the
   one number you went looking for. Wrapping the shim cannot miss a call,
   because there is nowhere else to make one.

   A **read** is one document delivered. `onSnapshot` on a collection of
   eighty chat messages is eighty reads on the first delivery and one per
   change after that, which is exactly how Firestore bills it — and getting
   that second half right is the whole difficulty. See `readsIn`.

   A **write** is one `setDoc`, `updateDoc` or `deleteDoc`. A batch counts as
   the number of operations in it.

   ── The numbers it is measured against ───────────────────────────────────

   Firestore's free tier, per day, per project:

     50,000 document reads
     20,000 document writes
     20,000 document deletes
      1 GiB stored
     10 GiB egress a month

   The project pays nothing and is meant to keep paying nothing, so these are
   the limits that matter, not the ones on the paid plan. */

const LIMITS = { reads: 50_000, writes: 20_000, deletes: 20_000 };

/* A day, for quota purposes, is Pacific time — that is when Firebase resets
   its counters. Working it out here rather than assuming midnight local means
   a table in Europe is not told it has a fresh budget eight hours early. */
const PACIFIC = 'America/Los_Angeles';

const state = {
  reads: 0,
  writes: 0,
  deletes: 0,
  since: Date.now(),
  /* Counted separately because it answers a different question. Reads tell you
     what the table costs; snapshots tell you how chatty the narrator's side
     is, which is the thing a narrator can actually change. */
  snapshots: 0,
  installed: false,
};

let onChange = () => { };
export const onMeter = fn => { onChange = fn; };

/** Everything counted so far this session. */
export const meter = () => ({ ...state, elapsedMs: Date.now() - state.since });

/** Start again, for a measured run. */
export function resetMeter() {
  state.reads = 0; state.writes = 0; state.deletes = 0; state.snapshots = 0;
  state.since = Date.now();
  onChange();
}

/* Repainting a panel on every delivered document would make the meter the
   most expensive thing in the room. Once a second is plenty for a number
   somebody is watching. */
let pending = null;
function changed() {
  if (pending) return;
  pending = setTimeout(() => { pending = null; onChange(); }, 1000);
}

/**
 * Count every read and write the app makes.
 *
 * Call once, after Firebase has resolved and before anything starts
 * listening. Wrapping twice would double every number, so it refuses.
 */
/**
 * How many reads one delivered snapshot is.
 *
 * **Not `snap.docs.length`.** That is the size of the whole result, and
 * Firestore charges for the whole result exactly once — on the first delivery.
 * Every delivery after that is billed per document that actually CHANGED, and
 * `docChanges()` is that list. It also returns everything as `added` on the
 * first delivery, so one expression is right for both.
 *
 * Counting `docs.length` instead reads a five-player presence collection as
 * five reads every time one person's heartbeat lands, when Firestore charges
 * one. On the listener that fires most often, that is a fivefold overcount of
 * the number the meter exists to report.
 *
 * A metadata-only delivery changes no documents and costs nothing, which falls
 * out of the same rule.
 */
export function readsIn(snap) {
  if (typeof snap?.docChanges === 'function') return snap.docChanges().length;
  return snap?.docs ? snap.docs.length : 1;
}

export function installMeter(a = window.__arc) {
  if (!a || state.installed) return false;
  state.installed = true;

  const onSnap = a.onSnapshot;
  a.onSnapshot = (ref, next, ...rest) => {
    /* The callback form varies: some callers pass an observer object. Only the
       function form is wrapped, and the rest is handed through untouched —
       counting is not worth changing how anything else behaves. */
    if (typeof next !== 'function') return onSnap(ref, next, ...rest);
    return onSnap(ref, snap => {
      state.reads += readsIn(snap);
      state.snapshots += 1;
      changed();
      return next(snap);
    }, ...rest);
  };

  for (const [name, bucket] of [['setDoc', 'writes'], ['updateDoc', 'writes'], ['deleteDoc', 'deletes']]) {
    const real = a[name];
    if (typeof real !== 'function') continue;
    a[name] = (...args) => { state[bucket] += 1; changed(); return real(...args); };
  }

  for (const [name, bucket] of [['getDoc', 'reads'], ['getDocs', 'reads']]) {
    const real = a[name];
    if (typeof real !== 'function') continue;
    a[name] = async (...args) => {
      const out = await real(...args);
      /* A one-off fetch IS charged for everything it returns, every time —
         there is no previous delivery to compare against, so this one really
         is `docs.length`. */
      state[bucket] += out?.docs ? out.docs.length : 1;
      changed();
      return out;
    };
  }

  return true;
}

/* ---- what the numbers mean ---- */

/** How far through today's allowance one bucket is, 0..1. */
export const usedFraction = (n, key) => Math.min(1, (n || 0) / (LIMITS[key] || 1));

export const limitFor = key => LIMITS[key] || 0;

/**
 * Reads per hour at the rate seen so far.
 *
 * Returns null under a minute of data: a rate worked out from eight seconds of
 * a narrator dragging a token says the table will run out before lunch, which
 * is nonsense and the kind of nonsense people act on.
 */
export function perHour(n, elapsedMs) {
  if (!(elapsedMs > 60_000)) return null;
  return Math.round((n / elapsedMs) * 3_600_000);
}

/**
 * How long today's allowance lasts at this rate, in hours.
 *
 * The number a narrator actually wants before inviting eleven people: not
 * "what is the limit" but "does this session finish before I hit it".
 */
export function hoursLeft(n, elapsedMs, key) {
  const rate = perHour(n, elapsedMs);
  if (!rate) return null;
  const left = Math.max(0, LIMITS[key] - n);
  return left / rate;
}

/**
 * What one more screen costs.
 *
 * Every listener gets its own copy of every document, so reads scale with the
 * number of people and writes do not. With the players already in the room
 * counted, this is the per-person share — and multiplying it is how you answer
 * "can we do twenty" without inviting twenty people.
 */
export function perScreen(reads, screens) {
  const n = Math.max(1, screens || 1);
  return Math.round(reads / n);
}

/** When today's counters reset, as a local time string. */
export function resetsAt() {
  const now = new Date();
  const there = new Date(now.toLocaleString('en-US', { timeZone: PACIFIC }));
  const midnight = new Date(there);
  midnight.setHours(24, 0, 0, 0);
  const ms = midnight - there;
  const back = new Date(now.getTime() + ms);
  return back.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
