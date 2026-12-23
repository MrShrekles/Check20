// Forge Pocket: the status bar, the Changes panel and the first-run welcome.
//
// The bar is a tight row (the name, a sync pill: Saved on phone, Uploading, All safe,
// Offline; a small offline chip; Try again when there is no signal or an upload failed)
// with one plain line under it when there is something to say: how many changes this
// phone keeps, whether they are uploaded, what is waiting, when the last upload landed.
// Tapping the pill opens the Changes panel, a bottom sheet: the same facts in full, a
// banner when the site's data is newer than this build, each changed entry by name (tap
// one to open it, Undo to take it back), Send to PC over home wifi, and Download as a
// file to carry by hand. The service worker talks to this page too: it reports progress
// while saving files for offline use, and says when a newer Pocket build is installed.
// The shim (pocket-shim.js) does the work; this file only shows it.
(function () {
    'use strict';
    const P = window.ForgePocket;
    if (!P) return;
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const bareName = n => String(n).replace(/\.json$/, '');
    // Not "forgePocket:", which the shim reads as a draft's name.
    const WELCOME_KEY = 'pocketUi:welcomed';
    const MAX_OPS = 60;
    const UNDO_MS = 4000;     // how long "Undo? Tap again" waits
    const RESULT_MS = 60000;  // how long the answer to Try again stays in the panel

    const bar = document.createElement('div');
    bar.id = 'pocketBar';
    bar.setAttribute('role', 'status');
    document.body.prepend(bar);
    document.body.classList.add('is-pocket');

    const upd = document.createElement('button');
    upd.type = 'button';
    upd.id = 'pocketUpdate';
    upd.dataset.pk = 'reload';
    upd.hidden = true;
    upd.textContent = 'New version: tap to reload';
    bar.after(upd);

    const panel = document.createElement('div');
    panel.id = 'pocketPanel';
    panel.className = 'pocket-panel hidden';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    document.body.appendChild(panel);

    // A short message that fades by itself (tap to dismiss).
    const toast = document.createElement('button');
    toast.type = 'button';
    toast.id = 'pocketToast';
    toast.hidden = true;
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
    let toastTimer = 0;
    function say(text, ms) {
        toast.textContent = text;
        toast.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { toast.hidden = true; }, ms || 6000);
    }
    toast.addEventListener('click', () => { toast.hidden = true; clearTimeout(toastTimer); });

    // The phone menu (mobile.js) lists header buttons that are not hidden inline.
    for (const id of ['btnBackups', 'btnChanges']) { const b = document.getElementById(id); if (b) b.style.display = 'none'; }
    const remoteRow = document.getElementById('remoteToggle')?.closest('.settings-row');
    if (remoteRow) remoteRow.style.display = 'none';

    let offlineReady = false;
    let missing = 0;
    let built = 0;
    let progress = null;          // { done, total } while the service worker saves files
    let updateReady = false;
    let mode = 'changes';         // what the panel shows: 'changes' or 'welcome'
    let lastKind = '';
    let celebrateTimer = 0;
    let armed = null;             // { file, key, timer }: an Undo waiting for its second tap
    let lastFlashAt = 0;
    const openFiles = new Set();  // file sections the user opened, kept across redraws
    const closedFiles = new Set();
    P.manifest().then(m => { built = m.built; drawPanel(); }).catch(() => { });

    // ── what is true right now, in numbers ─────────────────────────────────────
    function facts(s) {
        const total = s.files.reduce((t, f) => t + f.count, 0);
        const waiting = s.files.filter(f => !f.sent).reduce((t, f) => t + f.count, 0);
        return { total, waiting, uploaded: total - waiting };
    }
    function ago(ms) {
        const m = Math.floor((Date.now() - ms) / 60000);
        if (m < 1) return 'just now';
        if (m < 60) return m + ' min ago';
        const h = Math.floor(m / 60);
        if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
        const d = Math.floor(h / 24);
        return d + (d === 1 ? ' day ago' : ' days ago');
    }
    const agoHtml = ms => `<span data-ago="${ms}">${esc(ago(ms))}</span>`;
    // The last answer to Try again, while it is fresh.
    const freshRetry = s => (s.retry && !s.retry.auto && Date.now() - s.retry.at < RESULT_MS) ? s.retry : null;

    // ── the sync pill ──────────────────────────────────────────────────────────
    // One word for the state of the changes. Offline wins: Firestore holds an upload
    // until there is signal, so "Uploading" there would never end.
    function pillOf(s) {
        const n = facts(s).total;
        if (!s.online) return { k: 'off', word: 'Offline', tip: n ? 'No signal. Your changes are saved on this phone.' : 'No signal. Pocket still works.' };
        if (s.uploading) return { k: 'up', word: 'Uploading', tip: 'Sending your changes to your account.' };
        if (s.error) return { k: 'err', word: 'Upload failed', tip: s.error };
        if (s.unsent) return { k: 'wait', word: 'Saved on phone', tip: s.signedIn ? 'Saved here. Waiting to upload.' : 'Saved here. Sign in to back them up.' };
        if (n && s.signedIn) return { k: 'safe', word: 'All safe', tip: 'Your changes are on your account.' };
        return { k: 'idle', word: 'Ready', tip: 'No changes yet.' };
    }

    // The same facts as a sentence (the bar's second line).
    function lineOf(s) {
        const f = facts(s);
        const parts = [];
        if (f.total) {
            parts.push(plural(f.total, 'change') + ' kept on this phone');
            if (!s.signedIn) parts.push('not uploaded');
            else {
                parts.push(f.waiting ? f.waiting + ' waiting to upload' : 'all uploaded');
                if (s.lastUploadMs) parts.push('last upload ' + agoHtml(s.lastUploadMs));
            }
        } else if (!s.online) parts.push('No signal. Nothing changed yet.');
        if (s.dataStale) parts.push('site data is newer');
        return parts.join(', ');
    }

    function chipOf(s) {
        if (progress && progress.total && !offlineReady)
            return `<span class="pk-chip pk-chip-busy" title="Saving files so Pocket works with no signal">Saving<span class="pk-long"> for offline</span> ${progress.done}/${progress.total}</span>`;
        if (offlineReady) return '<span class="pk-chip pk-chip-ok" title="Every page and data file is kept on this phone">Offline<span class="pk-long"> ready</span></span>';
        if (missing) return `<span class="pk-chip pk-chip-warn" title="Open Pocket once more with signal to finish (${plural(missing, 'file')} left)">Not offline yet</span>`;
        return '';
    }

    const needsRetry = s => !s.online || !!s.error;
    const retryBtn = (s, cls) => `<button type="button" class="pk-btn ${cls}" data-pk="retry"${s.retrying ? ' disabled' : ''}>${s.retrying ? 'Trying...' : 'Try again'}</button>`;

    function drawBar() {
        const s = P.status();
        const p = pillOf(s);
        const n = facts(s).total;
        const frac = progress && progress.total && !offlineReady ? Math.min(1, progress.done / progress.total) : 0;
        bar.style.setProperty('--pk-prog', (frac * 100).toFixed(1) + '%');
        bar.classList.toggle('pk-saving', frac > 0);
        const retry = needsRetry(s);
        const signin = !s.signedIn;
        bar.classList.toggle('pk-has-btn', retry || signin);
        const r = freshRetry(s);
        const line = r ? esc(r.text) : lineOf(s);
        bar.innerHTML =
            '<div class="pk-row">'
            + '<b class="pk-brand"><span class="pk-long">Forge </span>Pocket</b>'
            + `<button type="button" class="pk-pill pk-k-${p.k}" data-pk="changes" title="${esc(p.tip)}" aria-label="${esc(p.word + (n ? ', ' + plural(n, 'change') : '') + '. Open changes')}">`
            + `<i class="pk-dot" aria-hidden="true"></i><span class="pk-word">${esc(p.word)}</span>${n ? `<span class="pk-count">${n}</span>` : ''}</button>`
            + '<span class="pk-grow"></span>'
            + chipOf(s)
            + (retry ? retryBtn(s, 'pk-sm') : '')
            + (signin ? '<button type="button" class="pk-btn pk-sm" data-pk="signin">Sign in</button>' : '')
            + '</div>'
            + (line ? `<div class="pk-sub${s.dataStale ? ' pk-sub-stale' : ''}">${line}</div>` : '');
        upd.hidden = !updateReady;
        // A small celebration when the last upload lands.
        if (p.k === 'safe' && (lastKind === 'up' || lastKind === 'wait' || lastKind === 'err')) celebrate();
        lastKind = p.k;
    }

    // ── noir weather ───────────────────────────────────────────────────────────
    // Auto (the default) drifts from one sky to the next every few minutes; or pick
    // one sky to keep, or Off. Lightning is its own switch: it strikes in a storm,
    // and once when the last upload lands. Saved per phone; reduced motion keeps
    // the rain still and the lightning out. Night mode (html[data-theme="night"], the
    // dark plane) turns lightning off and dims the weather (pocket.css).
    const WEATHER_KEY = 'pocketUi:weather', BOLT_KEY = 'pocketUi:lightning';
    const SKIES = ['drizzle', 'rain', 'downpour', 'storm', 'fog', 'clear'];
    const MODES = ['auto', ...SKIES, 'off'];
    const SKY_WORD = { auto: 'Auto', drizzle: 'Drizzle', rain: 'Rain', downpour: 'Downpour', storm: 'Storm', fog: 'Fog', clear: 'Clear', off: 'Off' };
    // Which sky Auto drifts to next: mostly a neighbour, so the weather builds and eases.
    const NEXT = {
        clear: ['drizzle', 'fog', 'drizzle'], fog: ['drizzle', 'clear', 'rain'], drizzle: ['rain', 'fog', 'clear', 'rain'],
        rain: ['downpour', 'drizzle', 'storm', 'rain'], downpour: ['storm', 'rain', 'storm'], storm: ['downpour', 'rain', 'storm'],
    };
    const stillMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isNight = () => document.documentElement.dataset.theme === 'night';
    let wMode = MODES.includes(localStorage.getItem(WEATHER_KEY)) ? localStorage.getItem(WEATHER_KEY) : 'auto';
    let lightning = localStorage.getItem(BOLT_KEY) !== 'off';
    let skyNow = wMode === 'auto' ? 'rain' : wMode;
    const sky = document.createElement('div');
    sky.id = 'pocketWeather';
    sky.setAttribute('aria-hidden', 'true');
    sky.innerHTML = '<i class="pk-fog pk-fog-a"></i><i class="pk-fog pk-fog-b"></i>'
        + '<i class="pk-rain pk-rain-far"></i><i class="pk-rain pk-rain-near"></i><i class="pk-sky"></i>'
        + '<svg class="pk-bolt" viewBox="0 0 120 400" preserveAspectRatio="none"><polyline points=""/></svg>';
    document.body.appendChild(sky);
    function paintSky() {
        document.body.dataset.weather = wMode;
        document.body.dataset.sky = wMode === 'off' ? 'off' : skyNow;
    }
    paintSky();

    // A new jagged bolt each time: down from the top, wandering left and right.
    function boltPoints() {
        let x = 60, y = 0;
        const pts = [[x, y]];
        while (y < 400) { y += 18 + Math.random() * 34; x = Math.max(8, Math.min(112, x + (Math.random() - 0.5) * 46)); pts.push([x.toFixed(1), Math.min(y, 400).toFixed(1)]); }
        return pts.map(p => p.join(',')).join(' ');
    }
    function strike() {
        if (wMode === 'off' || !lightning || stillMotion || document.hidden || isNight()) return;
        sky.style.setProperty('--pk-bx', (12 + Math.random() * 76).toFixed(0) + '%');
        sky.querySelector('polyline').setAttribute('points', boltPoints());
        sky.classList.remove('pk-flash');
        void sky.offsetWidth;   // restart the animation
        sky.classList.add('pk-flash');
        bar.classList.add('pk-lit');
        setTimeout(() => bar.classList.remove('pk-lit'), 260);
        setTimeout(() => sky.classList.remove('pk-flash'), 1200);
    }
    let stormTimer = 0, driftTimer = 0;
    function brew() {
        clearTimeout(stormTimer);
        if (wMode === 'off' || skyNow !== 'storm' || !lightning || stillMotion || isNight()) return;
        stormTimer = setTimeout(() => { strike(); brew(); }, 12000 + Math.random() * 25000);
    }
    // Auto: a new sky every 3 to 7 minutes.
    function drift() {
        clearTimeout(driftTimer);
        if (wMode !== 'auto') return;
        driftTimer = setTimeout(() => {
            const opts = NEXT[skyNow] || SKIES;
            const next = opts[Math.floor(Math.random() * opts.length)];
            const wasStorm = skyNow === 'storm';
            skyNow = next;
            paintSky(); brew();
            if (next === 'storm' && !wasStorm) setTimeout(strike, 2500);   // the storm announces itself
            if (!panel.classList.contains('hidden')) drawPanel();
            drift();
        }, 180000 + Math.random() * 240000);
    }
    function setMode(m) {
        wMode = m;
        localStorage.setItem(WEATHER_KEY, m);
        if (m !== 'auto' && m !== 'off') skyNow = m;
        paintSky(); brew(); drift();
        if (skyNow === 'storm' && m !== 'off') setTimeout(strike, 300);
    }
    function setLightning(on) {
        lightning = on;
        localStorage.setItem(BOLT_KEY, on ? 'on' : 'off');
        brew();
        if (on) setTimeout(strike, 200);
    }
    function weatherHtml() {
        const now = wMode === 'auto' ? `<span class="pk-dim">now ${esc(SKY_WORD[skyNow].toLowerCase())}</span>` : '';
        const night = isNight();
        return `<div class="pk-weather">
            <div class="pocket-head"><b>Weather</b>${now}</div>
            <div class="pk-chips" role="radiogroup" aria-label="Weather">
              ${MODES.map(m => `<button type="button" class="pk-chip${m === wMode ? ' is-on' : ''}" role="radio" aria-checked="${m === wMode}" data-pk="sky" data-sky="${m}">${SKY_WORD[m]}</button>`).join('')}
            </div>
            ${night
                ? '<p class="pk-dim pk-note">Night mode keeps the weather dim and the lightning off.</p>'
                : `<button type="button" class="pk-chip pk-bolt-toggle${lightning ? ' is-on' : ''}" role="switch" aria-checked="${lightning}" data-pk="lightning">Lightning ${lightning ? 'on' : 'off'}</button>`}
          </div>`;
    }
    brew(); drift();
    // Opening with a storm overhead gets a strike.
    if (skyNow === 'storm' && wMode !== 'off') setTimeout(strike, 1400);
    // Switching to or from night mode: the storm timer follows.
    if (window.MutationObserver) {
        new MutationObserver(() => { brew(); drawPanel(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    function celebrate() {
        const pill = bar.querySelector('.pk-pill');
        if (!pill) return;
        strike();
        pill.classList.add('pk-pop');
        clearTimeout(celebrateTimer);
        celebrateTimer = setTimeout(() => { pill.classList.remove('pk-pop'); }, 1600);
        if (!panel.classList.contains('hidden')) panel.classList.add('pk-party');
        setTimeout(() => panel.classList.remove('pk-party'), 1600);
    }

    // ── the panel ──────────────────────────────────────────────────────────────
    const BADGE = { insert: ['Added', 'add'], set: ['Changed', 'chg'], delete: ['Deleted', 'del'], reorder: ['Moved', 'mov'] };

    function undoBtn(f, op) {
        const key = P.opKey(op);
        const on = armed && armed.file === f.name && armed.key === key;
        return `<button type="button" class="pk-btn pk-undo${on ? ' pk-armed' : ''}" data-pk="undo" data-file="${esc(f.name)}" data-key="${esc(key)}" aria-label="${on ? 'Tap again to undo this change' : 'Undo this change'}">${on ? 'Undo? Tap again' : 'Undo'}</button>`;
    }

    function opRow(f, op) {
        const [word, cls] = BADGE[op.op] || ['Changed', 'chg'];
        const stale = f.stale ? ' pk-op-stale' : '';
        const tag = f.stale ? '<i class="pk-badge pk-b-stale" title="This file changed on the site after Pocket was built">Site newer</i>' : '';
        let name;
        if (op.op === 'reorder') name = '<span class="pk-opname pk-dim">Order of entries</span>';
        else if (op.op === 'whole') name = `<span class="pk-opname">${op.count || 'Some'} entr${op.count === 1 ? 'y' : 'ies'} (saved as the whole file)</span>`;
        else if (op.op === 'delete' || !op.key) name = `<span class="pk-opname">${esc(op.name || '(unnamed)')}</span>`;
        else name = `<button type="button" class="pk-opname pk-link" data-pk="open" data-file="${esc(f.name)}" data-key="${esc(op.key)}" title="Open in the editor">${esc(op.name || '(unnamed)')}</button>`;
        return `<li class="pk-op${stale}"><i class="pk-badge pk-b-${cls}">${word}</i>${name}${tag}${undoBtn(f, op)}</li>`;
    }

    function fileHtml(f, single) {
        const d = P.store.get(f.name);
        const ops = (d && d.ops) || [];
        const shown = ops.slice(0, MAX_OPS);
        const open = openFiles.has(f.name) || (!closedFiles.has(f.name) && single);
        return `<details class="pk-file${f.stale ? ' pk-file-stale' : ''}" data-file="${esc(f.name)}"${open ? ' open' : ''}>
            <summary><b class="pk-fname">${esc(bareName(f.name))}</b>
              <span class="pk-dim">${plural(f.count, 'change')}</span>
              <span class="pk-tag ${f.sent ? 'pk-ok' : 'pk-wait'}">${f.sent ? 'Uploaded' : 'On phone'}</span></summary>
            <ul class="pk-ops">${shown.map(op => opRow(f, op)).join('')}${ops.length > shown.length ? `<li class="pk-op pk-dim">and ${ops.length - shown.length} more</li>` : ''}</ul>
            <div class="pk-file-foot"><button type="button" class="pk-btn pk-danger" data-pk="discard" data-file="${esc(f.name)}">Discard these</button></div>
          </details>`;
    }

    // The state in a sentence, the numbers behind it, and Try again when it can help.
    function summaryHtml(s) {
        const p = pillOf(s);
        const f = facts(s);
        let msg;
        if (!f.total) msg = 'No changes yet. Edit anything and it is saved on this phone as you go.';
        else if (p.k === 'off') msg = s.signedIn ? 'No signal. Your changes are saved on this phone and will upload when you are back online.' : 'No signal. Your changes are saved on this phone.';
        else if (p.k === 'up') msg = 'Sending your changes to your account.';
        else if (p.k === 'err') msg = 'Your changes are saved on this phone, but the upload did not go through.';
        else if (p.k === 'wait') msg = s.signedIn ? 'Saved on this phone. Waiting to upload.' : 'Saved on this phone only. Sign in to back them up.';
        else msg = 'All your changes are safe on your account.';
        const rows = f.total ? `<ul class="pk-facts">
            <li><b>${f.total}</b> ${f.total === 1 ? 'change is' : 'changes are'} kept on this phone</li>
            ${s.signedIn
                ? `<li><b>${f.uploaded}</b> uploaded to your account${s.lastUploadMs ? ', last upload ' + agoHtml(s.lastUploadMs) : ''}</li>
                   <li><b>${f.waiting}</b> waiting to upload</li>`
                : '<li><b>0</b> uploaded. Sign in to back them up.</li>'}
          </ul>` : (s.lastUploadMs && s.signedIn ? `<ul class="pk-facts"><li>Last upload ${agoHtml(s.lastUploadMs)}</li></ul>` : '');
        const r = freshRetry(s);
        const retry = needsRetry(s) || (s.signedIn && f.waiting && p.k === 'wait');
        return `<div class="pk-summary pk-s-${p.k}"><i class="pk-dot" aria-hidden="true"></i><div class="pk-sumtext"><b>${esc(p.word)}</b><span>${esc(msg)}</span>${rows}
            ${r ? `<span class="pk-result ${r.ok ? 'pk-ok' : 'pk-wait'}" role="status">${esc(r.text)}</span>` : ''}
            ${retry ? retryBtn(s, 'pk-wide pk-retry') : ''}</div></div>`;
    }

    // The site's data moved on since this Pocket was built.
    function staleHtml(s) {
        if (!s.dataStale) return '';
        const names = s.staleFiles.map(bareName);
        const list = names.slice(0, 4).join(', ') + (names.length > 4 ? ' and ' + (names.length - 4) + ' more' : '');
        const hit = s.files.filter(f => f.stale);
        return `<div class="pk-banner" role="note"><b>The site has newer data than this Pocket</b>
            <p>Changed on the site: ${esc(list)}.</p>
            <p>With signal, Pocket shows the new data. With none, it shows the older copy it kept. Your changes are safe and still apply at home, but an entry that was also changed on the PC is held back there for you to decide. Ask the PC to build Pocket again to refresh it.</p>
            ${hit.length ? `<p>Your changes in ${esc(hit.map(f => bareName(f.name)).join(', '))} are marked <i class="pk-badge pk-b-stale">Site newer</i>.</p>` : ''}
          </div>`;
    }

    function healthHtml() {
        const out = [];
        if (P.persisted === true) out.push('<p class="pk-note pk-dim">Your phone has agreed to keep Pocket\'s saved data.</p>');
        else if (P.persisted === false) out.push('<p class="pk-note pk-dim">The phone may clear saved data if space runs low. Signing in keeps a safe copy.</p>');
        if (built) out.push(`<p class="pk-note pk-dim">Data from ${esc(new Date(built).toLocaleDateString())}.</p>`);
        return out.join('');
    }

    // Send to the PC over home wifi: its address, and the button.
    function pcHtml(s) {
        const n = facts(s).total;
        return `<section class="pk-pc">
          <div class="pocket-head"><b>Send to the PC</b></div>
          ${n && s.pcUrl ? '<button type="button" class="pk-btn pk-primary pk-wide" data-pk="send">Send to PC</button>' : ''}
          ${n && !s.pcUrl ? '<p class="pk-dim">Add the PC address below and a Send to PC button appears.</p>' : ''}
          <form class="pk-pc-form" data-pk-form="pc">
            <label class="pk-lab" for="pkPcUrl">PC address</label>
            <div class="pk-field">
              <input id="pkPcUrl" class="pk-input" type="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="http://192.168.1.5:3000" value="${esc(s.pcUrl)}">
              <button type="submit" class="pk-btn">Save</button>
            </div>
          </form>
          <p class="pk-dim pk-note">On the PC: Forge, Settings, Remote access shows the address (like http://192.168.1.5:3000). Turn Remote access on and scan its QR with this phone once first.</p>
        </section>`;
    }

    function changesHtml(s) {
        const single = s.files.length <= 2;
        return `
        <div class="pocket-card" tabindex="-1">
          <div class="pk-sheet-top">
            <div class="pk-grab" aria-hidden="true"></div>
            <div class="pocket-head"><b class="pk-title">Your changes</b><button type="button" class="pk-btn" data-pk="close">Close</button></div>
          </div>
          ${staleHtml(s)}
          ${summaryHtml(s)}
          ${s.signedIn ? '' : '<button type="button" class="pk-btn pk-primary pk-wide" data-pk="signin">Sign in to keep changes safe</button>'}
          ${s.error ? `<p class="pk-err">${esc(s.error)}</p>` : ''}
          ${s.notes.map(n => `<p class="pk-dim">${esc(n)}</p>`).join('')}
          ${s.files.length ? `<div class="pk-files">${s.files.map(f => fileHtml(f, single)).join('')}</div>` : ''}
          ${pcHtml(s)}
          <p class="pk-dim pk-home">At home: open the Forge on the PC, then Settings, Pocket inbox, and apply them. The published site does not change until you do.</p>
          ${healthHtml()}
          ${weatherHtml()}
          <div class="pocket-head pk-foot">
            <button type="button" class="pk-btn" data-pk="download">Download my changes</button>
            <button type="button" class="pk-btn" data-pk="welcome">How it works</button>
            ${s.signedIn ? '<button type="button" class="pk-btn" data-pk="signout">Sign out</button>' : ''}
          </div>
        </div>`;
    }

    function welcomeHtml(s) {
        return `
        <div class="pocket-card pk-welcome" tabindex="-1">
          <div class="pk-sheet-top"><div class="pk-grab" aria-hidden="true"></div></div>
          <h2 class="pk-hello">Welcome to <span class="pk-brand">Forge Pocket</span></h2>
          <ol class="pk-steps">
            <li><i>1</i><span><b>Edit anywhere.</b> Even with no signal. Everything is saved on this phone.</span></li>
            <li><i>2</i><span><b>Sign in.</b> That keeps a safe copy of your changes on your account.</span></li>
            <li><i>3</i><span><b>Apply at home.</b> In the Forge on the PC: Settings, Pocket inbox. Or tap Send to PC on home wifi.</span></li>
          </ol>
          <div class="pk-actions">
            ${s.signedIn ? '' : '<button type="button" class="pk-btn pk-wide" data-pk="signin">Sign in</button>'}
            <button type="button" class="pk-btn pk-primary pk-wide" data-pk="close">Got it</button>
          </div>
        </div>`;
    }

    // Typing in the PC address: a redraw would throw the text away, so it waits.
    const typing = () => !!(document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('pk-input') && panel.contains(document.activeElement));
    function drawPanel() {
        if (panel.classList.contains('hidden') || typing()) return;
        const s = P.status();
        const scroll = panel.querySelector('.pocket-card')?.scrollTop || 0;
        panel.innerHTML = mode === 'welcome' ? welcomeHtml(s) : changesHtml(s);
        const card = panel.querySelector('.pocket-card');
        if (card && scroll) card.scrollTop = scroll;
    }

    function openPanel(m) {
        mode = m;
        const fresh = panel.classList.contains('hidden');
        panel.classList.remove('hidden');
        if (fresh) panel.classList.add('pk-enter');
        drawPanel();
        if (fresh) panel.querySelector('.pocket-card')?.focus({ preventScroll: true });
    }
    function closePanel() {
        if (mode === 'welcome') { try { localStorage.setItem(WELCOME_KEY, '1'); } catch (e) { } }
        panel.classList.add('hidden');
        panel.classList.remove('pk-enter', 'pk-party');
    }

    function draw() {
        const f = P.status().flash;
        if (f && f.at !== lastFlashAt) { lastFlashAt = f.at; if (Date.now() - f.at < 20000) say(f.text, 8000); }
        drawBar(); drawPanel();
    }

    // ── actions ────────────────────────────────────────────────────────────────
    async function signIn() {
        const a = window.__arc;
        if (!a || !a.auth) return alert('Sign-in is still loading. Try again in a moment, with signal.');
        const provider = new a.GoogleAuthProvider();
        try { await a.signInWithPopup(a.auth, provider); }
        catch (e) {
            if (/popup/i.test(String(e && e.code))) return a.signInWithRedirect(a.auth, provider);
            alert('Could not sign in: ' + (e && e.message || e));
        }
    }

    // Open an entry from the list. Skips the file reload if it is already open.
    async function openEntry(file, key) {
        try {
            if (typeof state === 'undefined' || typeof openFile !== 'function') return;
            if (state.currentFile !== file) await openFile(file);
            if (state.currentFile !== file) return;   // the user declined to leave unsaved edits
            const i = typeof keyEntries === 'function' ? keyEntries(state.data).findIndex(k => k.key === key) : -1;
            closePanel();
            if (i >= 0 && typeof selectEntry === 'function') selectEntry(i);
        } catch (e) { /* the list stays open; nothing else to do */ }
    }

    // The editor shows the draft: after a discard or an undo it reads the file again.
    function refreshEditor(file) {
        if (typeof state !== 'undefined' && typeof reloadFile === 'function' && state.currentFile === file) reloadFile();
    }

    async function doRetry() {
        const r = await P.retry();
        if (r) say(r.text, 8000);
    }

    function undo(file, key) {
        if (armed && armed.file === file && armed.key === key) {
            clearTimeout(armed.timer);
            armed = null;
            const r = P.undoOp(file, key);
            if (r.error) say(r.error, 8000);
            else say(r.left ? 'Undone. ' + plural(r.left, 'change') + ' left in ' + bareName(file) + '.' : 'Undone. Nothing is left to send in ' + bareName(file) + '.');
            refreshEditor(file);
            return drawPanel();
        }
        if (armed) clearTimeout(armed.timer);
        const mine = { file, key, timer: setTimeout(() => { if (armed === mine) { armed = null; drawPanel(); } }, UNDO_MS) };
        armed = mine;
        drawPanel();
    }

    function sendToPc() {
        const r = P.prepareSend();
        if (r.error) { say(r.error, 9000); return; }
        say('Opening the PC with ' + plural(r.count, 'change') + '...', 9000);
        location.assign(r.url);
    }

    function download() {
        const blob = new Blob([JSON.stringify(P.exportDrafts(), null, 1)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'forge-pocket-changes-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
    }

    document.addEventListener('click', e => {
        if (e.target === panel) return closePanel();   // tap outside the card
        const b = e.target.closest && e.target.closest('[data-pk]');
        if (!b) return;
        const act = b.dataset.pk;
        if (act === 'signin') return signIn();
        if (act === 'signout') { window.__arc?.signOut?.(window.__arc.auth); return; }
        if (act === 'changes') return openPanel('changes');
        if (act === 'welcome') return openPanel('welcome');
        if (act === 'close') return closePanel();
        if (act === 'reload') return update();
        if (act === 'retry') return doRetry();
        if (act === 'undo') return undo(b.dataset.file, b.dataset.key);
        if (act === 'send') return sendToPc();
        if (act === 'sky') { setMode(b.dataset.sky); return drawPanel(); }
        if (act === 'lightning') { setLightning(!lightning); return drawPanel(); }
        if (act === 'open') return openEntry(b.dataset.file, b.dataset.key);
        if (act === 'discard') {
            if (!confirm(`Throw away every Pocket change to ${b.dataset.file}?`)) return;
            P.discard(b.dataset.file);
            refreshEditor(b.dataset.file);
            return;
        }
        if (act === 'download') return download();
    });
    // The PC address: Save, or Enter on the phone's keyboard.
    document.addEventListener('submit', e => {
        const form = e.target.closest && e.target.closest('[data-pk-form="pc"]');
        if (!form) return;
        e.preventDefault();
        const input = form.querySelector('.pk-input');
        const v = P.setPcUrl(input.value);
        if (v === null) { say('That does not look like an address. Try http://192.168.1.5:3000', 8000); return; }
        say(v ? 'PC address saved.' : 'PC address cleared.');
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        drawPanel();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.classList.contains('hidden')) closePanel(); });
    // Remember which file sections the user opened, so a redraw does not fold them.
    panel.addEventListener('toggle', e => {
        const d = e.target;
        if (!d.classList || !d.classList.contains('pk-file')) return;
        const f = d.dataset.file;
        if (d.open) { openFiles.add(f); closedFiles.delete(f); } else { openFiles.delete(f); closedFiles.add(f); }
    }, true);

    // ── the service worker ─────────────────────────────────────────────────────
    // A new build waits while a page is open (sw-template.js). Tapping the strip
    // switches to it and reloads; an edit not yet saved is asked about first.
    async function update() {
        if (typeof state !== 'undefined' && state.unsaved && !confirm('You have an edit that is not saved yet. Reload anyway and lose it?')) return;
        const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => null) : null;
        if (reg && reg.waiting) {
            navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
            reg.waiting.postMessage({ type: 'pocket-skip-waiting' });
            setTimeout(() => location.reload(), 3000);
            return;
        }
        location.reload();
    }
    let barFrame = 0;
    const soon = () => { if (!barFrame) barFrame = requestAnimationFrame(() => { barFrame = 0; drawBar(); }); };
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', e => {
            const m = e.data;
            if (!m || !m.type) return;
            if (m.type === 'pocket-cache-progress') { progress = { done: +m.done || 0, total: +m.total || 0 }; soon(); }
            else if (m.type === 'pocket-offline-ready') { offlineReady = true; missing = 0; progress = null; drawBar(); }
            else if (m.type === 'pocket-offline-missing') { offlineReady = false; missing = m.missing && m.missing.length !== undefined ? m.missing.length : (+m.missing || 0); progress = null; drawBar(); }
            else if (m.type === 'pocket-update-ready' || m.type === 'pocket-update-waiting') { updateReady = true; drawBar(); }
        });
        // index.html registers sw.js itself (rewritten to this folder by the build).
        navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage({ type: 'pocket-check' })).catch(() => { });
        // A build that finished installing before this page listened.
        navigator.serviceWorker.getRegistration().then(r => { if (r && r.waiting && r.active) { updateReady = true; drawBar(); } }).catch(() => { });
    }
    window.addEventListener('online', drawBar);
    window.addEventListener('offline', drawBar);
    // "5 min ago" keeps counting without redrawing the buttons under a thumb.
    setInterval(() => {
        if (document.hidden) return;
        for (const el of document.querySelectorAll('[data-ago]')) el.textContent = ago(+el.dataset.ago);
    }, 30000);

    P.onChange(draw);
    draw();

    // First run: a short welcome, once. Shown after the page settles so it does not fight loading.
    let seen = true;
    try { seen = !!localStorage.getItem(WELCOME_KEY); } catch (e) { }
    if (!seen) setTimeout(() => openPanel('welcome'), 600);
})();
