// ── LIVE PREVIEW PANE ─────────────────────────────────────────────────────────
// Splits the editor area (form left, site-styled preview right) for files whose
// registry entry has a `preview` object. The iframe is preview.html, which does
// the rendering; see the notes at the top of preview.js.
// Shell hooks (app.js): previewPaneSync() from renderEditor/renderEmptyEditor,
// previewPaneEdited() from markUnsaved.

let _pvFrame = null;      // the iframe, kept across editor re-renders so it does not reload
let _pvSrc = '';
let _pvReady = false;
let _pvTimer = null;

function _pvConfig() {
    const info = (state.files || []).find(f => f.name === state.currentFile);
    return info && info.preview && info.preview.render ? info.preview : null;
}

function _pvUrl(p) {
    const q = new URLSearchParams();
    (p.scripts || []).forEach(s => q.append('script', s));
    (p.styles || []).forEach(s => q.append('style', s));
    q.set('render', p.render);
    if (p.prepare) q.set('prepare', p.prepare);
    if (p.container) q.set('container', p.container);
    if (p.containerClass) q.set('containerClass', p.containerClass);
    if (p.gridWrap) q.set('gridWrap', '1');
    return 'preview.html?' + q.toString();
}

function _pvEnabled() { return loadForgeSettings().preview === true; }

function togglePreviewPane() {
    saveForgeSettings({ ...loadForgeSettings(), preview: !_pvEnabled() });
    previewPaneSync();
}

function _pvHide() {
    document.querySelector('.editor-area')?.classList.remove('preview-on', 'pv-preview');
    const tabs = document.getElementById('pvTabs');
    if (tabs) tabs.hidden = true;
    const pane = document.getElementById('previewPane');
    if (pane) pane.hidden = true;
}

function _pvPost() {
    if (!_pvReady || !_pvFrame || !_pvFrame.contentWindow) return;
    const entry = state.data && state.data[state.currentIndex];
    if (!entry) return;
    _pvFrame.contentWindow.postMessage({ entry }, location.origin);
}

function previewPaneSync() {
    const cfg = _pvConfig();
    const entry = state.data && state.data[state.currentIndex];
    clearTimeout(_pvTimer);

    if (!cfg || !entry) { _pvHide(); return; }

    // Toggle button, re-added each time because the header is rebuilt per render.
    const actions = document.querySelector('#fieldEditor .header-actions');
    const on = _pvEnabled();
    if (actions) {
        const btn = document.createElement('button');
        btn.className = 'btn btn-ghost preview-toggle' + (on ? ' active' : '');
        btn.innerHTML = icon('eye') + 'Preview';
        btn.title = 'Show the entry as the site draws it, beside the form';
        btn.addEventListener('click', togglePreviewPane);
        actions.prepend(btn);
    }

    if (!on) { _pvHide(); return; }

    const area = document.querySelector('.editor-area');
    let pane = document.getElementById('previewPane');
    if (!pane) {
        pane = document.createElement('div');
        pane.id = 'previewPane';
        pane.className = 'preview-pane';
        area.appendChild(pane);
    }
    pane.hidden = false;
    area.classList.add('preview-on');
    _pvTabs(area);

    const url = _pvUrl(cfg);
    if (!_pvFrame || _pvSrc !== url) {
        _pvReady = false;
        _pvSrc = url;
        pane.replaceChildren();
        _pvFrame = document.createElement('iframe');
        _pvFrame.className = 'preview-frame';
        _pvFrame.title = 'Preview';
        _pvFrame.src = url;
        pane.appendChild(_pvFrame);
    }
    _pvPost();   // no-op until the harness reports ready
}

// Phones: Edit | Preview tabs swap the whole pane instead of splitting it (CSS in ui.css).
function _pvTabs(area) {
    let tabs = document.getElementById('pvTabs');
    if (!tabs) {
        tabs = document.createElement('div');
        tabs.id = 'pvTabs';
        tabs.className = 'pv-tabs';
        tabs.innerHTML = '<button type="button" data-tab="edit" class="on">Edit</button><button type="button" data-tab="preview">Preview</button>';
        tabs.addEventListener('click', e => {
            const b = e.target.closest('[data-tab]');
            if (!b) return;
            area.classList.toggle('pv-preview', b.dataset.tab === 'preview');
            tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
            if (b.dataset.tab === 'preview') _pvPost();
        });
        area.insertBefore(tabs, document.getElementById('fieldEditor'));
    }
    tabs.hidden = false;
}

function previewPaneEdited() {
    if (!_pvEnabled() || !_pvFrame) return;
    clearTimeout(_pvTimer);
    _pvTimer = setTimeout(_pvPost, 300);
}

// The harness says when its scripts have loaded; send the current entry then.
window.addEventListener('message', ev => {
    if (ev.origin !== location.origin || !_pvFrame || ev.source !== _pvFrame.contentWindow) return;
    if (ev.data && ev.data.previewReady) { _pvReady = true; _pvPost(); }
});
