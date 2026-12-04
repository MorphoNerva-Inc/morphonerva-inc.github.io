// Stamps dist/build-info.json with the full git SHA of the checkout that was built.
// Usage (from the repo root, right after `npm run build`): node tools/perf/stamp-build.mjs [--dist dist]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const i = process.argv.indexOf('--dist');
const dist = i > 0 ? process.argv[i + 1] : 'dist';
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim() !== '';
if (dirty) { console.error('FATAL: working tree has tracked modifications; build from a clean checkout'); process.exit(1); }
const ref = execFileSync('git', ['describe', '--all', '--always'], { encoding: 'utf8' }).trim();
writeFileSync(join(dist, 'build-info.json'), JSON.stringify({ sha, ref }, null, 2));
console.log('stamped', sha);
