// NB 7-2: 누리마켓 분배 스위치 SVI HSRP(VLAN별 Active 분산, 상향 링크 추적) — 넘김은 failover 검사로 채점
// 사슬: 시작 = nb-06c-guest-acl 정답. 이 랩의 정답은 nb-08b-branch-gre의 시작 상태다.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './nb-06c-guest-acl.mjs';

const VL = [10, 20, 30, 40, 99];
const ACT = { 'HQ-D1': [10, 30, 99], 'HQ-D2': [20, 40] };
const stb = (v, prio, state) => `^Vl${v}\\s+${v}\\s+${prio}\\s+P\\s+${state}\\s`;
const brief = (ifn, ip) => `^${ifn}\\s+${ip.replace(/\./g, '\\.')}\\s+YES\\s+\\S+\\s+up\\s+up`;
const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;

function hsrp(dev) {
  const mine = ACT[dev];
  return VL.map((v) => [
    `interface Vlan${v}`,
    ...(dev === 'HQ-D1' ? [`ip address 10.20.${v}.2 255.255.255.0`] : []),
    'standby version 2',
    `standby ${v} ip 10.20.${v}.1`,
    ...(mine.includes(v) ? [`standby ${v} priority 110`, `standby ${v} track GigabitEthernet0/1 20`] : []),
    `standby ${v} preempt`,
  ].join('\n')).join('\n');
}

export default {
  id: 'nb-07b-hsrp-svi',
  title: 'NB 7-2 — 누리마켓 분배 스위치 HSRP',
  track: 'NB 라우팅·서비스',
  level: 3,
  minutes: 40,
  topics: ['HSRP v2', 'SVI HSRP', 'VLAN별 Active 분산', 'priority', 'preempt', 'interface tracking', '장애 넘김'],
  task: `[상황] 지난주 점검 때문에 HQ-D1을 껐더니 본사 전체가 멈췄다. HQ-D1이 모든 부서 VLAN의 게이트웨이(.1)였기 때문이다. HQ-D1·HQ-D2의 SVI를 HSRP로 묶어 게이트웨이를 이중화하고, 평소에는 VLAN마다 Active를 나눠 두 장비를 함께 쓴다. 한 장비의 HQ-R1 쪽 상향 링크가 끊기면 그 장비가 맡던 VLAN은 다른 장비가 넘겨받아야 한다. PC는 설정을 바꾸지 않는다(DHCP가 주는 게이트웨이는 계속 .1이다).
[시작 상태] 실습 6-3의 정답 구성. HQ-D1 SVI가 .1, HQ-D2 SVI가 .3이다. VLAN별 STP 루트는 VLAN 10·30·99가 HQ-D1, 20·40이 HQ-D2다.

[계획 표]
| VLAN | 가상 IP (그룹 = VLAN 번호) | HQ-D1 실주소 | HQ-D2 실주소 | 평소 Active | Active 쪽 우선순위 |
|---|---|---|---|---|---|
| 10 영업 | 10.20.10.1 | .2 | .3 | HQ-D1 | 110 |
| 20 개발 | 10.20.20.1 | .2 | .3 | HQ-D2 | 110 |
| 30 경영지원 | 10.20.30.1 | .2 | .3 | HQ-D1 | 110 |
| 40 손님 | 10.20.40.1 | .2 | .3 | HQ-D2 | 110 |
| 99 관리 | 10.20.99.1 | .2 | .3 | HQ-D1 | 110 |
Standby 쪽은 기본 우선순위(100)로 둔다.

[과제]
1. 두 장비의 SVI 10·20·30·40·99에 HSRP 버전 2, 그룹 번호 = VLAN 번호, 가상 IP .1을 설정한다.
2. HQ-D1의 SVI 주소를 .2로 바꾼다(.1은 가상 주소가 된다).
3. 계획 표대로 Active 쪽 우선순위를 110으로 두고, 모든 그룹에서 preempt를 켠다.
4. 각 VLAN의 Active 쪽은 자기 상향 링크 Gi0/1을 추적해, 링크가 내려가면 우선순위를 20 낮춘다.
5. PC-10에서 INET으로 ping 하면서 HQ-D1의 Gi0/1을 shutdown 했다가 no shutdown 한다. VLAN 10의 Active가 HQ-D2로 넘어갔다가 HQ-D1로 돌아오는지 본다. 채점은 링크를 올린 상태로 한다(넘김은 채점기가 망을 복사해 따로 시험한다).

[확인]
- 두 장비의 show standby brief가 계획 표와 같은지
- HQ-D1 show standby에서 VLAN 10 그룹의 가상 MAC(0000.0c9f.f00a)
- HQ-D1 Gi0/1을 내린 동안 HQ-D2 show standby brief에서 Vl10이 Active인지, PC-10 → INET ping이 계속 되는지`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
  },
  checks: [
    { id: 'd1-addr', title: 'HQ-D1 Vlan10 실주소 10.20.10.2', points: 1, type: 'show', device: 'HQ-D1', command: 'show ip interface brief', match: all(brief('Vlan10', '10.20.10.2'), brief('Vlan99', '10.20.99.2')) },
    { id: 'act-d1-10', title: 'HQ-D1 VLAN 10 Active(110, preempt)', points: 2, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: stb(10, 110, 'Active') },
    { id: 'act-d1-30', title: 'HQ-D1 VLAN 30 Active', points: 1, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: stb(30, 110, 'Active') },
    { id: 'act-d1-99', title: 'HQ-D1 VLAN 99 Active', points: 1, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: stb(99, 110, 'Active') },
    { id: 'act-d2-20', title: 'HQ-D2 VLAN 20 Active(110, preempt)', points: 2, type: 'show', device: 'HQ-D2', command: 'show standby brief', match: stb(20, 110, 'Active') },
    { id: 'act-d2-40', title: 'HQ-D2 VLAN 40 Active', points: 1, type: 'show', device: 'HQ-D2', command: 'show standby brief', match: stb(40, 110, 'Active') },
    { id: 'stby-d2', title: 'HQ-D2 VLAN 10·30·99 Standby(100, preempt)', points: 2, type: 'show', device: 'HQ-D2', command: 'show standby brief', match: all(stb(10, 100, 'Standby'), stb(30, 100, 'Standby'), stb(99, 100, 'Standby')) },
    { id: 'stby-d1', title: 'HQ-D1 VLAN 20·40 Standby(100, preempt)', points: 2, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: all(stb(20, 100, 'Standby'), stb(40, 100, 'Standby')) },
    { id: 'vmac', title: '버전 2 가상 MAC 0000.0c9f.f00a (VLAN 10)', points: 1, type: 'show', device: 'HQ-D1', command: 'show standby', match: 'Active virtual MAC address is 0000\\.0c9f\\.f00a' },
    {
      id: 'fo-d1-up', title: 'HQ-D1 상향 링크 장애: VLAN 10·30을 HQ-D2가 넘겨받고 PC-10 → INET 유지', points: 4, type: 'failover',
      fault: [{ device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nshutdown' }],
      checks: [
        { id: 'd2-act10', type: 'show', device: 'HQ-D2', command: 'show standby brief', match: '^Vl10\\s+10\\s+100\\s+P\\s+Active\\s' },
        { id: 'd2-act30', type: 'show', device: 'HQ-D2', command: 'show standby brief', match: '^Vl30\\s+30\\s+100\\s+P\\s+Active\\s' },
        { id: 'p10-inet', type: 'ping', from: 'PC-10', to: '203.0.113.200' },
      ],
    },
    {
      id: 'fo-d2-up', title: 'HQ-D2 상향 링크 장애: VLAN 20을 HQ-D1이 넘겨받고 PC-20 → INET 유지', points: 3, type: 'failover',
      fault: [{ device: 'HQ-D2', config: 'interface GigabitEthernet0/1\nshutdown' }],
      checks: [
        { id: 'd1-act20', type: 'show', device: 'HQ-D1', command: 'show standby brief', match: '^Vl20\\s+20\\s+100\\s+P\\s+Active\\s' },
        { id: 'p20-inet', type: 'ping', from: 'PC-20', to: '203.0.113.200' },
      ],
    },
    {
      id: 'fo-d1-down', title: 'HQ-D1이 멈춰도(하향 트렁크 끊김) 영업·경영지원 PC가 인터넷 사용', points: 3, type: 'failover',
      fault: [{ device: 'HQ-D1', config: 'interface GigabitEthernet0/2\nshutdown' }],
      checks: [
        { id: 'p10-inet', type: 'ping', from: 'PC-10', to: '203.0.113.200' },
        { id: 'p30-inet', type: 'ping', from: 'PC-30', to: '203.0.113.200' },
      ],
    },
    {
      id: 'fo-back', title: '상향 링크가 돌아오면 HQ-D1이 VLAN 10 Active를 되찾음(preempt)', points: 2, type: 'failover',
      fault: [{ device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nshutdown' }, { device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nno shutdown' }],
      checks: [{ id: 'd1-act10', type: 'show', device: 'HQ-D1', command: 'show standby brief', match: '^Vl10\\s+10\\s+110\\s+P\\s+Active\\s' }],
    },
    { id: 'p10-gw', title: 'PC-10 → 가상 게이트웨이 10.20.10.1', points: 1, type: 'ping', from: 'PC-10', to: '10.20.10.1' },
    { id: 'p10-inet', title: 'PC-10 → INET', points: 1, type: 'ping', from: 'PC-10', to: '203.0.113.200' },
    { id: 'p20-inet', title: 'PC-20 → INET', points: 1, type: 'ping', from: 'PC-20', to: '203.0.113.200' },
    { id: 'guest-still', title: 'PC-40(손님) → PC-10 계속 차단', points: 1, type: 'ping', from: 'PC-40', toHost: 'PC-10', expect: false },
    { id: 'guest-inet', title: 'PC-40 → INET (HQ-D2 경유)', points: 1, type: 'ping', from: 'PC-40', to: '203.0.113.200' },
  ],
  solution: {
    config: {
      'HQ-D1': hsrp('HQ-D1'),
      'HQ-D2': hsrp('HQ-D2'),
    },
  },
};
