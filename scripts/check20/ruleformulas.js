/* The worked-out boxes' formulas, in words, for the paper sheet (S22 step 3).

   A pen player does the sums by hand, so a Blank sheet prints each formula in
   small print under its box. The text is built here from the constants the
   rules themselves use (rules.js, character.js, steps.js), never typed out, so
   a rule that changes changes the print. A filled sheet prints none.

   Pure: no DOM, no storage, no network. */

import {
  checkLabel, BASE_FEET, FEET_PER, MANA_PER_SPIRIT, WOUNDS_CHECKS, WOUNDS_MIN, BULK_BASE,
} from './rules.js';
import { HEFTY_LIMIT } from './character.js';
import { XP_PER_STEP } from './steps.js';

const feet = key => `${BASE_FEET} ft + ${FEET_PER.feet} ft per ${FEET_PER.points} ${checkLabel(key)}`;

/** @returns {{ wounds: string, movement: string, lowLight: string, mana: string, bulk: string, hefty: string, xp: string }} */
export const ruleFormulas = () => ({
  wounds: `${WOUNDS_CHECKS.map(checkLabel).join(' + ')} (at least ${WOUNDS_MIN})`,
  movement: feet('agi'),
  lowLight: feet('obs'),
  mana: `${MANA_PER_SPIRIT.mana} per ${MANA_PER_SPIRIT.points} ${checkLabel('spi')}, plus your class's`,
  bulk: `${BULK_BASE} + ${checkLabel('str')} (at least ${BULK_BASE}), plus the biggest bag of each type`,
  hefty: `${HEFTY_LIMIT} Hefty items, more with bags`,
  xp: `${XP_PER_STEP} XP buys the next step`,
});
