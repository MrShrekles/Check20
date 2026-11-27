/* One copy of the action lists (spec S6).

   The How To Play page and the sidebar list the Actions, Half-Actions and
   Off-Actions. They were hand copies of data/glossary.json and drifted from it
   (and from each other) on rules, not just wording. Each list is now an empty
   <ul data-glossary="Action"> (or Half-Action, Off-Action) filled here from
   the glossary's entries of that category, in the glossary's own order.
   The chat's Rules panel builds its list from the same file (chat-cards.js).

   window.fillGlossaryLists(root) fills any such lists under `root`; the
   sidebar calls it once it has been put on the page. */
(() => {
  const SRC = new URL('../data/glossary.json', document.currentScript?.src || location.href).href;
  let loading = null;
  const load = () => (loading ||= fetch(SRC).then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }));
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  async function fillGlossaryLists(root = document) {
    const lists = [...root.querySelectorAll('ul[data-glossary]')];
    if (!lists.length) return;
    let entries;
    try { entries = await load(); } catch (e) {
      loading = null;   // try again next time
      console.error('[glossary lists]', e);
      return;
    }
    for (const ul of lists) {
      const cat = ul.dataset.glossary;
      ul.innerHTML = entries.filter(e => e.category === cat)
        .map(e => `<li><strong>${esc(e.term)}:</strong> ${esc(e.definition)}</li>`).join('');
    }
  }

  window.fillGlossaryLists = fillGlossaryLists;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => fillGlossaryLists());
  else fillGlossaryLists();
})();
