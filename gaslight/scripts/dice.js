/* Dice maths, which now lives in the shared folder at the site root:
   scripts/check20/dice.js. The companion app reads the same file, so the two
   apps cannot disagree about Advantage again (G0.2).

   This file stays so that every module here keeps importing from './dice.js'
   as it always has. Named rather than `export *`, because tools/check-modules
   reads export lists to check every import resolves. */

export {
  d20, fmtMod, ADV_SHIFT, successCount, checkRoll, rollFormula,
} from '../../scripts/check20/dice.js';
