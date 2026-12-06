// NF 5-2: 이웃 조사로 구성도 복원 — CDP·LLDP로 링크를 찾아 인터페이스 설명을 달고, ISP 쪽 광고를 끈다
// 시작 상태: 공통 축소망(nf-01a buildOps)인데 지문에 구성·주소표를 주지 않는다(인수받은 망, 문서 없음).
// ISP1은 LLDP를 켜 두었다. CDP는 모든 장비에서 기본으로 켜져 있다.
import { buildOps, NOC } from './nf-01a-backup-restore.mjs';
import { ifLine } from '../lib/util.mjs';

// [device, port, neighbour, neighbour port]
const LINKS = [
  ['HQ-R1', 'GigabitEthernet0/0', 'HQ-D1', 'Gi0/1'],
  ['HQ-R1', 'GigabitEthernet0/1', 'BS-R1', 'Gi0/0'],
  ['HQ-R1', 'GigabitEthernet0/2', 'ISP1', 'Gi0/0'],
  ['HQ-D1', 'GigabitEthernet0/1', 'HQ-R1', 'Gi0/0'],
  ['HQ-D1', 'FastEthernet0/1', 'HQ-A1', 'Gi0/1'],
  ['HQ-A1', 'GigabitEthernet0/1', 'HQ-D1', 'Fa0/1'],
  ['BS-R1', 'GigabitEthernet0/0', 'HQ-R1', 'Gi0/1'],
  ['BS-R1', 'GigabitEthernet0/1', 'BS-SW1', 'Gi0/1'],
  ['BS-SW1', 'GigabitEthernet0/1', 'BS-R1', 'Gi0/1'],
];
const short = (p) => p.replace('GigabitEthernet', 'Gi').replace('FastEthernet', 'Fa');
const portRe = (p) => { const [, t, n] = /^(Gi|Fa)(.*)$/.exec(p); return `(?:${t}|${t === 'Gi' ? 'GigabitEthernet' : 'FastEthernet'}) ?${n.replace('/', '\\/')}`; };
const DEVS = ['HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1'];

export default {
  id: 'nf-05b-neighbor-discovery-docs',
  title: 'NF 5-2 — 이웃 조사로 구성도 복원',
  track: 'NF 운영',
  level: 2,
  minutes: 35,
  topics: ['CDP', 'show cdp neighbors detail', 'LLDP', 'lldp run', 'no lldp transmit', 'no cdp enable', 'description', 'show interfaces description'],
  task: `[상황] 티켓 OPS-0502 (요청: 운영팀장)
"인수받은 본사·부산망의 구성도가 없다. 장비 이웃을 조사해 망 장비끼리 연결된 모든 인터페이스에 설명을 달고, ISP에는 우리 장비 정보가 나가지 않게 하라."
알려진 것은 본사 경계 라우터 HQ-R1과 관제 서버 NOC-SRV(${NOC})뿐이다. 다른 장비 이름, 포트, 주소는 조사해서 알아낸다. ISP1은 통신사 장비라 설정할 수 없고, ISP1 쪽에서는 CDP와 LLDP가 모두 켜져 있다.
완료 조건: 망 장비 다섯 대의 장비 간 링크 인터페이스마다 상대 장비와 포트가 설명으로 달려 있고, 모든 망 장비가 LLDP로도 서로 보이며, HQ-R1이 ISP 쪽 포트로 CDP·LLDP를 주고받지 않고, 설정이 저장되어 있다.

[운영 표준 — 인터페이스 설명]
- 형식: <상대 장비 이름> <상대 포트 약식>  (예: HQ-D1 Gi0/1, HQ-A1 Fa0/2)
- 망 장비끼리 연결된 포트에만 단다. PC·서버 쪽 포트는 이번 작업 범위가 아니다.

[과제]
1. HQ-R1에서 CDP로 이웃을 조사한다. show cdp neighbors detail의 장비 이름, 플랫폼, 포트, 관리 주소를 조사표에 적는다.
2. 찾은 이웃 장비마다 같은 조사를 되풀이해 망 끝까지 넓힌다. 조사표로 구성도(장비, 포트, 주소)를 그린다.
3. 조사표대로 장비 간 링크 인터페이스에 설명을 단다.
4. 모든 망 장비에서 LLDP를 켠다. 다른 제조사 장비도 같은 방법으로 조사할 수 있게 하려는 것이다.
5. HQ-R1의 ISP 쪽 포트에서는 CDP와 LLDP 광고를 모두 내보내지 않는다. 회사 안쪽 링크의 CDP는 그대로 둔다.
6. 다섯 장비의 설정을 저장한다.

[확인]
- 장비마다 show interfaces description
- HQ-R1·HQ-A1·BS-SW1에서 show lldp neighbors
- ISP1에서 show lldp neighbors (HQ-R1이 없어야 한다), HQ-R1에서 show cdp neighbors (ISP1이 없어야 한다)`,
  build(L) {
    buildOps(L, { save: false });
    L.cfg('ISP1', 'lldp run');
    for (const id of ['ISP1', 'HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1']) L.exec(id, ['copy running-config startup-config', '']);
  },
  checks: [
    ...LINKS.map(([d, p, n, np]) => ({ id: `desc-${d.toLowerCase()}-${short(p).replace('/', '-').toLowerCase()}`, title: `${d} ${short(p)} 설명: ${n} ${np}`, points: 1, type: 'config', device: d, match: ifLine(p, `description .*\\b${n}\\b.*\\b${portRe(np)}\\b.*`) })),
    { id: 'lldp-hqr1', title: 'HQ-R1 LLDP 이웃 HQ-D1·BS-R1', points: 1, type: 'show', device: 'HQ-R1', command: 'show lldp neighbors', match: '(?=[\\s\\S]*^HQ-D1\\s+Gi0/0\\s)(?=[\\s\\S]*^BS-R1\\s+Gi0/1\\s)' },
    { id: 'lldp-hqa1', title: 'HQ-A1 LLDP 이웃 HQ-D1', points: 1, type: 'show', device: 'HQ-A1', command: 'show lldp neighbors', match: '^HQ-D1\\s+Gi0/1\\s' },
    { id: 'lldp-bssw1', title: 'BS-SW1 LLDP 이웃 BS-R1', points: 1, type: 'show', device: 'BS-SW1', command: 'show lldp neighbors', match: '^BS-R1\\s+Gi0/1\\s' },
    // engine: a peer's "no cdp enable" does not hide the device from the other side (src/ios/show.js showCdp checks only the local port),
    // so the CDP half is graded on HQ-R1 itself: the port setting and ISP1 gone from HQ-R1's own table
    { id: 'isp-cdp', title: 'HQ-R1 ISP 쪽 포트 CDP 끔(HQ-R1에서 ISP1이 사라짐)', points: 2, type: 'show', device: 'HQ-R1', command: 'show cdp neighbors', match: '(?<![\\s\\S])(?![\\s\\S]*^ISP1\\s)[\\s\\S]*^HQ-D1\\s' },
    { id: 'isp-lldp', title: 'ISP1에 HQ-R1이 LLDP로 보이지 않음', points: 2, type: 'show', device: 'ISP1', command: 'show lldp neighbors', match: '^HQ-R1', absent: true },
    { id: 'cdp-inside', title: '회사 안쪽 CDP 유지(HQ-D1에서 HQ-R1이 보임)', points: 1, type: 'show', device: 'HQ-D1', command: 'show cdp neighbors', match: '^HQ-R1\\s' },
    ...DEVS.map((d) => ({ id: `saved-${d.toLowerCase()}`, title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
  ],
  solution: {
    steps: [
      { device: 'HQ-R1', exec: ['show cdp neighbors', 'show cdp neighbors detail'] },
      ...DEVS.map((d) => ({
        device: d,
        config: [d === 'HQ-R1' ? '' : 'lldp run', ...LINKS.filter((l) => l[0] === d).map(([, p, n, np]) => `interface ${p}\n description ${n} ${np}`)].join('\n'),
      })),
      { device: 'HQ-R1', config: 'lldp run\ninterface GigabitEthernet0/2\n no cdp enable\n no lldp transmit' },
      ...DEVS.map((d) => ({ device: d, exec: ['copy running-config startup-config', ''] })),
    ],
  },
};
