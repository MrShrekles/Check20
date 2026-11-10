/* Live two-way character sync: the per-field merge (one-sheet stage S2).

   Both apps write the same cloud character (users/{uid}/characters/{id}),
   and either may be open while the other edits. Writing a whole character
   back would undo whatever the other app did meanwhile, and writing only the
   vitals (as G2.2 did) left everything else one-way. So a character is cut
   into small units, each unit carries the time it was last changed, and two
   copies are merged unit by unit: the newer change wins, and two edits to
   different units both survive.

   ── Units ────────────────────────────────────────────────────────────────

   A unit is a path, written with '/' between the parts:
     res/hp/current, res/mana/flat, res/custom      resources, by field
     checks/agi/mod, checks/agi/bonus               checks, by field
     progression/xp, progression/gains, ...         progression, by part
     recovery/poDesc, ...                           recovery, by part
     featureOverrides/<feature key>                 one feature's edits
     name, equipment, theme, conditions, ...        everything else, whole

   Never a unit, because each app works them out for itself, from the same
   shared rules (armor since S3, from gear plus the synced res/armor/bonus):
   the four maxima (res/hp/max, res/mana/max,
   res/armor/max, res/classRes/max) and every check's armorBonus. Never a unit
   either, because they belong to one device or one load: LOCAL below.

   ── Stamps ───────────────────────────────────────────────────────────────

   `ch.stamps` is { unit: ms }. It rides in the character like any other
   field. A stamp is written when a unit's value differs from the copy the
   app last settled on (its baseline), never for a copy that arrived from
   the other app. A unit that was removed keeps its stamp, so the removal
   wins over an older value on the other side.

   A unit one copy has and the other lacks, with no stamp on either side, is
   kept: the other app has never heard of it, which is not a removal.

   Other ties (the same stamp, or neither side stamped: a character saved before
   this existed, or a value one app normalises differently) go to the other
   side, the copy that came in. The app then settles on what it holds after
   its own redraw, without stamping, so a difference in how the two apps
   write a value never turns into a change that bounces back and forth.

   The clocks are the devices' own. Two edits to the same unit within a
   clock's error of each other: the later clock wins.

   Pure: no DOM, no storage, no network. */

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

/** Keys that belong to one device or one load, never synced. */
export const LOCAL = new Set(['id', 'open', 'draft', 'fromActiveSheet', 'chat', 'rollLog',
  'savedAt', 'stamps', 'featTab', 'shape']);

/** Worked out by each app, never synced. */
const DERIVED = new Set(['res/hp/max', 'res/mana/max', 'res/armor/max', 'res/classRes/max']);
const derived = id => DERIVED.has(id) || /^checks\/[^/]+\/armorBonus$/.test(id);

/* Split one level below the top. res and checks go two levels where the
   value is an object (res/custom is an array, so it stays whole). */
const SPLIT = new Set(['progression', 'recovery', 'featureOverrides']);
const SPLIT2 = new Set(['res', 'checks']);

/** JSON with sorted keys, so the same value written two ways compares equal. */
export function stable(v) {
  if (Array.isArray(v)) return `[${v.map(x => (x === undefined ? 'null' : stable(x))).join(',')}]`;
  if (isObj(v)) {
    return `{${Object.keys(v).sort().filter(k => v[k] !== undefined)
      .map(k => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

/**
 * A character's units: Map of id to { path, v } where v is the value's
 * stable JSON. Absent and undefined values are not units.
 */
export function unitsOf(ch) {
  const out = new Map();
  const put = (path, v) => {
    if (v === undefined) return;
    const id = path.join('/');
    if (derived(id)) return;
    out.set(id, { path, v: stable(v) });
  };
  for (const [k, v] of Object.entries(isObj(ch) ? ch : {})) {
    if (LOCAL.has(k)) continue;
    if (SPLIT2.has(k) && isObj(v)) {
      for (const [k2, v2] of Object.entries(v)) {
        if (isObj(v2)) for (const [k3, v3] of Object.entries(v2)) put([k, k2, k3], v3);
        else put([k, k2], v2);
      }
    } else if (SPLIT.has(k) && isObj(v)) {
      for (const [k2, v2] of Object.entries(v)) put([k, k2], v2);
    } else {
      put([k], v);
    }
  }
  return out;
}

const maxStamps = (a, b) => {
  const out = { ...(isObj(a) ? a : {}) };
  for (const [k, t] of Object.entries(isObj(b) ? b : {})) if (!(out[k] >= t)) out[k] = t;
  return out;
};

/** A copy fit to write to the cloud: no device or load keys (stamps and the
    shape marker stay; savedAt is the writer's to set). */
export function withoutLocal(ch) {
  const out = clone(ch) || {};
  for (const k of LOCAL) if (k !== 'stamps' && k !== 'shape') delete out[k];
  return out;
}

/** Do two copies hold the same value in every unit? (Stamps, local keys and
    derived numbers aside.) An app skips a redraw when they do. */
export function sameUnits(a, b) {
  const ua = unitsOf(a), ub = unitsOf(b);
  if (ua.size !== ub.size) return false;
  for (const [id, u] of ua) if (ub.get(id)?.v !== u.v) return false;
  return true;
}

/** The newest stamp on a character, or 0. */
export const lastStamp = ch => Math.max(0, ...Object.values(isObj(ch?.stamps) ? ch.stamps : {}).map(Number).filter(Number.isFinite));

/**
 * Stamp what changed between the baseline `prev` and `next`. Writes
 * `next.stamps` (prev's and next's stamps, the newer of each, plus `now`
 * on every unit that differs) and returns the ids that changed.
 * @param {object|null} prev   the copy the app last settled on
 * @param {object} next        the copy it holds now; its stamps are written
 * @param {number} [now]
 * @returns {string[]}
 */
export function stampChanges(prev, next, now = Date.now()) {
  const stamps = maxStamps(prev?.stamps, next?.stamps);
  const changed = [];
  if (prev) {
    const pu = unitsOf(prev), nu = unitsOf(next);
    for (const id of new Set([...pu.keys(), ...nu.keys()])) {
      if (pu.get(id)?.v !== nu.get(id)?.v) { stamps[id] = now; changed.push(id); }
    }
  }
  next.stamps = stamps;
  return changed;
}

function setPath(obj, path, value) {
  let o = obj;
  for (let i = 0; i < path.length - 1; i++) {
    if (!isObj(o[path[i]])) {
      if (value === undefined) return;     // nothing there to remove
      o[path[i]] = {};
    }
    o = o[path[i]];
  }
  const last = path[path.length - 1];
  if (value === undefined) delete o[last]; else o[last] = value;
}

/**
 * Merge `remote` into `local`, unit by unit. Neither argument is changed.
 *
 * Everything that is not a unit (LOCAL keys, derived numbers) is local's.
 * A unit both copies hold the same is left alone. Otherwise the newer stamp
 * wins; a tie goes to remote.
 *
 * @returns {{ merged: object, tookRemote: string[], keptLocal: string[] }}
 *   tookRemote: units where remote's value was taken (the app must redraw);
 *   keptLocal: units where local's newer value differs from remote's (remote
 *   needs a write).
 */
export function mergeChars(local, remote) {
  const merged = clone(local) || {};
  if (!remote) return { merged, tookRemote: [], keptLocal: [...unitsOf(local).keys()] };
  const ul = unitsOf(local), ur = unitsOf(remote);
  const sl = isObj(local?.stamps) ? local.stamps : {};
  const sr = isObj(remote?.stamps) ? remote.stamps : {};
  const tookRemote = [], keptLocal = [];
  for (const id of new Set([...ul.keys(), ...ur.keys()])) {
    const a = ul.get(id), b = ur.get(id);
    if (a?.v === b?.v) continue;
    const tl = Number(sl[id]) || 0, tr = Number(sr[id]) || 0;
    if (tl > tr) { keptLocal.push(id); continue; }
    /* Absent on one side with nobody having stamped it: the other app has
       simply never heard of it (the table's token colour). That is not a
       removal, so the value is kept, and is not a reason to write. */
    if (tl === tr && !tl && !b) continue;
    setPath(merged, (b || a).path, b ? JSON.parse(b.v) : undefined);
    tookRemote.push(id);
  }
  merged.stamps = maxStamps(sl, sr);
  const at = Math.max(Number(local?.savedAt) || 0, Number(remote?.savedAt) || 0);
  if (at) merged.savedAt = at;
  return { merged, tookRemote, keptLocal };
}
