// NC 종합 A: 누리마켓 사내 IGP 통합(1~4장) — OSPF 다중 영역(요약, totally stubby, NSSA no-summary와 ASBR 요약),
// 인수 회사 EIGRP AS 50(MD5), 두 경계의 태그 필터 상호 재분배와 ASBR 요약, 저장.
// 학습자 장비 8대(HQ-R1, HQ-D1, DC-R1, DJ-R1, BS-R1, BS-R2, AQ-B1, AQ-B2)는 호스트 이름과 인터페이스 주소만 들어 있다.
// 고정 장비: AQ-R1, AQ-R2(인수 회사 내부). 구성안(OUTLINE 3절)의 ISP1은 IGP 채점과 관계가 없어 뺐다.
const P4 = ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2', 'GigabitEthernet0/3'];
const LEARNER = ['HQ-R1', 'HQ-D1', 'DC-R1', 'DJ-R1', 'BS-R1', 'BS-R2', 'AQ-B1', 'AQ-B2'];
const border = (rid, ospfNet, eigrpLink) => `key chain AQ-KEY
  key 1
  key-string Aq50-Link
  interface g0/1
  ip authentication mode eigrp 50 md5
  ip authentication key-chain eigrp 50 AQ-KEY
  route-map OSPF-TO-EIGRP deny 10
  match tag 90
  route-map OSPF-TO-EIGRP permit 20
  set tag 110
  route-map EIGRP-TO-OSPF deny 10
  match tag 110
  route-map EIGRP-TO-OSPF permit 20
  set tag 90
  router eigrp 50
  network ${eigrpLink} 0.0.0.3
  no auto-summary
  redistribute ospf 1 metric 10000 100 255 1 1500 route-map OSPF-TO-EIGRP
  router ospf 1
  router-id ${rid}
  network ${rid} 0.0.0.0 area 0
  network ${ospfNet} 0.0.0.3 area 0
  redistribute eigrp 50 subnets route-map EIGRP-TO-OSPF
  summary-address 10.50.0.0 255.255.0.0
  do write memory`;

export default {
  id: 'nc-final-a-igp',
  title: 'NC 종합 A — 누리마켓 사내 IGP 통합',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 90,
  topics: ['OSPF 다중 영역', 'area range', 'totally stubby', 'NSSA no-summary', 'summary-address', 'EIGRP MD5', '상호 재분배', '경로 태그', '설정 저장'],
  task: `[상황] 누리마켓 사내망을 하나의 IGP 설계로 묶는다. 본사·데이터센터·대전·부산은 OSPF 프로세스 1, 인수한 회사는 EIGRP AS 50이다. 학습자가 구성할 장비 8대(HQ-R1, HQ-D1, DC-R1, DJ-R1, BS-R1, BS-R2, AQ-B1, AQ-B2)에는 호스트 이름과 인터페이스 주소만 들어 있다. 인수 회사 내부 라우터 AQ-R1·AQ-R2는 이미 구성되어 있고 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 소속 |
|---|---|---|---|
| HQ-R1 | Lo0 | 10.0.20.1/32 | 영역 0 |
| HQ-R1 | Gi0/0 (HQ-D1) / Gi0/2 (BS-R1) / Gi0/3 (AQ-B1) | 10.255.0.1/30, 10.255.0.13/30, 10.255.0.17/30 | 영역 0 |
| HQ-R1 | Gi0/1 (DJ-R1) | 10.255.0.5/30 | 영역 60 |
| HQ-D1 | Lo0 / Gi0/1 (HQ-R1) / Fa0/24 (AQ-B2) | 10.0.20.2/32, 10.255.0.2/30, 10.255.0.21/30 | 영역 0 |
| HQ-D1 | Vlan10 (본사 영업 LAN) | 10.20.10.1/24 | 영역 0 |
| HQ-D1 | Gi0/2 (DC-R1) | 10.255.0.9/30 | 영역 40 |
| DC-R1 | Lo0 / Gi0/0 / Gi0/1 (서버 LAN) / Lo1 | 10.0.40.1/32, 10.255.0.10/30, 10.40.100.1/24, 10.40.101.1/24 | 영역 40 |
| DJ-R1 | Lo0 / Gi0/0 / Gi0/1 (대전 LAN) | 10.0.60.1/32, 10.255.0.6/30, 10.60.10.1/24 | 영역 60 |
| BS-R1 | Lo0 / Gi0/0 (HQ-R1) | 10.0.30.1/32, 10.255.0.14/30 | 영역 0 |
| BS-R1 | Gi0/1 (BS-R2) | 10.255.0.25/30 | 영역 30 |
| BS-R2 | Lo0 / Gi0/0 / Gi0/1 (부산 LAN) | 10.0.30.2/32, 10.255.0.26/30, 10.30.10.1/24 | 영역 30 |
| BS-R2 | Gi0/2 (설비 LAN) / Lo1 (설비 대역) | 10.30.200.1/24, 10.30.201.1/24 | OSPF 밖(재분배) |
| AQ-B1 | Lo0 / Gi0/0 (HQ-R1) | 10.0.50.1/32, 10.255.0.18/30 | 영역 0 |
| AQ-B1 | Gi0/1 (AQ-R1) | 10.255.50.1/30 | EIGRP 50 |
| AQ-B2 | Lo0 / Gi0/0 (HQ-D1) | 10.0.50.2/32, 10.255.0.22/30 | 영역 0 |
| AQ-B2 | Gi0/1 (AQ-R2) | 10.255.50.5/30 | EIGRP 50 |
| AQ-R1 / AQ-R2 | 인수 회사 내부(고정) | 10.50.100.0/24(AQ-SRV), 10.50.20.0/24 | EIGRP 50 |
| PC-HQ / PC-DJ / PC-BS / FAC-PC | PC | 10.20.10.10, 10.60.10.10, 10.30.10.10, 10.30.200.10 (/24, GW 각 LAN .1) | |
| DC-SRV / AQ-SRV | 서버 | 10.40.100.10, 10.50.100.10 | |

[요구사항]
1. OSPF: 위 표의 영역대로 구성한다. 라우터 ID는 각 장비 Lo0 주소이고 Lo0도 광고한다. PC·서버가 붙은 LAN 인터페이스는 passive로 둔다.
2. 데이터센터: 영역 40의 10.40 대역은 영역 0에 10.40.0.0/16 한 줄로만 보인다.
3. 대전: 영역 60은 totally stubby. DJ-R1의 OSPF 경로는 기본 경로 하나뿐이어야 한다.
4. 부산: 영역 30은 NSSA no-summary. 설비 대역 두 개(BS-R2 Gi0/2, Lo1)는 network 명령으로 넣지 않고 재분배하며, BS-R2가 10.30.200.0/23 한 줄로 요약한다.
5. EIGRP: AQ-B1·AQ-B2는 인수 회사 쪽 링크로 AS 50(classic mode) 이웃을 맺는다. 인수 회사 링크는 MD5 인증(key chain AQ-KEY, key 1, 키 문자열 Aq50-Link)을 쓴다.
6. 재분배: AQ-B1·AQ-B2는 두 프로토콜을 서로 재분배한다. EIGRP 시드 메트릭은 10000 100 255 1 1500. OSPF로 넣는 경로에는 태그 90, EIGRP로 넣는 경로에는 태그 110을 붙이고, 상대 태그가 붙은 경로는 되돌려 넣지 않는다(route-map 이름은 자유).
7. 인수 회사 대역은 OSPF 쪽에 10.50.0.0/16 한 줄로만 알린다.
8. 구성한 8대의 설정을 모두 저장한다.

[확인]
- show ip ospf neighbor, show ip route ospf (HQ-R1, HQ-D1, DJ-R1, BS-R1)
- show ip eigrp neighbors (AQ-B1, AQ-B2), AQ-R1의 show ip route eigrp
- PC-HQ: tracert 10.50.100.10 / PC-DJ → AQ-SRV, FAC-PC → DC-SRV ping`,
  build(L) {
    L.dev('router', 'HQ-R1', 450, 200, { ports: P4 });
    L.dev('l3switch', 'HQ-D1', 250, 330);
    L.dev('router', 'DC-R1', 100, 470);
    L.dev('router', 'DJ-R1', 450, 40);
    L.dev('router', 'BS-R1', 700, 200);
    L.dev('router', 'BS-R2', 900, 200);
    L.dev('router', 'AQ-B1', 650, 400);
    L.dev('router', 'AQ-B2', 400, 520);
    L.dev('router', 'AQ-R1', 800, 560);
    L.dev('router', 'AQ-R2', 600, 660);
    L.dev('pc', 'PC-HQ', 80, 330);
    L.dev('server', 'DC-SRV', 100, 620);
    L.dev('pc', 'PC-DJ', 700, 40);
    L.dev('pc', 'PC-BS', 900, 60);
    L.dev('pc', 'FAC-PC', 900, 360);
    L.dev('server', 'AQ-SRV', 950, 560);
    L.link('HQ-R1', 'Gi0/0', 'HQ-D1', 'Gi0/1');
    L.link('HQ-R1', 'Gi0/1', 'DJ-R1', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/2', 'BS-R1', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/3', 'AQ-B1', 'Gi0/0');
    L.link('HQ-D1', 'Gi0/2', 'DC-R1', 'Gi0/0');
    L.link('HQ-D1', 'Fa0/24', 'AQ-B2', 'Gi0/0');
    L.link('HQ-D1', 'Fa0/1', 'PC-HQ', 'Fa0');
    L.link('DC-R1', 'Gi0/1', 'DC-SRV', 'Fa0');
    L.link('DJ-R1', 'Gi0/1', 'PC-DJ', 'Fa0');
    L.link('BS-R1', 'Gi0/1', 'BS-R2', 'Gi0/0');
    L.link('BS-R2', 'Gi0/1', 'PC-BS', 'Fa0');
    L.link('BS-R2', 'Gi0/2', 'FAC-PC', 'Fa0');
    L.link('AQ-B1', 'Gi0/1', 'AQ-R1', 'Gi0/0');
    L.link('AQ-B2', 'Gi0/1', 'AQ-R2', 'Gi0/0');
    L.link('AQ-R1', 'Gi0/1', 'AQ-R2', 'Gi0/1');
    L.link('AQ-R1', 'Gi0/2', 'AQ-SRV', 'Fa0');
    const ifs = (list) => list.map(([i, a, m]) => `interface ${i}\n${/^lo/i.test(i) ? '' : 'no shutdown\n'}ip address ${a} ${m || '255.255.255.252'}`).join('\n');
    const H = '255.255.255.255', C = '255.255.255.0';
    L.cfg('HQ-R1', `hostname HQ-R1\n${ifs([['lo0', '10.0.20.1', H], ['g0/0', '10.255.0.1'], ['g0/1', '10.255.0.5'], ['g0/2', '10.255.0.13'], ['g0/3', '10.255.0.17']])}`);
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      vlan 10
      name SALES
      interface fa0/1
      switchport mode access
      switchport access vlan 10
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface lo0
      ip address 10.0.20.2 255.255.255.255
      interface g0/1
      no switchport
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface g0/2
      no switchport
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      interface fa0/24
      no switchport
      ip address 10.255.0.21 255.255.255.252
      no shutdown`);
    L.cfg('DC-R1', `hostname DC-R1\n${ifs([['lo0', '10.0.40.1', H], ['lo1', '10.40.101.1', C], ['g0/0', '10.255.0.10'], ['g0/1', '10.40.100.1', C]])}`);
    L.cfg('DJ-R1', `hostname DJ-R1\n${ifs([['lo0', '10.0.60.1', H], ['g0/0', '10.255.0.6'], ['g0/1', '10.60.10.1', C]])}`);
    L.cfg('BS-R1', `hostname BS-R1\n${ifs([['lo0', '10.0.30.1', H], ['g0/0', '10.255.0.14'], ['g0/1', '10.255.0.25']])}`);
    L.cfg('BS-R2', `hostname BS-R2\n${ifs([['lo0', '10.0.30.2', H], ['lo1', '10.30.201.1', C], ['g0/0', '10.255.0.26'], ['g0/1', '10.30.10.1', C], ['g0/2', '10.30.200.1', C]])}`);
    L.cfg('AQ-B1', `hostname AQ-B1\n${ifs([['lo0', '10.0.50.1', H], ['g0/0', '10.255.0.18'], ['g0/1', '10.255.50.1']])}`);
    L.cfg('AQ-B2', `hostname AQ-B2\n${ifs([['lo0', '10.0.50.2', H], ['g0/0', '10.255.0.22'], ['g0/1', '10.255.50.5']])}`);
    const aqAuth = `key chain AQ-KEY
      key 1
      key-string Aq50-Link
      interface g0/0
      ip authentication mode eigrp 50 md5
      ip authentication key-chain eigrp 50 AQ-KEY`;
    L.cfg('AQ-R1', `hostname AQ-R1\n${ifs([['g0/0', '10.255.50.2'], ['g0/1', '10.255.50.9'], ['g0/2', '10.50.100.1', C], ['lo1', '10.50.10.1', C]])}
      ${aqAuth}
      router eigrp 50
      network 10.255.50.0 0.0.0.255
      network 10.50.0.0 0.0.255.255
      passive-interface g0/2
      no auto-summary`);
    L.cfg('AQ-R2', `hostname AQ-R2\n${ifs([['g0/0', '10.255.50.6'], ['g0/1', '10.255.50.10'], ['lo1', '10.50.20.1', C]])}
      ${aqAuth}
      router eigrp 50
      network 10.255.50.0 0.0.0.255
      network 10.50.0.0 0.0.255.255
      no auto-summary`);
    L.host('PC-HQ', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-DJ', { ip: '10.60.10.10/24', gw: '10.60.10.1' });
    L.host('PC-BS', { ip: '10.30.10.10/24', gw: '10.30.10.1' });
    L.host('FAC-PC', { ip: '10.30.200.10/24', gw: '10.30.200.1' });
    L.host('DC-SRV', { ip: '10.40.100.10/24', gw: '10.40.100.1' });
    L.host('AQ-SRV', { ip: '10.50.100.10/24', gw: '10.50.100.1' });
  },
  checks: [
    { id: 'nbr-hq1', title: 'HQ-R1 OSPF 이웃 4개', points: 2, type: 'ospfNeighbors', device: 'HQ-R1', count: 4 },
    { id: 'nbr-d1', title: 'HQ-D1 OSPF 이웃 3개', points: 2, type: 'ospfNeighbors', device: 'HQ-D1', count: 3 },
    { id: 'nbr-bs1', title: 'BS-R1 OSPF 이웃 2개', points: 1, type: 'ospfNeighbors', device: 'BS-R1', count: 2 },
    { id: 'dc-sum', title: 'HQ-R1에 O IA 10.40.0.0/16', points: 2, type: 'route', device: 'HQ-R1', prefix: '10.40.0.0/16', code: 'O IA' },
    { id: 'dc-no-detail', title: 'HQ-R1에 10.40 상세 경로 없음', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip route ospf', match: String.raw`10\.40\.\d+\.\d+/(24|32)`, absent: true },
    { id: 'dj-default', title: 'DJ-R1 O*IA 기본 경로', points: 2, type: 'route', device: 'DJ-R1', prefix: '0.0.0.0/0', code: 'O*IA' },
    { id: 'dj-only', title: 'DJ-R1의 OSPF 경로는 기본 경로 한 줄뿐', points: 2, type: 'show', device: 'DJ-R1', command: 'show ip route ospf', match: String.raw`ospf\nO\*IA\s+0\.0\.0\.0/0[^\n]*\s*(?![\s\S])` },
    { id: 'n2', title: 'BS-R1에 O N2 10.30.200.0/23', points: 2, type: 'route', device: 'BS-R1', prefix: '10.30.200.0/23', code: 'O N2' },
    { id: 'e2-fac', title: 'HQ-D1에 O E2 10.30.200.0/23', points: 2, type: 'route', device: 'HQ-D1', prefix: '10.30.200.0/23', code: 'O E2' },
    { id: 'fac-no24', title: 'HQ-D1에 설비 /24 없음', points: 1, type: 'show', device: 'HQ-D1', command: 'show ip route ospf', match: String.raw`10\.30\.20[01]\.0/24`, absent: true },
    { id: 'bs2-only', title: 'BS-R2에 영역 간·외부 경로 없음(기본 경로만)', points: 1, type: 'show', device: 'BS-R2', command: 'show ip route ospf', match: String.raw`^O\s(IA|E1|E2|N1|N2)\s`, absent: true },
    { id: 'eigrp-b1', title: 'AQ-B1 EIGRP 이웃', points: 2, type: 'eigrpNeighbors', device: 'AQ-B1', count: 1 },
    { id: 'eigrp-b2', title: 'AQ-B2 EIGRP 이웃', points: 2, type: 'eigrpNeighbors', device: 'AQ-B2', count: 1 },
    { id: 'auth', title: 'AQ-B1 인수 회사 링크 MD5 인증', points: 1, type: 'config', device: 'AQ-B1', match: String.raw`^interface GigabitEthernet0/1\n(?: .*\n)*? ip authentication mode eigrp 50 md5` },
    { id: 'aq-sum', title: 'HQ-D1에 O E2 10.50.0.0/16', points: 2, type: 'route', device: 'HQ-D1', prefix: '10.50.0.0/16', code: 'O E2' },
    { id: 'aq-no-detail', title: 'HQ-D1에 10.50 상세 경로 없음', points: 1, type: 'show', device: 'HQ-D1', command: 'show ip route ospf', match: String.raw`10\.50\.\d+\.0/24`, absent: true },
    { id: 'aq-ex', title: 'AQ-R1에 누리마켓 대역 D EX(10.20.10.0/24)', points: 2, type: 'show', device: 'AQ-R1', command: 'show ip route eigrp', match: String.raw`D EX\s+10\.20\.10\.0/24` },
    { id: 'tag-b1', title: 'AQ-B1 태그 필터(match tag로 거부하는 route-map)', points: 1, type: 'config', device: 'AQ-B1', match: String.raw`^route-map \S+ deny \d+\n match tag (90|110)` },
    { id: 'tag-b2', title: 'AQ-B2 태그 필터', points: 1, type: 'config', device: 'AQ-B2', match: String.raw`^route-map \S+ deny \d+\n match tag (90|110)` },
    { id: 'trace', title: 'PC-HQ tracert 10.50.100.10이 되먹임 없이 도달', points: 2, type: 'show', device: 'PC-HQ', command: 'tracert 10.50.100.10', match: String.raw`10\.50\.100\.10\s*\n\s*\nTrace complete` },
    { id: 'ping-dj', title: 'PC-DJ → AQ-SRV', points: 2, type: 'ping', from: 'PC-DJ', to: '10.50.100.10' },
    { id: 'ping-fac', title: 'FAC-PC → DC-SRV', points: 2, type: 'ping', from: 'FAC-PC', to: '10.40.100.10' },
    { id: 'ping-bs', title: 'PC-BS → AQ-SRV', points: 1, type: 'ping', from: 'PC-BS', to: '10.50.100.10' },
    ...LEARNER.map((d) => ({ id: `saved-${d.toLowerCase()}`, title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
  ],
  solution: {
    config: {
      'HQ-R1': `router ospf 1
        router-id 10.0.20.1
        network 10.0.20.1 0.0.0.0 area 0
        network 10.255.0.0 0.0.0.3 area 0
        network 10.255.0.12 0.0.0.3 area 0
        network 10.255.0.16 0.0.0.3 area 0
        network 10.255.0.4 0.0.0.3 area 60
        area 60 stub no-summary
        do write memory`,
      'HQ-D1': `router ospf 1
        router-id 10.0.20.2
        passive-interface vlan 10
        network 10.0.20.2 0.0.0.0 area 0
        network 10.255.0.0 0.0.0.3 area 0
        network 10.255.0.20 0.0.0.3 area 0
        network 10.20.10.0 0.0.0.255 area 0
        network 10.255.0.8 0.0.0.3 area 40
        area 40 range 10.40.0.0 255.255.0.0
        do write memory`,
      'DC-R1': `router ospf 1
        router-id 10.0.40.1
        passive-interface g0/1
        network 10.0.40.1 0.0.0.0 area 40
        network 10.255.0.8 0.0.0.3 area 40
        network 10.40.0.0 0.0.255.255 area 40
        do write memory`,
      'DJ-R1': `router ospf 1
        router-id 10.0.60.1
        passive-interface g0/1
        network 10.0.60.1 0.0.0.0 area 60
        network 10.255.0.4 0.0.0.3 area 60
        network 10.60.10.0 0.0.0.255 area 60
        area 60 stub
        do write memory`,
      'BS-R1': `router ospf 1
        router-id 10.0.30.1
        network 10.0.30.1 0.0.0.0 area 0
        network 10.255.0.12 0.0.0.3 area 0
        network 10.255.0.24 0.0.0.3 area 30
        area 30 nssa no-summary
        do write memory`,
      'BS-R2': `route-map FACILITY permit 10
        match interface GigabitEthernet0/2 Loopback1
        router ospf 1
        router-id 10.0.30.2
        passive-interface g0/1
        network 10.0.30.2 0.0.0.0 area 30
        network 10.255.0.24 0.0.0.3 area 30
        network 10.30.10.0 0.0.0.255 area 30
        area 30 nssa
        redistribute connected subnets route-map FACILITY
        summary-address 10.30.200.0 255.255.254.0
        do write memory`,
      'AQ-B1': border('10.0.50.1', '10.255.0.16', '10.255.50.0'),
      'AQ-B2': border('10.0.50.2', '10.255.0.20', '10.255.50.4'),
    },
  },
};
