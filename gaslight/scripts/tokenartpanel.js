/* The Picture panel: a token's art, with room to place it (S1, R14).

   Token settings is a small popup; a picture needs a proper preview to slide
   and zoom in, so it has its own panel down the right side of the map, opened
   from token settings' Picture button. It shows the disc with the whole
   picture faint behind it, so you can see what the disc crops.

   The picture is shrunk on the way in (tokenart.js, 256 px) and kept in the
   same IndexedDB store the maps use (mapstore.js), so it lives in this browser
   only. The token carries the key; a screen without the image draws the plain
   disc. Nothing is uploaded. */

import { $, esc, toast } from './dom.js';
import { requestDraw } from './view.js';
import { putMap, putMapAt, getMap } from './mapstore.js';
import { publishSoon } from './sync.js';
import {
  cleanArt, makeArt, fitSize, artRect, ART_MAX, ZOOM_MIN, ZOOM_MAX, bookArtSrc, bookArtKey,
} from './tokenart.js';

/* ---- getting a picture in ---- */

/** A picture drawn down to at most ART_MAX on its long side, as WebP (PNG where WebP is not offered). */
export async function shrinkImage(file) {
  const bmp = await createImageBitmap(file);
  const { w, h } = fitSize(bmp.width, bmp.height, ART_MAX);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const asBlob = type => new Promise(res => cv.toBlob(b => res(b), type, .9));
  let blob = await asBlob('image/webp');
  if (!blob || blob.type !== 'image/webp') blob = await asBlob('image/png');
  if (!blob) throw new Error('That picture could not be shrunk.');
  return { blob, w, h };
}

/** Put a picture on a token: shrunk, kept, and worn. Resolves to the new art, or null. */
export async function setTokenArt(it, file) {
  if (!it || !String(file?.type || '').startsWith('image/')) {
    toast('That is not a picture.');
    return null;
  }
  try {
    const { blob, w, h } = await shrinkImage(file);
    const key = await putMap(blob, { name: file.name || 'Token picture', w, h, kind: 'token' });
    it.art = makeArt(key, w, h);
    requestDraw();
    publishSoon();
    return it.art;
  } catch (err) {
    toast(err?.message || 'That picture could not be used.');
    return null;
  }
}

/**
 * A monster book picture, stored the way a chosen one is, ready for a new
 * token to wear. Fetched each time so a changed file shows; offline, the copy
 * already stored is used. Resolves to the art, or null.
 */
export async function loadBookArt(art, name) {
  const src = bookArtSrc(art);
  if (!src) return null;
  const key = bookArtKey(art);
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { blob, w, h } = await shrinkImage(await res.blob());
    await putMapAt(key, blob, { name, w, h, kind: 'token' });
    return makeArt(key, w, h);
  } catch (err) {
    const kept = await getMap(key);
    if (kept) return makeArt(key, kept.w, kept.h);
    console.warn('[monster art]', src, err);
    toast(`${name}: its picture could not be loaded.`);
    return null;
  }
}

/* ---- the panel ---- */

const SIZE = 240;        // preview square, in pixels
const DISC = 100;        // the disc's radius in the preview

let el = null;
let target = null;
let onChange = () => { };
let before = null;       // the token's art as it was when the panel opened, for Cancel
let img = null;          // the decoded picture for the preview
let imgKey = '';
let imgUrl = '';

export const artTarget = () => target;

function ensure() {
  if (el) return el;
  el = document.createElement('div');
  el.id = 'tokenArt';
  el.className = 'tokenart';
  $('stage').appendChild(el);
  return el;
}

export function hideTokenArt() {
  target = null;
  if (el) el.classList.remove('on');
  if (imgUrl) URL.revokeObjectURL(imgUrl);
  img = null; imgKey = ''; imgUrl = '';
}

/** Open the panel on a token. `changed` is called after every edit. */
export function showTokenArt(it, { changed = () => { } } = {}) {
  if (!it) return;
  ensure();
  if (target !== it) { img = null; imgKey = ''; before = it.art ? { ...it.art } : null; }
  target = it;
  onChange = changed;
  draw();
  el.classList.add('on');
}

function draw() {
  const art = cleanArt(target?.art);
  el.innerHTML = `
    <div class="tahead">
      <b>Picture: ${esc(target.name || 'Token')}</b>
      <button class="icobtn" data-ta="close" title="Close">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="tabody">
      <canvas class="tapreview" width="${SIZE}" height="${SIZE}"
        title="${art ? 'Drag to place the picture inside the disc' : 'Choose a picture, or drop one here'}"></canvas>
      <div class="tarow">
        <button type="button" class="tbbtn" data-ta="choose">${art ? 'Change picture' : 'Choose picture'}</button>
        <button type="button" class="tbbtn" data-ta="remove"${art ? '' : ' disabled'}>Remove</button>
        <input type="file" data-ta="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
      </div>
      <div class="tarow">
        <span class="telbl">Zoom</span>
        <input type="range" data-ta="zoom" min="${ZOOM_MIN}" max="${ZOOM_MAX}" step="0.05" value="${art ? art.zoom : 1}"${art ? '' : ' disabled'}>
        <span class="taval" data-ta="zoomval">${art ? art.zoom.toFixed(2) : '1.00'}x</span>
        <button type="button" class="tbbtn" data-ta="reset"${art ? '' : ' disabled'} title="Centre it and set zoom to 1">Reset</button>
      </div>
      <p class="tehint">Shrunk to ${ART_MAX} px and kept in this browser only. A screen that
        does not have it shows the plain disc.</p>
      <div class="tarow taend">
        <button type="button" class="tbbtn" data-ta="cancel" title="Put the picture back the way it was">Cancel</button>
        <button type="button" class="tbbtn taok" data-ta="done">Done</button>
      </div>
    </div>`;
  wire();
  loadPreview().then(paint);
  paint();
}

/* The decoded picture, read from the store once per key. */
async function loadPreview() {
  const key = target?.art?.key;
  if (!key) { img = null; imgKey = ''; return; }
  if (key === imgKey && img) return;
  const rec = await getMap(key);
  if (!rec?.blob || target?.art?.key !== key) { img = null; imgKey = ''; return; }
  if (imgUrl) URL.revokeObjectURL(imgUrl);
  imgUrl = URL.createObjectURL(rec.blob);
  const next = new Image();
  await new Promise(res => { next.onload = res; next.onerror = res; next.src = imgUrl; });
  img = next.naturalWidth ? next : null;
  imgKey = img ? key : '';
}

function paint() {
  const cv = el?.querySelector('.tapreview');
  if (!cv || !target) return;
  const ctx = cv.getContext('2d');
  const c = SIZE / 2;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(0, 0, SIZE, SIZE);
  const art = cleanArt(target.art);
  ctx.beginPath(); ctx.arc(c, c, DISC, 0, Math.PI * 2);
  ctx.fillStyle = target.color || '#888'; ctx.fill();
  if (art && img) {
    const q = artRect(art, DISC, img.naturalWidth, img.naturalHeight);
    ctx.save();
    // A flipped token (S17) is previewed as the map shows it.
    if (target.flip) { ctx.translate(SIZE, 0); ctx.scale(-1, 1); }
    ctx.save();
    ctx.globalAlpha = .28;          // all of it, faint: what the disc leaves out
    ctx.drawImage(img, c + q.x, c + q.y, q.w, q.h);
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.arc(c, c, DISC, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(img, c + q.x, c + q.y, q.w, q.h);
    ctx.restore();
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(c, c, DISC, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,250,240,.85)'; ctx.lineWidth = 2; ctx.stroke();
}

function touched(publish = false) {
  requestDraw();
  onChange();
  if (publish) publishSoon();
}

function wire() {
  const root = el;
  root.querySelector('[data-ta="close"]').onclick = hideTokenArt;   // the cross keeps what was done
  root.querySelector('[data-ta="done"]').onclick = hideTokenArt;
  root.querySelector('[data-ta="cancel"]').onclick = () => {
    if (target) {
      if (before) target.art = { ...before }; else delete target.art;
      touched(true);
    }
    hideTokenArt();
  };

  const file = root.querySelector('[data-ta="file"]');
  const take = async f => {
    if (!f || !target) return;
    const art = await setTokenArt(target, f);
    if (art) { onChange(); draw(); }
  };
  root.querySelector('[data-ta="choose"]').onclick = () => file.click();
  file.onchange = () => take(file.files[0]);

  root.querySelector('[data-ta="remove"]').onclick = () => {
    if (!target?.art) return;
    delete target.art;
    img = null; imgKey = '';
    touched(true);
    draw();
  };

  const zoom = root.querySelector('[data-ta="zoom"]');
  zoom.addEventListener('input', () => {
    if (!target?.art) return;
    target.art.zoom = +zoom.value;
    Object.assign(target.art, cleanArt(target.art));
    root.querySelector('[data-ta="zoomval"]').textContent = target.art.zoom.toFixed(2) + 'x';
    paint(); touched();
  });
  zoom.addEventListener('change', () => touched(true));

  root.querySelector('[data-ta="reset"]').onclick = () => {
    if (!target?.art) return;
    Object.assign(target.art, { zoom: 1, dx: 0, dy: 0 });
    touched(true);
    draw();
  };

  /* Drag the picture inside the disc: pixels in the preview are 1/DISC of a
     radius. */
  const cv = root.querySelector('.tapreview');
  cv.addEventListener('pointerdown', ev => {
    if (!target?.art || ev.button !== 0) return;
    cv.setPointerCapture?.(ev.pointerId);
    let lx = ev.clientX, ly = ev.clientY;
    const k = SIZE / cv.getBoundingClientRect().width;   // CSS pixels to canvas pixels
    const move = e => {
      target.art.dx += (e.clientX - lx) * k / DISC;
      target.art.dy += (e.clientY - ly) * k / DISC;
      lx = e.clientX; ly = e.clientY;
      Object.assign(target.art, cleanArt(target.art));
      paint(); touched();
    };
    const up = () => {
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up);
      cv.removeEventListener('pointercancel', up);
      touched(true);
    };
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
  });

  /* A picture dropped on the panel is this token's, and must not also reach
     the stage's drop, which would make it a new scene. */
  root.addEventListener('dragover', e => {
    if ([...(e.dataTransfer?.items || [])].some(i => i.kind === 'file')) { e.preventDefault(); e.stopPropagation(); }
  });
  root.addEventListener('drop', e => {
    const f = [...(e.dataTransfer?.files || [])].find(x => String(x.type).startsWith('image/'));
    if (!f) return;
    e.preventDefault(); e.stopPropagation();
    take(f);
  });
}
