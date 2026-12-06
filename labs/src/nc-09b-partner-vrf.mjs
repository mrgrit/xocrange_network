// NC 9-2: 누리마켓 협력사 두 곳 — 172.16.10.0/24가 겹치는 PT-A(EIGRP)·PT-B(정적)를 VRF로 받기
// PT-A: EIGRP named mode VRF 주소 계열(AS 10), PT-B: IP SLA(vrf)·track으로 거두는 VRF 정적 경로.
// 협력사 장비 멈춤은 failover 검사(망 복사본에서 PT-B Gi0/0 주소 제거: 링크는 up, 응답 없음)로 채점한다.
export default {
  id: 'nc-09b-partner-vrf',
  title: 'NC 9-2 — 누리마켓 협력사 두 곳 연결',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 45,
  topics: ['VRF-lite', 'vrf definition', 'rd', 'EIGRP named mode VRF', 'IP SLA vrf', 'track', 'ip route vrf', 'ping vrf'],
  task: `[티켓] "물류 협력사 PT-A(EIGRP 사용)와 PT-B(정적 경로만 가능) 연결 요청. 두 회사 모두 내부망이 172.16.10.0/24이고 HQ-R1 쪽 링크 주소도 둘 다 10.255.10.0/30으로 받기를 원함. PT-B 쪽 장비는 자주 멈추므로(링크는 살아 있으나 응답 없음) 멈추면 그쪽 경로를 거둘 것. 협력사는 사내망에 들어오지 못해야 함."

[상황] 협력사 라우터 PT-A·PT-B와 협력사 PC는 이미 설정되어 있고 수정하지 않는다. PT-A는 classic EIGRP AS 10으로 172.16.10.0/24를 알리고, PT-B는 HQ-R1 쪽 기본 경로만 가지고 있다. HQ-R1의 협력사 쪽 인터페이스(Gi0/0, Gi0/1)에는 주소가 없다. 사내 쪽(HQ-R1–HQ-D1, OSPF)은 구성되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Gi0/0 (PT-A) | 10.255.10.1/30 | VRF PT-A, rd 64500:11 |
| HQ-R1 | Gi0/1 (PT-B) | 10.255.10.1/30 | VRF PT-B, rd 64500:12 |
| HQ-R1 | Gi0/2 (HQ-D1) | 10.255.0.1/30 | 전역 |
| PT-A / PT-B | Gi0/0 (HQ-R1) | 10.255.10.2/30 | |
| PT-A / PT-B | Gi0/1 (협력사 LAN) | 172.16.10.1/24 | |
| PC-A / PC-B | 협력사 PC | 172.16.10.10/24, GW 172.16.10.1 | |
| PC-HQ | 사내 PC | 10.20.10.10/24, GW 10.20.10.1 | |

[과제]
1. HQ-R1에 VRF PT-A(rd 64500:11)와 PT-B(rd 64500:12)를 IPv4 주소 계열로 만든다.
2. Gi0/0은 PT-A, Gi0/1은 PT-B에 넣고 둘 다 10.255.10.1/30을 준다.
3. PT-A와는 EIGRP named mode(이름 NURI) 안에서 VRF PT-A용 주소 계열을 AS 10으로 만들어 이웃을 맺는다.
4. PT-B 쪽은 IP SLA 5로 VRF PT-B 안의 PT-B 주소(10.255.10.2)에 icmp-echo를 보내고(지금 시작, 계속), track 5가 그 reachability를 따르게 한다.
5. VRF PT-B에 172.16.10.0/24 정적 경로를 PT-B 쪽으로 만들고 track 5에 묶는다.
6. 협력사 경로는 전역 라우팅 표에 나타나지 않아야 한다.

[확인]
- show vrf, show ip route vrf PT-A, show ip route vrf PT-B, show ip route
- ping vrf PT-A 172.16.10.10, ping vrf PT-B 172.16.10.10
- show ip sla statistics, show track 5
- PC-HQ에서 172.16.10.10으로 ping(실패해야 함)`,
  build(L) {
    L.dev('router', 'PT-A', 150, 120);
    L.dev('router', 'PT-B', 750, 120);
    L.dev('pc', 'PC-A', 40, 280);
    L.dev('pc', 'PC-B', 860, 280);
    L.dev('router', 'HQ-R1', 450, 260);
    L.dev('l3switch', 'HQ-D1', 450, 430);
    L.dev('pc', 'PC-HQ', 450, 600);
    L.link('HQ-R1', 'Gi0/0', 'PT-A', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/1', 'PT-B', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/2', 'HQ-D1', 'Gi0/1');
    L.link('PT-A', 'Gi0/1', 'PC-A', 'Fa0');
    L.link('PT-B', 'Gi0/1', 'PC-B', 'Fa0');
    L.link('HQ-D1', 'Fa0/1', 'PC-HQ', 'Fa0');
    L.cfg('PT-A', `hostname PT-A
      interface g0/0
      ip address 10.255.10.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 172.16.10.1 255.255.255.0
      no shutdown
      router eigrp 10
      network 10.255.10.0 0.0.0.3
      network 172.16.10.0 0.0.0.255
      passive-interface g0/1
      no auto-summary`);
    L.cfg('PT-B', `hostname PT-B
      interface g0/0
      ip address 10.255.10.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 172.16.10.1 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.255.10.1`);
    L.cfg('HQ-R1', `hostname HQ-R1
      interface lo0
      ip address 10.0.20.1 255.255.255.255
      interface g0/0
      no shutdown
      interface g0/1
      no shutdown
      interface g0/2
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.20.1
      network 10.0.20.1 0.0.0.0 area 0
      network 10.255.0.0 0.0.0.3 area 0`);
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
      interface g0/1
      no switchport
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.20.2
      passive-interface vlan 10
      network 10.255.0.0 0.0.0.3 area 0
      network 10.20.10.0 0.0.0.255 area 0`);
    L.host('PC-A', { ip: '172.16.10.10/24', gw: '172.16.10.1' });
    L.host('PC-B', { ip: '172.16.10.10/24', gw: '172.16.10.1' });
    L.host('PC-HQ', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
  },
  checks: [
    { id: 'vrf-a', title: 'VRF PT-A(rd 64500:11)에 Gi0/0', points: 2, type: 'show', device: 'HQ-R1', command: 'show vrf', match: String.raw`PT-A\s+64500:11\s+ipv4\s+Gi0/0` },
    { id: 'vrf-b', title: 'VRF PT-B(rd 64500:12)에 Gi0/1', points: 2, type: 'show', device: 'HQ-R1', command: 'show vrf', match: String.raw`PT-B\s+64500:12\s+ipv4\s+Gi0/1` },
    { id: 'eigrp-a', title: 'VRF PT-A에 D 172.16.10.0/24', points: 3, type: 'show', device: 'HQ-R1', command: 'show ip route vrf PT-A', match: String.raw`Routing Table: PT-A[\s\S]*D\s+172\.16\.10\.0/24 \[90/\d+\] via 10\.255\.10\.2` },
    { id: 'eigrp-named', title: 'EIGRP named mode NURI의 VRF PT-A 주소 계열(AS 10)', points: 1, type: 'config', device: 'HQ-R1', match: String.raw`^router eigrp NURI\n(?: .*\n)*? address-family ipv4 unicast vrf PT-A autonomous-system 10` },
    { id: 'static-b', title: 'VRF PT-B에 S 172.16.10.0/24(PT-B 쪽)', points: 3, type: 'show', device: 'HQ-R1', command: 'show ip route vrf PT-B', match: String.raw`Routing Table: PT-B[\s\S]*S\s+172\.16\.10\.0/24 \[1/0\] via 10\.255\.10\.2` },
    { id: 'track-cfg', title: 'VRF PT-B 정적 경로에 track 5', points: 1, type: 'config', device: 'HQ-R1', match: String.raw`^ip route vrf PT-B 172\.16\.10\.0 255\.255\.255\.0 (GigabitEthernet0/1 )?10\.255\.10\.2 track 5$` },
    { id: 'track-up', title: 'track 5(ip sla 5) Up', points: 2, type: 'show', device: 'HQ-R1', command: 'show track 5', match: String.raw`ip sla 5 reachability[\s\S]*Reachability is Up` },
    { id: 'ping-a', title: 'ping vrf PT-A 172.16.10.10', points: 2, type: 'show', device: 'HQ-R1', command: 'ping vrf PT-A 172.16.10.10', match: String.raw`Success rate is [1-9]\d* percent` },
    { id: 'ping-b', title: 'ping vrf PT-B 172.16.10.10', points: 2, type: 'show', device: 'HQ-R1', command: 'ping vrf PT-B 172.16.10.10', match: String.raw`Success rate is [1-9]\d* percent` },
    { id: 'global', title: '전역 라우팅 표에 172.16 경로 없음', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip route', match: String.raw`172\.16\.`, absent: true },
    { id: 'iso', title: 'PC-HQ → 172.16.10.10 불가', points: 2, type: 'ping', from: 'PC-HQ', to: '172.16.10.10', expect: false },
    {
      id: 'failover', title: 'PT-B 장비 멈춤(링크 up, 응답 없음) 때 VRF PT-B 경로를 거두고 PT-A는 영향 없음', points: 5, type: 'failover',
      fault: [{ device: 'PT-B', config: 'interface GigabitEthernet0/0\n no ip address' }],
      checks: [
        { id: 'fo-track', type: 'show', device: 'HQ-R1', command: 'show track 5', match: 'Reachability is Down' },
        { id: 'fo-withdrawn', type: 'show', device: 'HQ-R1', command: 'show ip route vrf PT-B', match: String.raw`S\s+172\.16\.10\.0/24`, absent: true },
        { id: 'fo-pta', type: 'show', device: 'HQ-R1', command: 'ping vrf PT-A 172.16.10.10', match: String.raw`Success rate is [1-9]\d* percent` },
      ],
    },
  ],
  solution: {
    config: {
      'HQ-R1': `vrf definition PT-A
        rd 64500:11
        address-family ipv4
        exit-address-family
        vrf definition PT-B
        rd 64500:12
        address-family ipv4
        exit-address-family
        interface g0/0
        vrf forwarding PT-A
        ip address 10.255.10.1 255.255.255.252
        interface g0/1
        vrf forwarding PT-B
        ip address 10.255.10.1 255.255.255.252
        router eigrp NURI
        address-family ipv4 unicast vrf PT-A autonomous-system 10
        network 10.255.10.0 0.0.0.3
        exit-address-family
        exit
        ip sla 5
        icmp-echo 10.255.10.2
        vrf PT-B
        frequency 5
        exit
        ip sla schedule 5 life forever start-time now
        track 5 ip sla 5 reachability
        ip route vrf PT-B 172.16.10.0 255.255.255.0 10.255.10.2 track 5`,
    },
  },
};
