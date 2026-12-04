/* Runs every tests/*.test.mjs, each in its own Node process.

   One process per file because each file ends by calling process.exit with
   its own verdict, and because a test that leaves `state` in a strange shape
   should not be able to break the next file's. The files are independent on
   purpose: several pieces of work can each add their own without all of them
   appending to one file and colliding. */

import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(here).filter(f => f.endsWith('.test.mjs')).sort();

let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [join(here, f)], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const summary = out.match(/(\d+) passed, (\d+) failed/);
  console.log(`  ${f.padEnd(28)} ${summary ? summary[0] : '(no summary)'}`);
  // A file that prints no summary ran no checks (an empty file exits 0): that is a failure too.
  if (r.status !== 0 || !summary) {
    failed++;
    console.log(out.split('\n').filter(l => /FAIL|Error|at /.test(l)).slice(0, 40).join('\n'));
  }
}
console.log(failed ? `\n  ${failed} file(s) failed\n` : `\n  all ${files.length} file(s) passed\n`);
process.exit(failed ? 1 : 0);
