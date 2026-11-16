/* Who may see a token's health (ruled 2026-11-15, R10).

   Players see the health of the party's own: other players' tokens and
   friendly minions. Everything else (a monster, an NPC, a prop with wounds)
   keeps its health to the Narrator, unless the Narrator ticks "Show health to
   players" on that token. Conditions are not health: every token shows its
   conditions to everyone.

   The rule is used twice. The screen asks it before drawing a health ring or
   a wounds line (so the Narrator's Player view previews the truth). And the
   board the Narrator publishes asks it, so that health a player may not see is
   not in the document their browser downloads at all.

   Pure: no DOM, no state. */

/** The fields on a token that are its health. */
export const HEALTH_FIELDS = ['hpMax', 'taken', 'armor'];

/** True when players may see this token's health. */
export const healthToPlayers = it =>
  !!(it && (it.charId || it.playerUid || it.minionOf || it.showHealth));

/** True when this viewer may see it: the Narrator always, a player by the rule. */
export const healthReadable = (it, asPlayer) => !asPlayer || healthToPlayers(it);

/** The token as it goes to players: whole when its health is theirs to see,
    otherwise a copy without the health fields. Never changes `it`. */
export function forPlayers(it) {
  if (!it || it.kind !== 'token' || healthToPlayers(it)) return it;
  if (!HEALTH_FIELDS.some(k => it[k] !== undefined)) return it;
  const out = { ...it };
  for (const k of HEALTH_FIELDS) delete out[k];
  return out;
}
