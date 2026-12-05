// CCNP 04: OSPF <-> EIGRP 상호 재분배(두 지점), 태그 기반 루프 방지, prefix-list 필터
export default {
  id: 'ccnp-04-redistribution',
  title: 'CCNP 04 — OSPF·EIGRP 상호 재분배와 태그 필터링',
  track: 'CCNP',
  level: 3,
  minutes: 60,
  topics: ['상호 재분배', 'seed metric', 'route-map', 'route tag', 'prefix-list', 'O E2', 'D EX'],
  task: `[상황] 제약회사 "청솔제약"이 연구소(EIGRP AS 40)를 합병했다. 본사는 OSPF(프로세스 1, 영역 0)를 쓴다.
두 망의 경계 라우터 R2 와 R3 가 양쪽 프로토콜에 모두 참여하고 있으며, 각 라우팅 프로토콜과 주소는 이미 설정되어 있다.
본사 R1 은 협력사 연결 대역(Lo20)을 OSPF 외부 경로(E2)로 이미 재분배하고 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 도메인 |
|---|---|---|---|
| R1 | Gi0/0 (R2) | 10.4.12.1/30 | OSPF |
| R1 | Gi0/1 (R3) | 10.4.13.1/30 | OSPF |
| R1 | Gi0/2 (본사 LAN) | 10.4.1.1/24 | OSPF |
| R1 | Lo1 (시험망) | 10.4.99.1/24 | OSPF |
| R1 | Lo20 (협력사 연결) | 198.51.100.1/24 | OSPF 외부(E2) |
| R2 | Gi0/0 (R1) / Gi0/1 (R4) | 10.4.12.2/30, 10.40.24.2/30 | OSPF / EIGRP |
| R3 | Gi0/0 (R1) / Gi0/1 (R4) | 10.4.13.2/30, 10.40.34.2/30 | OSPF / EIGRP |
| R4 | Gi0/0 (R2) / Gi0/1 (R3) | 10.40.24.1/30, 10.40.34.1/30 | EIGRP |
| R4 | Gi0/2 (연구소 LAN) | 10.40.1.1/24 | EIGRP |
| R4 | Lo10 (클라우드 연결) | 192.168.140.1/24 | EIGRP |
| PC-HQ | 본사 PC | 10.4.1.10/24, GW 10.4.1.1 | |
| PC-LAB | 연구소 PC | 10.40.1.10/24, GW 10.40.1.1 | |

[과제]
R2 와 R3 에 같은 정책을 넣는다.
1. prefix-list NO-TESTNET 을 만들어 시험망 10.4.99.0/24 만 거부하고 나머지는 허용한다(seq 5 deny, seq 10 permit 0.0.0.0/0 le 32).
2. route-map OSPF-TO-EIGRP
   - seq 10 : 태그 90 이 붙은 경로(원래 EIGRP 에서 온 경로)는 deny
   - seq 20 : prefix-list NO-TESTNET 으로 걸러진 경로만 permit, 태그 110 을 붙인다
3. route-map EIGRP-TO-OSPF
   - seq 10 : 태그 110 이 붙은 경로(원래 OSPF 에서 온 경로)는 deny
   - seq 20 : 나머지는 permit, 태그 90 을 붙인다
4. EIGRP 40 에 OSPF 를 재분배한다. seed metric 은 10000 100 255 1 1500, route-map OSPF-TO-EIGRP 적용.
5. OSPF 1 에 EIGRP 40 을 subnets 로 재분배한다. route-map EIGRP-TO-OSPF 적용.

두 지점에서 상호 재분배를 하면, 한 경계 라우터가 넣은 경로가 다른 경계 라우터에서 반대 방향으로 다시 재분배되어 되돌아올 수 있다(라우팅 되먹임).
태그는 "이 경로가 어느 도메인에서 왔는지"를 표시해, 원래 도메인으로 되돌아가는 것을 막는다.

[확인]
- R1: 연구소 LAN 과 클라우드 연결 대역이 O E2 로, LSDB 의 Type-5 태그가 90 인지(show ip ospf database external)
- R4: 본사 LAN 과 협력사 대역이 D EX 로 보이고 시험망은 보이지 않는지
- show route-map 으로 각 시퀀스의 적중 여부
- PC-HQ ↔ PC-LAB, PC-LAB → 198.51.100.1 ping`,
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
      ip address 10.4.12.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.4.13.1 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.4.1.1 255.255.255.0
      no shutdown
      interface lo1
      ip address 10.4.99.1 255.255.255.0
      ip ospf network point-to-point
      interface lo20
      ip address 198.51.100.1 255.255.255.0
      route-map PARTNER permit 10
      match interface Loopback20
      router ospf 1
      redistribute connected subnets route-map PARTNER
      router-id 1.1.1.1
      network 10.4.0.0 0.0.255.255 area 0
      passive-interface g0/2`);
    L.cfg('R2', `hostname R2
      interface g0/0
      ip address 10.4.12.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.40.24.2 255.255.255.252
      no shutdown
      router ospf 1
      router-id 2.2.2.2
      network 10.4.12.0 0.0.0.3 area 0
      router eigrp 40
      network 10.40.0.0 0.0.255.255
      no auto-summary`);
    L.cfg('R3', `hostname R3
      interface g0/0
      ip address 10.4.13.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.40.34.2 255.255.255.252
      no shutdown
      router ospf 1
      router-id 3.3.3.3
      network 10.4.13.0 0.0.0.3 area 0
      router eigrp 40
      network 10.40.0.0 0.0.255.255
      no auto-summary`);
    L.cfg('R4', `hostname R4
      interface g0/0
      ip address 10.40.24.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.40.34.1 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.40.1.1 255.255.255.0
      no shutdown
      interface lo10
      ip address 192.168.140.1 255.255.255.0
      router eigrp 40
      network 10.40.0.0 0.0.255.255
      network 192.168.140.0 0.0.0.255
      passive-interface g0/2
      no auto-summary`);
    L.host('PC-HQ', { ip: '10.4.1.10/24', gw: '10.4.1.1' });
    L.host('PC-LAB', { ip: '10.40.1.10/24', gw: '10.40.1.1' });
  },
  checks: [
    { id: 'pl', title: 'R2 prefix-list NO-TESTNET', points: 1, type: 'config', device: 'R2', match: String.raw`^ip prefix-list NO-TESTNET seq 5 deny 10\.4\.99\.0/24$` },
    { id: 'rm-r3', title: 'R3 route-map OSPF-TO-EIGRP 태그 차단', points: 1, type: 'config', device: 'R3', match: String.raw`^route-map OSPF-TO-EIGRP deny 10\n match tag 90` },
    { id: 'r1-lan', title: 'R1 에 연구소 LAN O E2', points: 2, type: 'route', device: 'R1', prefix: '10.40.1.0/24', code: 'O E2' },
    { id: 'r1-cloud', title: 'R1 에 클라우드 대역 O E2', points: 2, type: 'route', device: 'R1', prefix: '192.168.140.0/24', code: 'O E2' },
    { id: 'tag90', title: 'R1 Type-5 LSA 태그 90', points: 3, type: 'show', device: 'R1', command: 'show ip ospf database external', match: String.raw`10\.40\.1\.0\s+[23]\.[23]\.[23]\.[23]\s+\d+\s+\S+\s+\S+\s+90$` },
    { id: 'r4-hq', title: 'R4 에 본사 LAN D EX', points: 2, type: 'route', device: 'R4', prefix: '10.4.1.0/24', code: 'D EX' },
    { id: 'r4-filter', title: 'R4 에 시험망 10.4.99.0/24 없음', points: 3, type: 'show', device: 'R4', command: 'show ip route eigrp', match: String.raw`(?<!10\.4\.99\.0[\s\S]*)D EX\s+10\.4\.1\.0/24(?![\s\S]*10\.4\.99\.0)` },
    { id: 'r4-partner', title: 'R4 에 협력사 대역(OSPF 외부) D EX', points: 2, type: 'route', device: 'R4', prefix: '198.51.100.0/24', code: 'D EX' },
    { id: 'r4-ecmp', title: 'R4 가 본사 LAN 을 두 경계 라우터로 모두 받음', points: 2, type: 'show', device: 'R4', command: 'show ip route eigrp', match: String.raw`D EX\s+10\.4\.1\.0/24 \[170/\d+\] via 10\.40\.2[4]\.2[^\n]*\n\s+\[170/\d+\] via 10\.40\.34\.2` },
    { id: 'ping-lab', title: 'PC-HQ → PC-LAB', points: 2, type: 'ping', from: 'PC-HQ', to: '10.40.1.10' },
    { id: 'ping-cloud', title: 'PC-HQ → 192.168.140.1', points: 2, type: 'ping', from: 'PC-HQ', to: '192.168.140.1' },
    { id: 'ping-partner', title: 'PC-LAB → 협력사 198.51.100.1', points: 2, type: 'ping', from: 'PC-LAB', to: '198.51.100.1' },
    { id: 'ping-test', title: 'PC-LAB → 시험망 불가', points: 2, type: 'ping', from: 'PC-LAB', to: '10.4.99.1', expect: false },
  ],
  solution: {
    config: Object.fromEntries(['R2', 'R3'].map((r) => [r, `ip prefix-list NO-TESTNET seq 5 deny 10.4.99.0/24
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
        router eigrp 40
        redistribute ospf 1 metric 10000 100 255 1 1500 route-map OSPF-TO-EIGRP
        router ospf 1
        redistribute eigrp 40 subnets route-map EIGRP-TO-OSPF`])),
  },
};
