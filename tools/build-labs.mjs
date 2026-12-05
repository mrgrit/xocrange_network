// Builds every lab in labs/src/*.mjs into
//   labs/<id>.json            student file (topology + task + checks, no answers)
//   labs/solutions/<id>.json  reference solution (instructors / tests only)
//   labs/index.json           catalogue for the web UI
//   node tools/build-labs.mjs
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { buildLab } from './lab-kit.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const srcDir = path.join(root, 'labs', 'src');
mkdirSync(path.join(root, 'labs', 'solutions'), { recursive: true });

export async function loadLabs() {
  const files = readdirSync(srcDir).filter((f) => f.endsWith('.mjs')).sort();
  const out = [];
  for (const f of files) out.push((await import(pathToFileURL(path.join(srcDir, f)).href)).default);
  return out;
}

const TRACK_ORDER = { 'CCNA': 0, 'CCNP': 1, '기능경기': 2 };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const labs = await loadLabs();
  const index = [];
  for (const lab of labs) {
    const { json, solution } = buildLab(lab);
    writeFileSync(path.join(root, 'labs', `${lab.id}.json`), JSON.stringify(json, null, 1));
    writeFileSync(path.join(root, 'labs', 'solutions', `${lab.id}.json`), JSON.stringify(solution, null, 1));
    index.push({ id: lab.id, title: lab.title, track: lab.track, level: lab.level, minutes: lab.minutes, topics: lab.topics, file: `${lab.id}.json`, checks: lab.checks.length, points: lab.checks.reduce((a, c) => a + (c.points ?? 1), 0) });
  }
  index.sort((a, b) => (TRACK_ORDER[a.track] ?? 9) - (TRACK_ORDER[b.track] ?? 9) || a.id.localeCompare(b.id));
  writeFileSync(path.join(root, 'labs', 'index.json'), JSON.stringify(index, null, 1));
  console.log(`built ${labs.length} labs`);
}
