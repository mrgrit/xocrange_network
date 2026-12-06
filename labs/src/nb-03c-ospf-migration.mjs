// NB 3-3: 누리마켓 본사 정적 경로를 OSPF로 바꾸기(라우터 ID, passive-interface default, 관리 거리, 기본 경로 전파)
// 사슬: 시작 = nb-01c-hq-edge 정답. 이 랩의 정답은 nb-04b-dhcp-relay의 시작 상태다.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './nb-01c-hq-edge.mjs';

const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;

export default {
  id: 'nb-03c-ospf-migration',
  title: 'NB 3-3 — 누리마켓 본사 OSPF',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 35,
  topics: ['OSPF 단일 영역', 'router-id', 'passive-interface default', '관리 거리', '정적 경로 제거', 'default-information originate'],
  task: `[상황] 1장에서 정적 경로로 묶은 누리마켓 본사망에 곧 지사가 붙는다. 경로를 손으로 관리하지 않도록 HQ-R1·HQ-D1·HQ-D2를 OSPF로 바꾼다. 인터넷 쪽 기본 경로는 HQ-R1의 정적 경로 하나만 남기고, 분배 스위치는 그 경로를 OSPF로 받는다. ISP1·INET은 수정하지 않는다.
[시작 상태] 실습 1-3의 정답 구성(정적 경로 포함). 세 장비의 Loopback0이 설정되어 있다.

[주소]
| 장비 | Loopback0 (라우터 ID로 쓴다) | OSPF 이웃을 맺을 인터페이스 |
|---|---|---|
| HQ-R1 | 10.0.20.1 | Gi0/0 (HQ-D1), Gi0/1 (HQ-D2) |
| HQ-D1 | 10.0.20.2 | Gi0/1 (HQ-R1) |
| HQ-D2 | 10.0.20.3 | Gi0/1 (HQ-R1) |
링크 10.255.0.0/30, 10.255.0.4/30 / 부서 VLAN 10.20.v.0/24 (v = 10, 20, 30, 40, 99)

[과제]
1. 세 장비에 OSPF 프로세스 1, 영역 0을 만들고 라우터 ID를 Loopback0 주소로 지정한다.
2. 모든 인터페이스를 기본으로 passive로 두고(passive-interface default), 위 표의 상향 링크에서만 이웃을 맺게 한다. 부서 VLAN SVI끼리(HQ-D1–HQ-D2)는 이웃을 맺지 않는다.
3. 세 장비의 링크, 부서 VLAN, Loopback0 네트워크를 모두 OSPF로 광고한다(Loopback0은 4장에서 DHCP 릴레이 목적지로 쓴다).
4. HQ-D1의 라우팅 표에서 OSPF가 알려 준 기본 경로가 왜 쓰이지 않는지 관리 거리로 설명한다. 그 다음 1장에서 넣은 정적 경로를 지운다: HQ-D1·HQ-D2의 기본 경로, HQ-R1의 10.20.0.0/16 경로. HQ-R1의 ISP1 쪽 기본 경로는 남긴다.
5. HQ-R1이 자기 정적 기본 경로를 OSPF로 전파하게 한다.

[확인]
- HQ-R1: show ip ospf neighbor에 이웃 2개, show ip route 10.20.10.0에 OSPF 경로와 다음 홉 두 개
- HQ-D1: show ip route에 O*E2 0.0.0.0/0, show ip protocols의 Router ID와 Passive Interface(s)
- PC-10·PC-20 → 203.0.113.2 ping`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
  },
  checks: [
    { id: 'nbr-r1', title: 'HQ-R1 OSPF 이웃 2개', points: 3, type: 'ospfNeighbors', device: 'HQ-R1', count: 2 },
    { id: 'rid-r1', title: 'HQ-R1 라우터 ID 10.0.20.1', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip protocols', match: 'Router ID 10\\.0\\.20\\.1$' },
    { id: 'rid-d1', title: 'HQ-D1 라우터 ID 10.0.20.2', points: 1, type: 'show', device: 'HQ-D1', command: 'show ip protocols', match: 'Router ID 10\\.0\\.20\\.2$' },
    { id: 'rid-d2', title: 'HQ-D2 라우터 ID 10.0.20.3', points: 1, type: 'show', device: 'HQ-D2', command: 'show ip protocols', match: 'Router ID 10\\.0\\.20\\.3$' },
    { id: 'pdef-d1', title: 'HQ-D1 passive-interface default', points: 1, type: 'config', device: 'HQ-D1', match: '^router ospf 1\\n(?: .*\\n)*? passive-interface default$' },
    { id: 'pdef-d2', title: 'HQ-D2 passive-interface default', points: 1, type: 'config', device: 'HQ-D2', match: '^router ospf 1\\n(?: .*\\n)*? passive-interface default$' },
    { id: 'pdef-r1', title: 'HQ-R1 passive-interface default', points: 1, type: 'config', device: 'HQ-R1', match: '^router ospf 1\\n(?: .*\\n)*? passive-interface default$' },
    { id: 'svi-nonbr', title: 'HQ-D1 SVI에 OSPF 이웃 없음(이웃은 Gi0/1 하나)', points: 2, type: 'show', device: 'HQ-D1', command: 'show ip ospf neighbor', match: '(?<![\\s\\S])(?=[\\s\\S]*FULL\\S*\\s+\\S+\\s+10\\.255\\.0\\.1\\s+GigabitEthernet0/1$)(?![\\s\\S]*Vlan\\d+$)' },
    { id: 'r1-ospf', title: 'HQ-R1 10.20.10.0/24가 OSPF, 다음 홉 두 개', points: 3, type: 'show', device: 'HQ-R1', command: 'show ip route 10.20.10.0', match: all('Routing entry for 10\\.20\\.10\\.0/24', 'Known via "ospf 1"', '10\\.255\\.0\\.2, via GigabitEthernet0/0', '10\\.255\\.0\\.6, via GigabitEthernet0/1') },
    { id: 'r1-v99', title: 'HQ-R1 10.20.99.0/24 (OSPF)', points: 1, type: 'route', device: 'HQ-R1', prefix: '10.20.99.0/24', code: 'O' },
    { id: 'd1-lo', title: 'HQ-D1 → HQ-R1 Loopback0 경로 (OSPF)', points: 2, type: 'route', device: 'HQ-D1', prefix: '10.0.20.1/32', code: 'O' },
    { id: 'd1-def', title: 'HQ-D1 기본 경로가 OSPF(O*E2)', points: 3, type: 'route', device: 'HQ-D1', prefix: '0.0.0.0/0', code: 'O' },
    { id: 'd2-def', title: 'HQ-D2 기본 경로가 OSPF(O*E2)', points: 3, type: 'route', device: 'HQ-D2', prefix: '0.0.0.0/0', code: 'O' },
    { id: 'r1-static-gone', title: 'HQ-R1 10.20.0.0/16 정적 경로 삭제', points: 2, type: 'config', device: 'HQ-R1', match: '^ip route 10\\.20\\.0\\.0 ', absent: true },
    { id: 'd1-static-gone', title: 'HQ-D1 정적 기본 경로 삭제', points: 1, type: 'config', device: 'HQ-D1', match: '^ip route 0\\.0\\.0\\.0 ', absent: true },
    { id: 'd2-static-gone', title: 'HQ-D2 정적 기본 경로 삭제', points: 1, type: 'config', device: 'HQ-D2', match: '^ip route 0\\.0\\.0\\.0 ', absent: true },
    { id: 'r1-isp', title: 'HQ-R1 ISP1 쪽 정적 기본 경로 유지', points: 1, type: 'route', device: 'HQ-R1', prefix: '0.0.0.0/0', code: 'S' },
    { id: 'p10', title: 'PC-10 → 203.0.113.2', points: 2, type: 'ping', from: 'PC-10', to: '203.0.113.2' },
    { id: 'p20', title: 'PC-20 → 203.0.113.2', points: 2, type: 'ping', from: 'PC-20', to: '203.0.113.2' },
  ],
  solution: {
    config: {
      'HQ-R1': `router ospf 1
        router-id 10.0.20.1
        passive-interface default
        no passive-interface GigabitEthernet0/0
        no passive-interface GigabitEthernet0/1
        network 10.255.0.0 0.0.0.3 area 0
        network 10.255.0.4 0.0.0.3 area 0
        network 10.0.20.1 0.0.0.0 area 0
        default-information originate
        exit
        no ip route 10.20.0.0 255.255.0.0 10.255.0.2
        no ip route 10.20.0.0 255.255.0.0 10.255.0.6`,
      'HQ-D1': `router ospf 1
        router-id 10.0.20.2
        passive-interface default
        no passive-interface GigabitEthernet0/1
        network 10.255.0.0 0.0.0.3 area 0
        network 10.20.0.0 0.0.255.255 area 0
        network 10.0.20.2 0.0.0.0 area 0
        exit
        no ip route 0.0.0.0 0.0.0.0 10.255.0.1`,
      'HQ-D2': `router ospf 1
        router-id 10.0.20.3
        passive-interface default
        no passive-interface GigabitEthernet0/1
        network 10.255.0.4 0.0.0.3 area 0
        network 10.20.0.0 0.0.255.255 area 0
        network 10.0.20.3 0.0.0.0 area 0
        exit
        no ip route 0.0.0.0 0.0.0.0 10.255.0.5`,
    },
  },
};
