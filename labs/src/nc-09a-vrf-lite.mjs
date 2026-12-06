// NC 9-1: VRF-lite — 주소가 겹치는 두 협력사를 한 PE 라우터에서 분리
export default {
  id: 'nc-09a-vrf-lite',
  title: 'NC 9-1 — VRF-lite로 겹치는 고객망 분리',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 50,
  topics: ['VRF-lite', 'vrf definition', 'rd', 'vrf forwarding', 'ip route vrf', 'router ospf vrf', 'ping vrf', '서브인터페이스'],
  task: `[상황] 누리마켓 데이터센터는 한 대의 PE 라우터로 두 협력사(PT-A, PT-B)를 연결한다. 두 협력사는 모두 172.16.0.0/16 대역(1거점 172.16.10.0/24, 2거점 172.16.20.0/24)을 쓰고 있어 주소가 겹친다.
협력사 PT-A는 정적 경로로, PT-B는 OSPF로 PE와 경로를 주고받는다. 각 협력사의 두 번째 거점은 PE의 Gi0/2 트렁크(SW1)에 VLAN으로 붙어 있다.
CE 라우터, SW1, PC는 이미 설정되어 있다. PE만 구성한다.

[주소]
| 장비 | 인터페이스 | 주소 | VRF |
|---|---|---|---|
| PE | Gi0/0 (CE-A) | 172.16.0.1/30 | PT-A |
| PE | Gi0/1 (CE-B) | 172.16.0.1/30 | PT-B |
| PE | Gi0/2.110 (VLAN 110, PT-A 2거점) | 172.16.20.1/24 | PT-A |
| PE | Gi0/2.120 (VLAN 120, PT-B 2거점) | 172.16.20.1/24 | PT-B |
| CE-A | Gi0/0 / Gi0/1 (LAN) | 172.16.0.2/30, 172.16.10.1/24 | |
| CE-B | Gi0/0 / Gi0/1 (LAN) / Lo0 | 172.16.0.2/30, 172.16.10.1/24, 172.16.99.1/24 | |
| PC-A1 / PC-B1 | 1거점 PC | 172.16.10.10/24, GW 172.16.10.1 | |
| PC-A2 / PC-B2 | 2거점 PC | 172.16.20.10/24, GW 172.16.20.1 | |

[과제]
1. PE에 VRF PT-A(rd 64500:1)와 PT-B(rd 64500:2)를 vrf definition 방식으로 만들고 IPv4 주소 계열을 켠다.
2. 위 표대로 인터페이스를 VRF에 넣고 주소를 준다(VRF를 먼저 지정한 뒤 주소를 넣는다). Gi0/2는 802.1Q 서브인터페이스를 쓴다.
3. PT-A : 1거점 LAN(172.16.10.0/24)으로 가는 정적 경로를 VRF PT-A 안에 넣는다. CE-A는 PE로 기본 경로를 이미 가지고 있다.
4. PT-B : OSPF 프로세스 20을 VRF PT-B로 만들고(router-id 10.0.40.1) Gi0/1과 Gi0/2.120을 영역 0에 넣는다(Gi0/2.120은 passive). CE-B는 OSPF를 이미 돌리고 있다.
5. 전역 라우팅 표에는 협력사 경로가 하나도 없어야 하고, 두 협력사는 서로 통신할 수 없어야 한다.

[확인]
- show vrf, show ip route vrf PT-A, show ip route vrf PT-B
- ping vrf PT-A 172.16.10.10, ping vrf PT-B 172.16.99.1
- 같은 협력사의 두 거점 PC 끼리 ping`,
  build(L) {
    L.dev('router', 'PE', 450, 250);
    L.dev('router', 'CE-A', 200, 130);
    L.dev('router', 'CE-B', 700, 130);
    L.dev('switch', 'SW1', 450, 430);
    L.dev('pc', 'PC-A1', 120, 300);
    L.dev('pc', 'PC-B1', 780, 300);
    L.dev('pc', 'PC-A2', 300, 600);
    L.dev('pc', 'PC-B2', 600, 600);
    L.link('PE', 'Gi0/0', 'CE-A', 'Gi0/0');
    L.link('PE', 'Gi0/1', 'CE-B', 'Gi0/0');
    L.link('PE', 'Gi0/2', 'SW1', 'Gi0/1');
    L.link('CE-A', 'Gi0/1', 'PC-A1', 'Fa0');
    L.link('CE-B', 'Gi0/1', 'PC-B1', 'Fa0');
    L.link('PC-A2', 'Fa0', 'SW1', 'Fa0/1');
    L.link('PC-B2', 'Fa0', 'SW1', 'Fa0/2');
    L.cfg('PE', 'hostname PE');
    L.cfg('CE-A', `hostname CE-A
      interface g0/0
      ip address 172.16.0.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 172.16.10.1 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 172.16.0.1`);
    L.cfg('CE-B', `hostname CE-B
      interface g0/0
      ip address 172.16.0.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 172.16.10.1 255.255.255.0
      no shutdown
      interface lo0
      ip address 172.16.99.1 255.255.255.0
      ip ospf network point-to-point
      router ospf 1
      router-id 172.16.0.2
      network 172.16.0.0 0.0.0.3 area 0
      network 172.16.10.0 0.0.0.255 area 0
      network 172.16.99.0 0.0.0.255 area 0
      passive-interface g0/1`);
    L.cfg('SW1', `hostname SW1
      vlan 110
      name PT-A
      vlan 120
      name PT-B
      interface fa0/1
      switchport mode access
      switchport access vlan 110
      interface fa0/2
      switchport mode access
      switchport access vlan 120
      interface g0/1
      switchport mode trunk`);
    for (const p of ['PC-A1', 'PC-B1']) L.host(p, { ip: '172.16.10.10/24', gw: '172.16.10.1' });
    for (const p of ['PC-A2', 'PC-B2']) L.host(p, { ip: '172.16.20.10/24', gw: '172.16.20.1' });
  },
  checks: [
    { id: 'vrf-a', title: 'VRF PT-A(rd 64500:1)에 Gi0/0, Gi0/2.110', points: 2, type: 'show', device: 'PE', command: 'show vrf', match: String.raw`PT-A\s+64500:1\s+ipv4\s+Gi0/0\n\s+Gi0/2\.110` },
    { id: 'vrf-b', title: 'VRF PT-B(rd 64500:2)에 Gi0/1, Gi0/2.120', points: 2, type: 'show', device: 'PE', command: 'show vrf', match: String.raw`PT-B\s+64500:2\s+ipv4\s+Gi0/1\n\s+Gi0/2\.120` },
    { id: 'static-a', title: 'VRF PT-A 정적 경로', points: 2, type: 'show', device: 'PE', command: 'show ip route vrf PT-A', match: String.raw`Routing Table: PT-A[\s\S]*S\s+172\.16\.10\.0/24 \[1/0\] via 172\.16\.0\.2` },
    { id: 'ospf-b', title: 'VRF PT-B OSPF 경로(O 172.16.10.0/24)', points: 2, type: 'show', device: 'PE', command: 'show ip route vrf PT-B', match: String.raw`Routing Table: PT-B[\s\S]*O\s+172\.16\.10\.0/24 \[110/\d+\] via 172\.16\.0\.2` },
    { id: 'ospf-b-lo', title: 'VRF PT-B에 CE-B 루프백(172.16.99.0/24)', points: 1, type: 'show', device: 'PE', command: 'show ip route vrf PT-B', match: String.raw`O\s+172\.16\.99\.0/24 \[110/\d+\] via 172\.16\.0\.2` },
    { id: 'ce-b', title: 'CE-B가 2거점 대역을 OSPF로 받음', points: 2, type: 'route', device: 'CE-B', prefix: '172.16.20.0/24', code: 'O' },
    { id: 'ping-vrf-a', title: 'ping vrf PT-A 172.16.10.10', points: 2, type: 'show', device: 'PE', command: 'ping vrf PT-A 172.16.10.10', match: String.raw`Success rate is [1-9]\d* percent` },
    { id: 'ping-vrf-b', title: 'ping vrf PT-B 172.16.99.1', points: 2, type: 'show', device: 'PE', command: 'ping vrf PT-B 172.16.99.1', match: String.raw`Success rate is [1-9]\d* percent` },
    { id: 'pc-a', title: 'PC-A1 → PC-A2', points: 3, type: 'ping', from: 'PC-A1', to: '172.16.20.10' },
    { id: 'pc-b', title: 'PC-B1 → PC-B2', points: 3, type: 'ping', from: 'PC-B1', to: '172.16.20.10' },
    { id: 'iso-a', title: 'PT-A에서 PT-B 대역(172.16.99.1) 접근 불가', points: 2, type: 'ping', from: 'PC-A2', to: '172.16.99.1', expect: false },
    { id: 'iso-vrf', title: 'VRF PT-A 표에 PT-B 경로 없음', points: 1, type: 'show', device: 'PE', command: 'show ip route vrf PT-A', match: String.raw`(?<!172\.16\.99[\s\S]*)S\s+172\.16\.10\.0/24(?![\s\S]*172\.16\.99)` },
    { id: 'global', title: '전역 표에 협력사 경로 없음', points: 2, type: 'show', device: 'PE', command: 'show ip route', match: String.raw`172\.16\.`, absent: true },
  ],
  solution: {
    config: {
      PE: `vrf definition PT-A
        rd 64500:1
        address-family ipv4
        exit-address-family
        vrf definition PT-B
        rd 64500:2
        address-family ipv4
        exit-address-family
        interface g0/0
        vrf forwarding PT-A
        ip address 172.16.0.1 255.255.255.252
        no shutdown
        interface g0/1
        vrf forwarding PT-B
        ip address 172.16.0.1 255.255.255.252
        no shutdown
        interface g0/2
        no shutdown
        interface g0/2.110
        encapsulation dot1Q 110
        vrf forwarding PT-A
        ip address 172.16.20.1 255.255.255.0
        interface g0/2.120
        encapsulation dot1Q 120
        vrf forwarding PT-B
        ip address 172.16.20.1 255.255.255.0
        ip route vrf PT-A 172.16.10.0 255.255.255.0 172.16.0.2
        router ospf 20 vrf PT-B
        router-id 10.0.40.1
        network 172.16.0.0 0.0.0.3 area 0
        network 172.16.20.0 0.0.0.255 area 0
        passive-interface g0/2.120`,
    },
  },
};
