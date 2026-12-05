// CCNP 13: 이중 스택, OSPFv3 두 영역, SLAAC
export default {
  id: 'ccnp-13-ipv6-ospfv3',
  title: 'CCNP 13 — 이중 스택과 OSPFv3 다중 영역, SLAAC',
  track: 'CCNP',
  level: 2,
  minutes: 45,
  topics: ['IPv6 이중 스택', 'ipv6 unicast-routing', 'OSPFv3', 'ABR', 'OI 경로', 'SLAAC', '링크 로컬 주소'],
  task: `[상황] 연구 재단 "이음연구원"은 IPv4(OSPFv2)로 이미 운영 중인 망에 IPv6 를 더한다. IPv4 주소와 OSPFv2 는 설정되어 있다.
IPv6 라우팅은 OSPFv3 프로세스 1 로 하고, 연구동 LAN 은 영역 1, 나머지는 영역 0 이다. 연구동 PC 는 SLAAC 로 주소를 받고, 서버는 고정 주소를 이미 가지고 있다.

[IPv6 주소]
| 장비 | 인터페이스 | IPv6 주소 | 링크 로컬 | OSPFv3 영역 |
|---|---|---|---|---|
| R1 | Gi0/0 (연구동 LAN) | 2001:db8:31:a::1/64 | fe80::1 | 1 (passive) |
| R1 | Gi0/1 (R2) | 2001:db8:31:12::1/64 | 자동 | 1 |
| R2 | Gi0/0 (R1) | 2001:db8:31:12::2/64 | 자동 | 1 |
| R2 | Gi0/1 (R3) | 2001:db8:31:23::2/64 | 자동 | 0 |
| R2 | Lo0 | 2001:db8:31:ff::2/128 | | 0 |
| R3 | Gi0/0 (R2) | 2001:db8:31:23::3/64 | 자동 | 0 |
| R3 | Gi0/1 (서버 LAN) | 2001:db8:31:c::1/64 | fe80::3 | 0 (passive) |
| SRV | 서버 | 2001:db8:31:c::100/64, GW fe80::3 (설정됨) | | |
| PC-A1, PC-A2 | 연구동 PC | SLAAC (설정됨) | | |

라우터 ID: R1 1.1.1.1, R2 2.2.2.2, R3 3.3.3.3

[과제]
1. 세 라우터에서 ipv6 unicast-routing 을 켠다.
2. 표대로 IPv6 주소와 링크 로컬 주소를 넣는다(IPv4 주소는 그대로 둔다).
3. ipv6 router ospf 1 에 라우터 ID 를 넣고, 인터페이스에서 ipv6 ospf 1 area 명령으로 영역에 넣는다. LAN 인터페이스는 passive 로 둔다.
4. 연구동 PC 가 R1 의 RA 로 2001:db8:31:a::/64 주소와 게이트웨이(fe80::1)를 받는지 확인한다.
5. 연구동 PC 에서 서버(2001:db8:31:c::100)로 IPv6 ping 이 되고, IPv4 통신도 그대로 되는지 확인한다.

[확인]
- show ipv6 interface brief, show ipv6 ospf neighbor, show ipv6 route ospf, show ipv6 protocols
- PC 에서 ipv6config, ping 2001:db8:31:c::100`,
  build(L) {
    L.dev('router', 'R1', 250, 250);
    L.dev('router', 'R2', 450, 120);
    L.dev('router', 'R3', 650, 250);
    L.dev('switch', 'SW-A', 250, 430);
    L.dev('pc', 'PC-A1', 150, 600);
    L.dev('pc', 'PC-A2', 350, 600);
    L.dev('server', 'SRV', 650, 450);
    L.link('R1', 'Gi0/0', 'SW-A', 'Gi0/1');
    L.link('PC-A1', 'Fa0', 'SW-A', 'Fa0/1');
    L.link('PC-A2', 'Fa0', 'SW-A', 'Fa0/2');
    L.link('R1', 'Gi0/1', 'R2', 'Gi0/0');
    L.link('R2', 'Gi0/1', 'R3', 'Gi0/0');
    L.link('R3', 'Gi0/1', 'SRV', 'Fa0');
    L.cfg('R1', `hostname R1
      interface g0/0
      ip address 192.168.31.1 255.255.255.0
      no shutdown
      interface g0/1
      ip address 10.31.12.1 255.255.255.252
      no shutdown
      router ospf 1
      router-id 1.1.1.1
      network 192.168.31.0 0.0.0.255 area 1
      network 10.31.12.0 0.0.0.3 area 1
      passive-interface g0/0`);
    L.cfg('R2', `hostname R2
      interface g0/0
      ip address 10.31.12.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.31.23.2 255.255.255.252
      no shutdown
      interface lo0
      ip address 10.31.255.2 255.255.255.255
      router ospf 1
      router-id 2.2.2.2
      network 10.31.12.0 0.0.0.3 area 1
      network 10.31.23.0 0.0.0.3 area 0
      network 10.31.255.2 0.0.0.0 area 0`);
    L.cfg('R3', `hostname R3
      interface g0/0
      ip address 10.31.23.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 192.168.33.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 3.3.3.3
      network 10.31.23.0 0.0.0.3 area 0
      network 192.168.33.0 0.0.0.255 area 0
      passive-interface g0/1`);
    L.host('PC-A1', { ip: '192.168.31.11/24', gw: '192.168.31.1', ipv6: 'auto' });
    L.host('PC-A2', { ip: '192.168.31.12/24', gw: '192.168.31.1', ipv6: 'auto' });
    L.host('SRV', { ip: '192.168.33.100/24', gw: '192.168.33.1', ipv6: '2001:db8:31:c::100/64', gw6: 'fe80::3' });
  },
  checks: [
    { id: 'if-r1', title: 'R1 Gi0/0 IPv6 주소와 링크 로컬', points: 1, type: 'show', device: 'R1', command: 'show ipv6 interface brief', match: String.raw`GigabitEthernet0/0\s+\[up/up\]\n\s+FE80::1\n\s+2001:DB8:31:A::1` },
    { id: 'nbr-r2a', title: 'R2 OSPFv3 이웃 R1(FULL)', points: 2, type: 'show', device: 'R2', command: 'show ipv6 ospf neighbor', match: String.raw`1\.1\.1\.1\s+\d+\s+FULL` },
    { id: 'nbr-r2b', title: 'R2 OSPFv3 이웃 R3(FULL)', points: 2, type: 'show', device: 'R2', command: 'show ipv6 ospf neighbor', match: String.raw`3\.3\.3\.3\s+\d+\s+FULL` },
    { id: 'abr', title: 'R2 가 ABR', points: 1, type: 'show', device: 'R2', command: 'show ipv6 protocols', match: String.raw`"ospf 1"\n\s+Router ID 2\.2\.2\.2\n\s+Area border router` },
    { id: 'oi-r1', title: 'R1 에 서버 LAN OI 경로', points: 3, type: 'show', device: 'R1', command: 'show ipv6 route', match: String.raw`OI\s+2001:DB8:31:C::/64 \[110/\d+\]` },
    { id: 'oi-r3', title: 'R3 에 연구동 LAN OI 경로', points: 2, type: 'show', device: 'R3', command: 'show ipv6 route', match: String.raw`OI\s+2001:DB8:31:A::/64 \[110/\d+\]` },
    { id: 'o-r3', title: 'R3 에 R2 루프백(영역 0, O)', points: 1, type: 'show', device: 'R3', command: 'show ipv6 route', match: String.raw`O\s+2001:DB8:31:FF::2/128 \[110/\d+\]` },
    { id: 'passive', title: 'R3 서버 LAN 은 passive(이웃 없음)', points: 1, type: 'show', device: 'R3', command: 'show ipv6 ospf interface brief', match: String.raw`Gi0/1\s+1\s+0\s+\d+\s+1\s+\S+\s+0/0` },
    { id: 'slaac', title: 'PC-A1 SLAAC 주소', points: 2, type: 'show', device: 'PC-A1', command: 'ipv6config', match: String.raw`IPv6 Address\.+: 2001:DB8:31:A:` },
    { id: 'slaac-gw', title: 'PC-A2 기본 게이트웨이 fe80::1', points: 1, type: 'show', device: 'PC-A2', command: 'ipv6config', match: String.raw`Default Gateway\.+: FE80::1\b` },
    { id: 'ping6-a1', title: 'PC-A1 → SRV (IPv6)', points: 3, type: 'ping', from: 'PC-A1', to: '2001:db8:31:c::100' },
    { id: 'ping6-a2', title: 'PC-A2 → SRV (IPv6)', points: 2, type: 'ping', from: 'PC-A2', to: '2001:db8:31:c::100' },
    { id: 'ping6-lo', title: 'SRV → R2 루프백 (IPv6)', points: 1, type: 'ping', from: 'SRV', to: '2001:db8:31:ff::2' },
    { id: 'ping4', title: 'PC-A1 → SRV (IPv4 유지)', points: 1, type: 'ping', from: 'PC-A1', to: '192.168.33.100' },
  ],
  solution: {
    config: {
      R1: `ipv6 unicast-routing
        interface g0/0
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:31:a::1/64
        ipv6 ospf 1 area 1
        interface g0/1
        ipv6 address 2001:db8:31:12::1/64
        ipv6 ospf 1 area 1
        ipv6 router ospf 1
        router-id 1.1.1.1
        passive-interface g0/0`,
      R2: `ipv6 unicast-routing
        interface g0/0
        ipv6 address 2001:db8:31:12::2/64
        ipv6 ospf 1 area 1
        interface g0/1
        ipv6 address 2001:db8:31:23::2/64
        ipv6 ospf 1 area 0
        interface lo0
        ipv6 address 2001:db8:31:ff::2/128
        ipv6 ospf 1 area 0
        ipv6 router ospf 1
        router-id 2.2.2.2`,
      R3: `ipv6 unicast-routing
        interface g0/0
        ipv6 address 2001:db8:31:23::3/64
        ipv6 ospf 1 area 0
        interface g0/1
        ipv6 address fe80::3 link-local
        ipv6 address 2001:db8:31:c::1/64
        ipv6 ospf 1 area 0
        ipv6 router ospf 1
        router-id 3.3.3.3
        passive-interface g0/1`,
    },
  },
};
