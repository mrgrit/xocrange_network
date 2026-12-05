// CCNA 11: 단일 영역 OSPFv2
export default {
  id: 'ccna-11-ospf-single-area',
  title: 'CCNA 11 — 단일 영역 OSPF와 DR/BDR 제어',
  track: 'CCNA',
  level: 2,
  minutes: 50,
  topics: ['OSPFv2', 'router-id', '와일드카드 마스크', 'passive-interface', 'DR/BDR', 'ip ospf priority', 'reference-bandwidth', 'default-information originate'],
  task: `[상황] 캠퍼스 백본 스위치(SW-BB)에 라우터 세 대가 함께 물려 있다. 세 라우터를 OSPF 영역 0 으로 묶고, 백본 구간의 DR/BDR 을 계획한 대로 정한다. 인터넷 쪽 기본 경로는 EDGE 라우터가 OSPF 로 퍼뜨린다. 인터페이스 주소는 모두 설정되어 있고, ISP 라우터는 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| NORTH | Gi0/0 | 10.50.0.1/28 | 백본(SW-BB) |
| NORTH | Gi0/1 | 192.168.40.1/26 | 북관 LAN |
| SOUTH | Gi0/0 | 10.50.0.2/28 | 백본(SW-BB) |
| SOUTH | Gi0/1 | 192.168.40.65/26 | 남관 LAN |
| EDGE | Gi0/0 | 10.50.0.3/28 | 백본(SW-BB) |
| EDGE | Gi0/1 | 100.70.1.2/30 | ISP 쪽 |
| ISP | Gi0/0 | 100.70.1.1/30 | |
| ISP | Lo0 | 203.0.113.99/32 | 외부 시험 주소 |
| PC-N | | 192.168.40.10/26, GW .1 | |
| PC-S | | 192.168.40.70/26, GW .65 | |

[과제]
1. OSPF 프로세스 번호는 20 으로 하고, router-id 를 NORTH 10.255.0.1, SOUTH 10.255.0.2, EDGE 10.255.0.3 으로 직접 지정한다.
2. network 명령은 각 인터페이스의 서브넷과 정확히 맞는 와일드카드 마스크로 쓴다(백본 /28, LAN /26). 모두 영역 0.
3. NORTH·SOUTH 의 LAN 인터페이스는 passive 로 두어 Hello 를 보내지 않게 한다.
4. 백본 구간 DR 은 NORTH, BDR 은 SOUTH 가 되게 한다. NORTH 우선순위 200, SOUTH 100, EDGE 는 0(DR/BDR 선출에서 빠짐). DR 선출은 선점하지 않으므로, 이웃이 이미 맺어진 뒤에 우선순위를 바꿨다면 clear ip ospf process 로 다시 선출시킨다.
5. 세 라우터 모두 참조 대역폭을 10000 Mbps 로 맞춘다(기가비트 링크 비용 10).
6. EDGE 에 ISP(100.70.1.1)로 가는 정적 기본 경로를 넣고, OSPF 로 기본 경로를 광고한다. ISP 구간은 OSPF 에 넣지 않는다.

[확인]
- show ip ospf neighbor 에서 NORTH 가 이웃 2개와 FULL 상태인지, EDGE 에서 본 NORTH 가 DR 인지.
- NORTH 의 라우팅 테이블에 남관 LAN 이 비용 20 으로, 기본 경로가 O*E2 로 들어왔는지.
- PC-N ↔ PC-S, PC-S → 203.0.113.99 ping.`,
  build(L) {
    L.dev('router', 'ISP', 500, 70);
    L.dev('router', 'EDGE', 500, 210);
    L.dev('switch', 'SW-BB', 500, 350);
    L.dev('router', 'NORTH', 260, 470);
    L.dev('router', 'SOUTH', 740, 470);
    L.dev('pc', 'PC-N', 260, 630);
    L.dev('pc', 'PC-S', 740, 630);
    L.link('ISP', 'Gi0/0', 'EDGE', 'Gi0/1');
    L.link('EDGE', 'Gi0/0', 'SW-BB', 'Gi0/1');
    L.link('NORTH', 'Gi0/0', 'SW-BB', 'Fa0/1');
    L.link('SOUTH', 'Gi0/0', 'SW-BB', 'Fa0/2');
    L.link('NORTH', 'Gi0/1', 'PC-N', 'Fa0');
    L.link('SOUTH', 'Gi0/1', 'PC-S', 'Fa0');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 100.70.1.1 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 203.0.113.99 255.255.255.255
      ip route 192.168.40.0 255.255.255.0 100.70.1.2
      ip route 10.50.0.0 255.255.255.240 100.70.1.2`);
    L.cfg('NORTH', `hostname NORTH
      interface GigabitEthernet0/0
      ip address 10.50.0.1 255.255.255.240
      no shutdown
      interface GigabitEthernet0/1
      ip address 192.168.40.1 255.255.255.192
      no shutdown`);
    L.cfg('SOUTH', `hostname SOUTH
      interface GigabitEthernet0/0
      ip address 10.50.0.2 255.255.255.240
      no shutdown
      interface GigabitEthernet0/1
      ip address 192.168.40.65 255.255.255.192
      no shutdown`);
    L.cfg('EDGE', `hostname EDGE
      interface GigabitEthernet0/0
      ip address 10.50.0.3 255.255.255.240
      no shutdown
      interface GigabitEthernet0/1
      ip address 100.70.1.2 255.255.255.252
      no shutdown`);
    L.host('PC-N', { ip: '192.168.40.10/26', gw: '192.168.40.1' });
    L.host('PC-S', { ip: '192.168.40.70/26', gw: '192.168.40.65' });
  },
  checks: [
    { id: 'rid', title: 'NORTH router-id 10.255.0.1', points: 1, type: 'show', device: 'NORTH', command: 'show ip protocols', match: 'Router ID 10\\.255\\.0\\.1' },
    { id: 'nbr-north', title: 'NORTH OSPF 이웃 2개', points: 2, type: 'ospfNeighbors', device: 'NORTH', count: 2 },
    { id: 'nbr-edge', title: 'EDGE OSPF 이웃 2개', points: 1, type: 'ospfNeighbors', device: 'EDGE', count: 2 },
    { id: 'dr', title: 'EDGE 에서 본 NORTH = DR(우선순위 200)', points: 2, type: 'show', device: 'EDGE', command: 'show ip ospf neighbor', match: '^10\\.255\\.0\\.1\\s+200\\s+FULL/DR' },
    { id: 'bdr', title: 'EDGE 에서 본 SOUTH = BDR(우선순위 100)', points: 2, type: 'show', device: 'EDGE', command: 'show ip ospf neighbor', match: '^10\\.255\\.0\\.2\\s+100\\s+FULL/BDR' },
    { id: 'edge-drother', title: 'EDGE 우선순위 0(DROTHER)', points: 1, type: 'show', device: 'NORTH', command: 'show ip ospf neighbor', match: '^10\\.255\\.0\\.3\\s+0\\s+FULL/DROTHER' },
    { id: 'passive', title: 'NORTH LAN 인터페이스 passive', points: 1, type: 'show', device: 'NORTH', command: 'show ip ospf interface', match: '^GigabitEthernet0/1 is up, line protocol is up\\n(?:  .*\\n)*?\\s+No Hellos \\(Passive interface\\)' },
    { id: 'cost', title: 'NORTH: 남관 LAN 비용 20(참조 대역폭 10000)', points: 2, type: 'show', device: 'NORTH', command: 'show ip route ospf', match: 'O\\s+192\\.168\\.40\\.64/26 \\[110/20\\] via 10\\.50\\.0\\.2' },
    { id: 'default', title: 'SOUTH 기본 경로 O*E2', points: 2, type: 'route', device: 'SOUTH', prefix: '0.0.0.0/0', code: 'O*E2' },
    { id: 'refbw-edge', title: 'EDGE 참조 대역폭 10000', points: 1, type: 'show', device: 'EDGE', command: 'show ip ospf', match: 'Reference bandwidth unit is 10000 mbps' },
    { id: 'ping-n-s', title: 'PC-N → PC-S', points: 2, type: 'ping', from: 'PC-N', to: '192.168.40.70' },
    { id: 'ping-s-inet', title: 'PC-S → 203.0.113.99', points: 2, type: 'ping', from: 'PC-S', to: '203.0.113.99' },
  ],
  solution: {
    config: {
      NORTH: `interface GigabitEthernet0/0
        ip ospf priority 200
        router ospf 20
        router-id 10.255.0.1
        auto-cost reference-bandwidth 10000
        network 10.50.0.0 0.0.0.15 area 0
        network 192.168.40.0 0.0.0.63 area 0
        passive-interface GigabitEthernet0/1`,
      SOUTH: `interface GigabitEthernet0/0
        ip ospf priority 100
        router ospf 20
        router-id 10.255.0.2
        auto-cost reference-bandwidth 10000
        network 10.50.0.0 0.0.0.15 area 0
        network 192.168.40.64 0.0.0.63 area 0
        passive-interface GigabitEthernet0/1`,
      EDGE: `interface GigabitEthernet0/0
        ip ospf priority 0
        ip route 0.0.0.0 0.0.0.0 100.70.1.1
        router ospf 20
        router-id 10.255.0.3
        auto-cost reference-bandwidth 10000
        network 10.50.0.0 0.0.0.15 area 0
        default-information originate`,
    },
  },
};
