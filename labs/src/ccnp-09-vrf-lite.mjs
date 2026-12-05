// CCNP 09: VRF-lite — 주소가 겹치는 두 고객을 한 PE 라우터에서 분리
export default {
  id: 'ccnp-09-vrf-lite',
  title: 'CCNP 09 — VRF-lite로 겹치는 고객망 분리',
  track: 'CCNP',
  level: 3,
  minutes: 50,
  topics: ['VRF-lite', 'vrf definition', 'rd', 'vrf forwarding', 'ip route vrf', 'router ospf vrf', 'ping vrf', '서브인터페이스'],
  task: `[상황] 지역 IDC "누리센터"는 한 대의 PE 라우터로 두 입주 고객을 연결한다. 두 고객은 모두 10.10.0.0/16 대역을 쓰고 있어 주소가 겹친다.
고객 ALPHA 는 정적 경로로, 고객 BRAVO 는 OSPF 로 PE 와 경로를 주고받는다. 각 고객의 두 번째 거점은 PE 의 Gi0/2 트렁크(SW1)에 VLAN 으로 붙어 있다.
CE 라우터, SW1, PC 는 이미 설정되어 있다. PE 만 구성한다.

[주소]
| 장비 | 인터페이스 | 주소 | VRF |
|---|---|---|---|
| PE | Gi0/0 (CE-A) | 192.168.100.1/30 | ALPHA |
| PE | Gi0/1 (CE-B) | 192.168.100.1/30 | BRAVO |
| PE | Gi0/2.110 (VLAN 110, ALPHA 2거점) | 10.10.2.1/24 | ALPHA |
| PE | Gi0/2.120 (VLAN 120, BRAVO 2거점) | 10.10.2.1/24 | BRAVO |
| CE-A | Gi0/0 / Gi0/1 (LAN) | 192.168.100.2/30, 10.10.1.1/24 | |
| CE-B | Gi0/0 / Gi0/1 (LAN) / Lo0 | 192.168.100.2/30, 10.10.1.1/24, 172.20.0.1/24 | |
| PC-A1 / PC-B1 | 1거점 PC | 10.10.1.10/24, GW 10.10.1.1 | |
| PC-A2 / PC-B2 | 2거점 PC | 10.10.2.10/24, GW 10.10.2.1 | |

[과제]
1. PE 에 VRF ALPHA(rd 65100:1)와 BRAVO(rd 65100:2)를 vrf definition 방식으로 만들고 IPv4 주소 계열을 켠다.
2. 위 표대로 인터페이스를 VRF 에 넣고 주소를 준다(VRF 를 먼저 지정한 뒤 주소를 넣는다). Gi0/2 는 802.1Q 서브인터페이스를 쓴다.
3. ALPHA : 1거점 LAN(10.10.1.0/24)으로 가는 정적 경로를 VRF ALPHA 안에 넣는다. CE-A 는 PE 로 기본 경로를 이미 가지고 있다.
4. BRAVO : OSPF 프로세스 20 을 VRF BRAVO 로 만들고 Gi0/1 과 Gi0/2.120 을 영역 0 에 넣는다(Gi0/2.120 은 passive). CE-B 는 OSPF 를 이미 돌리고 있다.
5. 전역 라우팅 표에는 고객 경로가 하나도 없어야 하고, 두 고객은 서로 통신할 수 없어야 한다.

[확인]
- show vrf, show ip route vrf ALPHA, show ip route vrf BRAVO
- ping vrf ALPHA 10.10.1.10, ping vrf BRAVO 172.20.0.1
- 같은 고객의 두 거점 PC 끼리 ping`,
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
      ip address 192.168.100.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.10.1.1 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 192.168.100.1`);
    L.cfg('CE-B', `hostname CE-B
      interface g0/0
      ip address 192.168.100.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.10.1.1 255.255.255.0
      no shutdown
      interface lo0
      ip address 172.20.0.1 255.255.255.0
      ip ospf network point-to-point
      router ospf 1
      router-id 2.2.2.2
      network 192.168.100.0 0.0.0.3 area 0
      network 10.10.1.0 0.0.0.255 area 0
      network 172.20.0.0 0.0.0.255 area 0
      passive-interface g0/1`);
    L.cfg('SW1', `hostname SW1
      vlan 110
      name ALPHA
      vlan 120
      name BRAVO
      interface fa0/1
      switchport mode access
      switchport access vlan 110
      interface fa0/2
      switchport mode access
      switchport access vlan 120
      interface g0/1
      switchport mode trunk`);
    for (const p of ['PC-A1', 'PC-B1']) L.host(p, { ip: '10.10.1.10/24', gw: '10.10.1.1' });
    for (const p of ['PC-A2', 'PC-B2']) L.host(p, { ip: '10.10.2.10/24', gw: '10.10.2.1' });
  },
  checks: [
    { id: 'vrf-a', title: 'VRF ALPHA(rd 65100:1)에 Gi0/0, Gi0/2.110', points: 2, type: 'show', device: 'PE', command: 'show vrf', match: String.raw`ALPHA\s+65100:1\s+ipv4\s+Gi0/0\n\s+Gi0/2\.110` },
    { id: 'vrf-b', title: 'VRF BRAVO(rd 65100:2)에 Gi0/1, Gi0/2.120', points: 2, type: 'show', device: 'PE', command: 'show vrf', match: String.raw`BRAVO\s+65100:2\s+ipv4\s+Gi0/1\n\s+Gi0/2\.120` },
    { id: 'static-a', title: 'VRF ALPHA 정적 경로', points: 2, type: 'show', device: 'PE', command: 'show ip route vrf ALPHA', match: String.raw`Routing Table: ALPHA[\s\S]*S\s+10\.10\.1\.0/24 \[1/0\] via 192\.168\.100\.2` },
    { id: 'ospf-b', title: 'VRF BRAVO OSPF 경로(O 10.10.1.0/24)', points: 2, type: 'show', device: 'PE', command: 'show ip route vrf BRAVO', match: String.raw`Routing Table: BRAVO[\s\S]*O\s+10\.10\.1\.0/24 \[110/\d+\] via 192\.168\.100\.2` },
    { id: 'ospf-b-lo', title: 'VRF BRAVO 에 CE-B 루프백(172.20.0.0/24)', points: 1, type: 'show', device: 'PE', command: 'show ip route vrf BRAVO', match: String.raw`O\s+172\.20\.0\.0/24 \[110/\d+\] via 192\.168\.100\.2` },
    { id: 'ce-b', title: 'CE-B 가 2거점 대역을 OSPF 로 받음', points: 2, type: 'route', device: 'CE-B', prefix: '10.10.2.0/24', code: 'O' },
    { id: 'ping-vrf-a', title: 'ping vrf ALPHA 10.10.1.10', points: 2, type: 'show', device: 'PE', command: 'ping vrf ALPHA 10.10.1.10', match: String.raw`Success rate is [1-9]\d* percent` },
    { id: 'ping-vrf-b', title: 'ping vrf BRAVO 172.20.0.1', points: 2, type: 'show', device: 'PE', command: 'ping vrf BRAVO 172.20.0.1', match: String.raw`Success rate is [1-9]\d* percent` },
    { id: 'pc-a', title: 'PC-A1 → PC-A2', points: 3, type: 'ping', from: 'PC-A1', to: '10.10.2.10' },
    { id: 'pc-b', title: 'PC-B1 → PC-B2', points: 3, type: 'ping', from: 'PC-B1', to: '10.10.2.10' },
    { id: 'iso-a', title: 'ALPHA 에서 BRAVO 대역(172.20.0.1) 접근 불가', points: 2, type: 'ping', from: 'PC-A2', to: '172.20.0.1', expect: false },
    { id: 'iso-vrf', title: 'VRF ALPHA 표에 BRAVO 경로 없음', points: 1, type: 'show', device: 'PE', command: 'show ip route vrf ALPHA', match: String.raw`(?<!172\.20[\s\S]*)S\s+10\.10\.1\.0/24(?![\s\S]*172\.20)` },
    { id: 'global', title: '전역 표에 고객 경로 없음', points: 2, type: 'show', device: 'PE', command: 'show ip route', match: String.raw`(10\.10\.|192\.168\.100|172\.20)`, absent: true },
  ],
  solution: {
    config: {
      PE: `vrf definition ALPHA
        rd 65100:1
        address-family ipv4
        exit-address-family
        vrf definition BRAVO
        rd 65100:2
        address-family ipv4
        exit-address-family
        interface g0/0
        vrf forwarding ALPHA
        ip address 192.168.100.1 255.255.255.252
        no shutdown
        interface g0/1
        vrf forwarding BRAVO
        ip address 192.168.100.1 255.255.255.252
        no shutdown
        interface g0/2
        no shutdown
        interface g0/2.110
        encapsulation dot1Q 110
        vrf forwarding ALPHA
        ip address 10.10.2.1 255.255.255.0
        interface g0/2.120
        encapsulation dot1Q 120
        vrf forwarding BRAVO
        ip address 10.10.2.1 255.255.255.0
        ip route vrf ALPHA 10.10.1.0 255.255.255.0 192.168.100.2
        router ospf 20 vrf BRAVO
        router-id 20.20.20.20
        network 192.168.100.0 0.0.0.3 area 0
        network 10.10.2.0 0.0.0.255 area 0
        passive-interface g0/2.120`,
    },
  },
};
