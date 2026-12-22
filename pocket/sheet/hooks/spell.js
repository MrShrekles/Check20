// Spell sheet hooks: picking an intent sets the mana cost, as the classic editor did.
SHEET_HOOKS.spell = {
    derive: {
        intentCost: value => FORGE_VOCAB.extraMap('spellIntentCosts')[String(value || '').toLowerCase()] ?? 0,
    },
};
