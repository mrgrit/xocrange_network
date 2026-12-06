// 원고 실측용: 랩을 불러와 장비 콘솔·PC 명령 프롬프트에 줄을 넣고 화면에 보이는 대로 출력한다. 저자용 도구.
//   node content-pack/tools/run_lab.mjs <랩 id> <스크립트 파일>
// 스크립트 파일: 줄마다 하나. "@장비" 줄은 그 장비의 콘솔(새 세션)을 연다. "#"으로 시작하는 줄은 주석.
//   "@host 장비 주소/접두사 게이트웨이" 줄은 PC 데스크톱 탭의 고정 주소 입력과 같다.
//   빈 줄 = 엔터. "@grade" 줄은 채점 결과를 출력한다. "@solution" 줄은 랩 정답을 적용한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..');
const { createNetwork, openTerminal } = await import(pathToFileURL(path.join(repo, 'src/index.js')));
const { parseIPv4 } = await import(pathToFileURL(path.join(repo, 'src/util/ip.js')));
const { grade } = await import(pathToFileURL(path.join(repo, 'src/grader/index.js')));

const [labId, scriptFile] = process.argv.slice(2);
const lab = JSON.parse(fs.readFileSync(path.join(repo, 'labs', `${labId}.json`), 'utf8'));
const net = createNetwork(lab);
const lines = fs.readFileSync(scriptFile, 'utf8').replace(/\r/g, '').split('\n');
let s = null;
const out = (t) => process.stdout.write(t);
for (const raw of lines) {
  if (raw.startsWith('#')) continue;
  if (raw.startsWith('@@SEG ')) { out(`
=== SEG ${raw.slice(6).trim()}
`); continue; }   // check_outputs.py 구간 표시
  if (raw.startsWith('@host ')) {   // "@host ADMIN 10.20.10.100/24 10.20.10.1" = 데스크톱 탭에서 고정 주소를 넣은 것과 같다
    const [, id, cidr, gw] = raw.trim().split(/\s+/);
    const [ip, pfx] = cidr.split('/');
    const h = net.devices.get(id).host;
    h.ipMode = 'static'; h.ip = parseIPv4(ip); h.prefix = Number(pfx); h.gateway = gw ? parseIPv4(gw) : null;
    net.changed?.();
    out(`
=== ${id} 데스크톱: ${cidr} 게이트웨이 ${gw || '-'}
`);
    continue;
  }
  if (raw.startsWith('@grade')) {
    const r = grade(net, lab.checks);
    out(`\n=== 채점 ${r.score}/${r.total} (${r.percent}%)\n${r.results.map((x) => `${x.ok ? 'O' : 'X'} ${x.title} ${x.points}/${x.max}`).join('\n')}\n`);
    continue;
  }
  if (raw.startsWith('@solution')) {
    const { applySolution } = await import(pathToFileURL(path.join(repo, 'tools/lab-kit.mjs')));
    const sol = JSON.parse(fs.readFileSync(path.join(repo, 'labs', 'solutions', `${labId}.json`), 'utf8'));
    applySolution(net, sol);
    out('\n=== 정답 적용\n');
    continue;
  }
  if (raw.startsWith('@')) {
    s = openTerminal(net, raw.slice(1).trim());
    out(`\n=== ${raw.slice(1).trim()}\n`);
    const st = s.start?.();
    if (st) out(st.endsWith('\n') ? st : `${st}\n`);
    continue;
  }
  if (raw.endsWith('?') && !s.isSecret?.()) {      // 화면에서 ?를 치면 줄을 지우지 않고 도움말을 보인다
    out(`${s.prompt()}${raw}
${s.help?.(raw.slice(0, -1)) || ''}
`);
    continue;
  }
  const secret = s.isSecret?.();
  const p = s.prompt();
  const o = s.input(raw);
  out(`${p}${secret ? '' : raw}\n`);
  if (o) out(o.endsWith('\n') ? o : `${o}\n`);
}
