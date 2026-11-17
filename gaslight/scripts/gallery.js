/* Stored images (S1, R14): everything kept in this browser, with its size, who
   uses it, and a way to delete what nothing does.

   The store (mapstore.js) holds battlemaps, props, shared-map copies and token
   pictures in one place. It never tidies itself, because a key nothing in THIS
   table uses may belong to a table saved in a file not opened today. So the
   narrator tidies it, here, with a confirm before anything goes. */

import { $, esc, toast } from './dom.js';
import { state } from './state.js';
import { syncActiveScene } from './scenes.js';
import { listMaps, getMap, deleteMap, prettyBytes } from './mapstore.js';
import { releaseLocal } from './backdrop.js';
import { imageUsage, unusedKeys, usedByText } from './tokenart.js';

let el = null;
let urls = [];
const THUMB_MAX = 4 * 1024 * 1024;   // a bigger file is not decoded just for a thumbnail

function ensure() {
  if (el) return el;
  el = document.createElement('div');
  el.id = 'imageGallery';
  el.className = 'gallerydlg';
  document.body.appendChild(el);
  el.addEventListener('click', onClick);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && el.classList.contains('on')) closeGallery(); });
  return el;
}

export function closeGallery() {
  if (!el) return;
  el.classList.remove('on');
  for (const u of urls) URL.revokeObjectURL(u);
  urls = [];
}

export async function openGallery() {
  ensure();
  el.classList.add('on');
  await paint();
}

const kindText = r => (r.kind === 'token' ? 'token picture' : 'map');

async function paint() {
  syncActiveScene();   // the open scene's items are the live ones
  const rows = await listMaps();
  const use = imageUsage(state.scenes, state.sceneId, state.items);
  const total = rows.reduce((n, r) => n + (r.bytes || 0), 0);
  const free = unusedKeys(rows, use);
  for (const u of urls) URL.revokeObjectURL(u);
  urls = [];

  const thumbs = await Promise.all(rows.map(async r => {
    if ((r.bytes || 0) > THUMB_MAX) return '';
    const rec = await getMap(r.key);
    if (!rec?.blob) return '';
    const u = URL.createObjectURL(rec.blob);
    urls.push(u);
    return u;
  }));

  el.innerHTML = `
    <div class="galbox">
      <div class="galhead">
        <b>Stored images</b>
        <span class="galtotal">${rows.length} image${rows.length === 1 ? '' : 's'}, ${prettyBytes(total)}</span>
        <button class="icobtn" data-gal="close" title="Close">
          <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="galbar">
        <button type="button" class="tbbtn" data-gal="unused"${free.length ? '' : ' disabled'}>Delete unused (${free.length})</button>
        <span class="galhint">Kept in this browser only. An image no scene or token here uses may still
          belong to a table saved in a file, so nothing is deleted without asking.</span>
      </div>
      <div class="gallist">
        ${rows.length ? rows.map((r, i) => `
          <div class="galrow" data-key="${esc(r.key)}">
            ${thumbs[i] ? `<img class="galthumb" src="${thumbs[i]}" alt="">` : '<span class="galthumb none"></span>'}
            <div class="galinfo">
              <b>${esc(r.name || '(no name)')}</b>
              <small>${kindText(r)} &middot; ${r.w || '?'}x${r.h || '?'} &middot; ${prettyBytes(r.bytes || 0)}
                &middot; ${esc(usedByText(use.get(r.key)))}</small>
            </div>
            <button type="button" class="tbbtn del" data-gal="del">Delete</button>
          </div>`).join('') : '<p class="galempty">Nothing is stored in this browser.</p>'}
      </div>
    </div>`;
}

async function remove(keys, what) {
  let n = 0;
  for (const k of keys) {
    if (await deleteMap(k)) { releaseLocal(k); n++; }
  }
  toast(`${n} ${what} deleted`);
  await paint();
}

async function onClick(e) {
  const b = e.target.closest('[data-gal]');
  if (!b) { if (e.target === el) closeGallery(); return; }
  const act = b.dataset.gal;
  if (act === 'close') return closeGallery();

  syncActiveScene();
  const rows = await listMaps();
  const use = imageUsage(state.scenes, state.sceneId, state.items);

  if (act === 'unused') {
    const keys = unusedKeys(rows, use);
    if (!keys.length) return;
    if (!confirm(`Delete ${keys.length} unused image${keys.length === 1 ? '' : 's'}? This cannot be undone.`)) return;
    return remove(keys, keys.length === 1 ? 'image' : 'images');
  }
  if (act === 'del') {
    const key = b.closest('[data-key]')?.dataset.key;
    const r = rows.find(x => x.key === key);
    if (!r) return;
    const u = use.get(key);
    const said = u && (u.maps || u.tokens)
      ? `"${r.name || 'This image'}" is used by ${usedByText(u)}. Delete it anyway? They will lose their picture.`
      : `Delete "${r.name || 'this image'}"?`;
    if (!confirm(said)) return;
    return remove([key], 'image');
  }
}
