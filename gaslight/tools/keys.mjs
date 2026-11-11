/* The key reference for the README, printed from the same table the app uses.
 *
 *   node tools/keys.mjs            print it
 *   node tools/keys.mjs --write    put it into docs/interface.md
 *
 * There is no second list to keep in step. The Hotkeys section of
 * docs/interface.md (moved out of the README in batch 17) between the two
 * markers is replaced wholesale, so a key added to keymap.js reaches the docs
 * by running this rather than by somebody remembering.
 */

import fs from 'fs';
import { HOTKEYS } from '../scripts/keymap.js';

const START = '<!-- keys:start -->';
const END = '<!-- keys:end -->';

const esc = s => String(s).replace(/\|/g, '\|');

const table = HOTKEYS.map(([name, rows]) =>
  `**${name}**\n\n| Key | Does |\n|---|---|\n`
  + rows.map(([k, what]) => `| \`${k}\` | ${esc(what)} |`).join('\n')).join('\n\n');

const block = `${START}\n\n${table}\n\n${END}`;

if (!process.argv.includes('--write')) {
  console.log(block);
  process.exit(0);
}

const path = 'docs/interface.md';
const src = fs.readFileSync(path, 'utf8');
const a = src.indexOf(START);
const b = src.indexOf(END);
if (a < 0 || b < 0) {
  console.error(`${path} has no ${START} / ${END} markers; nothing written.`);
  process.exit(1);
}
fs.writeFileSync(path, src.slice(0, a) + block + src.slice(b + END.length));
console.log(`${path}: ${HOTKEYS.reduce((n, g) => n + g[1].length, 0)} keys written.`);
