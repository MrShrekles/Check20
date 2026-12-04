/* Room codes and the link a Narrator pastes into Discord.

   Pure, and shared: the Gaslight table (gaslight/scripts/rooms.js re-exports
   these) and the Companion's Narrator page (through bridge.js) must produce
   the same link, so there is one function and not two.

   The short form `https://host/j/ABC123` is a Netlify redirect (netlify.toml)
   to the table in player mode. Where no redirect exists - localhost,
   127.0.0.1, a file: page - the long form is returned instead. */

export const normaliseCode = s => String(s || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isValidCode = s => /^[A-Z0-9]{6}$/.test(normaliseCode(s));

export const tableUrl = (code, mode) => `table.html?room=${encodeURIComponent(code)}&mode=${mode}`;

/** The room code carried by a page address, or null if it has none that is valid. */
export function codeFromSearch(search) {
  let raw = '';
  try { raw = new URLSearchParams(String(search || '')).get('room') || ''; } catch { /* no URLSearchParams */ }
  const code = normaliseCode(raw);
  return isValidCode(code) ? code : null;
}

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?$/i;

/**
 * `href` is the address of the page the link is copied from, passed in so this
 * can be tested without a browser. The result always points at player mode (a
 * Narrator's own link would hand out the build tools) and never carries the
 * query string of the page it was copied from.
 */
export function inviteUrl(code, href) {
  const c = normaliseCode(code);
  const base = String(href || '').split('?')[0].split('#')[0];
  const m = /^(https?):\/\/([^/]+)/i.exec(base);
  if (m && !LOCAL_HOST.test(m[2])) return `${m[1]}://${m[2]}/j/${encodeURIComponent(c)}`;
  const dir = base.slice(0, base.lastIndexOf('/') + 1);
  return `${dir}${tableUrl(c, 'player')}`;
}

/**
 * What a room strip says about the connection (the Companion's top bar).
 * `online` is the browser's word, `heard` whether the room has answered at
 * all, `fromCache` whether the newest answer came from the phone's own copy.
 * Offline still works: rolls and posts wait on the phone and go up later.
 * @returns {{ state: 'live'|'connecting'|'offline', label: string, title: string }}
 */
export function roomLink({ online = true, heard = false, fromCache = true } = {}) {
  if (!online) return { state: 'offline', label: 'Offline', title: 'No connection. What you do waits on this phone and reaches the room when you are back.' };
  if (!heard || fromCache) return { state: 'connecting', label: 'Connecting', title: 'Reaching the room' };
  return { state: 'live', label: 'Live', title: 'Connected to the room' };
}
