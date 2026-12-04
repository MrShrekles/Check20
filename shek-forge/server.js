const express = require('express');
const crypto = require('crypto');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const config = require('./lib/config');
const { createRemote } = require('./lib/remote');
const gitLib = require('./lib/git');
const { createAutoCommit } = require('./lib/autocommit');
const { createLive } = require('./lib/live');
const { diffEntries } = require('./lib/diff');
const replaceLib = require('./lib/replace');
const { isConflict, originalOf } = require('./lib/conflicts');
const { applyOps } = require('./lib/merge');
const { formatPreserving } = require('./lib/format');
const { fieldStats } = require('./lib/fieldstats');
const { draftSchema } = require('./lib/schema');
const schemaScan = require('./lib/schemascan');
const { detectFileType, analyzeStructure, reconstructStructure, isRoundTripSafe } = require('./lib/structure');

// Resolution order: explicit option, env var, saved per-machine choice, then the
// data/ folder next to this project.
function defaultDataFolder() {
    return process.env.DATA_FOLDER || config.load().dataFolder || path.resolve(__dirname, '..', 'data');
}

const READ_ONLY_REASON = 'This file has a shape the form editor cannot save without losing data.';

// Short content hash. The client sends back the version it loaded, so a save can
// tell that the file changed underneath it (Dropbox, another device, Monster Forge).
function versionOf(text) { return crypto.createHash('sha256').update(text).digest('hex').slice(0, 16); }

function isJsonFile(f) { return f.endsWith('.json') && !f.startsWith('.'); }

// ── APP ───────────────────────────────────────────────────────────────────────
function createApp({ dataFolder, backupRoot = path.join(__dirname, '.backups') } = {}) {
const app = express();
// First in line: off-PC requests are refused or need the pairing cookie (lib/remote.js).
const remote = createRemote();
app.locals.remote = remote;
app.use(remote.guard);
remote.attach(app);
let currentFolder = dataFolder || defaultDataFolder();

// No CORS: the Forge's pages are same-origin, and an open CORS policy would let
// any website you visit overwrite the data files.
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// The Forge reuses the site's canonical origin standard rather than keeping its
// own copy - the palette had already drifted between the two before this.
app.use('/shared', express.static(path.join(__dirname, '..', 'scripts')));
app.use('/shared-styles', express.static(path.join(__dirname, '..', 'styles')));

app.get('/api/health', (req, res) => res.json({ app: 'shek-forge', version: require('./package.json').version, sitePort: app.locals.sitePort || null }));

// Live push: the watcher tells open pages when a data file changes on disk.
const live = createLive({
    getFolder: () => currentFolder,
    accept: f => isJsonFile(f) && !fileMeta(f).hidden,
    versionOf
});
live.start();
app.get('/api/events', live.handler);
app.locals.live = live;
app.locals.dataFolder = () => currentFolder;

// Read-only view of the data files, so pages can use the site's own modules
// (arc-vocab.js fetches vocab.json) without going through the editing API.
app.get('/data/:filename', (req, res) => {
    if (!safeName(req.params.filename)) return badName(res);
    const filePath = resolveDataPath(req.params.filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(filePath);
});
// Fonts ship with the app (npm packages) so the Forge works offline and over a LAN.
app.use('/fonts', express.static(path.join(__dirname, 'node_modules', '@fontsource')));
app.use('/config', express.static(path.join(__dirname, 'config')));

function resolveDataPath(...parts) {
    return path.join(currentFolder, ...parts);
}

// Names that reach the filesystem come from URLs and request bodies, so they must
// be a plain "something.json" that cannot climb out of the data folder.
function safeName(name) {
    if (typeof name !== 'string' || !/^[A-Za-z0-9 ._()'-]+[.]json$/.test(name) || name.includes('..') || name.startsWith('.')) return false;
    const root = path.resolve(currentFolder) + path.sep;
    return path.resolve(currentFolder, name).startsWith(root);
}
const infoCache = new Map();   // folder|name -> { mtimeMs, size, entryCount, fileType }

// The registry says what each file is. Read per request (it is tiny) so edits
// apply without a restart; detectFileType() is only the fallback for unlisted files.
function registry() {
    try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'config', 'files.json'), 'utf8')); }
    catch (e) { return {}; }
}
function fileMeta(name) {
    const { label, group, sitePage, hidden, openWith, icon, preview } = registry()[name] || {};
    return { label, group, sitePage, hidden: !!hidden, openWith, icon, preview };
}
function fileTypeFor(name, data) { return registry()[name]?.type || detectFileType(data); }

const RAW_REASON = 'This file is edited as whole-file raw JSON, which the Forge does not support yet.';
// Why a file may not be saved from the form editor, or null when it may.
function lockReason(name, parsed) {
    if (registry()[name]?.type === 'raw') return RAW_REASON;
    return isRoundTripSafe(parsed) ? null : READ_ONLY_REASON;
}

function badName(res) { return res.status(400).json({ error: 'Invalid file name' }); }

// Backups live in the Forge folder (gitignored, never deployed). Older ones in
// data/.backups/ are still listed and restorable, but nothing new goes there.
const MIN_BACKUP_GAP_MS = 10 * 60 * 1000;
function getBackupDir(filename, legacy = false) {
    return legacy ? resolveDataPath('.backups', filename) : path.join(backupRoot, filename);
}

// Keep the newest 20, plus the newest of each calendar day for the last 14 days.
function pruneBackups(dir) {
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().reverse();
    const keep = new Set(files.slice(0, 20));
    const cutoff = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
    const days = new Set();
    for (const f of files) {
        const day = f.slice(0, 10);   // file names start with the UTC date
        if (day >= cutoff && !days.has(day)) { days.add(day); keep.add(f); }
    }
    for (const f of files) if (!keep.has(f)) fs.unlinkSync(path.join(dir, f));
}

// '2026-10-13T21-57-31-233Z.json' -> epoch ms
function backupTime(name) {
    const m = name.match(/^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z/);
    return m ? Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`) : 0;
}

// Autosave would otherwise flood the folder, so skip when the newest backup is
// under 10 minutes old, unless forced (restore always forces).
function createBackup(filename, { force = false } = {}) {
    try {
        const dir = getBackupDir(filename);
        fs.mkdirSync(dir, { recursive: true });
        if (!force) {
            const newest = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().pop();
            // Age comes from the name: copying a file keeps its old mtime on Windows.
            if (newest && Date.now() - backupTime(newest) < MIN_BACKUP_GAP_MS) return;
        }
        const ts = new Date().toISOString().replace(/[:.]/g, '-');
        fs.copyFileSync(resolveDataPath(filename), path.join(dir, ts + '.json'));
        pruneBackups(dir);
    } catch (e) { console.warn('Backup failed:', e.message); }
}

// ── ROUTES ────────────────────────────────────────────────────────────────────
app.get('/api/files', (req, res) => {
    try {
        const folder = resolveDataPath();
        if (!fs.existsSync(folder)) return res.status(404).json({ error: `Folder not found: ${folder}` });
        const showAll = req.query.all === '1';
        const files = fs.readdirSync(folder).filter(isJsonFile).filter(f => !isConflict(f)).filter(f => showAll || !fileMeta(f).hidden).map(filename => {
            const stat = fs.statSync(path.join(folder, filename));
            // Only re-parse a file when its mtime or size changed.
            const cached = infoCache.get(folder + '|' + filename);
            let entryCount = 0, fileType = 'generic';
            if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) ({ entryCount, fileType } = cached);
            else {
                try {
                    const structure = analyzeStructure(JSON.parse(fs.readFileSync(path.join(folder, filename), 'utf8')));
                    entryCount = structure.data.length;
                    fileType = fileTypeFor(filename, structure.data);
                    infoCache.set(folder + '|' + filename, { mtimeMs: stat.mtimeMs, size: stat.size, entryCount, fileType });
                } catch (e) { }
            }
            return { name: filename, size: stat.size, modified: stat.mtime, entryCount, fileType, ...fileMeta(filename) };
        }).sort((a, b) => a.name.localeCompare(b.name));
        const conflicts = fs.readdirSync(folder).filter(isJsonFile).filter(isConflict).map(name => ({ name, original: originalOf(name) }));
        res.json({ folder, files, conflicts });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/file/:filename', (req, res) => {
    try {
        const filename = req.params.filename;
        if (!safeName(filename)) return badName(res);
        const filePath = resolveDataPath(filename);
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
        const rawText = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(rawText);
        const structure = analyzeStructure(parsed);
        const lock = lockReason(filename, parsed);
        res.json({
            filename, version: versionOf(rawText), ...(lock ? { readOnly: true, readOnlyReason: lock } : {}), ...fileMeta(filename),
            data: structure.data, structureType: structure.type, fileType: fileTypeFor(filename, structure.data),
            groups: structure.type === 'mixed' ? Object.keys(structure.groupMeta)
                : (structure.groups ? Object.keys(structure.groups) : null),
            groupMeta: structure.groupMeta || null
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// The overlay refetches data only when data/manifest.json's version changes, so it
// is rebuilt after saves by the overlay's own script (not reimplemented here).
let manifestTimer = null;
function scheduleManifest() {
    clearTimeout(manifestTimer);
    manifestTimer = setTimeout(() => {
        const root = path.resolve(currentFolder, '..');
        const script = path.join(root, 'overlay', 'scripts', 'build-data-manifest.mjs');
        if (!fs.existsSync(script)) return;
        execFile(process.execPath, [script], { cwd: root, windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } },
            (err, out, stderr) => { if (err) live.broadcast({ type: 'error', message: 'Could not rebuild manifest.json: ' + (stderr || err.message) }); });
    }, 2000);
    manifestTimer.unref();
}

// Every write to a data file goes through here: version check, lock check, backup,
// then a format-preserving write. Returns { version } or { status, error }.
function saveEntries(filename, data, { baseVersion, force } = {}) {
    const filePath = resolveDataPath(filename);
    if (!fs.existsSync(filePath)) return { status: 404, error: 'File not found' };
    const originalText = fs.readFileSync(filePath, 'utf8');
    if (baseVersion && !force && baseVersion !== versionOf(originalText))
        return { status: 409, error: 'changed', currentVersion: versionOf(originalText) };
    const originalParsed = JSON.parse(originalText);
    const lock = lockReason(filename, originalParsed);
    if (lock) return { status: 409, error: lock };
    createBackup(filename);
    // Keeps the file's own indent, line endings and hand-formatting for anything unchanged.
    const outText = formatPreserving(reconstructStructure(analyzeStructure(originalParsed), data), originalText);
    fs.writeFileSync(filePath, outText, 'utf8');
    live.markWritten(filename, versionOf(outText));
    autoCommit.touch(filename);
    scheduleManifest();
    return { version: versionOf(outText) };
}

app.post('/api/file/:filename', (req, res) => {
    try {
        const filename = req.params.filename;
        if (!safeName(filename)) return badName(res);
        const { data, baseVersion, force } = req.body;
        if (data === undefined) return res.status(400).json({ error: 'No data provided' });
        const r = saveEntries(filename, data, { baseVersion, force });
        if (r.error) return res.status(r.status).json(r.error === 'changed' ? { error: r.error, currentVersion: r.currentVersion } : { error: r.error });
        res.json({ success: true, filename, saved: new Date(), version: r.version });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// One row per entry across every file, for the command palette. Cached per file by
// mtime and size, like the file list.
const indexCache = new Map();
app.get('/api/index', (req, res) => {
    try {
        const folder = resolveDataPath(), rows = [];
        for (const file of fs.readdirSync(folder).filter(isJsonFile).filter(f => !fileMeta(f).hidden)) {
            const stat = fs.statSync(path.join(folder, file));
            const key = folder + '|' + file;
            let c = indexCache.get(key);
            if (!c || c.mtimeMs !== stat.mtimeMs || c.size !== stat.size) {
                let entries = [];
                try {
                    const structure = analyzeStructure(JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')));
                    const fileType = fileTypeFor(file, structure.data);
                    entries = structure.data.map((e, entryIndex) => ({
                        file, label: fileMeta(file).label || file, fileType, entryIndex,
                        name: String(e.name || e.term || e.id || e.title || e.label || e.value || e.text || '').slice(0, 80)
                    })).filter(r => r.name);
                } catch (e) { }
                c = { mtimeMs: stat.mtimeMs, size: stat.size, entries };
                indexCache.set(key, c);
            }
            rows.push(...c.entries);
        }
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── DROPBOX CONFLICTED COPIES ─────────────────────────────────────────────────
// Compare a conflicted copy with its original (entry level), or set it aside. Setting
// aside moves it into the backups folder, so nothing is ever deleted outright.
app.post('/api/conflicts/compare', (req, res) => {
    try {
        const name = req.body?.name;
        if (!safeName(name) || !isConflict(name)) return badName(res);
        const original = originalOf(name);
        const read = n => analyzeStructure(JSON.parse(fs.readFileSync(resolveDataPath(n), 'utf8'))).data;
        if (!fs.existsSync(resolveDataPath(original))) return res.json({ original, missingOriginal: true, added: [], removed: [], changed: [], moved: 0 });
        res.json({ original, ...diffEntries(read(original), read(name)) });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/conflicts/discard', (req, res) => {
    try {
        const name = req.body?.name;
        if (!safeName(name) || !isConflict(name) || !fs.existsSync(resolveDataPath(name))) return badName(res);
        const dir = path.join(backupRoot, originalOf(name));
        fs.mkdirSync(dir, { recursive: true });
        const ts = new Date().toISOString().replace(/[:.]/g, '-');
        fs.copyFileSync(resolveDataPath(name), path.join(dir, ts + '.json'));
        fs.unlinkSync(resolveDataPath(name));
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Entry-level merge save: apply one client's operations to the file as it is now, so
// two devices editing different entries never overwrite each other.
app.post('/api/file/:filename/ops', (req, res) => {
    try {
        const filename = req.params.filename;
        if (!safeName(filename)) return badName(res);
        const ops = req.body?.ops;
        if (!Array.isArray(ops)) return res.status(400).json({ error: 'No operations provided' });
        const filePath = resolveDataPath(filename);
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const lock = lockReason(filename, parsed);
        if (lock) return res.status(409).json({ error: lock });
        const merged = applyOps(analyzeStructure(parsed).data, ops);
        if (merged.conflicts) return res.status(409).json({ error: 'conflict', names: merged.conflicts });
        const r = saveEntries(filename, merged.entries, { force: true });
        if (r.error) return res.status(r.status).json({ error: r.error });
        res.json({ success: true, version: r.version, data: merged.entries });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── RAW JSON (whole-file editing for files the form cannot round-trip) ───────
// Text is validated with JSON.parse and then written verbatim: no reformatting,
// so hand layout and comments-as-keys survive. Same version check and backup as
// a normal save.
app.get('/api/raw/:filename', (req, res) => {
    try {
        if (!safeName(req.params.filename)) return badName(res);
        const filePath = resolveDataPath(req.params.filename);
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
        const text = fs.readFileSync(filePath, 'utf8');
        res.json({ text, version: versionOf(text) });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/raw/:filename', (req, res) => {
    try {
        const filename = req.params.filename;
        if (!safeName(filename)) return badName(res);
        const { text, baseVersion, force } = req.body || {};
        if (typeof text !== 'string') return res.status(400).json({ error: 'No text provided' });
        try { JSON.parse(text); } catch (e) { return res.status(400).json({ error: 'Invalid JSON: ' + e.message }); }
        const filePath = resolveDataPath(filename);
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
        const current = fs.readFileSync(filePath, 'utf8');
        if (baseVersion && !force && baseVersion !== versionOf(current))
            return res.status(409).json({ error: 'changed', currentVersion: versionOf(current) });
        createBackup(filename);
        fs.writeFileSync(filePath, text, 'utf8');
        live.markWritten(filename, versionOf(text));
        autoCommit.touch(filename);
        scheduleManifest();
        res.json({ success: true, version: versionOf(text) });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── VOCABULARY NORMALIZER ─────────────────────────────────────────────────────
// Finds values the vocabulary has replaced (aliases like "Half Action", retired
// rarities like "Mythic"). Mirrors qcVocabIssues in the client, but over every file.
function vocabRules() {
    let aliases = {}, retired = {};
    try { aliases = JSON.parse(fs.readFileSync(path.join(__dirname, 'config', 'vocab-extra.json'), 'utf8')).aliases || {}; } catch (e) { }
    try { retired = JSON.parse(fs.readFileSync(resolveDataPath('vocab.json'), 'utf8')).rarity?.retired || {}; } catch (e) { }
    return { aliases, retired };
}
function vocabTarget(value, parentKey, rules) {
    if (rules.aliases[value] && rules.aliases[value] !== value) return rules.aliases[value];
    const lower = value.toLowerCase().trim();
    if ((parentKey === 'rarity' || parentKey === 'rarities') && rules.retired[lower]) {
        const t = rules.retired[lower];
        return value[0] === value[0].toUpperCase() ? t.replace(/\b\w/g, c => c.toUpperCase()) : t;
    }
    return null;
}
function editableFiles() {
    return fs.readdirSync(resolveDataPath()).filter(isJsonFile)
        .filter(f => !fileMeta(f).hidden && registry()[f]?.type !== 'raw');
}

// ── FIND & REPLACE / RENAME PROPAGATION ───────────────────────────────────────
// mode 'link' rewrites "[Old]" monster links; mode 'text' is plain find & replace.
// Both only touch string values, and apply() changes only the items the user picked.
function replaceScan(opts) {
    const rx = replaceLib.buildMatcher(opts);
    if (!rx) return [];
    const replacement = replaceLib.replacerFor(opts.mode, opts.replace ?? '');
    const items = [];
    for (const file of editableFiles()) {
        let parsed;
        try { parsed = JSON.parse(fs.readFileSync(resolveDataPath(file), 'utf8')); } catch (e) { continue; }
        if (!isRoundTripSafe(parsed)) continue;
        for (const m of replaceLib.scan(analyzeStructure(parsed).data, rx, replacement)) items.push({ file, ...m });
    }
    return items;
}

function replaceApply(opts, items) {
    const rx = replaceLib.buildMatcher(opts);
    if (!rx) return { applied: 0 };
    const replacement = replaceLib.replacerFor(opts.mode, opts.replace ?? '');
    const byFile = new Map();
    for (const it of items) {
        if (!safeName(it.file)) throw Object.assign(new Error('Invalid file name'), { status: 400 });
        (byFile.get(it.file) || byFile.set(it.file, []).get(it.file)).push(it);
    }
    let applied = 0;
    for (const [file, list] of byFile) {
        const data = analyzeStructure(JSON.parse(fs.readFileSync(resolveDataPath(file), 'utf8'))).data;
        applied += replaceLib.apply(data, list, rx, replacement);
        const r = saveEntries(file, data, { force: true });
        if (r.error) throw Object.assign(new Error(file + ': ' + r.error), { status: r.status });
    }
    return { applied };
}

const replaceRoute = (fn) => (req, res) => {
    try { res.json(fn(req.body || {})); }
    catch (err) { res.status(err.status || 500).json({ error: err.message }); }
};
app.post('/api/references', replaceRoute(b => ({ items: replaceScan({ find: b.find, mode: 'link', replace: b.find }) })));
app.post('/api/references/replace', replaceRoute(b => replaceApply({ find: b.find, replace: b.replace, mode: 'link' }, b.items || [])));
app.post('/api/replace/scan', replaceRoute(b => ({ items: replaceScan({ mode: 'text', find: b.find, replace: b.replace, matchCase: !!b.matchCase, wholeWord: !!b.wholeWord }) })));
app.post('/api/replace/apply', replaceRoute(b => replaceApply({ mode: 'text', find: b.find, replace: b.replace, matchCase: !!b.matchCase, wholeWord: !!b.wholeWord }, b.items || [])));

app.get('/api/vocab-scan', (req, res) => {
    try {
        const rules = vocabRules(), items = [];
        for (const file of editableFiles()) {
            let parsed;
            try { parsed = JSON.parse(fs.readFileSync(resolveDataPath(file), 'utf8')); } catch (e) { continue; }
            if (!isRoundTripSafe(parsed)) continue;
            analyzeStructure(parsed).data.forEach((entry, entryIndex) => {
                const entryName = String(entry.name || entry.term || entry.id || entry.title || entry.label || '(unnamed)').slice(0, 80);
                const walk = (v, p, parentKey) => {
                    if (typeof v === 'string') {
                        const to = vocabTarget(v, parentKey, rules);
                        if (to) items.push({ file, entryIndex, entryName, path: p.join('.'), from: v, to });
                    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, [...p, i], parentKey));
                    else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], [...p, k], k);
                };
                walk(entry, [], '');
            });
        }
        // Schema-aware pass: case and spacing drift in choice fields (see lib/schemascan.js).
        const seen = new Set(items.map(i => i.file + '|' + i.entryIndex + '|' + i.path));
        for (const it of schemaItems()) {
            const k = it.file + '|' + it.entryIndex + '|' + it.path;
            if (!seen.has(k)) { seen.add(k); items.push(it); }
        }
        res.json({ items });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Items from every sheet schema, against the files it applies to.
function schemaItems() {
    const readJson = (name, fallback) => { try { return JSON.parse(fs.readFileSync(resolveDataPath(name), 'utf8')); } catch (e) { return fallback; } };
    const listOf = j => Array.isArray(j) ? j : (Object.values(j || {}).find(Array.isArray) || []);
    let extra = {};
    try { extra = JSON.parse(fs.readFileSync(path.join(__dirname, 'config', 'vocab-extra.json'), 'utf8')); } catch (e) { }
    const lists = schemaScan.buildLists({
        glossary: listOf(readJson('glossary.json', [])), conditions: listOf(readJson('conditions.json', [])),
        damage: readJson('damage.json', {}), vocab: readJson('vocab.json', {}), extra,
    });
    const dir = path.join(__dirname, 'config', 'schemas');
    let names = [];
    try { names = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')); } catch (e) { return []; }
    const out = [];
    for (const n of names) {
        let schema;
        try { schema = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')); } catch (e) { continue; }
        if (!schema || schema.view === 'lines' || !Array.isArray(schema.fields)) continue;
        for (const file of editableFiles()) {
            if (schema.files && !schema.files.includes(file)) continue;
            let parsed;
            try { parsed = JSON.parse(fs.readFileSync(resolveDataPath(file), 'utf8')); } catch (e) { continue; }
            if (!isRoundTripSafe(parsed)) continue;
            const data = analyzeStructure(parsed).data;
            if (fileTypeFor(file, data) !== schema.type) continue;
            for (const it of schemaScan.scanEntries(schema, data, lists)) out.push({ file, ...it });
        }
    }
    return out;
}

// Which entries still use fields their schema marks legacy (report only).
app.get('/api/legacy-report', (req, res) => {
    try {
        const dir = path.join(__dirname, 'config', 'schemas');
        const names = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
        const rows = [];
        for (const n of names) {
            let schema;
            try { schema = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')); } catch (e) { continue; }
            if (!schema || schema.view === 'lines' || !Array.isArray(schema.fields)) continue;
            for (const file of editableFiles()) {
                if (schema.files && !schema.files.includes(file)) continue;
                let parsed;
                try { parsed = JSON.parse(fs.readFileSync(resolveDataPath(file), 'utf8')); } catch (e) { continue; }
                const data = analyzeStructure(parsed).data;
                if (fileTypeFor(file, data) !== schema.type) continue;
                const counts = schemaScan.legacyCounts(schema, data);
                for (const [field, count] of Object.entries(counts)) rows.push({ file, field, count, of: data.length });
            }
        }
        res.json({ rows });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Applies chosen items. Each must still hold the value it was scanned with.
app.post('/api/vocab-fix', (req, res) => {
    try {
        const items = req.body?.items;
        if (!Array.isArray(items)) return res.status(400).json({ error: 'items required' });
        const byFile = new Map();
        for (const it of items) {
            if (!safeName(it.file)) return badName(res);
            (byFile.get(it.file) || byFile.set(it.file, []).get(it.file)).push(it);
        }
        let applied = 0, skipped = 0;
        for (const [file, list] of byFile) {
            const data = analyzeStructure(JSON.parse(fs.readFileSync(resolveDataPath(file), 'utf8'))).data;
            for (const it of list) {
                const keys = String(it.path).split('.');
                let cur = data[it.entryIndex];
                for (let k = 0; cur && k < keys.length - 1; k++) cur = cur[keys[k]];
                const last = keys[keys.length - 1];
                if (cur && cur[last] === it.from) { cur[last] = it.to; applied++; } else skipped++;
            }
            const r = saveEntries(file, data, { force: true });
            if (r.error) return res.status(r.status).json({ error: file + ': ' + r.error });
        }
        res.json({ applied, skipped });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/export/:filename', (req, res) => {
    try {
        if (!safeName(req.params.filename)) return badName(res);
        const filePath = resolveDataPath(req.params.filename);
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
        res.setHeader('Content-Disposition', `attachment; filename="${req.params.filename}"`);
        res.setHeader('Content-Type', 'application/json');
        res.sendFile(filePath);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/backups/:filename', (req, res) => {
    try {
        if (!safeName(req.params.filename)) return badName(res);
        const backups = [];
        for (const legacy of [false, true]) {
            const dir = getBackupDir(req.params.filename, legacy);
            if (!fs.existsSync(dir)) continue;
            for (const name of fs.readdirSync(dir).filter(f => f.endsWith('.json')))
                backups.push({ name, legacy, modified: fs.statSync(path.join(dir, name)).mtime });
        }
        backups.sort((a, b) => new Date(b.modified) - new Date(a.modified));
        res.json({ backups });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/backups/download/:filename/:backup', (req, res) => {
    try {
        if (!safeName(req.params.filename) || !safeName(req.params.backup)) return badName(res);
        const filePath = path.join(getBackupDir(req.params.filename, req.query.legacy === '1'), req.params.backup);
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Backup not found' });
        res.setHeader('Content-Disposition', `attachment; filename="${req.params.backup}"`);
        res.sendFile(filePath);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/backups/restore', (req, res) => {
    try {
        const { filename, backupName, legacy } = req.body;
        if (!safeName(filename) || !safeName(backupName)) return badName(res);
        const src = path.join(getBackupDir(filename, legacy === true), backupName);
        if (!fs.existsSync(src)) return res.status(404).json({ error: 'Backup not found' });
        createBackup(filename, { force: true });
        fs.copyFileSync(src, resolveDataPath(filename));
        autoCommit.touch(filename);
        scheduleManifest();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/folder', (req, res) => {
    const { folder } = req.body;
    if (typeof folder !== 'string' || !path.isAbsolute(folder)) return res.status(400).json({ error: 'Folder must be an absolute path' });
    if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) return res.status(404).json({ error: 'Folder not found' });
    currentFolder = folder;
    config.save({ dataFolder: folder });
    live.start();
    res.json({ success: true, folder });
});

app.get('/api/search', (req, res) => {
    try {
        const q = String(req.query.q || '').trim().toLowerCase();
        if (!q) return res.json({ results: [] });
        const folder = resolveDataPath();
        if (!fs.existsSync(folder)) return res.status(404).json({ error: `Folder not found: ${folder}` });
        const results = [];
        const files = fs.readdirSync(folder).filter(isJsonFile).filter(f => !fileMeta(f).hidden);
        for (const filename of files) {
            let structure;
            try { structure = analyzeStructure(JSON.parse(fs.readFileSync(path.join(folder, filename), 'utf8'))); }
            catch (e) { continue; }
            const fileType = fileTypeFor(filename, structure.data);
            for (let entryIndex = 0; entryIndex < structure.data.length; entryIndex++) {
                const entry = structure.data[entryIndex];
                if (!JSON.stringify(entry).toLowerCase().includes(q)) continue;
                const name = entry.name || entry.term || entry.id || entry.title || entry.text || entry.value || '(unnamed)';
                results.push({ filename, fileType, entryIndex, name: String(name).slice(0, 80) });
                if (results.length >= 300) break;
            }
            if (results.length >= 300) break;
        }
        res.json({ results });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── GIT (status + commit only; the Forge never pushes) ───────────────────────
const repoRoot = () => path.resolve(currentFolder, '..');

app.get('/api/git/status', async (req, res) => {
    try {
        const st = await gitLib.status(repoRoot(), path.resolve(currentFolder));
        st.files = st.files.filter(f => !fileMeta(f.name).hidden);   // generated files (manifest.json)
        res.json(st);
    }
    catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/git/commit', async (req, res) => {
    try {
        const { files, message } = req.body || {};
        if (!Array.isArray(files) || !files.length || !files.every(safeName)) return res.status(400).json({ error: 'Invalid file list' });
        if (typeof message !== 'string' || !message.trim()) return res.status(400).json({ error: 'Commit message required' });
        const commit = await gitLib.commit(repoRoot(), path.resolve(currentFolder), files, message);
        res.json({ commit });
    } catch (err) {
        res.status(err.status || 500).json({ error: (err.stderr || err.message || '').toString().trim() || 'Commit failed' });
    }
});

// Per-entry diff of one data file against HEAD (the Changes panel and auto-commit messages).
async function gitDiff(name) {
    const root = repoRoot(), folder = path.resolve(currentFolder);
    if (registry()[name]?.type === 'raw')
        return { raw: true, linesChanged: await gitLib.numstat(root, folder, name) };
    const headText = await gitLib.showHead(root, folder, name);
    const workPath = resolveDataPath(name);
    const work = fs.existsSync(workPath) ? analyzeStructure(JSON.parse(fs.readFileSync(workPath, 'utf8'))).data : [];
    const head = headText === null ? [] : analyzeStructure(JSON.parse(headText)).data;
    return { isNew: headText === null, ...diffEntries(head, work) };
}

app.get('/api/git/diff/:filename', async (req, res) => {
    try {
        const name = req.params.filename;
        if (!safeName(name)) return badName(res);
        res.json(await gitDiff(name));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Files the Forge saves are committed on their own two minutes after the last save
// (and on quit). Per-PC setting, on unless switched off in Settings.
const autoCommitOn = () => config.load().autoCommit !== false;
const autoCommit = createAutoCommit({
    repoRoot, dataFolder: () => path.resolve(currentFolder), isEnabled: autoCommitOn,
    diffFor: name => gitDiff(name).catch(() => ({ added: [], removed: [], changed: [], moved: 0 })),
    onCommit: ({ commit, files }) => live.broadcast({ type: 'committed', commit, files }),
    onError: message => live.broadcast({ type: 'error', message: 'Auto-commit: ' + message })
});
app.locals.autoCommit = autoCommit;

app.get('/api/autocommit', (req, res) => res.json({ enabled: autoCommitOn(), pending: autoCommit.pendingFiles() }));
app.post('/api/autocommit', (req, res) => {
    const enabled = req.body?.enabled !== false;
    config.save({ autoCommit: enabled });
    res.json({ enabled });
});
app.post('/api/autocommit/flush', async (req, res) => {
    try { res.json({ commit: await autoCommit.flush() }); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

// ── FIELD STATISTICS / SCHEMA DRAFTS ──────────────────────────────────────────
// Stats are cached per file by mtime and size, like the file list. A draft layout is
// computed on request and never stored: it is the fallback for types without a schema.
const statsCache = new Map();
function entriesOf(filename) {
    const filePath = resolveDataPath(filename);
    if (!fs.existsSync(filePath)) return null;
    return analyzeStructure(JSON.parse(fs.readFileSync(filePath, 'utf8'))).data;
}
app.get('/api/fieldstats/:filename', (req, res) => {
    try {
        const filename = req.params.filename;
        if (!safeName(filename)) return badName(res);
        const filePath = resolveDataPath(filename);
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
        const stat = fs.statSync(filePath), key = resolveDataPath() + '|' + filename;
        let c = statsCache.get(key);
        if (!c || c.mtimeMs !== stat.mtimeMs || c.size !== stat.size) {
            c = { mtimeMs: stat.mtimeMs, size: stat.size, stats: fieldStats(entriesOf(filename)) };
            statsCache.set(key, c);
        }
        res.json(c.stats);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/schema-draft/:filename', (req, res) => {
    try {
        const filename = req.params.filename;
        if (!safeName(filename)) return badName(res);
        const entries = entriesOf(filename);
        if (!entries) return res.status(404).json({ error: 'File not found' });
        res.json(draftSchema(entries, fileTypeFor(filename, entries)));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/weapons', (req, res) => {
    try {
        const filePath = resolveDataPath('weapons.json');
        if (!fs.existsSync(filePath)) return res.json({ weapons: [] });
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        res.json({ weapons: Array.isArray(data) ? data : [] });
    } catch (err) { res.status(500).json({ error: err.message }); }
});


return app;
}

// ── START ─────────────────────────────────────────────────────────────────────
// The site itself, served at / on its own port. It has to be a separate server
// because the site uses absolute /assets/... paths. Powers "View on site".
function startSite(root, port, host, guard) {
    const site = express();
    site.use(guard);
    site.use((req, res, next) => /^[/](shek-forge|node_modules)([/]|$)/.test(req.path) ? res.status(404).end() : next());
    site.use(express.static(root, { dotfiles: 'deny' }));
    return new Promise(resolve => {
        const s = site.listen(port, host, () => resolve(s));
        s.on('error', () => site.listen(0, host, function () { resolve(this); }));   // preferred port taken
    });
}

// host defaults to all interfaces: the remote guard refuses every off-PC request while
// Settings > Other devices is off, so toggling needs no rebind or restart.
function start({ port = 3000, host = '0.0.0.0', dataFolder, backupRoot } = {}) {
    const app = createApp({ dataFolder, backupRoot });
    return new Promise((resolve, reject) => {
        const server = app.listen(port, host, async () => {
            const actual = server.address().port;
            // Only when the folder above data/ really is the site (has index.html).
            const siteRoot = path.resolve(app.locals.dataFolder(), '..');
            const siteServer = fs.existsSync(path.join(siteRoot, 'index.html'))
                ? await startSite(siteRoot, port === 0 ? 0 : actual + 1, host, app.locals.remote.guard) : null;
            app.locals.sitePort = siteServer ? siteServer.address().port : null;
            server.on('close', () => { app.locals.live.close(); if (siteServer) { siteServer.close(); siteServer.closeAllConnections?.(); } });
            // Stdout noise corrupts node:test's own messages, so stay quiet under tests.
            if (!process.env.NODE_TEST_CONTEXT) {
                console.log('');
                console.log('╔══════════════════════════════════════╗');
                console.log('║            FORGE  v1.0               ║');
                console.log('╚══════════════════════════════════════╝');
                console.log('  Server: http://localhost:' + actual);
                console.log('  Data:   ' + (dataFolder || defaultDataFolder()));
                console.log('');
            }
            resolve({ server, port: actual, sitePort: app.locals.sitePort, autoCommit: app.locals.autoCommit });
        });
        server.on('error', reject);
    });
}

module.exports = { createApp, start };

if (require.main === module) start();
