// NC 4-2: 두 지점 상호 재분배의 되먹임 — EIGRP 외부 경로(D EX, AD 170)가 OSPF 외부 경로(AD 110)에 밀려 생긴 루프
// 시작 상태: nc-04a 정답과 같은 태그 필터 상호 재분배(장비 이름만 누리마켓 이름으로 바꿈) + AQ-R1이 협력사 대역
// 10.50.200.0/24를 정적 경로로 EIGRP에 재분배. 거리 조정이 없어 경계 라우터가 OSPF E2를 골라 루프가 굳는다.
const P4 = ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2', 'GigabitEthernet0/3'];
const border = `ip prefix-list NO-TESTNET seq 5 deny 10.20.200.0/24
      ip prefix-list NO-TESTNET seq 10 permit 0.0.0.0/0 le 32
      route-map OSPF-TO-EIGRP deny 10
      match tag 90
      route-map OSPF-TO-EIGRP permit 20
      match ip address prefix-list NO-TESTNET
      set tag 110
      route-map EIGRP-TO-OSPF deny 10
      match tag 110
      route-map EIGRP-TO-OSPF permit 20
      set tag 90
      router eigrp 50
      redistribute ospf 1 metric 10000 100 255 1 1500 route-map OSPF-TO-EIGRP
      router ospf 1
      redistribute eigrp 50 subnets route-map EIGRP-TO-OSPF`;

export default {
  id: 'nc-04b-redist-feedback',
  title: 'NC 4-2 — 재분배 되먹임 찾기와 거리 조정',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 45,
  topics: ['상호 재분배', '되먹임', '관리 거리', 'distance ospf external', 'D EX', 'O E2', 'tracert', '장애 기록'],
  task: `[티켓] "인수 회사 경계 라우터 두 대(AQ-B1, AQ-B2)에 실습 4-1과 같은 태그 필터로 상호 재분배를 걸었다. 본사에서 인수 회사 내부(10.50.10.0/24)는 잘 되는데, 인수 회사가 정적 경로로 받는 협력사 대역 10.50.200.0/24로 가는 접속만 끊긴다."

[상황] 본사 HQ-R1은 OSPF 영역 0, 인수 회사 AQ-R1은 EIGRP AS 50이다. AQ-B1·AQ-B2가 두 프로토콜을 서로 재분배한다(태그 90/110 필터, 임시 블록 10.20.200.0/24 차단). AQ-R1은 협력사 라우터 PT-R 뒤의 10.50.200.0/24를 정적 경로로 만들어 EIGRP에 재분배한다. 재분배 필터, 정적 경로, PT-R은 바꾸지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| HQ-R1 | Gi0/0 (AQ-B1) / Gi0/1 (AQ-B2) | 10.255.0.1/30, 10.255.0.5/30 |
| HQ-R1 | Gi0/2 (본사 영업 LAN) | 10.20.10.1/24 |
| AQ-B1 | Gi0/0 (HQ-R1) / Gi0/1 (AQ-R1) | 10.255.0.2/30, 10.255.0.10/30 |
| AQ-B2 | Gi0/0 (HQ-R1) / Gi0/1 (AQ-R1) | 10.255.0.6/30, 10.255.0.14/30 |
| AQ-R1 | Gi0/0 (AQ-B1) / Gi0/1 (AQ-B2) | 10.255.0.9/30, 10.255.0.13/30 |
| AQ-R1 | Gi0/2 (인수 회사 사무 LAN) / Gi0/3 (PT-R) | 10.50.10.1/24, 10.255.50.1/30 |
| PT-R | Gi0/0 (AQ-R1) / Lo1 (협력사 대역) | 10.255.50.2/30, 10.50.200.1/24 |
| PC-HQ / PC-AQ | PC | 10.20.10.10/24, 10.50.10.10/24 (GW 각 LAN .1) |

[과제]
1. PC-HQ에서 10.50.200.1로 ping과 tracert를 해서 증상을 기록한다(어느 장비 사이를 오가는지).
2. AQ-B1·AQ-B2에서 10.50.200.0/24 경로가 어떤 프로토콜로, 어떤 관리 거리로 들어와 있는지 확인하고, 같은 경로의 원래 출처와 비교해 원인 가설을 기록한다.
3. 재분배 필터는 그대로 두고, 경계 라우터가 인수 회사 쪽 외부 경로를 EIGRP로 고르도록 관리 거리를 조정한다. OSPF 내부 경로의 관리 거리(110)는 바꾸지 않는다.
4. 다시 tracert로 확인하고 장애 기록(증상, 확인 결과, 원인, 조치)을 작성한다.

[확인]
- PC-HQ: tracert 10.50.200.1
- AQ-B1, AQ-B2: show ip route 10.50.200.0, show ip route eigrp
- HQ-R1: show ip route ospf`,
  build(L) {
    L.dev('router', 'HQ-R1', 180, 300);
    L.dev('router', 'AQ-B1', 450, 160);
    L.dev('router', 'AQ-B2', 450, 440);
    L.dev('router', 'AQ-R1', 720, 300, { ports: P4 });
    L.dev('router', 'PT-R', 920, 160);
    L.dev('pc', 'PC-HQ', 180, 520);
    L.dev('pc', 'PC-AQ', 860, 520);
    L.link('HQ-R1', 'Gi0/0', 'AQ-B1', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/1', 'AQ-B2', 'Gi0/0');
    L.link('AQ-B1', 'Gi0/1', 'AQ-R1', 'Gi0/0');
    L.link('AQ-B2', 'Gi0/1', 'AQ-R1', 'Gi0/1');
    L.link('AQ-R1', 'Gi0/3', 'PT-R', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/2', 'PC-HQ', 'Fa0');
    L.link('AQ-R1', 'Gi0/2', 'PC-AQ', 'Fa0');
    L.cfg('HQ-R1', `hostname HQ-R1
      interface g0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface lo1
      ip address 10.20.200.1 255.255.255.0
      ip ospf network point-to-point
      router ospf 1
      router-id 10.0.20.1
      network 10.255.0.0 0.0.0.7 area 0
      network 10.20.0.0 0.0.255.255 area 0
      passive-interface g0/2`);
    L.cfg('AQ-B1', `hostname AQ-B1
      interface g0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.50.1
      network 10.255.0.0 0.0.0.3 area 0
      router eigrp 50
      network 10.255.0.8 0.0.0.3
      no auto-summary
      ${border}`);
    L.cfg('AQ-B2', `hostname AQ-B2
      interface g0/0
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.14 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.50.2
      network 10.255.0.4 0.0.0.3 area 0
      router eigrp 50
      network 10.255.0.12 0.0.0.3
      no auto-summary
      ${border}`);
    L.cfg('AQ-R1', `hostname AQ-R1
      interface g0/0
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.13 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.50.10.1 255.255.255.0
      no shutdown
      interface g0/3
      ip address 10.255.50.1 255.255.255.252
      no shutdown
      ip route 10.50.200.0 255.255.255.0 10.255.50.2
      router eigrp 50
      network 10.255.0.8 0.0.0.7
      network 10.50.0.0 0.0.255.255
      passive-interface g0/2
      redistribute static
      no auto-summary`);
    L.cfg('PT-R', `hostname PT-R
      interface g0/0
      ip address 10.255.50.2 255.255.255.252
      no shutdown
      interface lo1
      ip address 10.50.200.1 255.255.255.0
      ip route 0.0.0.0 0.0.0.0 10.255.50.1`);
    L.host('PC-HQ', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-AQ', { ip: '10.50.10.10/24', gw: '10.50.10.1' });
  },
  checks: [
    { id: 'b1-dex', title: 'AQ-B1의 10.50.200.0/24는 D EX', points: 3, type: 'route', device: 'AQ-B1', prefix: '10.50.200.0/24', code: 'D EX' },
    { id: 'b2-dex', title: 'AQ-B2의 10.50.200.0/24는 D EX', points: 3, type: 'route', device: 'AQ-B2', prefix: '10.50.200.0/24', code: 'D EX' },
    { id: 'b1-ad', title: 'AQ-B1 show ip route 10.50.200.0: eigrp, distance 170', points: 1, type: 'show', device: 'AQ-B1', command: 'show ip route 10.50.200.0', match: String.raw`Known via "eigrp[^"]*", distance 170` },
    { id: 'ospf-int', title: 'AQ-B1의 OSPF 내부 경로는 AD 110 그대로(본사 LAN O 110)', points: 1, type: 'show', device: 'AQ-B1', command: 'show ip route 10.20.10.0', match: String.raw`Known via "ospf 1", distance 110` },
    { id: 'hq-e2', title: 'HQ-R1에 O E2 10.50.200.0/24', points: 2, type: 'route', device: 'HQ-R1', prefix: '10.50.200.0/24', code: 'O E2' },
    { id: 'filter', title: '태그 필터 유지(AQ-B1 route-map EIGRP-TO-OSPF deny tag 110)', points: 1, type: 'config', device: 'AQ-B1', match: String.raw`^route-map EIGRP-TO-OSPF deny 10\n match tag 110` },
    { id: 'trace', title: 'PC-HQ tracert 10.50.200.1이 끝까지 도달', points: 3, type: 'show', device: 'PC-HQ', command: 'tracert 10.50.200.1', match: String.raw`10\.50\.200\.1\s*\n\s*\nTrace complete` },
    { id: 'ping-pt', title: 'PC-HQ → 10.50.200.1', points: 3, type: 'ping', from: 'PC-HQ', to: '10.50.200.1' },
    { id: 'ping-aq', title: 'PC-HQ → PC-AQ', points: 1, type: 'ping', from: 'PC-HQ', to: '10.50.10.10' },
    { id: 'ping-test', title: '임시 블록 10.20.200.1은 인수 회사에서 계속 불가', points: 1, type: 'ping', from: 'PC-AQ', to: '10.20.200.1', expect: false },
  ],
  solution: {
    config: {
      'AQ-B1': `router ospf 1
        distance ospf external 171`,
      'AQ-B2': `router ospf 1
        distance ospf external 171`,
    },
  },
};
