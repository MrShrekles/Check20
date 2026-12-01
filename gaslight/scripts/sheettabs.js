/* The sheet window's tabs (S14): the Companion's, in the Companion's order.

   Pure, so it can be tested: which tabs there are, which inner tabs each has,
   and how the old rail section names (`checks`, `kit`, `spells`, `prog`,
   `bio`, and `loyalty`) that the roster, the token card and the Bio picker pass to
   openSheet land on a tab and an inner tab. */

/* `icon` is the Companion's own nav picture for the same tab (assets/icons/),
   so the two apps show the same symbol (hand check 2026-11-27). */
export const TABS = [
  { key: 'play', label: 'Play', icon: 'play.png', subs: [['play', 'Play'], ['bio', 'Bio'], ['loyalty', 'Loyalty']] },
  { key: 'kit', label: 'Features & Inventory', icon: 'features.png', subs: [['features', 'Class'], ['gear', 'Inventory'], ['spells', 'Spells']] },
  { key: 'rules', label: 'Rules', icon: 'reference.png', subs: null },
  { key: 'prog', label: 'Progression', icon: 'progression.png', subs: null },
];

/* Old and new names for the same place. */
const ALIAS = {
  checks: { tab: 'play', sub: 'play' },
  play: { tab: 'play', sub: 'play' },
  bio: { tab: 'play', sub: 'bio' },
  loyalty: { tab: 'play', sub: 'loyalty' },
  kit: { tab: 'kit' },
  features: { tab: 'kit', sub: 'features' },
  class: { tab: 'kit', sub: 'features' },
  gear: { tab: 'kit', sub: 'gear' },
  inventory: { tab: 'kit', sub: 'gear' },
  spells: { tab: 'kit', sub: 'spells' },
  rules: { tab: 'rules' },
  prog: { tab: 'prog' },
  progression: { tab: 'prog' },
};

/** A fresh view: Play, with each tabbed section on its first inner tab. */
export const defaultView = () => ({ tab: 'play', sub: { play: 'play', kit: 'features' } });

export const cloneView = v => ({ tab: v.tab, sub: { ...v.sub } });

export const tabOf = key => TABS.find(t => t.key === key) || null;

/** Where a section name leads, or null when the name is not one we know. */
export const resolveSection = name => ALIAS[String(name || '').toLowerCase()] || null;

/** Move a view to a named section; an unknown name leaves it alone. Returns the view. */
export function showSection(view, name) {
  const to = resolveSection(name);
  if (!to) return view;
  view.tab = to.tab;
  if (to.sub) view.sub[to.tab] = to.sub;
  return view;
}

/** The inner tab a view shows within its tab, or '' for a tab with none. */
export function subOf(view) {
  const t = tabOf(view.tab);
  if (!t?.subs) return '';
  const want = view.sub[view.tab];
  return t.subs.some(([k]) => k === want) ? want : t.subs[0][0];
}
