/* Dark and light.

   The CSS side is just the palette: styles/base.css redefines the same
   variables under :root[data-theme="light"], so every rule keeps working.
   The canvas cannot read CSS variables cheaply per frame, so the map's colours
   live here as two plain objects and the renderer asks for the current one.

   The choice is a per-viewer preference, so it lives in localStorage rather
   than in the saved table. table.html and index.html set data-theme from an
   inline script in <head>, before first paint, so there is no flash. */

import { normalisePair, applyAccentVars } from '../../scripts/check20/accent.js';

const KEY = 'gaslight.theme';
const CHAR_VARS = { a1: '--char-a1', a2: '--char-a2' };

/* ---- text size ----

   The same kind of thing as the theme and kept beside it: a per-viewer
   preference in localStorage, applied to :root before first paint by the
   inline script in each page's head so nothing reflows on boot.

   It is one number, `--fs`, and every font-size in the stylesheets is written
   as calc(Npx * var(--fs)). Panels do not get wider, so the largest step fits
   fewer words on a line — which is the trade, and it is the right one for
   reading a spell out at arm's length. */

const FS_KEY = 'gaslight.textsize';

export const TEXT_SIZES = [
  ['Small', .9],
  ['Normal', 1],
  ['Large', 1.12],
  ['Larger', 1.26],
];

const clampFs = v => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1.4, Math.max(.85, n)) : 1;
};

export function currentTextSize() {
  try { return clampFs(localStorage.getItem(FS_KEY) ?? 1); } catch { return 1; }
}

export function applyTextSize(v) {
  const n = clampFs(v);
  document.documentElement.style.setProperty('--fs', String(n));
  try { localStorage.setItem(FS_KEY, String(n)); } catch { /* private mode */ }
  return n;
}

/* ---- a character's own colours ----

   The companion lets a player give their character two colours, `theme:
   { a1, a2 }` on the save: the first for chrome, the second for labels.
   fromActiveSheet() carries the pair over, and the sheet rail wears it when
   that character is set — the panel's edge and top rule in the first, the
   section name and the tab's marker in the second. A character made at the
   table has no pair and keeps the table's own teal and gold.

   Only #rrggbb is accepted: the values land in a style attribute. Text drawn
   in an accent uses --char-aN-text, which the CSS picks from the
   -text-dark / -text-light pair accent.js computes (4.5:1 in each theme). */

/** The pair a character carries, or null when it has none. The logic lives in
    scripts/check20/accent.js, shared with the companion. */
export const accentPair = normalisePair;

/** Tint `el` (the sheet rail) with a character's pair, or clear it. */
export function applyAccent(el, theme) {
  if (!el) return;
  const vars = applyAccentVars(el, theme, CHAR_VARS);
  el.classList.toggle('accented', !!vars);
}

const MAPS = {
  dark: {
    grid: 'rgba(76,110,110,0.14)',
    room: 'rgba(47,79,79,0.22)',
    wall: '#d9b382',
    doorOpen: '#2f4f4f',
    doorShut: '#af8000',
    doorMark: '#ffd700',
    fog: '#04070a',
    /* A player's dark (B5 ruling): never seen is fully black, seen but not
       visible now is the same black at fogAlphaSeen. */
    fogPlayer: '#04070a',
    fogAlphaPlayer: 1,
    fogAlphaSeen: .62,
    tokenEdge: 'rgba(10,10,10,.85)',
    tokenInner: 'rgba(255,250,240,.35)',
    tokenInk: '#0a0a0a',
    tokenInkLight: '#fffaf0',
    plate: 'rgba(10,10,10,.78)',
    plateInk: '#f0e5c5',
    accent: '#ffd700',
    narrator: '#a45e3b',
    roomAdd: 'rgba(76,110,110,.4)',
    roomAddLine: '#4c6e6e',
    roomCut: 'rgba(164,94,59,.4)',
    roomCutLine: '#a45e3b',
    label: 'rgba(10,10,10,.85)',
    arrival: '#7aa6a6',            // --teal-text: the arrival spot's outline (B3)
    /* Fixtures (B18): the placed objects' wood, stone, iron, cloth and
       flame. Shades are overlays, so one set of sides serves every object. */
    fixWood: '#7a5230',
    fixWoodLight: '#9a6c40',
    fixWoodDark: '#553820',
    fixWoodDarker: '#3a2615',
    fixStone: '#8b877c',
    fixStoneLight: '#aca79a',
    fixStoneDark: '#5f5c55',
    fixMetal: '#3d4247',
    fixMetalLight: '#7f878f',
    fixGold: '#c9a227',
    fixCloth: '#7a3030',
    fixClothLight: '#d9cfb6',
    fixBooks: ['#7a3030', '#2f5a7a', '#4d6b35', '#8a6a2a'],
    fixFlame: '#ff9a2e',
    fixFlameCore: '#ffe9a0',
    fixGlow: 'rgba(255,176,72,.42)',
    fixGlowEdge: 'rgba(255,176,72,0)',
    fixInk: 'rgba(12,10,8,.85)',
    fixShade: 'rgba(0,0,0,.34)',
    fixShadeSoft: 'rgba(0,0,0,.14)',
    fixClear: 'rgba(0,0,0,0)',
  },
  light: {
    grid: 'rgba(70,95,90,0.20)',
    room: 'rgba(120,150,142,0.26)',
    wall: '#6b5a3c',
    doorOpen: '#9fb3ad',
    doorShut: '#8a6a00',
    doorMark: '#7a5c00',
    fog: '#404b50',
    fogPlayer: '#0b0e10',
    fogAlphaPlayer: 1,
    fogAlphaSeen: .6,
    tokenEdge: 'rgba(40,32,20,.75)',
    tokenInner: 'rgba(255,255,255,.45)',
    tokenInk: '#241d12',
    tokenInkLight: '#fffaf0',
    plate: 'rgba(250,245,232,.88)',
    plateInk: '#3a3020',
    accent: '#a8821a',
    narrator: '#8c4a2b',
    roomAdd: 'rgba(90,130,122,.35)',
    roomAddLine: '#5c7a72',
    roomCut: 'rgba(140,74,43,.3)',
    roomCutLine: '#8c4a2b',
    label: 'rgba(250,245,232,.9)',
    arrival: '#5c7a72',
    fixWood: '#8a5e36',
    fixWoodLight: '#b08050',
    fixWoodDark: '#654328',
    fixWoodDarker: '#4a301b',
    fixStone: '#a19d92',
    fixStoneLight: '#c4bfb2',
    fixStoneDark: '#77736b',
    fixMetal: '#4a5056',
    fixMetalLight: '#959ca3',
    fixGold: '#b38c1a',
    fixCloth: '#8c3a3a',
    fixClothLight: '#ece4cf',
    fixBooks: ['#8c3a3a', '#35648a', '#57783c', '#9a7830'],
    fixFlame: '#f08a1c',
    fixFlameCore: '#ffe48a',
    fixGlow: 'rgba(255,170,60,.38)',
    fixGlowEdge: 'rgba(255,170,60,0)',
    fixInk: 'rgba(40,30,20,.82)',
    fixShade: 'rgba(0,0,0,.28)',
    fixShadeSoft: 'rgba(0,0,0,.1)',
    fixClear: 'rgba(0,0,0,0)',
  },
};

let current = 'dark';

/** The map palette for the theme in use. */
export const mapPalette = () => MAPS[current];

export const currentTheme = () => current;

function store(name) {
  try { localStorage.setItem(KEY, name); } catch { /* private mode */ }
}

export function applyTheme(name) {
  current = name === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = current;
  const btn = document.getElementById('themeToggle');
  if (btn) {
    btn.textContent = current === 'light' ? '☾' : '☀';
    btn.title = current === 'light' ? 'Switch to dark' : 'Switch to light';
    btn.setAttribute('aria-label', btn.title);
  }
  return current;
}

/** Read what the inline <head> script already applied, and wire the toggle. */
export function initTheme(onChange = () => { }) {
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch { /* private mode */ }
  applyTheme(document.documentElement.dataset.theme || stored || 'dark');

  document.getElementById('themeToggle')?.addEventListener('click', () => {
    applyTheme(current === 'dark' ? 'light' : 'dark');
    store(current);
    onChange(current);
  });
}
