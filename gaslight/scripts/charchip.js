/* The active character chip: a small badge in the stage's bottom right with
   the character's name, a pip per condition, the stance held (B11), and a
   Drop token button. It redraws whenever the rail does, which is every
   change to the active character, their name, conditions or stances. */

import { esc } from './dom.js';
import { activeCharacter, onRailRender, placeToken } from './sheet.js';
import { conditionStyle } from './conditions.js';
import { conditionLook } from '../../scripts/check20/condcolors.js';
import { applyAccent } from './theme.js';
import { stancePip } from '../../scripts/check20/stances.js';

let chip = null;

function draw() {
  if (!chip) return;
  const ch = activeCharacter();
  chip.hidden = !ch;
  applyAccent(chip, ch?.theme);
  if (!ch) { chip.innerHTML = ''; return; }
  const pips = (ch.conditions || []).map(name =>
    `<span class="chippip" title="${esc(name)}" style="background:${conditionLook(name, conditionStyle(name)).fill}"></span>`).join('');
  const st = stancePip(ch);
  const stance = st ? `<span class="chipstance${st.over ? ' over' : ''}" title="${esc(`Stance: ${st.title}`)}">${esc(st.text)}</span>` : '';
  chip.innerHTML = `
    <span class="chipname">${esc(ch.name || 'Unnamed')}</span>
    <span class="chippips">${pips}${stance}</span>
    <button class="tbbtn chipdrop" type="button" title="Put this character's token on the map, or bring it to the centre of the view">Drop token</button>`;
}

export function initCharChip() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  chip = document.createElement('div');
  chip.className = 'charchip';
  chip.hidden = true;
  chip.addEventListener('click', e => {
    if (!e.target.closest('.chipdrop')) return;
    const ch = activeCharacter();
    if (ch) placeToken(ch);
  });
  stage.appendChild(chip);   // after the rail, so the sibling rule in stage.css can see it
  onRailRender(draw);
  draw();
}
