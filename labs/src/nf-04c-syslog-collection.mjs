// NF 4-3: 로그 수집과 경과 재구성 — 네 장비 로그를 NOC-SRV로 모으고 링크 끊김을 재현
// 시작 상태: 공통 축소망(nf-01a buildOps). BS-R1은 폐기된 옛 로그 서버(10.20.100.99)로 warnings만 보내고 있다.
// 채점: syslog 검사(sev 6 시험 메시지가 NOC-SRV에 도착 = 로그 호스트 + trap informational), 타임스탬프·출발지 설정, 저장.
import { buildOps, OPS_TOPOLOGY, NOC } from './nf-01a-backup-restore.mjs';

const DEVS = ['HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1'];
const SRC = { 'HQ-R1': 'Loopback0', 'HQ-D1': 'Loopback0', 'HQ-A1': 'Vlan99', 'BS-R1': 'Loopback0' };

export default {
  id: 'nf-04c-syslog-collection',
  title: 'NF 4-3 — 로그 수집과 경과 재구성',
  track: 'NF 운영',
  level: 2,
  minutes: 30,
  topics: ['Syslog', '심각도', 'logging host', 'logging trap', 'logging source-interface', 'service timestamps', 'show logging'],
  task: `[상황] 티켓 OPS-0403 (요청: 운영팀장)
"어젯밤 물류센터 연결이 3분 끊겼다는데 아무도 이유를 모른다. 앞으로는 모든 장비 로그가 NOC-SRV에 모이게 하고, 같은 일을 재현해 경과를 남겨라."
지금 BS-R1만 로그를 보내는데, 받는 쪽은 작년에 폐기한 서버(10.20.100.99)이고 warnings 이상만 보낸다.
완료 조건: 네 장비(HQ-R1, HQ-D1, HQ-A1, BS-R1)의 informational 이상 로그가 밀리초 타임스탬프를 달고 NOC-SRV에 모이며, 설정이 저장되어 있다.

${OPS_TOPOLOGY}

[운영 표준 — 로그]
| 항목 | 값 |
|---|---|
| 수집 서버 | NOC-SRV (${NOC}) 하나. 폐기된 서버로는 보내지 않는다. |
| 서버로 보내는 수준 | informational(6) 이상 |
| 타임스탬프 | 로그에 날짜·시각을 밀리초까지 |
| 출발지 주소 | 장비를 한 주소로 알아보도록 고정: 루프백이 있는 장비는 Loopback0, HQ-A1은 관리 SVI(Vlan99) |

[과제]
1. 네 장비의 show logging으로 지금 상태(trap 수준, 로그 호스트)를 기록한다.
2. 운영 표준대로 네 장비의 로그 설정을 바꾼다.
3. 재현: BS-R1에서 부산 LAN 포트(Gi0/1)를 내렸다가 다시 올린다.
4. NOC-SRV의 Syslog 탭에서 재현한 사건의 로그를 시간 순서로 읽어 경과표(시각, 장비, 메시지, 뜻)를 쓴다.
5. Gi0/1이 다시 살아 있는지 확인하고 네 장비의 설정을 저장한다.

[확인]
- show logging의 Trap logging 수준, Logging to 줄, Logging Source-Interface 줄
- NOC-SRV 창의 Syslog 탭(보낸 장비 주소가 루프백인지)
- BS-PC1 → ${NOC} ping`,
  build(L) {
    buildOps(L, { save: false });
    L.cfg('BS-R1', 'logging host 10.20.100.99\nlogging trap warnings');
    for (const id of ['ISP1', 'HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1']) L.exec(id, ['copy running-config startup-config', '']);
  },
  checks: [
    ...DEVS.map((d) => ({ id: `log-${d.toLowerCase()}`, title: `${d} informational 로그가 NOC-SRV에 도착`, points: 2, type: 'syslog', device: d, server: 'NOC-SRV', sev: 6 })),
    ...DEVS.map((d) => ({ id: `ts-${d.toLowerCase()}`, title: `${d} 타임스탬프 datetime msec`, points: 1, type: 'config', device: d, match: '^service timestamps log datetime msec$' })),
    ...DEVS.map((d) => ({ id: `src-${d.toLowerCase()}`, title: `${d} 출발지 ${SRC[d]}`, points: 1, type: 'show', device: d, command: 'show logging', match: `Logging Source-Interface: ${SRC[d]}` })),
    { id: 'old', title: 'BS-R1 폐기된 로그 서버 제거', points: 1, type: 'show', device: 'BS-R1', command: 'show logging', match: 'Logging to 10\\.20\\.100\\.99', absent: true },
    { id: 'link', title: 'BS-R1 Gi0/1 원상복구(BS-PC1 → NOC-SRV)', points: 1, type: 'ping', from: 'BS-PC1', to: NOC },
    ...DEVS.map((d) => ({ id: `saved-${d.toLowerCase()}`, title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
  ],
  solution: {
    steps: [
      ...DEVS.map((d) => ({ device: d, exec: ['show logging'] })),
      ...DEVS.map((d) => ({ device: d, config: `${d === 'BS-R1' ? 'no logging host 10.20.100.99\n' : ''}service timestamps log datetime msec
        logging trap informational
        logging source-interface ${SRC[d]}
        logging host ${NOC}` })),
      { device: 'BS-R1', config: 'interface GigabitEthernet0/1\n shutdown' },
      { device: 'BS-R1', config: 'interface GigabitEthernet0/1\n no shutdown' },
      ...DEVS.map((d) => ({ device: d, exec: ['copy running-config startup-config', ''] })),
    ],
  },
};
