/* What a condition looks like on the token itself.

   The pips along the bottom of a token say THAT something is wrong and what
   kind of trouble it is. They do not say which: a red pip is Bleeding or
   Broken or Pinned, and the card is where you find out. A few conditions are
   worth seeing without the card, because they change how you read the map:
   something bleeding is running out of time, something prone is on the floor,
   and something invisible is not where the others think it is.

   So those few change how the token is drawn. One table, keyed by the names in
   `data/conditions.json`, so adding a look is one line and a condition that is
   not in the data cannot be given one by accident (the tests read the data
   and check every key here is in it).

   **Burning is not here.** The roadmap asked for it to flicker, but Check20
   has no Burning condition — fire is a damage type in `damage.json`, not a
   condition anyone can carry. Inventing one would put it in the picker, in
   Press On and on the phone, all of which would be lying. The day the data
   grows one, it is a line in this table and a flicker in the renderer.

   No DOM and no imports: the maths is tested, and the two things it asks the
   browser (a stored preference, and whether the viewer has asked for less
   motion) are guarded so Node can load it. */

/**
 * The look each condition gets.
 *
 *   drip   drops falling from the lower edge, in blood red
 *   flat   the disc lies down: squashed and tipped, everything ringing it too
 *   ghost  the token is see-through behind a dashed outline; `faint` is
 *          harder to see than `phase`, since Invisible is about being missed
 *          and Intangible is about being passed through
 */
export const CONDITION_FX = {
  Bleeding: { drip: true },
  Prone: { flat: true },
  Invisible: { ghost: 'faint' },
  Intangible: { ghost: 'phase' },
};

/** How far a prone token is squashed, and which way it tips, in radians. */
export const PRONE = { squash: 0.62, tilt: -0.22 };

/** How see-through a ghost is. The outline stays at full strength. */
export const GHOST_ALPHA = { faint: 0.34, phase: 0.5 };   // Intangible: half (user, 2026-11-28)

/** The outline's dash, in screen pixels, per kind of ghost. */
export const GHOST_DASH = { faint: [3, 4], phase: [7, 4] };

/**
 * Everything a list of conditions asks of the drawing, merged. A token that is
 * both Invisible and Intangible is the fainter of the two ghosts, because
 * being hard to see is the part a viewer cannot otherwise tell.
 * @param {string[]} names
 * @returns {{drip: boolean, flat: boolean, ghost: ''|'faint'|'phase'}}
 */
export function fxFor(names = []) {
  const out = { drip: false, flat: false, ghost: '' };
  for (const n of names || []) {
    const fx = CONDITION_FX[n];
    if (!fx) continue;
    if (fx.drip) out.drip = true;
    if (fx.flat) out.flat = true;
    if (fx.ghost && out.ghost !== 'faint') out.ghost = fx.ghost;
  }
  return out;
}

/** Whether there is anything to draw at all. */
export const hasFx = fx => !!(fx && (fx.drip || fx.flat || fx.ghost));

/** Whether any of it moves. Lying down does not; dripping and the ghost's
    crawling outline do. Only these need the frame loop. */
export const fxMoves = fx => !!(fx && (fx.drip || fx.ghost));

/* ---- the drops ----

   Three of them, a third of a cycle apart so one is always falling. Each
   starts inside the lower half of the disc, falls a little under a radius and
   fades on the way, then starts again. Everything is in units of the token's
   radius so the same drip reads the same at any zoom.

   Holding still (the viewer asked for less motion) freezes each drop part of
   the way down rather than hiding them: the drops are the information, the
   falling is decoration. */

const DROP_X = [-0.38, 0.06, 0.42];
const DRIP_PERIOD = 1.5;          // seconds for one drop to fall
const STILL_PHASE = [0.2, 0.55, 0.35];

/**
 * Where each drop is, as offsets from the token's centre in radii.
 * @param {number} t        seconds, from the shared clock
 * @param {boolean} [still] true to freeze them
 * @returns {Array<{x: number, y: number, size: number, alpha: number}>}
 */
export function drops(t, still = false) {
  return DROP_X.map((x, i) => {
    const phase = still ? STILL_PHASE[i] : (((t / DRIP_PERIOD) + i / DROP_X.length) % 1 + 1) % 1;
    return {
      x,
      y: 0.62 + phase * 0.85,
      size: 0.11 * (1 - phase * 0.35),
      alpha: Math.max(0, 1 - phase) * 0.9,
    };
  });
}

/** The ghost outline's dash offset, so it crawls round the token. Still is
    zero, which is a dashed ring that does not move. */
export const ghostCrawl = (t, still = false) => (still ? 0 : -((t * 10) % 1000));

/* ---- the viewer's say ----

   Two separate things, and they do different jobs.

   **The setting** turns the whole lot off, kept per browser like the theme:
   it is about this screen, not the table. Off, a token is drawn plain and the
   pips carry the conditions alone, the way they always did.

   **Reduced motion** is the operating system's "please stop moving things".
   It keeps every look but holds it still: drops frozen part-way, the ghost's
   outline not crawling. Neither of those then asks for the frame loop, so a
   map full of bleeding goblins costs nothing until something else moves. */

const KEY = 'gaslight.condfx';

const store = () => {
  try { return globalThis.localStorage || null; } catch { return null; }
};

let enabledCache = null;

/** Whether conditions change how a token is drawn, on this screen. On by default. */
export function condFxEnabled() {
  if (enabledCache === null) {
    try { enabledCache = store()?.getItem(KEY) !== 'off'; } catch { enabledCache = true; }
  }
  return enabledCache;
}

export function setCondFxEnabled(on) {
  enabledCache = !!on;
  try {
    if (on) store()?.removeItem(KEY);
    else store()?.setItem(KEY, 'off');
  } catch { /* private mode: it holds for this tab */ }
}

/* One MediaQueryList, asked once and read every frame — reading `.matches` is
   a property, not a fresh query. */
let motionQuery;
const reducedQuery = () => {
  if (motionQuery === undefined) {
    try { motionQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') || null; }
    catch { motionQuery = null; }
  }
  return motionQuery;
};

/** True when the viewer has asked their system for less motion. */
export const reducedMotion = () => !!reducedQuery()?.matches;

/** Repaint when the system setting flips mid-session. */
export function onReducedMotionChange(fn) {
  reducedQuery()?.addEventListener?.('change', fn);
}
