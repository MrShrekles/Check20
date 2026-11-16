/* Distance, in Check20's own terms. No DOM, so the tests can reach it.

   A number of feet is not what anyone at the table actually asks. They ask
   "can I hit it from here", and the answer is a band: Melee, Reach, Short,
   Medium, Long. Those bands are written in `data/glossary.json` with their
   distances in the definition, so this parses them out of the rules rather
   than hardcoding a second copy that would drift the first time the numbers
   are tuned:

     Melee Range    5ft or touching.
     Reach Range    10ft.
     Short Range    Within 50ft.
     Medium Range   50-200ft.
     Long Range     200-1000ft.
     Visible Range  Within line of sight.     <- no distance, so not a band

   One cell is five feet, the same as the grid the map is drawn on. */

export const FEET_PER_CELL = 5;

/* A scene says how much ground one cell covers and what to call it. Five feet
   is the Check20 default and what a battlemap means, but a city map might be
   fifty and a world map ten miles — so the ruler asks the scene rather than
   assuming. */
export const scaleOf = scene => ({
  per: Number(scene?.scale?.per) > 0 ? Number(scene.scale.per) : FEET_PER_CELL,
  unit: String(scene?.scale?.unit || 'ft').trim() || 'ft',
  diag: diagOf(scene?.scale?.diag),
});

/* How a diagonal is counted (ruled 2026-11-15, R4). A scene picks one:

     'alt'   every second diagonal cell costs two: 5 ft, 10 ft, 5 ft, 10 ft.
             The default, and what the ruler, movement and range all use.
     'flat'  a diagonal cell costs the same as a straight one.
     'true'  the straight line, measured, not counted.

   The functions below take the way as their last argument and measure the
   straight line when it is left out, so the scene's choice has to be passed:
   `scaleOf(state).diag`. */
export const DIAGONALS = ['alt', 'flat', 'true'];
export const DIAG_LABEL = { alt: '5 ft then 10 ft', flat: '5 ft each', true: 'True distance' };
export function diagOf(v) { return DIAGONALS.includes(v) ? v : 'alt'; }

/** Cells from one point to another, `dx` and `dy` cells apart, counted the
    scene's way. Whole cells in, whole cells out for 'alt' and 'flat'. */
export function cellsAcross(dx, dy, diag = 'true') {
  const a = Math.abs(dx), b = Math.abs(dy);
  if (diag === 'flat') return Math.max(a, b);
  if (diag === 'alt') return Math.max(a, b) + Math.floor(Math.min(a, b) / 2 + 1e-9);
  return Math.hypot(a, b);
}

/* The bands are written in feet, so they only mean anything on a scene
   measured in feet. On a world map in miles, "Short range" would be a lie. */
const FOOT_WORDS = new Set(['ft', 'ft.', 'feet', 'foot']);
export const unitIsFeet = unit => FOOT_WORDS.has(String(unit || '').trim().toLowerCase());

/**
 * The range bands, ordered near to far.
 * @param {Array<{term: string, category: string, definition: string}>} entries
 *        glossary entries, as loaded
 * @returns {Array<{name: string, min: number, max: number}>}
 */
export function parseBands(entries = []) {
  const out = [];
  for (const e of entries) {
    if (String(e?.category || '').toLowerCase() !== 'range') continue;
    const def = String(e.definition || '');
    /* Every number that is a distance: "50-200ft" gives both, "Within 50ft"
       gives one, "line of sight" gives none and so is not a band. */
    const nums = [...def.matchAll(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?)\s*)?ft/gi)]
      .flatMap(m => [m[1], m[2]])
      .filter(Boolean)
      .map(Number);
    if (!nums.length) continue;
    const name = String(e.term || '').replace(/\s*range\s*$/i, '').trim() || e.term;
    out.push({
      name,
      min: nums.length > 1 ? Math.min(...nums) : 0,
      max: Math.max(...nums),
    });
  }
  return out.sort((a, b) => a.max - b.max || a.min - b.min);
}

/**
 * What to call this distance. The first band that reaches it wins, so 10ft is
 * Reach rather than Short even though both cover it — the tighter band is the
 * one a player means.
 * @returns {string} the band's name, or '' past the longest one
 */
export function bandFor(ft, bands = []) {
  if (!(ft >= 0)) return '';
  for (const b of bands) if (ft <= b.max) return b.name;
  return '';
}

/* ---- height ----

   A point may carry a third number: how far off the ground it is, in the
   scene's own unit, the same number a flying token keeps in `elev`. The map
   is flat, so x and y are measured in cells and turned into feet; the height
   is already in feet, and the two are put together as the sides of a right
   triangle. Twenty feet across and thirty up is the hypotenuse, about 36.

   A point with no third number is on the ground, which is every point the
   ruler made before this and every point it makes on empty floor. */

const heightOf = p => Number(p?.[2]) || 0;

/** Straight-line distance between two world points, in the scene's own unit,
    counting any difference in height between them. */
export const legFeet = (a, b, gridSize, per = FEET_PER_CELL, diag = 'true') => {
  const across = cellsAcross((b[0] - a[0]) / gridSize, (b[1] - a[1]) / gridSize, diag) * per;
  const up = heightOf(b) - heightOf(a);
  return up ? Math.hypot(across, up) : across;
};

/**
 * A path's total, leg by leg. Measuring around a corner is the whole reason
 * for waypoints: a token walking an L does not travel the hypotenuse.
 */
export function pathFeet(pts = [], gridSize = 50, per = FEET_PER_CELL, diag = 'true') {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += legFeet(pts[i - 1], pts[i], gridSize, per, diag);
  return total;
}

/**
 * What the height in a path adds up to, said in words: "20 ft across · 30 ft
 * up". Empty when the whole path is on one level, which is nearly always, so
 * the ruler's label only grows a line when there is something to explain.
 *
 * Across is the path walked flat, rounded to the cell like every other
 * distance here; the height is what the tokens say, unrounded.
 */
export function heightNote(pts = [], gridSize = 50, per = FEET_PER_CELL, unit = 'ft', diag = 'true') {
  let up = 0, down = 0;
  for (let i = 1; i < pts.length; i++) {
    const dz = heightOf(pts[i]) - heightOf(pts[i - 1]);
    if (dz > 0) up += dz; else down -= dz;
  }
  if (!up && !down) return '';
  const across = snapFeet(pathFeet(pts.map(p => [p[0], p[1]]), gridSize, per, diag), per);
  const n = v => Math.round(v * 10) / 10;
  const rise = up && down ? `${n(up)} ${unit} up, ${n(down)} ${unit} down`
    : up ? `${n(up)} ${unit} up` : `${n(down)} ${unit} down`;
  return `${n(across)} ${unit} across · ${rise}`;
}

/** Distance, rounded to the nearest cell, which is how a map is actually read. */
export const toCells = (ft, per = FEET_PER_CELL) => Math.round(ft / per);
export const snapFeet = (ft, per = FEET_PER_CELL) => toCells(ft, per) * per;

/**
 * The line under a measurement: how far, how many cells, and — when the scene
 * is measured in feet — what Check20 calls that distance.
 * @param {number} dist   in the scene's own unit
 * @param {Array} bands
 * @param {{per: number, unit: string}} [scale]
 * @returns {string}
 */
export function measureLabel(dist, bands = [], scale = null) {
  const { per, unit } = scale || { per: FEET_PER_CELL, unit: 'ft' };
  const rounded = snapFeet(dist, per);
  const cells = toCells(dist, per);
  const band = unitIsFeet(unit) ? bandFor(rounded, bands) : '';
  const n = Number.isInteger(rounded) ? rounded : Math.round(rounded * 10) / 10;
  return `${n} ${unit} · ${cells} ${cells === 1 ? 'cell' : 'cells'}${band ? ` · ${band}` : ''}`;
}

/* ---- the ground under an isometric grid (B12) ----

   An isometric cell is drawn as a diamond `g` wide and `g/2` high, with the
   centre of cell (col, row) at x = (col - row) * g/2, y = (col + row) * g/4
   (geometry.js). Measured straight across the screen, one cell along a row
   came out at about 2.8 ft instead of 5. The ground is the square grid the
   diamonds stand for, so a point is turned back into it before measuring:

       ground x = x + 2y = col * g,   ground y = 2y - x = row * g

   On a square grid the point is already the ground. A third number, the
   height, is carried through untouched. */
export function groundPoint(p, iso = false) {
  if (!iso || !p) return p;
  const x = +p[0] || 0, y = +p[1] || 0;
  const g = [x + 2 * y, 2 * y - x];
  return p.length > 2 ? [...g, p[2]] : g;
}

/** A path's points, on the ground. */
export const groundPath = (pts = [], iso = false) => (iso ? pts.map(p => groundPoint(p, true)) : pts);

/* ---- targeting (B12) ----

   How far a target is from the one aiming at it. Centre to centre, counted
   the way the ruler counts: `diag` is the scene's way with diagonals (R4),
   the straight line when left out.

   A token bigger than one cell reaches out from its centre: a size 2 token
   standing next to a size 1 has its centre a cell and a half away, but its
   edge is touching. So half of every cell past the first, on each token, comes
   off the distance before the height is added. Never below nothing. */

/**
 * @param {{x: number, y: number, size?: number, elev?: number}} a  the one aiming
 * @param {{x: number, y: number, size?: number, elev?: number}} b  the target
 * @param {{gridSize?: number, per?: number, iso?: boolean, diag?: string}} [opts]
 * @returns {number} the distance in the scene's own unit, unrounded
 */
export function tokenFeet(a, b, { gridSize = 50, per = FEET_PER_CELL, iso = false, diag = 'true' } = {}) {
  if (!a || !b) return NaN;
  const pa = groundPoint([+a.x || 0, +a.y || 0], iso);
  const pb = groundPoint([+b.x || 0, +b.y || 0], iso);
  const past = s => Math.max(0, (Number(s) || 1) - 1);
  const off = (past(a.size) + past(b.size)) / 2;      // cells the two bodies cover between the centres
  const dx = (pb[0] - pa[0]) / gridSize, dy = (pb[1] - pa[1]) / gridSize;
  /* Counted cell by cell, a big token's reach comes off each axis; measured
     straight, it comes off the line. */
  const cells = diag === 'true'
    ? Math.max(0, Math.hypot(dx, dy) - off)
    : cellsAcross(Math.max(0, Math.abs(dx) - off), Math.max(0, Math.abs(dy) - off), diag);
  const across = cells * per;
  const up = (Number(b.elev) || 0) - (Number(a.elev) || 0);
  return up ? Math.hypot(across, up) : across;
}

/* Words a range can be written in that set no limit a map can check. */
const OPEN_RANGE = /\b(visible|sight|known|global|unlimited|anywhere|any)\b/i;

/**
 * What a weapon's or spell's written range reaches, read against the bands.
 *
 *   "Short"            50 ft, the band's far end
 *   "Melee, Short"     the furthest of the two (a thrown weapon)
 *   "30 ft", "60feet"  as written
 *   "Touch"            Melee
 *   "Self"             no target to measure to
 *   "Visible", "Known" no limit a map can check
 *
 * @returns {{text: string, kind: 'ft'|'open'|'self'|'unread'|'none', ft: number|null, band: string}}
 */
export function writtenRange(text, bands = []) {
  const raw = String(text ?? '').trim();
  const out = { text: raw, kind: 'none', ft: null, band: '' };
  if (!raw) return out;
  let best = null, open = false, self = false;
  for (const part of raw.split(/,|\/|;|\bor\b/i)) {
    const p = part.trim().replace(/\s*range\s*$/i, '').trim();
    if (!p) continue;
    const num = p.match(/(\d+(?:\.\d+)?)\s*(?:ft\b\.?|feet\b|foot\b)/i);
    let reach = null;
    if (num) reach = { ft: Number(num[1]), band: '' };
    else {
      const name = /^touch(ing)?$/i.test(p) ? 'melee' : p.toLowerCase();
      const b = bands.find(x => String(x.name).toLowerCase() === name);
      if (b) reach = { ft: b.max, band: b.name };
      else if (name === 'melee') reach = { ft: FEET_PER_CELL, band: '' };
      else if (/^self$/i.test(p)) self = true;
      else if (OPEN_RANGE.test(p)) open = true;
    }
    if (reach && (!best || reach.ft > best.ft)) best = reach;
  }
  if (open) return { ...out, kind: 'open' };
  if (best) return { ...out, kind: 'ft', ft: best.ft, band: best.band };
  if (self) return { ...out, kind: 'self' };
  return { ...out, kind: 'unread' };
}

/**
 * What the tray says about a target: how far, the band, and whether the
 * written range reaches. Shown, never refused: `verdict` is 'out' for a
 * target past the range, and the roll is still offered.
 *
 * The distance is rounded to the cell first, as the ruler shows it, and that
 * rounded number is the one checked: what the player reads is what counts.
 * Bands and written ranges are in feet, so on a scene measured in anything
 * else only the distance is given.
 *
 * @param {number} dist   from tokenFeet, in the scene's own unit
 * @param {object} range  from writtenRange
 * @param {Array} bands
 * @param {{per: number, unit: string}} [scale]
 * @returns {{dist: number, band: string, verdict: 'in'|'out'|'open'|'self'|'', head: string, note: string}}
 */
export function targetReadout(dist, range, bands = [], scale = null) {
  const { per, unit } = scale || { per: FEET_PER_CELL, unit: 'ft' };
  const r = range || { kind: 'none', text: '' };
  if (!(dist >= 0)) return { dist: NaN, band: '', verdict: '', head: '', note: 'No distance: the one aiming has no token on this map' };
  const feet = unitIsFeet(unit);
  const snapped = snapFeet(dist, per);
  const n = Number.isInteger(snapped) ? snapped : Math.round(snapped * 10) / 10;
  const band = feet ? bandFor(snapped, bands) : '';
  const head = `${n} ${unit}${band ? ` · ${band}` : ''}`;
  let verdict = '', note = '';
  if (r.kind === 'ft') {
    const reach = r.band ? `${r.band}, ${r.ft} ft` : `${r.ft} ft`;
    if (!feet) note = `${r.text} is written in ft; this map is measured in ${unit}`;
    else {
      verdict = snapped <= r.ft ? 'in' : 'out';
      note = verdict === 'in' ? `In range (${reach})` : `Out of range (${reach})`;
    }
  } else if (r.kind === 'open') { verdict = 'open'; note = `${r.text}: no set limit`; }
  else if (r.kind === 'self') { verdict = 'self'; note = 'The range is Self'; }
  else if (r.kind === 'unread') note = `Range "${r.text}" is not one this can read`;
  else note = 'No range written';
  return { dist: snapped, band, verdict, head, note };
}

/** The readout as one line, the way the tray says it: "35 ft · Short · In range (Short, 50 ft)". */
export const readoutLine = rd => [rd?.head, rd?.note].filter(Boolean).join(' · ');

/** The tag a roll card carries for its target's distance. */
export const targetTag = rd => (rd?.head ? `${rd.head}${rd.verdict === 'out' ? ' · out of range' : ''}` : '');
