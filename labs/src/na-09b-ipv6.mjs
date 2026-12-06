// NA 9-2: IPv6 듀얼 스택, SLAAC, IPv6 정적·기본 경로
export default {
  id: 'na-09b-ipv6',
  title: 'NA 9-2 — IPv6 듀얼 스택과 정적 경로',
  track: 'NA 기초·스위칭',
  level: 2,
  minutes: 40,
  topics: ['IPv6 주소', 'EUI-64', '링크 로컬', 'SLAAC', 'ipv6 unicast-routing', 'IPv6 정적 경로', 'IPv6 기본 경로', '듀얼 스택'],
  task: `[상황] 누리마켓 본사(WEST)와 부산 물류센터(EAST)는 IPv4로 이미 통신하고 있다. 여기에 IPv6를 함께 올려 듀얼 스택으로 만든다. 본사는 2001:db8:20::/48, 부산은 2001:db8:30::/48, 사이트 간 연결 구간은 2001:db8:ff::/48에서 /64를 떼어 쓰고, 서브넷 ID는 VLAN 번호를 따른다(영업 10, 서버 100). IPv4 설정은 건드리지 않는다.

[IPv6 주소]
| 장비 | 인터페이스 | IPv6 주소 | 링크 로컬 |
|---|---|---|---|
| WEST | Gi0/0 (본사 영업 LAN) | 2001:db8:20:10::1/64 | fe80::1 |
| WEST | Gi0/1 (연결 구간) | 2001:db8:ff::1/64 | 자동 |
| WEST | Lo0 (본사 서버 대역) | 2001:db8:20:100::1/64 | 자동 |
| EAST | Gi0/1 (연결 구간) | 2001:db8:ff::2/64 | 자동 |
| EAST | Gi0/0 (부산 영업 LAN) | 2001:db8:30:10::/64 EUI-64 | fe80::1 |
| PC-W1 | | SLAAC | |
| PC-W2 | | 2001:db8:20:10::50/64, 게이트웨이 fe80::1 | |
| PC-E1 | | SLAAC | |
| PC-E2 | | 2001:db8:30:10::99/64, 게이트웨이 fe80::1 | |

[IPv4 (이미 설정됨)] 본사 LAN 10.20.10.0/24, 부산 LAN 10.30.10.0/24, 연결 구간 10.255.0.0/30

[과제]
1. 두 라우터에서 IPv6 라우팅을 켠다.
2. 표대로 IPv6 주소를 넣는다. EAST Gi0/0은 EUI-64로 인터페이스 ID를 만들고, 두 LAN 인터페이스의 링크 로컬은 fe80::1로 직접 지정한다.
3. WEST에 부산 LAN(2001:db8:30:10::/64)으로 가는 IPv6 정적 경로를 넣는다(다음 홉 2001:db8:ff::2).
4. EAST에는 WEST(2001:db8:ff::1)로 가는 IPv6 기본 경로(::/0)를 넣는다.
5. PC-W1·PC-E1은 IPv6를 자동 구성(SLAAC)으로, PC-W2·PC-E2는 표의 고정 주소로 설정한다.

[확인]
- show ipv6 interface brief로 EUI-64 주소(중간에 FF:FE)가 만들어졌는지 본다.
- PC-W1·PC-E1에서 ipv6config로 프리픽스를 받았는지 본다.
- PC-W2 ↔ PC-E2, PC-E1 → PC-W2, PC-E2 → 2001:db8:20:100::1 ping이 되는지, IPv4 통신도 여전히 되는지 확인한다.`,
  build(L) {
    L.dev('router', 'WEST', 280, 220);
    L.dev('router', 'EAST', 720, 220);
    L.dev('switch', 'SW-W', 280, 400);
    L.dev('switch', 'SW-E', 720, 400);
    L.dev('pc', 'PC-W1', 180, 580);
    L.dev('pc', 'PC-W2', 380, 580);
    L.dev('pc', 'PC-E1', 620, 580);
    L.dev('pc', 'PC-E2', 820, 580);
    L.link('WEST', 'Gi0/1', 'EAST', 'Gi0/1');
    L.link('WEST', 'Gi0/0', 'SW-W', 'Gi0/1');
    L.link('EAST', 'Gi0/0', 'SW-E', 'Gi0/1');
    L.link('PC-W1', 'Fa0', 'SW-W', 'Fa0/1');
    L.link('PC-W2', 'Fa0', 'SW-W', 'Fa0/2');
    L.link('PC-E1', 'Fa0', 'SW-E', 'Fa0/1');
    L.link('PC-E2', 'Fa0', 'SW-E', 'Fa0/2');
    L.cfg('WEST', `hostname WEST
      interface GigabitEthernet0/0
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      ip route 10.30.10.0 255.255.255.0 10.255.0.2`);
    L.cfg('EAST', `hostname EAST
      interface GigabitEthernet0/0
      ip address 10.30.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.255.0.1`);
    L.host('PC-W1', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-W2', { ip: '10.20.10.50/24', gw: '10.20.10.1' });
    L.host('PC-E1', { ip: '10.30.10.10/24', gw: '10.30.10.1' });
    L.host('PC-E2', { ip: '10.30.10.99/24', gw: '10.30.10.1' });
  },
  checks: [
    { id: 'routing', title: 'WEST ipv6 unicast-routing', points: 1, type: 'config', device: 'WEST', match: '^ipv6 unicast-routing$' },
    { id: 'west-lan', title: 'WEST Gi0/0 링크 로컬 fe80::1과 전역 주소', points: 1, type: 'show', device: 'WEST', command: 'show ipv6 interface brief', match: 'GigabitEthernet0/0\\s+\\[up/up\\]\\n\\s+FE80::1\\n\\s+2001:DB8:20:10::1\\n' },
    { id: 'east-eui', title: 'EAST Gi0/0 EUI-64 주소', points: 2, type: 'show', device: 'EAST', command: 'show ipv6 interface brief', match: 'GigabitEthernet0/0\\s+\\[up/up\\]\\n\\s+FE80::1\\n\\s+2001:DB8:30:10:[0-9A-F]{1,4}:[0-9A-F]{0,2}FF:FE[0-9A-F]{2}:[0-9A-F]{1,4}\\n' },
    { id: 'west-static', title: 'WEST → 부산 LAN 정적 경로', points: 2, type: 'show', device: 'WEST', command: 'show ipv6 route static', match: 'S   2001:DB8:30:10::/64 \\[1/0\\]\\n\\s+via 2001:DB8:FF::2' },
    { id: 'east-default', title: 'EAST IPv6 기본 경로', points: 2, type: 'show', device: 'EAST', command: 'show ipv6 route static', match: 'S   ::/0 \\[1/0\\]\\n\\s+via 2001:DB8:FF::1' },
    { id: 'slaac-w1', title: 'PC-W1 SLAAC 주소', points: 1, type: 'show', device: 'PC-W1', command: 'ipv6config', match: 'IPv6 Address[. ]*: 2001:DB8:20:10:' },
    { id: 'slaac-e1', title: 'PC-E1 SLAAC 주소', points: 1, type: 'show', device: 'PC-E1', command: 'ipv6config', match: 'IPv6 Address[. ]*: 2001:DB8:30:10:' },
    { id: 'ping-w2-e2', title: 'PC-W2 → PC-E2 (IPv6)', points: 2, type: 'ping', from: 'PC-W2', to: '2001:db8:30:10::99' },
    { id: 'ping-e1-w2', title: 'PC-E1 → PC-W2 (IPv6)', points: 2, type: 'ping', from: 'PC-E1', to: '2001:db8:20:10::50' },
    { id: 'ping-e2-lo', title: 'PC-E2 → 2001:db8:20:100::1 (기본 경로)', points: 2, type: 'ping', from: 'PC-E2', to: '2001:db8:20:100::1' },
    { id: 'ping-w1-lo', title: 'PC-W1 → 2001:db8:20:100::1', points: 1, type: 'ping', from: 'PC-W1', to: '2001:db8:20:100::1' },
    { id: 'ping-v4', title: 'IPv4 유지: PC-W1 → PC-E2', points: 1, type: 'ping', from: 'PC-W1', to: '10.30.10.99' },
  ],
  solution: {
    config: {
      WEST: `ipv6 unicast-routing
        interface GigabitEthernet0/0
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:20:10::1/64
        interface GigabitEthernet0/1
        ipv6 address 2001:db8:ff::1/64
        interface Loopback0
        ipv6 address 2001:db8:20:100::1/64
        ipv6 route 2001:db8:30:10::/64 2001:db8:ff::2`,
      EAST: `ipv6 unicast-routing
        interface GigabitEthernet0/0
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:30:10::/64 eui-64
        interface GigabitEthernet0/1
        ipv6 address 2001:db8:ff::2/64
        ipv6 route ::/0 2001:db8:ff::1`,
    },
    hosts: {
      'PC-W1': { ipv6: 'auto' },
      'PC-E1': { ipv6: 'auto' },
      'PC-W2': { ipv6: '2001:db8:20:10::50/64', gw6: 'fe80::1' },
      'PC-E2': { ipv6: '2001:db8:30:10::99/64', gw6: 'fe80::1' },
    },
  },
};
