/* The Print buttons on the codex pages (Spells, Monsters, Gear, Enchanted, Conditions).

   A button with data-print="<kind>" opens print.html in a new tab for that
   page's current filters: print.html?set=<set>&<filter>=<value>. The sets and
   their filters are scripts/check20/print/ (the filter names below are theirs);
   this file only reads what each page's own controls say right now.

   kind: spells, monsters, weapons, armor, gear, enchanted, conditions.
   Several choices on one filter (two origins picked) are joined with | . */
(function () {
  const $ = sel => document.querySelector(sel);
  const field = sel => ($(sel)?.value || '').trim();
  /** data-<key> of the lit buttons in a group, "all" left out. */
  const lit = (sel, key) => [...document.querySelectorAll(sel)]
    .filter(b => b.classList.contains('active')).map(b => b.dataset[key]).filter(v => v && v !== 'all');

  const READ = {
    spells: () => ({ set: 'spells', origin: lit('#origin-toggles button', 'origin').join('|'), q: field('#spell-search') }),
    monsters: () => ({
      set: 'monsters', origin: field('#filterBookOrigin'), size: field('#filterBookSize'), rarity: field('#filterBookRarity'),
      type: lit('#filterBookGroup .group-pill', 'group').join('|'), q: field('#bookSearch'),
    }),
    weapons: () => ({
      set: 'items', type: 'weapons', category: lit('#weapon-category-toggles .gear-tab', 'filter').join('|'),
      rarity: lit('#weapon-rarity-toggles button', 'rarity').join('|'), origin: lit('#weapon-origin-toggles button', 'origin').join('|'),
      npc: $('#gear-npc-toggle')?.getAttribute('aria-pressed') === 'true' ? '1' : '', q: field('#gear-search-input'),
    }),
    armor: () => ({
      set: 'items', type: 'armor', category: lit('#armor-category-toggles .gear-tab', 'filter').join('|'),
      origin: lit('#armor-origin-toggles button', 'origin').join('|'), q: field('#gear-search-input'),
    }),
    gear: () => ({
      set: 'items', type: 'gear', category: lit('#item-category-toggles .gear-tab', 'filter').join('|'),
      origin: lit('#item-origin-toggles button', 'origin').join('|'), q: field('#gear-search-input'),
    }),
    enchanted: () => ({
      set: 'items', type: 'enchanted', category: lit('.enc-tab', 'filter').join('|'),
      origin: field('#enchanted-origin-filter'), q: field('#enchanted-search'),
    }),
    conditions: () => ({ set: 'conditions' }),
  };

  /** The print.html address for a kind, from the page as it is now. */
  function printAddress(kind) {
    const read = READ[kind];
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(read ? read() : { set: 'reference' })) if (v) q.set(k, v);
    return `print.html?${q}`;
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-print]');
    if (!btn) return;
    e.preventDefault();
    window.open(printAddress(btn.dataset.print), '_blank', 'noopener');
  });

  window.Check20PrintAddress = printAddress;
})();
