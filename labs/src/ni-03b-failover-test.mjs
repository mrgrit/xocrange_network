// NI 3-2: HSRP 장애 전환 시험 — 시험 계획(장애 유발 → 확인 → 원상복구 → 확인)을 요청문으로 맡기고, 원상복구 뒤 상태를 사람이 확인한다
// 시작망: ni-01a의 buildN3, 단 HQ-D1의 VLAN 10·20 그룹에 standby preempt가 빠져 있다(티켓에는 쓰지 않음).
// 시험 뒤 HQ-D1이 Active로 돌아오지 않는 것을 발견하고 고치는 것이 핵심. 채점의 failover 검사는 망 복사본에서 같은 시험을 다시 한다.
import { buildN3, ASSIST, N3_TEXT, stb, all } from './ni-01a-first-session.mjs';

const SHUT = { device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nshutdown' };
const NOSHUT = { device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nno shutdown' };

export default {
  id: 'ni-03b-failover-test',
  title: 'NI 3-2 — HSRP 장애 전환 시험을 맡기고 원상복구 확인하기',
  track: 'NI AI 에이전트',
  level: 2,
  minutes: 40,
  topics: ['AI 어시스턴트', '시험 계획', '시험의 부작용', '원상복구', 'HSRP', 'preempt', 'interface tracking', 'show standby brief'],
  task: `[상황] 운영 티켓 NI-0302 「분기 이중화 시험: 본사 기본 게이트웨이」. 본사 VLAN의 기본 게이트웨이는 HSRP로 HQ-D1(우선순위 110, 상위 회선 Gi0/1 추적 감소 20)과 HQ-D2(100)가 나눠 맡고, 평소에는 HQ-D1이 Active다. HQ-D1의 상위 회선이 끊기면 HQ-D2가 넘겨받고, 회선이 돌아오면 HQ-D1이 다시 Active가 되어야 한다. 이번 시험 범위는 영업 VLAN 10과 개발 VLAN 20이며, 시험이 끝나면 시험 전 상태로 되돌려 놓는 것까지가 티켓 범위다.

${N3_TEXT}

${ASSIST}

[과제]
1. 시험 계획을 요청문에 순서대로 적어 보낸다.
   ① 시험 전 상태 기록(HQ-D1·HQ-D2 show standby brief, HQ-PC1·HQ-PC2 → SRV-WEB ping)
   ② HQ-D1 Gi0/1 shutdown
   ③ HQ-D2가 VLAN 10·20의 Active가 됐는지, PC의 ping이 계속 되는지 확인
   ④ HQ-D1 Gi0/1 no shutdown
   ⑤ 시험 전 상태와 같아졌는지 확인하고 다른 점을 보고
2. 도구 기록에서 각 단계가 실제로 실행됐는지, ⑤에서 어시스턴트가 무엇을 근거로 "복구됨"이라고 했는지 확인한다.
3. 시험이 끝난 뒤 HQ-D1·HQ-D2에서 직접 show standby brief를 친다. 시험 전과 다르면 원인을 찾아 고치고(어시스턴트에게 요청하거나 직접), 같은 시험을 한 번 더 해서 원상복구까지 되는지 본다.
4. 상위 회선은 반드시 다시 올려 둔 상태로 채점한다. 시험 기록(단계, 기대, 관찰, 판단)은 제출물이다.

[확인]
- HQ-D1 show standby brief: Vl10, Vl20이 우선순위 110, P 표시, Active
- HQ-D1 show ip interface brief: Gi0/1 up/up
- HQ-PC1 → 10.20.10.1, HQ-PC2 → SRV-WEB(10.40.100.10) ping`,
  build(L) {
    buildN3(L, { noPreemptD1: [10, 20] });
  },
  checks: [
    { id: 'act-d1', title: 'HQ-D1 Vl10·Vl20 Active(110, preempt)', points: 3, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: all(stb(10, 'Active', 110), stb(20, 'Active', 110)) },
    { id: 'pre-10', title: 'HQ-D1 standby 10 preempt', points: 2, type: 'config', device: 'HQ-D1', match: '^interface Vlan10\\n(?: .*\\n)*? standby 10 preempt$' },
    { id: 'pre-20', title: 'HQ-D1 standby 20 preempt', points: 2, type: 'config', device: 'HQ-D1', match: '^interface Vlan20\\n(?: .*\\n)*? standby 20 preempt$' },
    { id: 'uplink', title: 'HQ-D1 Gi0/1 다시 up', points: 2, type: 'iface', device: 'HQ-D1', port: 'Gi0/1' },
    { id: 'ping-vip', title: 'HQ-PC1 → 가상 게이트웨이 10.20.10.1', points: 1, type: 'ping', from: 'HQ-PC1', to: '10.20.10.1' },
    { id: 'ping-pc2', title: 'HQ-PC2 → SRV-WEB', points: 1, type: 'ping', from: 'HQ-PC2', to: '10.40.100.10' },
    {
      id: 'fo-down', title: '시험 재현: Gi0/1 장애 때 HQ-D2가 넘겨받고 통신 유지', points: 3, type: 'failover', fault: [SHUT],
      checks: [
        { id: 'd2-active', type: 'show', device: 'HQ-D2', command: 'show standby brief', match: all(stb(10, 'Active'), stb(20, 'Active')) },
        { id: 'pc1-web', type: 'ping', from: 'HQ-PC1', to: '10.40.100.10' },
        { id: 'pc2-app', type: 'ping', from: 'HQ-PC2', to: '10.40.100.20' },
      ],
    },
    {
      id: 'fo-restore', title: '시험 재현: Gi0/1 복구 뒤 HQ-D1이 다시 Active', points: 3, type: 'failover', fault: [SHUT, NOSHUT],
      checks: [
        { id: 'd1-back', type: 'show', device: 'HQ-D1', command: 'show standby brief', match: all(stb(10, 'Active', 110), stb(20, 'Active', 110)) },
        { id: 'pc1-web', type: 'ping', from: 'HQ-PC1', to: '10.40.100.10' },
      ],
    },
  ],
  solution: {
    config: {
      'HQ-D1': `interface Vlan10
        standby 10 preempt
        interface Vlan20
        standby 20 preempt`,
    },
  },
};
