/* The sheet window fades while the map is being used (S14).

   A press that starts on the map canvas (pan, drag a token, measure, draw) or a
   turn of the wheel puts `map-busy` on the body; styles/sheet.css fades every
   sheet window under it and lets the pointer through, so a drag can cross the
   sheet. It comes off about 300 ms after the press ends or the wheel stops.

   The fade is a per-browser preference, like the theme: on unless switched off
   in Settings, Appearance. */

const KEY = 'gaslight.fadeSheet';
const DELAY = 300;   // ms the sheet waits before it comes back

let timer = 0;
let pressed = false;

export function fadeSheetOn() {
  try { return localStorage.getItem(KEY) !== '0'; } catch { return true; }
}

export function setFadeSheet(on) {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* no store */ }
  if (!on) clear();
}

const busy = () => {
  clearTimeout(timer);
  if (fadeSheetOn()) document.body.classList.add('map-busy');
};

function clear() {
  clearTimeout(timer);
  document.body.classList.remove('map-busy');
}

const later = () => {
  clearTimeout(timer);
  timer = setTimeout(clear, DELAY);
};

/** A press began on the map. */
export function mapPress() { pressed = true; busy(); }

/** The press ended or was cancelled. */
export function mapRelease() { pressed = false; later(); }

/** The wheel turned over the map; the sheet returns after the last turn. */
export function mapWheel() {
  busy();
  if (!pressed) later();
}
