// ND 3-2: 코어 업링크 장애 시험 — HSRP 인터페이스 추적으로 우회 경로를 최단으로 (가지 실습)
// 시작 상태: 연작 2단계(nd-03a-layer3) 정답 = buildStage(L, 3). 장애 시험은 채점기 failover 검사가
// 망의 복사본에서 포트를 내려 본다. 학습자가 직접 내렸다면 시험 후 다시 살려 두어야 한다.
import { scoreTable, ifLine } from '../lib/util.mjs';
import { TOPOLOGY_TEXT, buildStage } from '../lib/campus.mjs';

const PARTS = [
  ['track', '1. HSRP 추적 설정'],
  ['normal', '2. 평상시 상태 유지'],
  ['fo1', '3. CORE1 업링크 장애'],
  ['fo2', '4. CORE2 업링크 장애'],
  ['fo3', '5. Po1 멤버 장애와 원상복구'],
];

const stb = (v, pri, state) => `^Vl${v}\\s+${v}\\s+${pri}\\s+P?\\s*${state}\\s`;
const trackRe = (v) => ifLine(`Vlan${v}`, `standby ${v} track GigabitEthernet0/1 20`);
const shut = (dev, port) => [{ device: dev, config: `interface ${port}\n shutdown` }];
// tracert from a PC: first hop and the number of hops
const trace2 = (first, dst) => `^\\s+1\\s.*\\s${first.replace(/\./g, '\\.')}\\n\\s+2\\s.*\\s${dst.replace(/\./g, '\\.')}\\n\\nTrace complete`;

const checks = [
  // 1. 추적 설정
  { id: 'tr-c1-10', part: 'track', title: 'CORE1 Vlan10: Gi0/1 추적, 감소 20', points: 3, type: 'config', device: 'CORE1', match: trackRe(10) },
  { id: 'tr-c1-99', part: 'track', title: 'CORE1 Vlan99: Gi0/1 추적, 감소 20', points: 3, type: 'config', device: 'CORE1', match: trackRe(99) },
  { id: 'tr-c2-20', part: 'track', title: 'CORE2 Vlan20: Gi0/1 추적, 감소 20', points: 3, type: 'config', device: 'CORE2', match: trackRe(20) },
  { id: 'tr-c2-100', part: 'track', title: 'CORE2 Vlan100: Gi0/1 추적, 감소 20', points: 3, type: 'config', device: 'CORE2', match: trackRe(100) },
  // 2. 평상시
  { id: 'n-c1-act', part: 'normal', title: '평상시 CORE1이 VLAN 10·99 Active(우선순위 110)', points: 2, type: 'show', device: 'CORE1', command: 'show standby brief', match: `(?=[\\s\\S]*${stb(10, 110, 'Active')})(?=[\\s\\S]*${stb(99, 110, 'Active')})` },
  { id: 'n-c2-act', part: 'normal', title: '평상시 CORE2가 VLAN 20·100 Active(우선순위 110)', points: 2, type: 'show', device: 'CORE2', command: 'show standby brief', match: `(?=[\\s\\S]*${stb(20, 110, 'Active')})(?=[\\s\\S]*${stb(100, 110, 'Active')})` },
  // 3. CORE1 Gi0/1 장애
  { id: 'fo1-hsrp', part: 'fo1', title: 'CORE1 Gi0/1 장애 → CORE2가 VLAN 10·99 Active', points: 6, type: 'failover', fault: shut('CORE1', 'GigabitEthernet0/1'),
    checks: [
      { id: 'c2-10', type: 'show', device: 'CORE2', command: 'show standby brief', match: stb(10, 100, 'Active') },
      { id: 'c2-99', type: 'show', device: 'CORE2', command: 'show standby brief', match: stb(99, 100, 'Active') },
      { id: 'c1-90', type: 'show', device: 'CORE1', command: 'show standby brief', match: stb(10, 90, 'Standby') },
    ] },
  { id: 'fo1-path', part: 'fo1', title: 'CORE1 Gi0/1 장애 → PC-ST1에서 EDGE까지 2홉(CORE2 → EDGE)', points: 5, type: 'failover', fault: shut('CORE1', 'GigabitEthernet0/1'),
    checks: [{ id: 'trace', type: 'show', device: 'PC-ST1', command: 'tracert 10.80.0.5', match: trace2('10.80.10.3', '10.80.0.5') }] },
  { id: 'fo1-route', part: 'fo1', title: 'CORE1 Gi0/1 장애 → EDGE는 10.80.10.0/24를 CORE2로만, ADMIN → EDGE 통신', points: 2, type: 'failover', fault: shut('CORE1', 'GigabitEthernet0/1'),
    checks: [
      { id: 'edge-rt', type: 'show', device: 'EDGE', command: 'show ip route 10.80.10.0', match: '^(?![\\s\\S]*10\\.80\\.0\\.2,)[\\s\\S]*10\\.80\\.0\\.6, via GigabitEthernet0/1' },
      { id: 'admin', type: 'ping', from: 'ADMIN', to: '10.80.0.5' },
    ] },
  // 4. CORE2 Gi0/1 장애
  { id: 'fo2-hsrp', part: 'fo2', title: 'CORE2 Gi0/1 장애 → CORE1이 VLAN 20·100 Active', points: 6, type: 'failover', fault: shut('CORE2', 'GigabitEthernet0/1'),
    checks: [
      { id: 'c1-20', type: 'show', device: 'CORE1', command: 'show standby brief', match: stb(20, 100, 'Active') },
      { id: 'c1-100', type: 'show', device: 'CORE1', command: 'show standby brief', match: stb(100, 100, 'Active') },
    ] },
  { id: 'fo2-path', part: 'fo2', title: 'CORE2 Gi0/1 장애 → PC-SU2에서 EDGE까지 2홉(CORE1 → EDGE)', points: 5, type: 'failover', fault: shut('CORE2', 'GigabitEthernet0/1'),
    checks: [{ id: 'trace', type: 'show', device: 'PC-SU2', command: 'tracert 10.80.0.1', match: trace2('10.80.20.2', '10.80.0.1') }] },
  // 5. Po1 멤버 하나 장애, 시험 뒤 원상복구
  { id: 'fo3-po', part: 'fo3', title: 'CORE1 Fa0/23 장애 → Po1 유지(Fa0/24), 코어 간 통신', points: 2, type: 'failover', fault: shut('CORE1', 'FastEthernet0/23'),
    checks: [
      { id: 'po', type: 'show', device: 'CORE1', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+.*Fa0/24\\(P\\)' },
      { id: 'core', type: 'ping', from: 'CORE1', to: '10.80.0.10' },
    ] },
  { id: 'up-gi', part: 'fo3', title: '시험 뒤 CORE1·CORE2 Gi0/1 up', points: 2, type: 'show', device: 'EDGE', command: 'show ip ospf neighbor', match: '(?=[\\s\\S]*GigabitEthernet0/0$)(?=[\\s\\S]*GigabitEthernet0/1$)' },
  { id: 'up-po', part: 'fo3', title: '시험 뒤 CORE1 Fa0/23 up', points: 1, type: 'iface', device: 'CORE1', port: 'FastEthernet0/23', status: 'up' },
];

export default {
  id: 'nd-03b-failover',
  title: 'ND 3-2 — 코어 업링크 장애 시험과 HSRP 인터페이스 추적',
  track: 'ND 캠퍼스망',
  level: 3,
  minutes: 40,
  topics: ['HSRP', '인터페이스 추적', 'standby track', 'preempt', '장애 시험', 'tracert', 'OSPF', 'EtherChannel'],
  task: `[상황] 물류 캠퍼스 개통 전 시험. 요구사항 문서에는 "코어 업링크(코어–EDGE 링크) 하나가 끊겨도 단말이 외부로 가는 경로를 잃지 않고, 우회 경로는 최단이어야 한다"고 적혀 있다. 3계층 구축(nd-03a) 정답 상태에서 CORE1 Gi0/1을 내려 보니 PC-ST1의 ping은 되지만 tracert가 CORE1 → CORE2 → EDGE로 한 바퀴 돈다. HSRP Active가 업링크를 잃은 코어에 그대로 남아 있기 때문이다. 업링크 상태에 따라 HSRP Active가 넘어가게 하고, 장애 시험으로 확인한다.
[시작 상태] 3계층 구축 정답 구성(SVI, HSRP 그룹 10·20·99·100, OSPF, VLAN 900).

${TOPOLOGY_TEXT}

[추가 주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| CORE1 / CORE2 | Gi0/1 (EDGE 쪽 라우티드 포트) | 10.80.0.2/30 / 10.80.0.6/30 |
| EDGE | Gi0/0 / Gi0/1 | 10.80.0.1/30 / 10.80.0.5/30 |
| CORE1 / CORE2 | VLAN 900 (TRANSIT) | 10.80.0.9/30 / 10.80.0.10/30 |

[과제]
1. 각 코어가 Active인 HSRP 그룹(CORE1: 10·99, CORE2: 20·100)에서 자기 Gi0/1을 추적한다. Gi0/1이 내려가면 우선순위가 20 낮아져 상대 코어(우선순위 100)보다 낮아지게 한다. 평상시 Active 배치는 바꾸지 않는다.
2. 장애 시험을 한다. 시험마다 결과(Active가 누구인지, EDGE의 10.80.10.0/24 경로, tracert 홉)를 시험 기록표에 적는다.
   - 시험 1: CORE1 Gi0/1을 shutdown 한다.
   - 시험 2: 시험 1을 원상복구하고 CORE2 Gi0/1을 shutdown 한다.
   - 시험 3: 시험 2를 원상복구하고 CORE1 Fa0/23(Po1 멤버)을 shutdown 한다.
3. 시험이 끝나면 내린 포트를 모두 다시 살린다. 채점기는 망을 복사해 같은 장애를 넣어 보므로, 채점 때 포트는 모두 살아 있어야 한다.

[확인]
- 시험 1에서 CORE2 show standby brief에 Vl10·Vl99가 Active, CORE1은 우선순위 90 Standby인지 본다.
- EDGE show ip route 10.80.10.0에 다음 홉이 10.80.0.6 하나만 남는지 본다.
- PC-ST1에서 tracert 10.80.0.5가 2홉(10.80.10.3 → 10.80.0.5)인지 본다. 시험 2에서는 PC-SU2에서 tracert 10.80.0.1을 본다.
- 시험 3에서 CORE1 show etherchannel summary의 Po1이 SU이고 Fa0/24가 P인지 본다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) { buildStage(L, 3); },
  checks,
  solution: {
    config: {
      CORE1: `interface vlan 10
        standby 10 track GigabitEthernet0/1 20
        interface vlan 99
        standby 99 track GigabitEthernet0/1 20`,
      CORE2: `interface vlan 20
        standby 20 track GigabitEthernet0/1 20
        interface vlan 100
        standby 100 track GigabitEthernet0/1 20`,
    },
  },
};
