/* One chat card, two apps.

   The room's chat is one log that the phone (companion/, through bridge.js)
   and the table (gaslight/) both read and write. Each used to draw it with
   its own renderer - chat-cards.js on the phone, rollcards.js at the table -
   so a message one app posted came out wrong, or blank, on the other: the
   table drew a phone weapon attack as an empty line, the phone drew a table
   note as nothing at all.

   So drawing a message is two steps, both here and both without a DOM:

     cardModel(m)        a message, in any shape either app has ever posted,
                         turned into one plain description: the headline
                         total, the faces, kept and dropped, successes,
                         Provoke, damage, the target, tags, formulas, the text
     renderCard(model)   that description as HTML, with one set of class
                         names (c20-*) that each app styles in its own sheet

   The apps keep their own chrome around a card - who is speaking, the
   reaction row, the delete and Report buttons - and their own CSS skin. What
   a card SAYS is decided once, here.

   Buttons on a card carry `data-c20="…"` and the app's click handler does
   the work (roll a table, vote, provoke), because only the app knows where
   its character and its room are. */

import { successCount, fmtMod } from './dice.js';
import { checkLabel } from './rules.js';

/* Every message type either app posts. Anything else is drawn as a plain
   message rather than dropped: a line of text everyone can read beats a
   message silently missing from one screen. */
export const CARD_TYPES = [
  'msg', 'sys', 'system', 'roll', 'weapon-attack', 'feature', 'dice', 'table',
  'dmg-table', 'note', 'poll', 'turn', 'round', 'recovery', 'initiative-call',
];

export const RULE_NOTE = {
  adv: 'Advantage · d20+4 vs d20',
  dis: 'Disadvantage · d20−4 vs d20',
};

export const CONDITION_ICONS = {
  Bleeding: '🩸', Broken: '🦴', Concussion: '💫', Coughing: '🤧',
  Dislocation: '↕', Slowed: '🐌', Pinned: '📌', Prone: '⬇',
  Blind: '🚫', Charmed: '💞', Confused: '❓', Deaf: '🔇',
  Fear: '😨', Intangible: '👻', Invisible: '👤', Stunned: '⚡',
  Exhaustion: '💤', Constrained: '⛓', Unconscious: '😵', Exposed: '🎯',
  Injured: '🩹', Death: '☠',
};

/* ---- small rules the cards need ---- */

/**
 * Is this message nothing but emoji? Such a message is drawn big.
 *
 * Not `\p{Emoji_Component}`, the obvious one-property answer: it includes the
 * ASCII digits, because they are the bases of the keycap emoji, and "123"
 * would be drawn at 34px.
 */
export function isEmojiOnly(text) {
  const t = String(text ?? '').trim();
  if (!t) return false;
  return t.replace(
    /\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|️|︎|‍|\s/gu,
    '').length === 0;
}

/** Has this person reacted with that emoji? */
export const reacted = (m, emoji, uid) => !!m?.reactions?.[emoji]?.includes(uid);

/** The reaction chips to draw, in the order each emoji was first used, so a
    chip does not jump along the row under the pointer. */
export function chipsOf(m) {
  const r = m?.reactions;
  if (!r) return [];
  return Object.entries(r)
    .filter(([, uids]) => Array.isArray(uids) && uids.length)
    .map(([emoji, uids]) => ({ emoji, count: uids.length, uids }));
}

/** What a poll says right now. Only votes for an option that exists count,
    so a typo cannot add a bar. */
export function pollTally(m, uid) {
  const votes = m?.votes && typeof m.votes === 'object' ? m.votes : {};
  const opts = Array.isArray(m?.options) ? m.options.map(String).filter(Boolean) : [];
  const counts = {};
  const valid = Object.entries(votes).filter(([, v]) => opts.includes(v));
  for (const [, v] of valid) counts[v] = (counts[v] || 0) + 1;
  const total = valid.length;
  return {
    total,
    options: opts.map(label => ({
      label,
      count: counts[label] || 0,
      pct: total ? Math.round(((counts[label] || 0) / total) * 100) : 0,
      mine: !!uid && votes[uid] === label,
    })),
  };
}

/** "adv(14,3)" / "dis(5,18)" / "d20(11)": which die was kept and which thrown
    out, read as a plain 2d20 - which is what every message old enough to
    have no `kept` field was. */
export function parseRollNote(rollNote) {
  if (!rollNote) return { kept: null, dropped: null };
  const nums = String(rollNote).match(/\d+/g)?.map(Number) || [];
  if (!nums.length) return { kept: null, dropped: null };
  if (/^(adv|dis)/.test(rollNote)) {
    if (nums.length < 2) return { kept: nums[0], dropped: null };
    const hi = Math.max(nums[0], nums[1]), lo = Math.min(nums[0], nums[1]);
    return rollNote.startsWith('adv') ? { kept: hi, dropped: lo } : { kept: lo, dropped: hi };
  }
  // "d20(14)": the result is in the brackets, not the 20 of "d20".
  const paren = String(rollNote).match(/\((\d+)\)/);
  return { kept: paren ? +paren[1] : nums[0], dropped: null };
}

/** Which die won. Under d20+4 the note alone cannot say - adv(14,17) keeps
    the 14 - so a message that stored `kept` is read from that. */
export function keptDice(m) {
  if (m && m.kept != null) return { kept: m.kept, dropped: m.dropped ?? null, keptAdj: m.keptAdj || 0 };
  return { ...parseRollNote(m?.rollNote), keptAdj: 0 };
}

/* ---- the model ---- */

const num = v => (Number.isFinite(+v) ? +v : 0);

/* The phone stores a damage roll's faces as bare numbers, the table as
   { face, sides }. A bare number has lost its die; a formula of one kind of
   die gives it back, which is what lights a maximum face. */
function sidesOf(notation) {
  const all = [...String(notation || '').matchAll(/d(\d+)/gi)].map(x => +x[1]);
  return all.length && all.every(s => s === all[0]) ? all[0] : null;
}

function facesOf(list, notation) {
  const sides = sidesOf(notation);
  return (Array.isArray(list) ? list : []).map(f => {
    if (f && typeof f === 'object') {
      const s = f.sides || sides;
      return { face: num(f.face), sides: s || null, boom: !!f.boom, neg: !!f.neg, max: !!s && s > 1 && f.face === s };
    }
    return { face: num(f), sides, boom: false, neg: false, max: !!sides && sides > 1 && num(f) === sides };
  });
}

/* A roll of damage dice in either app's shape. */
function diceOf(r, type = '') {
  if (!r || typeof r !== 'object') return null;
  const notation = r.notation || '';
  return {
    notation,
    total: num(r.total),
    faces: facesOf(r.faces || r.rolls, notation),
    bonus: num(r.bonus),
    type: r.type || type || '',
  };
}

/* A tag carries meaning, so the model says which kind it is. */
function tagOf(t) {
  const text = String(t ?? '');
  const kind = /^Dmg:/i.test(text) ? 'dmg'
    : /^Check:/i.test(text) ? 'check'
      : /\bMN\b|\bMana\b|\bcost\b|^Free$/i.test(text) ? 'cost' : '';
  return { text, kind };
}

const tagsOf = list => (Array.isArray(list) ? list : []).filter(Boolean).map(tagOf);

/* A message's prose as pieces: blank-line paragraphs are kept by the
   renderer, a named piece gets its name above it. */
const partsOf = (text, extra = []) => [
  ...(String(text || '').trim() ? [{ label: '', text: String(text) }] : []),
  ...extra,
];

function base(m, type) {
  return {
    type,
    kind: 'msg',
    who: String(m.charName ?? m.who ?? m.author ?? ''),
    label: '',
    icon: '',
    time: String(m.time || ''),
    target: m.target ? String(m.target) : '',
    crit: null,
    rollType: 'flat',
    check: null,
    damage: null,
    damageEmpty: '',
    extraDice: [],
    successes: null,
    attack: false,
    provoke: false,
    tableOffer: null,
    tableRows: [],
    tags: [],
    meta: '',
    parts: [],
    rolls: [],
    conditions: Array.isArray(m.conditions) ? m.conditions.filter(Boolean).map(String) : [],
    rows: [],
    poll: null,
    turn: null,
    round: null,
    text: '',
    emojiOnly: false,
    narrating: false,
  };
}

/* The d20 half, the same for every kind of check. */
function checkPart(m, label, total, mod) {
  const { kept, dropped, keptAdj } = keptDice(m);
  const rollType = m.rollType === 'adv' || m.rollType === 'dis' ? m.rollType : 'flat';
  return {
    rollType,
    crit: kept === 20 ? 'crit' : kept === 1 ? 'critfail' : null,
    check: { label, total: num(total), kept, dropped, keptAdj, mod: num(mod), rule: RULE_NOTE[rollType] || '' },
  };
}

/* What follows from the total once the dice have landed: successes, a miss
   that can be Provoked, and a hit good enough for the damage-type table.
   One success is a hit; each one past it is a roll on the table. */
function verdict(c, { outcome = true } = {}) {
  const total = c.check.total;
  c.successes = outcome ? successCount(total) : null;
  c.provoke = outcome && c.attack && total < 15;
  const type = c.damage?.type || '';
  if (outcome && c.attack && type && c.successes >= 2 && !c.tableRows.length) {
    c.tableOffer = { type, rolls: c.successes - 1 };
  }
  /* A natural 20 on an attack doubles its damage. Said in the model, so both
     screens print the same number. */
  if (c.damage && c.attack && c.crit === 'crit') c.damage.doubled = true;
  return c;
}

/** One message, either app's shape, as a plain description. `uid` is whose
    vote a poll lights. */
export function cardModel(m, { uid = null } = {}) {
  m = m || {};
  const raw = m.type || m.kind || 'msg';
  const type = raw === 'system' ? 'sys' : raw;
  const c = base(m, type);

  switch (type) {
    case 'roll': {
      if (m.total === undefined && m.formula !== undefined) return legacyRoll(m, c);
      const fc = m.featureContext;
      c.kind = 'check';
      if (fc) {
        /* A phone feature or spell roll, before G0.6: the check rode inside
           a feature card. Its check is in a "Check: X" tag, its damage in
           diceRolls, its words in desc. */
        const checkTag = (fc.tags || []).find(t => /^Check:/i.test(t));
        const dmgTag = (fc.tags || []).find(t => /^Dmg:/i.test(t));
        const dmgType = String(dmgTag || '').match(/\(([^)]+)\)/)?.[1] || '';
        const dice = (fc.diceRolls || []).map(r => diceOf(r, dmgType)).filter(Boolean);
        c.label = fc.name || m.label || 'Roll';
        Object.assign(c, checkPart(m, checkTag ? checkTag.replace(/^Check:\s*/i, '') : (m.label || 'Check'), m.total, m.mod));
        if (dice.length === 1) c.damage = dice[0]; else c.extraDice = dice;
        c.tags = tagsOf((fc.tags || []).filter(t => !/^Check:/i.test(t) && !(dice.length === 1 && t === dmgTag)));
        c.parts = partsOf(fc.desc);
        c.attack = !!c.damage;
      } else {
        c.label = m.label || 'Roll';
        const dmg = diceOf(m.damage);
        const name = m.checkKey ? checkLabel(m.checkKey) : (dmg ? 'Attack' : 'Check');
        Object.assign(c, checkPart(m, name, m.total, m.mod));
        c.damage = dmg;
        c.attack = !!m.attack || !!dmg;
        c.tags = tagsOf(m.tags);
        c.parts = partsOf(m.note);
        c.tableRows = (m.tableRolls || []).map(r => ({ type: dmg?.type || '', roll: num(r.roll), sides: 6, result: String(r.result || ''), effect: '' }));
      }
      c.icon = c.attack ? '⚔' : '';
      // Initiative and Recover Mana are amounts, not successes or failures.
      return verdict(c, { outcome: !m.noOutcome && c.label !== 'Initiative' && m.label !== 'Initiative' });
    }

    case 'weapon-attack': {
      c.kind = 'check';
      c.icon = '⚔';
      c.label = m.weaponName || m.label || 'Attack';
      Object.assign(c, checkPart(m, m.checkLabel || 'Attack', m.d20Total ?? m.total, num(m.checkMod) + num(m.attackBonus)));
      c.damage = diceOf(m.damageRoll, m.damageType);
      c.damageEmpty = c.damage ? '' : String(m.damage || '');
      if (!c.damage && m.damageType) c.damageEmpty = [c.damageEmpty, m.damageType].filter(Boolean).join(' ');
      c.meta = [m.range, m.properties].filter(x => x && x !== '-').join(' · ');
      c.tableRows = (m.tableRolls || []).map(r => ({ type: m.damageType || '', roll: num(r.roll), sides: 6, result: String(r.result || ''), effect: '' }));
      c.parts = partsOf(m.desc);
      c.attack = true;
      return verdict(c);
    }

    case 'feature': {
      c.kind = 'note';
      c.icon = '⚡';
      c.label = m.name || m.label || 'Feature';
      c.who = String(m.charName ?? m.monsterName ?? m.author ?? '');
      c.tags = tagsOf(m.tags);
      c.extraDice = (m.diceRolls || []).map(r => diceOf(r)).filter(Boolean);
      c.parts = partsOf(m.desc, (m.upgrades || []).map(u => ({
        label: u.name || '', text: String(u.desc || ''), tags: tagsOf(u.tags),
      })));
      return c;
    }

    case 'note': {
      c.kind = 'note';
      c.label = m.label || '';
      c.tags = tagsOf(m.tags);
      c.parts = Array.isArray(m.parts) && m.parts.length
        ? m.parts.map(p => ({ label: String(p.label || ''), text: String(p.text || '') }))
        : partsOf(m.text);
      c.rolls = (m.rolls || []).filter(Boolean).map(String);
      if (m.takes?.names?.length) c.takes = m.takes;
      return c;
    }

    case 'dice': {
      c.kind = 'dice';
      c.damage = diceOf(m);
      c.label = m.label && m.label !== m.notation ? m.label : '';
      // A lone d20 thrown from the dice tray still lights a natural 20 or 1.
      const crit = m.crit ?? (c.damage.faces.length === 1 && c.damage.faces[0].sides === 20 ? c.damage.faces[0].face : 0);
      c.crit = crit === 20 ? 'crit' : crit === 1 ? 'critfail' : null;
      return c;
    }

    case 'table': {
      c.kind = 'table';
      c.label = m.label || 'Table';
      c.icon = m.icon || '';
      c.tableRows = (m.results || []).map(r => ({
        type: '', roll: num(r.roll), sides: r.sides || 6, result: String(r.result ?? ''), effect: String(r.effect || ''),
      }));
      return c;
    }

    case 'dmg-table': {
      c.kind = 'table';
      c.label = `${m.damageType || 'Damage'} Table`;
      c.tableRows = [{ type: m.damageType || '', roll: num(m.roll), sides: 6, result: String(m.result ?? ''), effect: '' }];
      return c;
    }

    case 'recovery': {
      c.kind = 'recovery';
      c.icon = '⟳';
      c.label = m.title || 'Recovery';
      c.rows = (m.gains || []).map(g => ({ label: String(g.label ?? ''), value: String(g.value ?? ''), rolled: !!g.rolled }));
      return c;
    }

    case 'initiative-call':
      c.kind = 'call';
      c.label = 'Roll initiative';
      return c;

    case 'poll': {
      c.kind = 'poll';
      const t = pollTally(m, uid);
      c.poll = { id: String(m.id || m.rid || ''), question: String(m.text || ''), options: t.options, total: t.total };
      return c;
    }

    case 'turn': {
      c.kind = 'turn';
      const who = String(m.who || m.name || 'Someone');
      /* The table says which side is acting; the phone's narrator only ever
         wrote a name, and its grouped opposition is "Enemy Turn". */
      const side = m.side === 'party' || m.side === 'enemy' ? m.side
        : /^(enemy|npc) turn$/i.test(who) ? 'enemy' : 'other';
      c.turn = { who, side, color: m.color || '', round: m.round ?? null };
      return c;
    }

    case 'round':
      c.kind = 'round';
      c.round = { round: m.round ?? '?', elapsed: String(m.elapsed || '') };
      return c;

    case 'sys':
      c.kind = 'sys';
      c.text = String(m.text || '');
      return c;

    default: {
      c.kind = 'msg';
      c.text = String(m.text ?? m.formula ?? '');
      /* The narrator speaking as themselves is marked; any other name is a
         character, or the narrator voicing one (speakingAs). */
      c.who = String(m.speakingAs || m.charName || m.who || m.author || '');
      c.narrating = c.who === 'Narrator' || (!!m.isNarrator && !m.speakingAs);
      if (c.narrating && !c.who) c.who = 'Narrator';
      c.emojiOnly = isEmojiOnly(c.text);
      return c;
    }
  }
}

/* The pre-card shape, { kind: 'roll', who, formula, detail, total }, from
   table logs saved before cards existed. */
function legacyRoll(m, c) {
  c.kind = 'dice';
  c.label = String(m.formula || '');
  c.damage = { notation: String(m.detail || ''), total: num(m.total), faces: [], bonus: 0, type: '' };
  c.crit = m.crit === 20 ? 'crit' : m.crit === 1 ? 'critfail' : null;
  return c;
}

/* ---- the renderer ---- */

export function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* A colour from a message goes into a style attribute, so only a colour gets
   through: a hex, rgb()/hsl(), or a bare colour name. */
const safeCss = v => (/^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%/]+\)|[a-z]{3,20})$/i.test(String(v || '').trim())
  ? String(v).trim() : 'var(--cream)');

const DEFAULTS = {
  inline: s => s,          // escaped text in, markup out (glossary links, *bold*)
  clamp: 0,                // prose longer than this folds behind Show more
  provokeButton: false,    // a button that posts a Provoke, or a line saying it can be
  tableKey: type => type,  // the damage table's name, or null when there is none
  initiative: false,       // offer a button on "Roll initiative"
  showWho: true,           // name the speaker on a plain message
  emojiTools: '',          // the app's animation bar under a big emoji
};

function head(c, o, tag = '') {
  return `<div class="c20-head">
    ${c.who ? `<span class="c20-who">${escHtml(c.who)}</span>` : ''}
    <span class="c20-label">${c.icon ? `${escHtml(c.icon)} ` : ''}${o.inline(escHtml(c.label || ''))}</span>
    ${tag}
    ${c.target ? `<span class="c20-target" title="Aimed at">🎯 ${escHtml(c.target)}</span>` : ''}
    ${c.time ? `<span class="c20-time">${escHtml(c.time)}</span>` : ''}
  </div>`;
}

function critTag(c) {
  if (c.crit === 'crit') return `<span class="c20-tag c20-tag--crit">${c.kind === 'dice' ? 'Natural 20' : 'Critical'}</span>`;
  if (c.crit === 'critfail') return '<span class="c20-tag c20-tag--critfail">Fail+</span>';
  return '';
}

function faceTray(faces) {
  if (faces.length > 10) return `<span class="c20-count">${faces.length} dice</span>`;
  return faces.map(f => {
    const cls = ['c20-die', f.boom ? 'is-boom' : '', f.neg ? 'is-neg' : '', f.max ? 'is-max' : ''].filter(Boolean).join(' ');
    return `<span class="${cls}"${f.sides ? ` title="d${f.sides}${f.boom ? ', exploded' : ''}"` : ''}>${f.face}</span>`;
  }).join('');
}

function checkStat(c) {
  const k = c.check;
  const face = k.kept === 20 ? ' is-nat20' : k.kept === 1 ? ' is-nat1' : '';
  const adj = k.keptAdj ? `<sup>${fmtMod(k.keptAdj)}</sup>` : '';
  const short = c.rollType === 'adv' ? 'Adv' : c.rollType === 'dis' ? 'Dis' : '';
  return `<div class="c20-stat c20-stat--check">
    <div class="c20-stat-label">${escHtml(k.label)}${short ? ` <span class="c20-stat-note">${short}</span>` : ''}</div>
    <div class="c20-tray">${k.kept != null ? `<span class="c20-die c20-die--d20${face}">${k.kept}${adj}</span>` : ''}${k.dropped != null ? `<span class="c20-die c20-die--drop" title="Discarded">${k.dropped}</span>` : ''}${k.mod ? `<span class="c20-mod">${fmtMod(k.mod)}</span>` : ''}</div>
    <div class="c20-val${face}">${k.total}</div>
    ${k.rule ? `<div class="c20-rule">${k.rule}</div>` : ''}
  </div>`;
}

function damageStat(d, { solo = false, label = 'Damage', empty = '' } = {}) {
  if (!d) {
    return empty ? `<div class="c20-stat c20-stat--dmg is-empty">
      <div class="c20-stat-label">${label}</div>
      <div class="c20-val c20-val--none">${escHtml(empty)}</div>
    </div>` : '';
  }
  const total = d.doubled ? d.total * 2 : d.total;
  return `<div class="c20-stat c20-stat--dmg${solo ? ' c20-stat--solo' : ''}${d.doubled ? ' is-crit' : ''}">
    <div class="c20-stat-label">${label}${d.notation && d.notation !== label ? ` <span class="c20-stat-note">${escHtml(d.notation)}</span>` : ''}</div>
    <div class="c20-tray">${faceTray(d.faces)}${d.bonus ? `<span class="c20-mod">${fmtMod(d.bonus)}</span>` : ''}${d.doubled ? '<span class="c20-mod c20-mod--crit">×2</span>' : ''}</div>
    <div class="c20-val">${total}</div>
    ${d.type ? `<div class="c20-rule">${escHtml(d.type)}</div>` : ''}
  </div>`;
}

const tagsHtml = (tags, o) => (tags?.length
  ? `<div class="c20-tags">${tags.map(t => `<span class="c20-chip${t.kind ? ` c20-chip--${t.kind}` : ''}">${o.inline(escHtml(t.text))}</span>`).join('')}</div>`
  : '');

/* Game text marks dice as [[2d6]] for the website's roll buttons; on a card
   they are just dice, picked out. */
const diceMarks = s => s.replace(/\[\[([^\]]+)\]\]/g, '<span class="c20-dice">$1</span>');

function paras(text, o) {
  return String(text || '').split(/\n{2,}/).map(t => t.trim()).filter(Boolean)
    .map(t => `<p>${diceMarks(o.inline(escHtml(t)))}</p>`).join('');
}

function prose(parts, o) {
  if (!parts.length) return '';
  const body = parts.map(p => `<div class="c20-part">
      ${p.label ? `<span class="c20-part-label">${escHtml(p.label)}</span>` : ''}
      ${tagsHtml(p.tags, o)}
      ${paras(p.text, o)}
    </div>`).join('');
  const long = o.clamp > 0 && parts.reduce((n, p) => n + p.text.length, 0) > o.clamp;
  return `<div class="c20-note${long ? ' is-clamped' : ''}">${body}</div>${long ? '<button class="c20-more" type="button" data-c20="expand">Show more</button>' : ''}`;
}

function outcome(c) {
  if (c.successes == null) return '';
  if (!c.successes) return '<div class="c20-outcome c20-outcome--fail">No Success</div>';
  // --i staggers the pips where a skin animates them in.
  const pips = Array.from({ length: Math.min(c.successes, 6) }, (_, i) => `<span class="c20-pip" style="--i:${i}"></span>`).join('');
  return `<div class="c20-outcome c20-outcome--ok"><span class="c20-pips">${pips}</span>${c.successes === 1 ? '1 Success' : `${c.successes} Successes`}</div>`;
}

function tableRowsHtml(rows, o) {
  return rows.map(r => `<div class="c20-tablerow">
      <span class="c20-die is-max" title="d${r.sides}">${r.roll}</span>
      <div>${r.type ? `<span class="c20-tablerow-type">${escHtml(r.type)}</span> ` : ''}<b>${o.inline(escHtml(r.result))}</b>${r.effect ? `<p>${escHtml(r.effect)}</p>` : ''}</div>
    </div>`).join('');
}

function tableButton(c, o) {
  const t = c.tableOffer;
  if (!t) return '';
  const key = o.tableKey(t.type);
  if (!key) return '';
  return `<button class="c20-btn c20-btn--table" type="button" data-c20="dmgtable" data-type="${escHtml(key)}" data-rolls="${t.rolls}" data-who="${escHtml(c.who)}">Roll ${escHtml(key)} table${t.rolls > 1 ? ` ×${t.rolls}` : ''}</button>`;
}

function provokeHtml(c, o) {
  if (!c.provoke) return '';
  return o.provokeButton
    ? '<button class="c20-provoke c20-provoke--btn" type="button" data-c20="provoke">⚡ Provoke!</button>'
    : '<div class="c20-provoke">⚡ Missed: can be Provoked</div>';
}

const condsHtml = list => (list.length
  ? `<div class="c20-conds">${list.map(n => `<span class="c20-cond">${CONDITION_ICONS[n] ? `${CONDITION_ICONS[n]} ` : ''}${escHtml(n)}</span>`).join('')}</div>`
  : '');

const extraDiceHtml = dice => (dice.length
  ? `<div class="c20-dicechips">${dice.map(d => damageStat(d, { solo: true, label: d.notation || 'Dice' })).join('')}</div>`
  : '');

/** A card model as HTML. `opts` is the app's say in it; see DEFAULTS. */
export function renderCard(c, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const cardCls = (kind, extra = '') => `c20-card c20-card--${kind}${c.crit === 'crit' ? ' is-crit' : c.crit === 'critfail' ? ' is-critfail' : ''}${c.successes > 0 ? ` c20-s${Math.min(c.successes, 4)}` : ''}${extra}`;

  switch (c.kind) {
    case 'check':
      return `<div class="${cardCls('check', c.rollType !== 'flat' ? ` is-${c.rollType}` : '')}">
        ${head(c, o, critTag(c))}
        ${tagsHtml(c.tags, o)}
        <div class="c20-body${c.damage || c.damageEmpty ? ' c20-body--duel' : ''}">
          ${checkStat(c)}
          ${damageStat(c.damage, { empty: c.damageEmpty })}
        </div>
        ${extraDiceHtml(c.extraDice)}
        ${c.meta ? `<div class="c20-meta">${escHtml(c.meta)}</div>` : ''}
        ${outcome(c)}
        ${tableRowsHtml(c.tableRows, o)}
        ${prose(c.parts, o)}
        ${tableButton(c, o)}
        ${provokeHtml(c, o)}
        ${condsHtml(c.conditions)}
      </div>`;

    case 'dice':
      return `<div class="${cardCls('dice')}">
        ${head(c, o, critTag(c))}
        <div class="c20-body">${damageStat(c.damage, { solo: true, label: c.damage.notation || 'Dice' })}</div>
      </div>`;

    case 'note':
      return `<div class="${cardCls('note')}">
        ${head(c, o)}
        ${tagsHtml(c.tags, o)}
        ${extraDiceHtml(c.extraDice)}
        ${prose(c.parts, o)}
        ${c.rolls.length ? `<div class="c20-rolls">${c.rolls.map(r =>
          `<button class="c20-btn" type="button" data-c20="roll" data-formula="${escHtml(r)}" data-who="${escHtml(c.who)}" data-label="${escHtml(c.label)}">${escHtml(r)}</button>`).join('')}</div>` : ''}
        ${c.takes ? `<div class="c20-rolls">${c.takes.names.map(n =>
          `<button class="c20-btn" type="button" data-c20="loytake" data-for="${escHtml(n)}" data-take="${escHtml(JSON.stringify(c.takes))}">${escHtml(n)}: take it</button>`).join('')}</div>` : ''}
      </div>`;

    case 'table':
      return `<div class="${cardCls('table')}">
        ${head(c, o)}
        ${tableRowsHtml(c.tableRows, o)}
      </div>`;

    case 'recovery':
      return `<div class="${cardCls('recovery')}">
        ${head(c, o)}
        <div class="c20-recrows">${c.rows.map(r => `<div class="c20-recrow">
          <span>${escHtml(r.label)}</span><b${r.rolled ? ' class="is-rolled"' : ''}>${escHtml(r.value)}</b></div>`).join('')}</div>
      </div>`;

    case 'call':
      return `<div class="c20-call">
        <span class="c20-call-label">🎲 Roll initiative</span>
        ${o.initiative ? '<button class="c20-btn" type="button" data-c20="initiative">Roll</button>' : ''}
        ${c.time ? `<span class="c20-time">${escHtml(c.time)}</span>` : ''}
      </div>`;

    case 'poll': {
      const p = c.poll;
      return `<div class="c20-poll">
        <div class="c20-poll-q">${o.inline(escHtml(p.question))}</div>
        ${p.options.map(x => `<button class="c20-poll-opt${x.mine ? ' is-mine' : ''}" type="button" data-c20="vote" data-poll-id="${escHtml(p.id)}" data-choice="${escHtml(x.label)}">
          <span class="c20-poll-label">${escHtml(x.label)}</span>
          <span class="c20-poll-track"><span class="c20-poll-fill" style="width:${x.pct}%"></span></span>
          <span class="c20-poll-count">${x.count || ''}</span>
        </button>`).join('')}
        <div class="c20-poll-foot">${p.total} vote${p.total === 1 ? '' : 's'}${c.time ? ` · ${escHtml(c.time)}` : ''}</div>
      </div>`;
    }

    case 'turn': {
      const t = c.turn;
      const word = t.side === 'party' ? 'Your turn' : t.side === 'enemy' ? 'Enemy turn' : 'Turn';
      return `<div class="c20-turn c20-turn--${t.side}">
        ${t.color ? `<span class="c20-turn-dot" style="background:${safeCss(t.color)}"></span>` : ''}
        <span class="c20-turn-who">${escHtml(t.who)}</span>
        ${t.round != null ? `<span class="c20-turn-round">Round ${escHtml(t.round)}</span>` : ''}
        <span class="c20-turn-word">${word}</span>
      </div>`;
    }

    case 'round':
      return `<div class="c20-round">
        <span class="c20-round-line"></span>
        <span class="c20-round-label">Round ${escHtml(c.round.round)}</span>
        ${c.round.elapsed ? `<span class="c20-round-time" title="Ten seconds a round">${escHtml(c.round.elapsed)}</span>` : ''}
        <span class="c20-round-line"></span>
      </div>`;

    case 'sys':
      return `<div class="c20-sys">${o.inline(escHtml(c.text))}</div>`;

    default: {
      const who = o.showWho && c.who
        ? `<span class="c20-who${c.narrating ? ' c20-who--nar' : ''}">${c.narrating ? '◆ ' : ''}${escHtml(c.who)}</span>` : '';
      const time = c.time ? `<span class="c20-time">${escHtml(c.time)}</span>` : '';
      if (c.emojiOnly) {
        return `<div class="c20-msg${c.narrating ? ' c20-msg--nar' : ''}">${who}${time}
          <div class="c20-emoji"><span class="c20-bigemoji">${escHtml(c.text)}</span>${o.emojiTools}</div></div>`;
      }
      const long = o.clamp > 0 && c.text.length > o.clamp;
      return `<div class="c20-msg${c.narrating ? ' c20-msg--nar' : ''}">${who}${time}<span class="c20-text${long ? ' is-clamped' : ''}">${o.inline(escHtml(c.text))}</span>${long ? '<button class="c20-more" type="button" data-c20="expand">Show more</button>' : ''}</div>`;
    }
  }
}

/** Model and render in one go, which is what a log wants. */
export const cardHtml = (m, opts = {}) => renderCard(cardModel(m, opts), opts);

/** Can somebody react to this? Not a system line or a round marker: those are
    the log talking to itself. */
export const reactable = m => !['sys', 'system', 'turn', 'round'].includes(m?.type || m?.kind || 'msg');
