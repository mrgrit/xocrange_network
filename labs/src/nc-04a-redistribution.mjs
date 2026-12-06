// NC 4-1: OSPF <-> EIGRP 상호 재분배(두 지점), 태그 기반 루프 방지, prefix-list 필터
export default {
  id: 'nc-04a-redistribution',
  title: 'NC 4-1 — OSPF·EIGRP 상호 재분배와 태그 필터링',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 60,
  topics: ['상호 재분배', 'seed metric', 'route-map', 'route tag', 'prefix-list', 'O E2', 'D EX'],
  task: `[상황] 누리마켓이 인수한 회사의 망(EIGRP AS 50, 10.50.0.0/16)을 본사 망에 붙인다. 본사는 OSPF(프로세스 1, 영역 0)를 쓴다.
두 망의 경계 라우터 R2와 R3가 양쪽 프로토콜에 모두 참여하고 있으며, 각 라우팅 프로토콜과 주소는 이미 설정되어 있다.
본사 R1은 공인 서비스 대역(Lo20)을 OSPF 외부 경로(E2)로 이미 재분배하고 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 도메인 |
|---|---|---|---|
| R1 | Gi0/0 (R2) | 10.255.0.1/30 | OSPF |
| R1 | Gi0/1 (R3) | 10.255.0.5/30 | OSPF |
| R1 | Gi0/2 (본사 영업 LAN) | 10.20.10.1/24 | OSPF |
| R1 | Lo1 (실습용 임시 블록) | 10.20.200.1/24 | OSPF |
| R1 | Lo20 (공인 서비스 대역) | 192.0.2.1/28 | OSPF 외부(E2) |
| R2 | Gi0/0 (R1) / Gi0/1 (R4) | 10.255.0.2/30, 10.255.0.10/30 | OSPF / EIGRP |
| R3 | Gi0/0 (R1) / Gi0/1 (R4) | 10.255.0.6/30, 10.255.0.14/30 | OSPF / EIGRP |
| R4 | Gi0/0 (R2) / Gi0/1 (R3) | 10.255.0.9/30, 10.255.0.13/30 | EIGRP |
| R4 | Gi0/2 (인수 회사 사무 LAN) | 10.50.10.1/24 | EIGRP |
| R4 | Lo10 (인수 회사 서버 대역) | 10.50.100.1/24 | EIGRP |
| PC-HQ | 본사 PC | 10.20.10.10/24, GW 10.20.10.1 | |
| PC-LAB | 인수 회사 PC | 10.50.10.10/24, GW 10.50.10.1 | |

[과제]
R2와 R3에 같은 정책을 넣는다.
1. prefix-list NO-TESTNET을 만들어 실습용 임시 블록 10.20.200.0/24만 거부하고 나머지는 허용한다(seq 5 deny, seq 10 permit 0.0.0.0/0 le 32).
2. route-map OSPF-TO-EIGRP
   - seq 10 : 태그 90이 붙은 경로(원래 EIGRP에서 온 경로)는 deny
   - seq 20 : prefix-list NO-TESTNET으로 걸러진 경로만 permit, 태그 110을 붙인다
3. route-map EIGRP-TO-OSPF
   - seq 10 : 태그 110이 붙은 경로(원래 OSPF에서 온 경로)는 deny
   - seq 20 : 나머지는 permit, 태그 90을 붙인다
4. EIGRP 50에 OSPF를 재분배한다. seed metric은 10000 100 255 1 1500, route-map OSPF-TO-EIGRP 적용.
5. OSPF 1에 EIGRP 50을 subnets로 재분배한다. route-map EIGRP-TO-OSPF 적용.

두 지점에서 상호 재분배를 하면, 한 경계 라우터가 넣은 경로가 다른 경계 라우터에서 반대 방향으로 다시 재분배되어 되돌아올 수 있다(라우팅 되먹임).
태그는 "이 경로가 어느 도메인에서 왔는지"를 표시해, 원래 도메인으로 되돌아가는 것을 막는다.

[확인]
- R1: 인수 회사 사무 LAN과 서버 대역이 O E2로, LSDB의 Type-5 태그가 90 인지(show ip ospf database external)
- R4: 본사 LAN과 공인 서비스 대역이 D EX로 보이고 임시 블록은 보이지 않는지
- show route-map으로 각 시퀀스의 적중 여부
- PC-HQ ↔ PC-LAB, PC-LAB → 192.0.2.1 ping`,
  build(L) {
    L.dev('router', 'R1', 180, 300);
    L.dev('router', 'R2', 450, 160);
    L.dev('router', 'R3', 450, 440);
    L.dev('router', 'R4', 720, 300);
    L.dev('pc', 'PC-HQ', 180, 520);
    L.dev('pc', 'PC-LAB', 860, 520);
    L.link('R1', 'Gi0/0', 'R2', 'Gi0/0');
    L.link('R1', 'Gi0/1', 'R3', 'Gi0/0');
    L.link('R2', 'Gi0/1', 'R4', 'Gi0/0');
    L.link('R3', 'Gi0/1', 'R4', 'Gi0/1');
    L.link('R1', 'Gi0/2', 'PC-HQ', 'Fa0');
    L.link('R4', 'Gi0/2', 'PC-LAB', 'Fa0');
    L.cfg('R1', `hostname R1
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
      interface lo20
      ip address 192.0.2.1 255.255.255.240
      route-map PUBLIC permit 10
      match interface Loopback20
      router ospf 1
      redistribute connected subnets route-map PUBLIC
      router-id 10.0.20.1
      network 10.255.0.0 0.0.0.7 area 0
      network 10.20.0.0 0.0.255.255 area 0
      passive-interface g0/2`);
    L.cfg('R2', `hostname R2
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
      no auto-summary`);
    L.cfg('R3', `hostname R3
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
      no auto-summary`);
    L.cfg('R4', `hostname R4
      interface g0/0
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.13 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.50.10.1 255.255.255.0
      no shutdown
      interface lo10
      ip address 10.50.100.1 255.255.255.0
      router eigrp 50
      network 10.255.0.8 0.0.0.7
      network 10.50.0.0 0.0.255.255
      passive-interface g0/2
      no auto-summary`);
    L.host('PC-HQ', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-LAB', { ip: '10.50.10.10/24', gw: '10.50.10.1' });
  },
  checks: [
    { id: 'pl', title: 'R2 prefix-list NO-TESTNET', points: 1, type: 'config', device: 'R2', match: String.raw`^ip prefix-list NO-TESTNET seq 5 deny 10\.20\.200\.0/24$` },
    { id: 'rm-r3', title: 'R3 route-map OSPF-TO-EIGRP 태그 차단', points: 1, type: 'config', device: 'R3', match: String.raw`^route-map OSPF-TO-EIGRP deny 10\n match tag 90` },
    { id: 'r1-lan', title: 'R1에 인수 회사 사무 LAN O E2', points: 2, type: 'route', device: 'R1', prefix: '10.50.10.0/24', code: 'O E2' },
    { id: 'r1-cloud', title: 'R1에 인수 회사 서버 대역 O E2', points: 2, type: 'route', device: 'R1', prefix: '10.50.100.0/24', code: 'O E2' },
    { id: 'tag90', title: 'R1 Type-5 LSA 태그 90', points: 3, type: 'show', device: 'R1', command: 'show ip ospf database external', match: String.raw`10\.50\.10\.0\s+10\.0\.50\.[12]\s+\d+\s+\S+\s+\S+\s+90$` },
    { id: 'r4-hq', title: 'R4에 본사 LAN D EX', points: 2, type: 'route', device: 'R4', prefix: '10.20.10.0/24', code: 'D EX' },
    { id: 'r4-filter', title: 'R4에 임시 블록 10.20.200.0/24 없음', points: 3, type: 'show', device: 'R4', command: 'show ip route eigrp', match: String.raw`(?<!10\.20\.200\.0[\s\S]*)D EX\s+10\.20\.10\.0/24(?![\s\S]*10\.20\.200\.0)` },
    { id: 'r4-partner', title: 'R4에 공인 서비스 대역(OSPF 외부) D EX', points: 2, type: 'route', device: 'R4', prefix: '192.0.2.0/28', code: 'D EX' },
    { id: 'r4-ecmp', title: 'R4가 본사 LAN을 두 경계 라우터로 모두 받음', points: 2, type: 'show', device: 'R4', command: 'show ip route eigrp', match: String.raw`D EX\s+10\.20\.10\.0/24 \[170/\d+\] via 10\.255\.0\.10[^\n]*\n\s+\[170/\d+\] via 10\.255\.0\.14` },
    { id: 'ping-lab', title: 'PC-HQ → PC-LAB', points: 2, type: 'ping', from: 'PC-HQ', to: '10.50.10.10' },
    { id: 'ping-cloud', title: 'PC-HQ → 10.50.100.1', points: 2, type: 'ping', from: 'PC-HQ', to: '10.50.100.1' },
    { id: 'ping-partner', title: 'PC-LAB → 공인 서비스 대역 192.0.2.1', points: 2, type: 'ping', from: 'PC-LAB', to: '192.0.2.1' },
    { id: 'ping-test', title: 'PC-LAB → 임시 블록 불가', points: 2, type: 'ping', from: 'PC-LAB', to: '10.20.200.1', expect: false },
  ],
  solution: {
    config: Object.fromEntries(['R2', 'R3'].map((r) => [r, `ip prefix-list NO-TESTNET seq 5 deny 10.20.200.0/24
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
        redistribute eigrp 50 subnets route-map EIGRP-TO-OSPF`])),
  },
};
