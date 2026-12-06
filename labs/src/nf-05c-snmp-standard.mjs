// NF 5-3: SNMP 감시 표준 적용 — 읽기 전용 커뮤니티+ACL 20, 위치·담당자, 트랩 서버, 옛 커뮤니티 정리
// 시작 상태: 공통 축소망(nf-01a buildOps)에 장비마다 제각각인 SNMP 설정(BS-R1에는 public RW).
// 엔진에는 SNMP 조회 도구·트랩 송신이 없어서(설정과 show만) 채점은 설정 확인까지 한다.
import { buildOps, OPS_TOPOLOGY, NOC } from './nf-01a-backup-restore.mjs';

const DEVS = ['HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1'];
const LOC = { 'HQ-R1': 'Nurimarket-HQ', 'HQ-D1': 'Nurimarket-HQ', 'HQ-A1': 'Nurimarket-HQ', 'BS-R1': 'Nurimarket-Busan' };
const l = (d) => d.toLowerCase();

export default {
  id: 'nf-05c-snmp-standard',
  title: 'NF 5-3 — SNMP 감시 표준 적용',
  track: 'NF 운영',
  level: 2,
  minutes: 25,
  topics: ['SNMP', '커뮤니티', 'RO·RW', '표준 ACL', 'snmp-server location', 'snmp-server contact', 'snmp-server host', 'snmp-server enable traps', 'show snmp community'],
  task: `[상황] 티켓 OPS-0503 (요청: 보안 점검)
"점검 결과 BS-R1에 public RW 커뮤니티가 남아 있다. 모든 장비를 감시 표준(읽기 전용+ACL, 위치·담당자, 트랩 서버 NOC-SRV)으로 맞춰라."
완료 조건: 네 장비(HQ-R1, HQ-D1, HQ-A1, BS-R1)에 표준 커뮤니티 하나만 남고, 관제 서버에서만 읽을 수 있으며, 위치·담당자·트랩 서버가 표준대로이고, 설정이 저장되어 있다.

${OPS_TOPOLOGY}

[운영 표준 — SNMP]
| 항목 | 값 |
|---|---|
| 커뮤니티 | NuriMon26, 읽기 전용. 다른 커뮤니티는 두지 않는다. |
| 읽기 허용 | 표준 ACL 20으로 NOC-SRV(${NOC}) 한 대만 |
| 위치 | 본사 장비 Nurimarket-HQ, 부산 장비 Nurimarket-Busan |
| 담당자 | noc-team |
| 트랩 | 트랩을 켜고 NOC-SRV로 보낸다(SNMP v2c, 커뮤니티 NuriMon26) |

[과제]
1. 네 장비의 지금 SNMP 설정을 조사해 표로 적는다(커뮤니티 이름, 권한, ACL, 위치, 담당자, 트랩 서버).
2. 표준에 없는 커뮤니티를 모두 지운다.
3. ACL 20을 만들고 표준 커뮤니티에 연결한다.
4. 위치, 담당자, 트랩 설정을 넣는다.
5. 네 장비의 설정을 저장한다.

[확인]
- show snmp community(커뮤니티마다 access-list와 access 칸), show access-lists 20
- show snmp(Contact, Location), show snmp host
- 이 시뮬레이터에는 SNMP 조회 도구와 트랩 수신 화면이 없다. 감시 시스템 쪽 확인은 설정 확인으로 대신한다.`,
  build(L) {
    buildOps(L, { save: false });
    L.cfg('HQ-R1', 'snmp-server community NocRead RO\nsnmp-server location HQ');
    L.cfg('HQ-A1', 'snmp-server community private RO');
    L.cfg('BS-R1', 'snmp-server community public RW\nsnmp-server community NocRead RO\nsnmp-server contact busan-it');
    for (const id of ['ISP1', 'HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1']) L.exec(id, ['copy running-config startup-config', '']);
  },
  checks: [
    ...DEVS.map((d) => ({ id: `comm-${l(d)}`, title: `${d} NuriMon26 읽기 전용, ACL 20`, points: 2, type: 'show', device: d, command: 'show snmp community', match: 'Community name: NuriMon26\\n(?:.*\\n){2}.*access-list: 20\\s+access: read-only$' })),
    ...DEVS.map((d) => ({ id: `only-${l(d)}`, title: `${d} 다른 커뮤니티 없음`, points: d === 'BS-R1' ? 2 : 1, type: 'show', device: d, command: 'show snmp community', match: '^Community name: (?!NuriMon26$)', absent: true })),
    ...DEVS.map((d) => ({ id: `acl-${l(d)}`, title: `${d} ACL 20은 NOC-SRV만 허용`, points: 1, type: 'show', device: d, command: 'show access-lists 20', match: '^Standard IP access list 20\\n\\s+\\d+ permit 10\\.20\\.100\\.20\\s*$' })),
    ...DEVS.map((d) => ({ id: `loc-${l(d)}`, title: `${d} 담당자 noc-team, 위치 ${LOC[d]}`, points: 1, type: 'show', device: d, command: 'show snmp', match: `^Contact: noc-team\\nLocation: ${LOC[d]}$` })),
    ...DEVS.map((d) => ({ id: `trap-${l(d)}`, title: `${d} 트랩 켬, 서버 NOC-SRV(v2c)`, points: 1, type: 'config', device: d, match: `^snmp-server enable traps[\\s\\S]*^snmp-server host 10\\.20\\.100\\.20 version 2c NuriMon26$` })),
    ...DEVS.map((d) => ({ id: `saved-${l(d)}`, title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
  ],
  solution: {
    steps: [
      ...DEVS.map((d) => ({ device: d, exec: ['show running-config | include snmp'] })),
      { device: 'HQ-R1', config: 'no snmp-server community NocRead' },
      { device: 'HQ-A1', config: 'no snmp-server community private' },
      { device: 'BS-R1', config: 'no snmp-server community public\nno snmp-server community NocRead' },
      ...DEVS.map((d) => ({ device: d, config: `access-list 20 permit host ${NOC}
        snmp-server community NuriMon26 RO 20
        snmp-server location ${LOC[d]}
        snmp-server contact noc-team
        snmp-server enable traps
        snmp-server host ${NOC} version 2c NuriMon26` })),
      ...DEVS.map((d) => ({ device: d, exec: ['copy running-config startup-config', ''] })),
    ],
  },
};
