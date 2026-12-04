// chat-cards.js - shared chat card renderers
// Loaded by active-sheet.html and narrator.html before their respective scripts.

// The icons are the shared card model's (scripts/check20/cards.js), so a
// condition looks the same on a card, in the encounter list and at the table.
function condChip(name) {
    const icon = window.Check20?.CONDITION_ICONS?.[name];
    return icon ? `${icon} ${name}` : name;
}

// Elapsed encounter time (minutes) from the round number - shared by narrator's
// encounter tracker and the player's read-only Initiative panel.
function encTime(round) {
    return ((round - 1) * 10 / 60).toFixed(2);
}

// Groups all type==='enemy' encounter entries into a single "Enemy Turn" pseudo-entry
// for turn-order display - shared by narrator's encounter tracker and the player's
// read-only Initiative panel so both compute the same active-turn index.
// The rule itself is groupedOrder() in scripts/check20/rules.js, which Gaslight
// uses too; this hands over to it once the bridge has loaded. The body below is
// the fallback for a page where it has not, and a test keeps it identical.
function groupedTurnOrder(encounter) {
    if (typeof window !== 'undefined' && window.Check20?.groupedOrder) return window.Check20.groupedOrder(encounter);
    const enemies = encounter.filter(c => !c.type || c.type === 'enemy');
    const npcs    = encounter.filter(c => c.type === 'npc');
    const others  = encounter.filter(c => c.type && c.type !== 'enemy' && c.type !== 'npc');
    const result  = [...others].sort((a, b) => b.initiative - a.initiative);

    function insertGroup(group) {
        const insertAt = result.findIndex(c => c.initiative <= group.initiative);
        if (insertAt === -1) result.push(group);
        else result.splice(insertAt, 0, group);
    }

    if (enemies.length) {
        const initiative = Math.max(0, ...enemies.map(e => e.initiative || 0));
        insertGroup({ _isEnemyGroup: true, initiative, id: '_enemy_group_', name: 'Enemy Turn', enemies });
    }
    if (npcs.length) {
        const initiative = Math.max(0, ...npcs.map(e => e.initiative || 0));
        insertGroup({ _isNpcGroup: true, initiative, id: '_npc_group_', name: 'NPC Turn', enemies: npcs });
    }
    return result;
}

// Weapon damage types / ranges - shared by the player's "Add Equipment" drawer
// and the narrator's "Add Item" (party inventory) form.
const DAMAGE_TYPES = ['Impact', 'Piercing', 'Slashing', 'Solar', 'Acid', 'Eclipse', 'Fire', 'Ice', 'Lightning', 'Thunder', 'Toxic', 'Fluid', 'Nature', 'Psychic', 'Vozian', 'Healing'];
const RANGES = ['Melee', 'Reach', 'Short', 'Medium', 'Long', 'Visible'];

const EMOJI_SET = [
    '👍','👎','❤️','🔥','🎉','😂','😮','😢',
    '⚔️','🛡️','🎲','💀','✨','💥','🩸','🏹',
    '😈','😇','🤔','😤','😱','🤣','😏','👀',
    '🐉','👁️','💰','🗡️','🧪','📜','🏰','🌑',
];

function buildEmojiPanel() {
    return EMOJI_SET.map(e => `<button class="emoji-pick" type="button">${e}</button>`).join('');
}

function chatTimestamp() {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// True when a message is nothing but emoji: the shared rule, which does not
// count digits as emoji (they are the bases of the keycap ones).
function isEmojiOnly(str) {
    return window.Check20 ? window.Check20.isEmojiOnly(str) : false;
}

// *bold*, _italic_, ~~struck~~ and `code` on text that is already escaped -
// which is what the shared card renderer hands over.
function inlineMarkup(escaped) {
    return String(escaped || '')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/~~(.+?)~~/g, '<del>$1</del>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/_(.+?)_/g, '<em>$1</em>')
        .replace(/`(.+?)`/g, '<code class="chat-code">$1</code>');
}

// Escape HTML then render the markdown-lite above.
function parseInline(text) {
    if (!text) return '';
    return inlineMarkup(text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
}

// Block-level markdown for Handouts: headers, lists, paragraphs.
// Line-based (not block-based) so headings/lists don't need surrounding blank
// lines - natural typing like "# Title\nSome text" or "Bring:\n- Rope" still
// renders the heading/list correctly. Inline formatting (bold/italic/etc.)
// within each line is handled by parseInline().
function parseHandoutMarkdown(text) {
    if (!text) return '';

    const parts = [];
    let list = null;  // { type: 'ul'|'ol', items: [] }
    let para = [];

    const flushPara = () => {
        if (para.length) {
            parts.push(`<p class="handout-p">${para.map(parseInline).join('<br>')}</p>`);
            para = [];
        }
    };
    const flushList = () => {
        if (list) {
            parts.push(`<${list.type} class="handout-list">${list.items.map(i => `<li>${parseInline(i)}</li>`).join('')}</${list.type}>`);
            list = null;
        }
    };

    // Split a "| a | b |" row into trimmed cells, tolerating missing outer pipes.
    const splitRow = line => {
        let s = line.trim();
        if (s.startsWith('|')) s = s.slice(1);
        if (s.endsWith('|')) s = s.slice(0, -1);
        return s.split('|').map(c => c.trim());
    };
    // GFM separator row, e.g. "| --- | :---: |" - also accepts em-dashes (Notion paste).
    // Requires a literal "|" so a standalone "---" divider isn't mistaken for one.
    const isSeparatorRow = line => {
        if (!line.includes('|')) return false;
        const cells = splitRow(line);
        return cells.length > 0 && cells.every(c => /^:?[--]+:?$/.test(c));
    };
    const cellAlign = c => {
        const l = c.startsWith(':'), r = c.endsWith(':');
        return l && r ? 'center' : r ? 'right' : l ? 'left' : '';
    };

    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) { flushPara(); flushList(); continue; }

        // Table: a "| ... |" row followed by a separator row.
        if (line.includes('|') && i + 1 < lines.length && isSeparatorRow(lines[i + 1])) {
            flushPara(); flushList();
            const headCells = splitRow(line);
            const aligns    = splitRow(lines[i + 1]).map(cellAlign);
            const bodyRows  = [];
            let j = i + 2;
            while (j < lines.length && lines[j].trim().includes('|')) {
                bodyRows.push(splitRow(lines[j]));
                j++;
            }
            const cellStyle = idx => aligns[idx] ? ` style="text-align:${aligns[idx]}"` : '';
            const thead = headCells.map((c, idx) => `<th${cellStyle(idx)}>${parseInline(c)}</th>`).join('');
            const tbody = bodyRows.map(cells => `<tr>${cells.map((c, idx) => `<td${cellStyle(idx)}>${parseInline(c)}</td>`).join('')}</tr>`).join('');
            parts.push(`<div class="handout-table-wrap"><table class="handout-table"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`);
            i = j - 1;
            continue;
        }

        // Horizontal rule: 3+ of the same -, *, or _ (optionally space-separated).
        if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(line.replace(/\s+/g, ''))) {
            flushPara(); flushList();
            parts.push('<hr class="handout-hr">');
            continue;
        }

        const heading = line.match(/^(#{1,3})\s+(.*)$/);
        if (heading) {
            flushPara(); flushList();
            const level = heading[1].length + 2; // # -> h3 ... ### -> h5
            parts.push(`<h${level} class="handout-heading">${parseInline(heading[2])}</h${level}>`);
            continue;
        }

        const bullet = line.match(/^[-*]\s+(.*)$/);
        if (bullet) {
            flushPara();
            if (!list || list.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; }
            list.items.push(bullet[1]);
            continue;
        }

        const numbered = line.match(/^\d+\.\s+(.*)$/);
        if (numbered) {
            flushPara();
            if (!list || list.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; }
            list.items.push(numbered[1]);
            continue;
        }

        flushList();
        para.push(line);
    }
    flushPara(); flushList();
    return parts.join('');
}

// Modal handout reveal - fired on the narrator's own screen and on every player's
// screen when the narrator taps "Show All". The dialog is built on first use so
// neither page needs the markup in its HTML.
/* opts.kicker replaces "Handout"; opts.reply(text), when given, adds a Reply
   line under the text (a whisper, S20). */
function openHandoutPopup(title, body, opts = {}) {
    let dlg = document.getElementById('handout-popup');
    if (!dlg) {
        dlg = document.createElement('dialog');
        dlg.id = 'handout-popup';
        dlg.className = 'arc-modal arc-modal--accent handout-popup';
        dlg.style.setProperty('--modal-w', '460px');
        dlg.innerHTML = `
            <div class="arc-modal-inner handout-popup-inner">
                <div class="handout-popup-head">
                    <span class="handout-popup-kicker">Handout</span>
                    <button class="handout-popup-x" type="button" aria-label="Close">✕</button>
                </div>
                <p class="handout-popup-title"></p>
                <div class="handout-popup-body"></div>
                <form class="handout-popup-reply" hidden>
                    <input type="text" maxlength="280" placeholder="Reply to the Narrator" aria-label="Reply to the Narrator">
                    <button type="submit">Send</button>
                </form>
                <p class="handout-popup-sent" hidden>Sent to the Narrator.</p>
                <button class="handout-popup-dismiss" type="button">Close</button>
            </div>`;
        document.body.appendChild(dlg);
        dlg.querySelector('.handout-popup-x').addEventListener('click', () => dlg.close());
        dlg.querySelector('.handout-popup-dismiss').addEventListener('click', () => dlg.close());
        dlg.querySelector('.handout-popup-reply').addEventListener('submit', async e => {
            e.preventDefault();
            const input = e.currentTarget.querySelector('input');
            const note = dlg.querySelector('.handout-popup-sent');
            const text = input.value.trim();
            if (!text || typeof dlg._reply !== 'function') return;
            note.textContent = 'Sending...';
            note.hidden = false;
            // opts.reply resolves false when the line did not reach the room
            // (the entry was taken back, or the write was refused).
            let ok = false;
            try { ok = (await dlg._reply(text)) !== false; } catch (_) { ok = false; }
            if (ok) input.value = '';
            note.textContent = ok ? 'Sent to the Narrator.' : 'That did not reach the Narrator. Try again.';
        });
        // Close, the x and Escape all end in 'close': show the next one waiting.
        dlg._queue = [];
        dlg.addEventListener('close', () => {
            const next = dlg._queue.shift();
            if (next) fillHandoutPopup(dlg, next.title, next.body, next.opts);
        });
    }
    // One open at a time: a pop-up that arrives while another is open (a
    // whisper with a reply half typed) waits its turn instead of replacing it.
    if (dlg.open) { dlg._queue.push({ title, body, opts }); return; }
    fillHandoutPopup(dlg, title, body, opts);
}

function fillHandoutPopup(dlg, title, body, opts = {}) {
    dlg.querySelector('.handout-popup-kicker').textContent = opts.kicker || 'Handout';
    dlg._reply = typeof opts.reply === 'function' ? opts.reply : null;
    dlg.querySelector('.handout-popup-reply').hidden = !dlg._reply;
    dlg.querySelector('.handout-popup-reply input').value = '';
    dlg.querySelector('.handout-popup-sent').hidden = true;
    dlg.querySelector('.handout-popup-title').textContent = title || 'Handout';
    dlg.querySelector('.handout-popup-body').innerHTML    = parseHandoutMarkdown(body || '');
    dlg.querySelector('.handout-popup-body').scrollTop     = 0;
    if (!dlg.open) dlg.showModal();
}

// showChatToast / hideChatToast / chatNotifyBody live in chat-watch.js, which
// every page loading this file also loads.

const CHAT_TEXT_CLAMP_LENGTH = 240; // chars; above this, clamp + offer "Show more"

// ── PERSISTENT REACTIONS ──────────────────────────────────────────────────────

const REACTION_EMOJIS = ['👍','❤️','😂','😮','💀','🔥','⚔️','🎲'];

const REPORT_REASONS = [
    { key: 'harassment', label: 'Harassment' },
    { key: 'spam',       label: 'Spam' },
    { key: 'minors',     label: 'Inappropriate for minors' },
    { key: 'other',      label: 'Other' },
];

// Reporting is a narrator/moderator job. Players got a flag sitting right next
// to the reaction button, which made misfires easy and invited misuse - so they
// no longer get one at all, and the narrator's sits off on its own end.
function arcIsNarrator() {
    return document.body?.dataset.pageTitle === 'Narrator';
}

function buildReactionBar(m, myUid) {
    if (!m?.id) return '';
    const reactions = m.reactions || {};
    const chips = Object.entries(reactions)
        .filter(([, uids]) => Array.isArray(uids) && uids.length > 0)
        .map(([emoji, uids]) => {
            const mine = myUid && uids.includes(myUid);
            return `<button class="reaction-chip${mine ? ' is-mine' : ''}" data-emoji="${emoji}" type="button">${emoji} ${uids.length}</button>`;
        }).join('');
    const picker = REACTION_EMOJIS.map(e =>
        `<button class="reaction-pick-btn" data-emoji="${e}" type="button">${e}</button>`
    ).join('');

    const canReport = arcIsNarrator() && myUid && m.uid !== myUid;
    return `<div class="chat-reactions" data-msg-id="${m.id}"><div class="reaction-chips">${chips}<button class="reaction-add-btn" type="button" title="Add reaction">＋</button></div>${canReport ? buildReportControl(m.id) : ''}<div class="reaction-picker" hidden>${picker}</div></div>`;
}

// The flag and its reasons, for one message. Its own wrapper, so the Gaslight
// table can put it under its log's rows without the phone's reaction bar
// (G0.6); `display: contents` in the phone's sheet keeps its old place there.
function buildReportControl(msgId) {
    return `<span class="chat-report" data-report-id="${msgId}"><button class="chat-report-btn" type="button" title="Report message">🚩</button><div class="report-reason-picker" hidden>${REPORT_REASONS.map(r =>
        `<button class="report-reason-pick-btn" data-reason="${r.key}" type="button">${r.label}</button>`).join('')}</div></span>`;
}

// Write a report for The Seven: a denormalized snapshot of the message, so it
// can be judged after the message itself is gone. Every page that listens for
// 'chat-report' hands its own copy of the message here.
async function arcSubmitReport(room, msg, reason, reasonNote) {
    const arc = window.__arc;
    if (!arc?.db || !arc?.uid || !room || !msg) return false;
    try {
        await arc.setDoc(arc.doc(arc.db, 'reports', crypto.randomUUID()), {
            status:        'open',
            reason,
            reasonNote:    reasonNote || null,
            chatRoom:      room,
            chatMsgId:     msg.id ?? msg.rid ?? null,
            chatMsgText:   msg.text ?? null,
            chatMsgAuthor: msg.author ?? msg.charName ?? null,
            chatMsgUid:    msg.uid ?? null,
            chatMsgType:   msg.type ?? null,
            reportedBy:    arc.uid,
            reportedAt:    arc.serverTimestamp(),
            resolvedBy:    null,
            resolvedAt:    null,
            resolutionNote: null,
        });
        return true;
    } catch (e) {
        console.error('[ARC] report failed:', e);
        return false;
    }
}

// Close open reaction/report pickers when clicking outside
document.addEventListener('click', e => {
    if (!e.target.closest('.chat-reactions, .chat-report')) {
        document.querySelectorAll('.reaction-picker:not([hidden]), .report-reason-picker:not([hidden])').forEach(p => { p.hidden = true; });
    }
});

// Report button - toggle reason picker; reason pick - broadcast a chat-report event
document.addEventListener('click', e => {
    const reportBtn = e.target.closest('.chat-report-btn');
    if (reportBtn) {
        e.stopPropagation();
        const picker = reportBtn.closest('.chat-report')?.querySelector('.report-reason-picker');
        if (picker) {
            document.querySelectorAll('.reaction-picker:not([hidden]), .report-reason-picker:not([hidden])').forEach(p => { if (p !== picker) p.hidden = true; });
            picker.hidden = !picker.hidden;
        }
        return;
    }
    const reasonBtn = e.target.closest('.report-reason-pick-btn');
    if (reasonBtn) {
        const bar = reasonBtn.closest('.chat-report');
        const picker = reasonBtn.closest('.report-reason-picker');
        const chatMsgId = bar?.dataset.reportId;
        const reason = reasonBtn.dataset.reason;
        let reasonNote = null;
        if (reason === 'other') {
            reasonNote = window.prompt('Briefly describe the issue (optional):') || '';
        }
        if (chatMsgId) {
            document.dispatchEvent(new CustomEvent('chat-report', { detail: { chatMsgId, reason, reasonNote } }));
        }
        if (picker) picker.hidden = true;
        const flagBtn = bar?.querySelector('.chat-report-btn');
        if (flagBtn) {
            const orig = flagBtn.textContent;
            flagBtn.textContent = '✓';
            flagBtn.disabled = true;
            setTimeout(() => { flagBtn.textContent = orig; flagBtn.disabled = false; }, 2000);
        }
    }
});

// ── MODERATION: BAN/MUTE GATE ──────────────────────────────────────────────────

let _arcBanStatus = null;

document.addEventListener('arc:firebase-ready', ({ detail }) => {
    const arc = window.__arc;
    if (!arc?.db || !detail?.uid) return;
    arc.onSnapshot(arc.doc(arc.db, 'bans', detail.uid), snap => {
        _arcBanStatus = snap.exists() ? snap.data() : null;
        document.dispatchEvent(new CustomEvent('arc:ban-status-changed', { detail: _arcBanStatus }));
    }, err => console.error('[ARC] ban status:', err));
});

// True if the current device is free to send chat messages
function arcCanSendChat() {
    if (!_arcBanStatus) return true;
    return typeof _arcBanStatus.expiresAt === 'number' && _arcBanStatus.expiresAt < Date.now();
}

function arcBanMessage() {
    if (arcCanSendChat()) return '';
    const { status, expiresAt, createdBy } = _arcBanStatus;
    if (typeof expiresAt !== 'number') {
        return status === 'banned'
            ? (createdBy === 'auto-mod' ? 'You have been permanently banned for violating community guidelines.' : 'You have been banned from chat by The Seven.')
            : 'You have been muted by The Seven.';
    }
    const mins = Math.ceil((expiresAt - Date.now()) / 60000);
    const time = mins >= 60 ? `${Math.ceil(mins / 60)} hour(s)` : `${mins} minute(s)`;
    return `You are temporarily ${status === 'banned' ? 'banned' : 'muted'} - ${time} remaining.`;
}

// Inserts a hidden notice banner before the given container, shown whenever the
// current device is muted/banned. Call once per page during init.
function arcInitBanNotice(containerId) {
    const container = document.getElementById(containerId);
    if (!container?.parentNode) return;
    const notice = document.createElement('div');
    notice.className = 'chat-ban-notice';
    notice.hidden = true;
    container.parentNode.insertBefore(notice, container);

    const update = () => {
        if (!arcCanSendChat()) {
            notice.innerHTML = '';
            const text = document.createElement('span');
            text.textContent = arcBanMessage();
            notice.appendChild(text);

            // An auto-mod sanction is a word-list match, not a judgement. With
            // durable accounts, being wrongly flagged costs someone their
            // characters and their table - so there has to be a way to say so.
            if (_arcBanStatus?.createdBy === 'auto-mod' && !arcAppealSent()) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'chat-appeal-btn';
                btn.textContent = 'Ask The Seven to review this';
                btn.addEventListener('click', () => arcRequestReview(btn));
                notice.appendChild(btn);
            }
            notice.hidden = false;
        } else {
            notice.hidden = true;
        }
    };
    update();
    document.addEventListener('arc:ban-status-changed', update);
    setInterval(update, 30000);
}

// ── APPEALS ──────────────────────────────────────────────────────────────────

function arcAppealSent() {
    try { return !!localStorage.getItem('arc-appeal-sent'); } catch { return false; }
}

async function arcRequestReview(btn) {
    const arc = window.__arc;
    if (!arc?.db || !arc?.uid) { alert('You need a connection to send this.'); return; }

    btn.disabled = true;
    btn.textContent = 'Sending…';
    try {
        // Same reports collection The Seven already work from, so an appeal
        // lands in the queue they actually read rather than somewhere new.
        await arc.setDoc(arc.doc(arc.db, 'reports', crypto.randomUUID()), {
            status: 'open', reason: 'appeal',
            reasonNote: `Appeal against: ${_arcBanStatus?.reason || 'unknown sanction'}`,
            chatRoom: null, chatMsgId: null, chatMsgText: null,
            chatMsgAuthor: null, chatMsgUid: arc.uid, chatMsgType: null,
            reportedBy: arc.uid, reportedAt: arc.serverTimestamp(),
            resolvedBy: null, resolvedAt: null, resolutionNote: null,
        });
        try { localStorage.setItem('arc-appeal-sent', String(Date.now())); } catch {}
        btn.textContent = 'Review requested';
    } catch (e) {
        console.error('[ARC] appeal failed:', e);
        btn.disabled = false;
        btn.textContent = 'Ask The Seven to review this';
        alert('Could not send that - try again.');
    }
}

// ── AUTO-MODERATION: WORD FILTER, STRIKES, TIMED BANS ────────────────────────

const LEET_MAP = { '0':'o', '1':'i', '3':'e', '4':'a', '5':'s', '7':'t', '@':'a', '$':'s' };

function automodNormalizeToken(tok) {
    return tok.toLowerCase().split('').map(c => LEET_MAP[c] || c).join('')
        .replace(/[^a-z]/g, '')
        .replace(/(.)\1{2,}/g, '$1'); // "fuuuck" -> "fuck"
}

function automodNormalizeFull(text) {
    return text.toLowerCase().split('').map(c => LEET_MAP[c] || c).join('')
        .replace(/[^a-z\s]/g, '')
        .replace(/(.)\1{2,}/g, '$1')
        .replace(/\s+/g, ' ').trim();
}

// Returns 'severe', 'strike', or null
function automodScan(text) {
    const tokens = new Set(text.split(/\s+/).map(automodNormalizeToken).filter(Boolean));
    const full   = automodNormalizeFull(text);
    const hit = list => (list || []).some(term => term.includes(' ')
        ? full.includes(automodNormalizeFull(term))
        : tokens.has(automodNormalizeToken(term)));
    if (hit(window.AUTOMOD_SEVERE)) return 'severe';
    if (hit(window.AUTOMOD_STRIKE)) return 'strike';
    return null;
}

const AUTOMOD_LONG_BAN   = 30 * 24 * 60 * 60 * 1000;   // 30 days
const AUTOMOD_DURATIONS  = [10 * 60 * 1000, 10 * 60 * 60 * 1000, AUTOMOD_LONG_BAN]; // strike 1,2,3

function automodAlertText(hit, status, expiresAt) {
    const days = Math.ceil((expiresAt - Date.now()) / 86400000);
    if (hit === 'severe') return `Your message contained language that is not tolerated here. You are banned for ${days} days. If this was a mistake, you can ask The Seven to review it.`;
    if (status === 'banned') return `That was your 3rd strike for inappropriate language - you are banned for ${days} days. If this was a mistake, you can ask The Seven to review it.`;
    const mins = Math.ceil((expiresAt - Date.now()) / 60000);
    const time = mins >= 60 ? `${Math.ceil(mins / 60)} hour(s)` : `${mins} minute(s)`;
    return `Your message was blocked for inappropriate language (strike). You are muted for ${time}.`;
}

// Scans outgoing chat text; if it trips the filter, issues a mute/ban, logs an
// audit-trail report, and returns false (caller must not send the message).
async function arcAutomodGate(text, room, author) {
    const hit = automodScan(text);
    if (!hit) return true;

    const arc = window.__arc;
    if (!arc?.db || !arc?.uid) return true;
    const banRef = arc.doc(arc.db, 'bans', arc.uid);

    let status, reason, expiresAt;
    if (hit === 'severe') {
        status = 'banned'; expiresAt = Date.now() + AUTOMOD_LONG_BAN; reason = 'auto-mod: severe language';
    } else {
        const strikeRef = arc.doc(arc.db, 'automodStrikes', arc.uid);
        let count = 1;
        try {
            const snap = await arc.getDoc(strikeRef);
            count = (snap.exists() ? (snap.data().count || 0) : 0) + 1;
        } catch (e) { console.error('[ARC] strike lookup:', e); }
        const dur = AUTOMOD_DURATIONS[Math.min(count, 3) - 1];
        expiresAt = dur ? Date.now() + dur : null;
        status = count >= 3 ? 'banned' : 'muted';
        reason = `auto-mod: strike ${Math.min(count, 3)}/3`;
        try {
            await arc.setDoc(strikeRef, { count, lastStrikeAt: arc.serverTimestamp(), lastReason: reason });
        } catch (e) { console.error('[ARC] strike record:', e); }
    }

    try {
        await arc.setDoc(banRef, {
            status, reason, reportId: null,
            createdAt: arc.serverTimestamp(), createdBy: 'auto-mod', expiresAt,
        }, { merge: true });
    } catch (e) { console.error('[ARC] automod ban write:', e); }

    // Audit trail for The Seven (self-report, satisfies existing reports rule)
    try {
        await arc.setDoc(arc.doc(arc.db, 'reports', crypto.randomUUID()), {
            status: 'open', reason: 'automod', reasonNote: reason,
            chatRoom: room, chatMsgId: null,
            chatMsgText: text, chatMsgAuthor: author ?? null, chatMsgUid: arc.uid, chatMsgType: 'msg',
            reportedBy: arc.uid, reportedAt: arc.serverTimestamp(),
            resolvedBy: null, resolvedAt: null, resolutionNote: null,
        });
    } catch (e) { console.error('[ARC] automod report:', e); }

    _arcBanStatus = { status, reason, expiresAt, createdBy: 'auto-mod' };
    document.dispatchEvent(new CustomEvent('arc:ban-status-changed', { detail: _arcBanStatus }));
    alert(automodAlertText(hit, status, expiresAt));
    return false;
}

// ── RATE LIMITING ─────────────────────────────────────────────────────────────

const CHAT_RATE_LIMIT_MAX    = 20;     // max sends...
const CHAT_RATE_LIMIT_WINDOW = 60000;  // ...per this many ms (1 minute)
let _recentSendTimes = [];

// True if a new chat-log entry (msg, roll, feature, poll, etc.) may be sent right now.
// Records the send if allowed. In-memory only - resets on page reload.
function arcRateLimitOk() {
    const now = Date.now();
    _recentSendTimes = _recentSendTimes.filter(t => now - t < CHAT_RATE_LIMIT_WINDOW);
    if (_recentSendTimes.length >= CHAT_RATE_LIMIT_MAX) return false;
    _recentSendTimes.push(now);
    return true;
}

const EMOJI_REACTIONS_HTML = `
<div class="chat-emoji-reactions">
  <button class="chat-emoji-react-btn" type="button" data-emoji-anim="dance"  title="Dance">💃</button>
  <button class="chat-emoji-react-btn" type="button" data-emoji-anim="spin"   title="Spin">🌀</button>
  <button class="chat-emoji-react-btn" type="button" data-emoji-anim="shake"  title="Shake">🫨</button>
  <button class="chat-emoji-react-btn" type="button" data-emoji-anim="boing"  title="Boing">🪀</button>
  <button class="chat-emoji-react-btn" type="button" data-emoji-anim="pop"    title="Pop">💥</button>
  <button class="chat-emoji-react-btn" type="button" data-emoji-anim="flip"   title="Flip">🔄</button>
</div>`;

// Returns the author badge HTML for a shared chat message
function authorBadge(m) {
    if (!m.isNarrator) return `<div class="shared-author">${m.author || 'Player'}</div>`;
    if (m.speakingAs)  return `<div class="shared-author shared-author--npc">🎭 ${m.speakingAs}</div>`;
    return `<div class="shared-author shared-author--nar">◆ ${m.monsterName || 'Narrator'}</div>`;
}

// ── REFERENCE ACTIONS - shared between player and narrator ───────────────────
const REF_ACTIONS = [
    { group: 'Actions' },
    { name: 'Attack',           desc: 'Make a melee or ranged attack against a creature or object within range.' },
    { name: 'Unarmed Strike',   desc: 'Action or Off-Action: Make an Agility or Strength check to deal 2 Impact damage.' },
    { name: 'Stealth',          desc: 'Make a Stealth check. On success, you are unseen and your next attack has Advantage. Attacking, casting, or revealing yourself ends Stealth unless a feature says otherwise.' },
    { name: 'Dash',             desc: 'Gain movement equal to your Movement until the end of your turn.' },
    { name: 'Cast a Spell',     desc: 'Requires sound, movement, and a Spellcasting check (usually Spirit). Spend the listed Mana cost.' },
    { name: 'Seize',            desc: 'Grab or hold a creature up to one size larger than you. Make opposed Strength or Agility checks; on a success it takes the Pinned condition.' },
    { name: 'Administer Potion',desc: 'Have another creature drink a potion or tonic. Drinking one yourself is a Half-Action.' },
    { group: 'Half-Actions' },
    { name: 'Disarm',           desc: 'Make an opposed Strength or Agility check to disarm a creature.' },
    { name: 'Help',             desc: 'Give a creature +1 to their next check this turn.' },
    { name: 'Pick Up Item',     desc: 'Pick up a dropped or nearby item.' },
    { name: 'Use an Object',    desc: 'Interact with levers, buttons, or similar objects.' },
    { name: 'Disengage',        desc: 'Move without triggering Provoke.' },
    { name: 'Drink a Potion',   desc: 'Drink a potion or tonic yourself. Giving one to another creature is an Action.' },
    { group: 'Stances (Half-Action)' },
    { name: 'Advantage Stance',    desc: 'Gain advantage on your next attack.' },
    { name: 'Disadvantage Stance', desc: 'Give disadvantage to enemies attacking you or allies within Reach.' },
    { name: 'Guard Stance',        desc: 'When a creature attacks you, Provoke without using an Off-Action once. On all failed attacks, you may also Provoke at disadvantage.' },
    { group: 'Off-Actions' },
    { name: 'Provoke',    desc: 'When a creature misses an attack against you, or willingly moves out of your melee range without Disengaging, make a counterattack against it.' },
    { name: 'Disrupt',    desc: 'Make an Agility, Strength, Influence or Stealth check to reduce a check by 4.' },
    { name: 'Block',      desc: 'If you have Armor from a shield, reduce incoming damage by half.' },
    { name: 'Demoralize',     desc: 'Target a creature at half health or less, or of PL 6 or lower. Make contested Influence or Intellect checks. If you succeed, it takes the Fear condition.' },
    { name: 'Switch Weapons', desc: 'Drop a weapon and draw another as an Off-Action.' },
    { group: 'Non-Actions' },
    { name: 'Stress Push',    desc: 'In response to a failed roll, take 4 damage to increase the check by 3, only to bring the total up to 15.' },
    { name: 'Roleplay',       desc: 'Briefly communicate or give orders without consequence.' },
    { group: 'Special' },
    { name: 'Called Shot',    desc: 'Declare before attacking. Accept a −10 to hit. On success, inflict a condition instead of normal damage.' },
    { name: 'Finisher',       desc: 'End a creature that is Locked Out, Pinned and Constrained, or has given up. Usually takes an Action and comes with a scene.' },
    { name: 'Stealth Approach', desc: 'If you approach a creature after a Stealth check, you have Advantage on your next check against it and gain an additional Half-Action.' },
];

/* Spec S6: the Actions, Half-Actions and Off-Actions groups come from
   data/glossary.json, the one copy (the How To Play page and the sidebar fill
   theirs from it too, scripts/glossary-lists.js). The hand list above is what
   shows until it loads, or offline on a first run. Stances, Non-Actions and
   Special have no glossary category and stay as written. Changed in place,
   because every reader holds this array. */
const GLOSSARY_GROUPS = [['Actions', 'Action'], ['Half-Actions', 'Half-Action'], ['Off-Actions', 'Off-Action']];
function refActionsFrom(glossary, hand) {
    const out = [];
    let fromGlossary = false;
    for (const row of hand) {
        if (row.group) {
            const g = GLOSSARY_GROUPS.find(([label]) => label === row.group);
            fromGlossary = !!g;
            out.push(row);
            if (g) for (const e of glossary) if (e.category === g[1]) out.push({ name: e.term, desc: e.definition });
        } else if (!fromGlossary) out.push(row);
    }
    return out;
}
(() => {
    const src = document.currentScript?.src;
    if (!src || typeof fetch !== 'function') return;
    fetch(new URL('../data/glossary.json', src))
        .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
        .then(g => { if (Array.isArray(g)) REF_ACTIONS.splice(0, REF_ACTIONS.length, ...refActionsFrom(g, REF_ACTIONS)); })
        .catch(() => { /* offline first run: the hand list stands */ });
})();

// Trigger an emoji animation by chat message ID - called by Firebase reaction listener
function triggerEmojiReaction(chatMsgId, anim) {
    const li    = document.querySelector(`[data-chat-id="${chatMsgId}"]`);
    const emoji = li?.querySelector('.c20-bigemoji');
    if (!emoji || [...emoji.classList].some(c => c.startsWith('is-anim-'))) return;
    const cls = `is-anim-${anim}`;
    emoji.classList.add(cls);
    emoji.addEventListener('animationend', () => emoji.classList.remove(cls), { once: true });
}

// Reaction buttons - delegated on document, works in both active-sheet and narrator
document.addEventListener('click', e => {
    const btn = e.target.closest('[data-emoji-anim]');
    if (!btn) return;
    const emoji     = btn.closest('.c20-emoji')?.querySelector('.c20-bigemoji');
    const chatMsgId = btn.closest('[data-chat-id]')?.dataset.chatId;
    if (!emoji) return;
    if ([...emoji.classList].some(c => c.startsWith('is-anim-'))) return;

    // Play locally
    const anim = btn.dataset.emojiAnim;
    const cls  = `is-anim-${anim}`;
    emoji.classList.add(cls);
    emoji.addEventListener('animationend', () => emoji.classList.remove(cls), { once: true });

    // Broadcast to session (handled by active-sheet.js / narrator.js)
    if (chatMsgId) {
        document.dispatchEvent(new CustomEvent('emoji-react', { detail: { chatMsgId, anim } }));
    }
});

function fmtSigned(n) { const v = Number(n) || 0; return v >= 0 ? `+${v}` : `${v}`; }

// The shared Check20 rule (scripts/check20/dice.js), which every page that loads
// this file also loads through check20/bridge.js. Cards are drawn long after
// boot, so it is there by then; a page without the bridge shows no successes
// rather than a second copy of the rule.
function successCount(total) {
    return window.Check20 ? window.Check20.successCount(total) : 0;
}

// Parses a full damage expression: any number of dice terms plus flat modifiers,
// whitespace-tolerant, with an optional die count ("d6" == "1d6"). All of these work:
//   1d6   1d6+2   1d6 + 2   d6+2   1d6+1d4   2d6 + 1d8! - 1   3
// Returns null only when a term is neither dice nor a number (e.g. "equal to PL").
function rollDiceNotation(raw) {
    const clean = (raw || '').replace(/\[\[|\]\]/g, '').trim();
    if (!clean) return null;
    const terms = clean.match(/[+-]?[^+-]+/g);
    if (!terms) return null;

    const rolls = [];
    let bonus = 0, total = 0, sawTerm = false;

    for (const rawTerm of terms) {
        const term = rawTerm.replace(/\s+/g, '');
        if (!term) continue;

        const d = term.match(/^([+-]?)(\d*)d(\d+)(!?)$/i);
        if (d) {
            const sign    = d[1] === '-' ? -1 : 1;
            const count   = Math.min(parseInt(d[2] || '1', 10), 20);
            const sides   = Math.min(parseInt(d[3], 10), 100);
            const explode = !!d[4];
            if (!sides || !count) return null;
            let sum = 0;
            for (let i = 0; i < count; i++) {
                let r = Math.floor(Math.random() * sides) + 1;
                rolls.push(r); sum += r;
                if (explode) {
                    let cap = 20;
                    while (r === sides && cap-- > 0) {
                        r = Math.floor(Math.random() * sides) + 1;
                        rolls.push(r); sum += r;
                    }
                }
            }
            total += sign * sum;
            sawTerm = true;
            continue;
        }

        const flat = term.match(/^([+-]?)(\d+)$/);
        if (flat) {
            const v = (flat[1] === '-' ? -1 : 1) * parseInt(flat[2], 10);
            bonus += v; total += v;
            sawTerm = true;
            continue;
        }

        return null; // unparseable term - the whole expression is not dice
    }
    if (!sawTerm) return null;
    return { notation: clean, rolls, bonus, total };
}

// Spell effects are supposed to mark their dice as [[2d6]], but most of them
// just write "3d6 toxic damage" in prose - those silently rolled nothing. Prefer
// the bracketed form, fall back to the first bare dice expression in the text.
const EFFECT_DICE_SRC = '\\d*d\\d+!?(?:\\s*[+-]\\s*\\d*d?\\d+!?)*';

function effectDiceNotation(text) {
    if (!text) return '';
    const bracketed = text.match(new RegExp('\\[\\[(' + EFFECT_DICE_SRC + ')\\]\\]', 'i'));
    if (bracketed) return bracketed[1].trim();
    const bare = text.replace(/\[\[[^\]]*\]\]/g, '').match(new RegExp(EFFECT_DICE_SRC, 'i'));
    return bare ? bare[0].trim() : '';
}

function autoTableRolls(d20Total, damageType) {
    const n = successCount(d20Total);
    if (n < 2 || !damageType || !window.damageData?.[damageType]) return null;
    return Array.from({ length: n - 1 }, () => {
        const roll = Math.floor(Math.random() * 6) + 1;
        return { roll, result: window.damageData[damageType].entries[roll - 1] || '-' };
    });
}

// ── ONE CARD, BOTH APPS ───────────────────────────────────────────────────────
// What a chat card says is decided once, in scripts/check20/cards.js, and drawn
// the same here and at the Gaslight table (G0.6). This file used to hold its own
// renderer for each type, and the table had a second set: a weapon attack from
// the phone was an empty line at the table, and a note from the table was
// nothing at all here. What is left is the phone's say in how a card looks:
// *bold* and _italic_ in text, long prose folded, Provoke as a button, the
// damage table offered when this page has it loaded.

// The damage table's name as this page has it, or null when there is none.
function arcTableKey(type) {
    const want = String(type || '').replace(/[^A-Za-z]/g, '').toLowerCase();
    return Object.keys(window.damageData || {}).find(k => k.toLowerCase() === want) || null;
}

// One message, any type either app posts, as card HTML. `opts` can override the
// defaults below; the narrator page has no Provoke post of its own, so it turns
// the button off.
function renderChatCard(m, opts = {}) {
    const C = window.Check20;
    if (!C?.cardHtml) return `<span class="chat-text">${parseInline(m?.text || '')}</span>`;
    return C.cardHtml(m, {
        uid: window.__arc?.uid || null,
        inline: inlineMarkup,
        clamp: CHAT_TEXT_CLAMP_LENGTH,
        provokeButton: !window.arcProvokeLocked?.(),
        tableKey: arcTableKey,
        initiative: true,
        // The phone names the speaker in its own badge above the card.
        showWho: false,
        emojiTools: EMOJI_REACTIONS_HTML,
        ...opts,
    });
}

// Prose too long for the log folds behind Show more. One handler for every
// page that loads this file, the table included.
document.addEventListener('click', e => {
    const btn = e.target.closest('[data-c20="expand"]');
    if (!btn) return;
    const body = btn.previousElementSibling;
    if (!body) return;
    btn.textContent = body.classList.toggle('is-clamped') ? 'Show more' : 'Show less';
});
