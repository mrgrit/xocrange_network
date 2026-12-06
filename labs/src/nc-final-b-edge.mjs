// NC 종합 B: 누리마켓 경계와 서비스(5~12장) — 두 ISP BGP(local-preference, prepend, 집약, 중계 차단),
// IP SLA 추적 기본 경로(장애 전환은 failover 검사), 협력사 VRF, MST·HSRP 정렬, IPv6 출구, 세 사이트 내선 통화, 저장.
// 시작 상태: 장비 주소, OSPF 영역 0, OSPFv3, CUCME 등록(전화기·내선·DHCP)까지 들어 있다.
// 고정 장비: ISP1, ISP2, IX, INET, PT-A, PT-B, WAN-R. 협력사 VRF는 정적 경로만 쓴다(EIGRP VRF·SLA vrf는 nc-09b에서 다룸).
const P4 = ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2', 'GigabitEthernet0/3'];
const LEARNER = ['HQ-R1', 'HQ-R2', 'HQ-D1', 'HQ-D2', 'HQ-A1', 'HQ-V1', 'BS-R1', 'DJ-R1'];
const MST = `spanning-tree mode mst
  spanning-tree mst configuration
  name NURI
  revision 1
  instance 1 vlan 10
  instance 2 vlan 30
  exit`;
const cme = (name, s, lo, wan, wanNet, base) => `hostname ${name}
  interface Loopback0
  ip address ${lo} 255.255.255.255
  interface GigabitEthernet0/0
  ip address 10.${s}.50.1 255.255.255.0
  no shutdown
  interface GigabitEthernet0/1
  ip address ${wan} 255.255.255.252
  no shutdown
  ip dhcp excluded-address 10.${s}.50.1 10.${s}.50.9
  ip dhcp pool VOICE
  network 10.${s}.50.0 255.255.255.0
  default-router 10.${s}.50.1
  option 150 ip 10.${s}.50.1
  telephony-service
  max-ephones 5
  max-dn 5
  ip source-address 10.${s}.50.1 port 2000
  auto assign 1 to 5
  create cnf-files
  ephone-dn 1
  number ${base}001
  ephone-dn 2
  number ${base}002
  router ospf 1
  router-id ${lo}
  passive-interface GigabitEthernet0/0
  network ${lo} 0.0.0.0 area 0
  network ${wanNet} 0.0.0.3 area 0
  network 10.${s}.50.0 0.0.0.255 area 0`;
const dps = (a, b) => [a, b].map(([tag, pat, ip]) => `dial-peer voice ${tag} voip
  destination-pattern ${pat}
  session target ipv4:${ip}
  codec g711ulaw`).join('\n') + '\ndo write memory';
const dist = (n, rootPrimary, rootSecondary, prio10, prio30) => `${MST}
  spanning-tree mst ${rootPrimary} root primary
  spanning-tree mst ${rootSecondary} root secondary
  interface vlan 10
  standby 10 ip 10.20.10.1
  ${prio10 ? `standby 10 priority ${prio10}` : ''}
  standby 10 preempt
  interface vlan 30
  standby 30 ip 10.20.30.1
  ${prio30 ? `standby 30 priority ${prio30}` : ''}
  standby 30 preempt
  do write memory`;

export default {
  id: 'nc-final-b-edge',
  title: 'NC 종합 B — 누리마켓 경계와 서비스',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 120,
  topics: ['eBGP·iBGP', 'local-preference', 'AS-path prepend', 'aggregate-address', '중계 차단', 'IP SLA', 'track', 'VRF-lite', 'MST', 'HSRP', 'OSPFv3 기본 경로', 'VoIP dial-peer', '설정 저장'],
  task: `[상황] 누리마켓 n3 축소판이다. 장비 주소, OSPF 영역 0(IPv4), OSPFv3 영역 0(IPv6), 각 사이트 CUCME의 전화기 등록과 내선 번호는 이미 들어 있다. 요구사항대로 경계(BGP·SLA), 협력사 VRF, 분배 계층 이중화, IPv6 출구, 사이트 간 통화를 덧붙인다. 구성할 장비는 HQ-R1, HQ-R2, HQ-D1, HQ-D2, HQ-A1, HQ-V1, BS-R1, DJ-R1이고, ISP1·ISP2·IX·INET·PT-A·PT-B·WAN-R은 고정 장비라 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| HQ-R1 | Lo0 / Gi0/0 (ISP1) / Gi0/1 (HQ-D1) | 10.0.20.1/32, 203.0.113.2/30 + 2001:db8:e1::2/64, 10.255.0.1/30 |
| HQ-R2 | Lo0 / Gi0/0 (ISP2) / Gi0/1 (HQ-D2) | 10.0.20.4/32, 198.51.100.10/30 + 2001:db8:e2::2/64, 10.255.0.5/30 |
| HQ-R2 | Gi0/2 (PT-A) / Gi0/3 (PT-B) | 주소 없음(과제에서 정함) |
| HQ-D1 | Fa0/2 (공개 서버 PUB) | 192.0.2.1/28 (PUB 192.0.2.10) |
| HQ-D2 | Lo1 (데이터센터 공인 대역 자리) | 192.0.2.17/28 |
| HQ-D1 / HQ-D2 | Vlan10 / Vlan30 (실제 주소) | 10.20.10.2·.3, 10.20.30.2·.3 (게이트웨이 가상 주소 .1) |
| HQ-D1 | Vlan10 IPv6 | 2001:db8:20:10::2/64 |
| ISP1 (AS 64501) / ISP2 (AS 64502) | HQ 쪽 | 203.0.113.1, 198.51.100.9 (IPv6 2001:db8:e1::1, 2001:db8:e2::1) |
| INET | 인터넷 시험 호스트(두 ISP가 203.0.113.128/25를 광고) | 203.0.113.200, 2001:db8:e5::100 |
| PT-A / PT-B | Gi0/0 (HQ-R2) / Lo1 | 10.255.10.2/30, 172.16.10.1/24 (두 협력사 같음) |
| HQ-V1 / BS-R1 / DJ-R1 | Lo0 (신호 주소) | 10.0.20.10, 10.0.30.1, 10.0.60.1 (내선 1xxx, 2xxx, 3xxx) |
| PC10 / PC30 | HQ-A1 Fa0/1 (VLAN 10), Fa0/3 (VLAN 30) | 10.20.10.10, 10.20.30.10 /24, GW .1 |

[요구사항]
1. BGP: 누리마켓 AS 64500. HQ-R1은 ISP1, HQ-R2는 ISP2와 eBGP를 맺고, 두 라우터는 Lo0으로 iBGP를 맺는다(update-source, next-hop-self). 라우터 ID는 Lo0 주소.
2. 공인 대역 192.0.2.0/28과 192.0.2.16/28을 BGP에 넣되, 두 ISP에는 192.0.2.0/27 한 줄로만 알린다. 각 ISP 방향 out에는 192.0.2.0/27만 허용하는 prefix-list를 걸어 두 ISP 사이 중계를 막는다.
3. 나가는 길: ISP1에서 받은 경로에 local-preference 200을 붙여 회사 전체가 ISP1으로 나가게 한다. 들어오는 길: ISP2에 알리는 경로에는 64500을 두 번 더 붙여 ISP2 쪽 입구를 덜 선호하게 한다.
4. SLA: HQ-R1에 IP SLA 1(Gi0/0 출발, INET 203.0.113.200 icmp-echo, 지금 시작·계속), 탐침 대상 호스트 경로를 ISP1 쪽으로 고정, track 1. HQ-R1의 정적 기본 경로(ISP1)는 track 1에 묶는다. HQ-R2는 ISP2 쪽 정적 기본 경로를 둔다. 사내 OSPF에는 HQ-R1이 metric 10, HQ-R2가 metric 50으로 기본 경로를 광고한다.
5. 협력사: HQ-R2에 VRF PT-A(rd 64500:11)·PT-B(rd 64500:12). Gi0/2는 PT-A, Gi0/3은 PT-B, 둘 다 10.255.10.1/30. 각 VRF에 172.16.10.0/24 정적 경로. 협력사 경로는 전역 표에 없어야 하고 협력사에서 사내로 들어오지 못해야 한다.
6. 이중화: HQ-D1·HQ-D2·HQ-A1은 MST 리전 NURI, 리비전 1, 인스턴스 1 = VLAN 10, 인스턴스 2 = VLAN 30. 인스턴스 0·1의 루트는 HQ-D1, 2는 HQ-D2. HSRP 그룹 번호는 VLAN 번호, 가상 주소 .1, VLAN 10 Active는 HQ-D1, VLAN 30 Active는 HQ-D2(둘 다 preempt).
7. IPv6: HQ-R1·HQ-R2에 각 ISP 쪽 IPv6 정적 기본 경로를 회선이 끊기면 빠지는 형태로 두고, OSPFv3로 HQ-R1 metric 10, HQ-R2 metric 50으로 광고한다.
8. 음성: 세 CUCME에 다른 두 사이트로 가는 VoIP dial-peer를 만든다(신호 주소는 상대 Lo0, 코덱 g711ulaw).
9. 구성한 8대의 설정을 모두 저장한다.

[확인]
- show ip bgp summary, show ip bgp (HQ-R1, HQ-R2, ISP1, ISP2)
- show track 1, HQ-D1 show ip route ospf / show ipv6 route ospf
- show vrf, ping vrf PT-A 172.16.10.1, ping vrf PT-B 172.16.10.1
- show spanning-tree mst 1·2, show standby brief
- PUB → INET ping, PC10 → 2001:db8:e5::100 ping, 사이트 간 통화`,
  build(L) {
    L.dev('router', 'IX', 450, 30);
    L.dev('server', 'INET', 700, 30);
    L.dev('router', 'ISP1', 250, 120);
    L.dev('router', 'ISP2', 650, 120);
    L.dev('router', 'HQ-R1', 250, 230);
    L.dev('router', 'HQ-R2', 650, 230, { ports: P4 });
    L.dev('router', 'PT-A', 850, 160);
    L.dev('router', 'PT-B', 850, 300);
    L.dev('l3switch', 'HQ-D1', 250, 360);
    L.dev('l3switch', 'HQ-D2', 650, 360);
    L.dev('server', 'PUB', 60, 360);
    L.dev('switch', 'HQ-A1', 450, 480);
    L.dev('pc', 'PC10', 360, 620);
    L.dev('pc', 'PC30', 540, 620);
    L.dev('router', 'WAN-R', 100, 500);
    L.dev('router', 'BS-R1', 40, 620);
    L.dev('router', 'DJ-R1', 200, 620);
    L.dev('router', 'HQ-V1', 820, 480);
    L.dev('phone', 'Phone-H1', 820, 620);
    L.dev('phone', 'Phone-B1', 40, 740);
    L.dev('phone', 'Phone-D1', 200, 740);
    L.link('IX', 'Gi0/0', 'ISP1', 'Gi0/1');
    L.link('IX', 'Gi0/1', 'ISP2', 'Gi0/1');
    L.link('IX', 'Gi0/2', 'INET', 'Fa0');
    L.link('ISP1', 'Gi0/0', 'HQ-R1', 'Gi0/0');
    L.link('ISP2', 'Gi0/0', 'HQ-R2', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/1', 'HQ-D1', 'Fa0/24');
    L.link('HQ-R2', 'Gi0/1', 'HQ-D2', 'Fa0/24');
    L.link('HQ-R2', 'Gi0/2', 'PT-A', 'Gi0/0');
    L.link('HQ-R2', 'Gi0/3', 'PT-B', 'Gi0/0');
    L.link('HQ-D1', 'Gi0/1', 'HQ-D2', 'Gi0/1');
    L.link('HQ-D1', 'Fa0/2', 'PUB', 'Fa0');
    L.link('HQ-A1', 'Fa0/23', 'HQ-D1', 'Fa0/1');
    L.link('HQ-A1', 'Fa0/24', 'HQ-D2', 'Fa0/1');
    L.link('PC10', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('PC30', 'Fa0', 'HQ-A1', 'Fa0/3');
    L.link('HQ-D1', 'Fa0/23', 'WAN-R', 'Gi0/0');
    L.link('WAN-R', 'Gi0/1', 'BS-R1', 'Gi0/1');
    L.link('WAN-R', 'Gi0/2', 'DJ-R1', 'Gi0/1');
    L.link('HQ-D2', 'Fa0/23', 'HQ-V1', 'Gi0/1');
    L.link('HQ-V1', 'Gi0/0', 'Phone-H1', 'Switch');
    L.link('BS-R1', 'Gi0/0', 'Phone-B1', 'Switch');
    L.link('DJ-R1', 'Gi0/0', 'Phone-D1', 'Switch');
    L.cfg('IX', `hostname IX
      ipv6 unicast-routing
      interface g0/0
      ip address 203.0.113.6 255.255.255.252
      ipv6 address 2001:db8:e3::2/64
      no shutdown
      interface g0/1
      ip address 198.51.100.6 255.255.255.252
      ipv6 address 2001:db8:e4::2/64
      no shutdown
      interface g0/2
      ip address 203.0.113.129 255.255.255.128
      ipv6 address 2001:db8:e5::1/64
      no shutdown
      ip route 192.0.2.0 255.255.255.224 203.0.113.5
      ip route 192.0.2.0 255.255.255.224 198.51.100.5 10
      ip route 203.0.113.0 255.255.255.252 203.0.113.5
      ip route 198.51.100.8 255.255.255.252 198.51.100.5
      ipv6 route 2001:db8:20::/48 2001:db8:e3::1
      ipv6 route 2001:db8:20::/48 2001:db8:e4::1 10`);
    L.cfg('ISP1', `hostname ISP1
      ipv6 unicast-routing
      interface g0/0
      ip address 203.0.113.1 255.255.255.252
      ipv6 address 2001:db8:e1::1/64
      no shutdown
      interface g0/1
      ip address 203.0.113.5 255.255.255.252
      ipv6 address 2001:db8:e3::1/64
      no shutdown
      ip route 203.0.113.128 255.255.255.128 203.0.113.6
      ipv6 route 2001:db8:e5::/64 2001:db8:e3::2
      ipv6 route 2001:db8:20::/48 2001:db8:e1::2
      router bgp 64501
      bgp router-id 203.0.113.5
      neighbor 203.0.113.2 remote-as 64500
      network 203.0.113.128 mask 255.255.255.128`);
    L.cfg('ISP2', `hostname ISP2
      ipv6 unicast-routing
      interface g0/0
      ip address 198.51.100.9 255.255.255.252
      ipv6 address 2001:db8:e2::1/64
      no shutdown
      interface g0/1
      ip address 198.51.100.5 255.255.255.252
      ipv6 address 2001:db8:e4::1/64
      no shutdown
      interface lo1
      ip address 198.51.100.129 255.255.255.128
      ip route 203.0.113.128 255.255.255.128 198.51.100.6
      ipv6 route 2001:db8:e5::/64 2001:db8:e4::2
      ipv6 route 2001:db8:20::/48 2001:db8:e2::2
      router bgp 64502
      bgp router-id 198.51.100.129
      neighbor 198.51.100.10 remote-as 64500
      network 203.0.113.128 mask 255.255.255.128
      network 198.51.100.128 mask 255.255.255.128`);
    for (const p of ['PT-A', 'PT-B']) {
      L.cfg(p, `hostname ${p}
        interface g0/0
        ip address 10.255.10.2 255.255.255.252
        no shutdown
        interface lo1
        ip address 172.16.10.1 255.255.255.0
        ip route 0.0.0.0 0.0.0.0 10.255.10.1`);
    }
    L.cfg('HQ-R1', `hostname HQ-R1
      ipv6 unicast-routing
      interface lo0
      ip address 10.0.20.1 255.255.255.255
      interface g0/0
      ip address 203.0.113.2 255.255.255.252
      ipv6 address 2001:db8:e1::2/64
      no shutdown
      interface g0/1
      ip address 10.255.0.1 255.255.255.252
      ipv6 address 2001:db8:ff:1::1/64
      ipv6 ospf 1 area 0
      no shutdown
      router ospf 1
      router-id 10.0.20.1
      network 10.0.20.1 0.0.0.0 area 0
      network 10.255.0.0 0.0.0.3 area 0
      ipv6 router ospf 1
      router-id 10.0.20.1`);
    L.cfg('HQ-R2', `hostname HQ-R2
      ipv6 unicast-routing
      interface lo0
      ip address 10.0.20.4 255.255.255.255
      interface g0/0
      ip address 198.51.100.10 255.255.255.252
      ipv6 address 2001:db8:e2::2/64
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      ipv6 address 2001:db8:ff:2::1/64
      ipv6 ospf 1 area 0
      no shutdown
      interface g0/2
      no shutdown
      interface g0/3
      no shutdown
      router ospf 1
      router-id 10.0.20.4
      network 10.0.20.4 0.0.0.0 area 0
      network 10.255.0.4 0.0.0.3 area 0
      ipv6 router ospf 1
      router-id 10.0.20.4`);
    const dcore = (name, n, rtr, rtrNet, v6) => `hostname ${name}
      ip routing
      ipv6 unicast-routing
      vlan 10
      name SALES
      vlan 30
      name OFFICE
      vlan 99
      name MGMT
      interface fa0/1
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface g0/1
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface lo0
      ip address 10.0.20.${n} 255.255.255.255
      interface fa0/24
      no switchport
      ip address ${rtr} 255.255.255.252
      ipv6 address 2001:db8:ff:${v6}::2/64
      ipv6 ospf 1 area 0
      no shutdown
      interface vlan 10
      ip address 10.20.10.${n} 255.255.255.0
      no shutdown
      interface vlan 30
      ip address 10.20.30.${n} 255.255.255.0
      no shutdown
      interface vlan 99
      ip address 10.20.99.${n} 255.255.255.0
      ipv6 address 2001:db8:20:99::${n}/64
      ipv6 ospf 1 area 0
      no shutdown
      router ospf 1
      router-id 10.0.20.${n}
      passive-interface vlan 10
      passive-interface vlan 30
      network 10.0.20.${n} 0.0.0.0 area 0
      network ${rtrNet} 0.0.0.3 area 0
      network 10.20.10.0 0.0.0.255 area 0
      network 10.20.30.0 0.0.0.255 area 0
      network 10.20.99.0 0.0.0.255 area 0
      ipv6 router ospf 1
      router-id 10.0.20.${n}`;
    L.cfg('HQ-D1', `${dcore('HQ-D1', 2, '10.255.0.2', '10.255.0.0', 1)}
      interface fa0/2
      no switchport
      ip address 192.0.2.1 255.255.255.240
      no shutdown
      interface fa0/23
      no switchport
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      interface vlan 10
      ipv6 address 2001:db8:20:10::2/64
      ipv6 ospf 1 area 0
      router ospf 1
      passive-interface fa0/2
      network 192.0.2.0 0.0.0.15 area 0
      network 10.255.0.8 0.0.0.3 area 0
      ipv6 router ospf 1
      passive-interface vlan 10`);
    L.cfg('HQ-D2', `${dcore('HQ-D2', 3, '10.255.0.6', '10.255.0.4', 2)}
      interface lo1
      ip address 192.0.2.17 255.255.255.240
      ip ospf network point-to-point
      interface fa0/23
      no switchport
      ip address 10.255.0.13 255.255.255.252
      no shutdown
      router ospf 1
      network 192.0.2.16 0.0.0.15 area 0
      network 10.255.0.12 0.0.0.3 area 0`);
    L.cfg('HQ-A1', `hostname HQ-A1
      vlan 10
      name SALES
      vlan 30
      name OFFICE
      vlan 99
      name MGMT
      interface range fa0/23 - 24
      switchport mode trunk
      interface fa0/1
      switchport mode access
      switchport access vlan 10
      spanning-tree portfast
      interface fa0/3
      switchport mode access
      switchport access vlan 30
      spanning-tree portfast`);
    L.cfg('WAN-R', `hostname WAN-R
      interface g0/0
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.17 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.255.0.21 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.20.20
      network 10.255.0.8 0.0.0.3 area 0
      network 10.255.0.16 0.0.0.7 area 0`);
    L.cfg('HQ-V1', cme('HQ-V1', 20, '10.0.20.10', '10.255.0.14', '10.255.0.12', 1));
    L.cfg('BS-R1', cme('BS-R1', 30, '10.0.30.1', '10.255.0.18', '10.255.0.16', 2));
    L.cfg('DJ-R1', cme('DJ-R1', 60, '10.0.60.1', '10.255.0.22', '10.255.0.20', 3));
    L.host('INET', { ip: '203.0.113.200/25', gw: '203.0.113.129', ipv6: '2001:db8:e5::100/64', gw6: '2001:db8:e5::1' });
    L.host('PUB', { ip: '192.0.2.10/28', gw: '192.0.2.1' });
    L.host('PC10', { ip: '10.20.10.10/24', gw: '10.20.10.1', ipv6: '2001:db8:20:10::10/64', gw6: '2001:db8:20:10::2' });
    L.host('PC30', { ip: '10.20.30.10/24', gw: '10.20.30.1' });
    for (const p of ['Phone-H1', 'Phone-B1', 'Phone-D1']) L.host(p, { phone: { adapter: true } });
  },
  checks: [
    { id: 'bgp-r1-isp', title: 'HQ-R1–ISP1 eBGP 수립', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip bgp summary', match: String.raw`^203\.0\.113\.1\s+4\s+64501\s.*\s\d+$` },
    { id: 'bgp-r1-ibgp', title: 'HQ-R1 iBGP(10.0.20.4) 수립, 접두사 받음', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip bgp summary', match: String.raw`^10\.0\.20\.4\s+4\s+64500\s.*\s[1-9]\d*$` },
    { id: 'bgp-r2-isp', title: 'HQ-R2–ISP2 eBGP 수립', points: 1, type: 'show', device: 'HQ-R2', command: 'show ip bgp summary', match: String.raw`^198\.51\.100\.9\s+4\s+64502\s.*\s\d+$` },
    { id: 'bgp-r2-ibgp', title: 'HQ-R2 iBGP(10.0.20.1) 수립, 접두사 받음', points: 1, type: 'show', device: 'HQ-R2', command: 'show ip bgp summary', match: String.raw`^10\.0\.20\.1\s+4\s+64500\s.*\s[1-9]\d*$` },
    { id: 'bgp-lp', title: '나가는 길 ISP1: HQ-R2의 best가 HQ-R1 경유(localpref 200)', points: 3, type: 'show', device: 'HQ-R2', command: 'show ip bgp 203.0.113.128', match: String.raw`10\.0\.20\.1 from[^
]*
\s+Origin [^
]*localpref 200,[^
]*best` },
    { id: 'bgp-prepend', title: 'ISP2가 보는 누리마켓 경로에 64500이 세 번', points: 2, type: 'show', device: 'ISP2', command: 'show ip bgp', match: String.raw`192\.0\.2\.0/27\s+198\.51\.100\.10\s.*\s64500 64500 64500 i` },
    { id: 'bgp-agg', title: 'ISP1에 집약 192.0.2.0/27(경로 64500)', points: 2, type: 'show', device: 'ISP1', command: 'show ip bgp', match: String.raw`\*>\s+192\.0\.2\.0/27\s+203\.0\.113\.2\s.*\s64500 i` },
    { id: 'bgp-no28', title: '두 ISP에 /28 없음', points: 1, type: 'show', device: 'ISP1', command: 'show ip bgp', match: String.raw`192\.0\.2\.(0|16)/28`, absent: true },
    { id: 'bgp-no-transit1', title: 'ISP1에 64500 64502 경로 없음', points: 1, type: 'show', device: 'ISP1', command: 'show ip bgp', match: String.raw`64500 64502`, absent: true },
    { id: 'bgp-no-transit2', title: 'ISP2에 64500 64501 경로 없음', points: 1, type: 'show', device: 'ISP2', command: 'show ip bgp', match: String.raw`64500 64501`, absent: true },
    { id: 'sla-track', title: 'HQ-R1 track 1(ip sla 1) Up', points: 1, type: 'show', device: 'HQ-R1', command: 'show track 1', match: String.raw`ip sla 1 reachability[\s\S]*Reachability is Up` },
    { id: 'sla-route', title: 'HQ-R1 기본 경로에 track 1', points: 1, type: 'config', device: 'HQ-R1', match: String.raw`^ip route 0\.0\.0\.0 0\.0\.0\.0 (GigabitEthernet0/0 )?203\.0\.113\.1 track 1$` },
    { id: 'sla-default', title: 'HQ-D1 기본 경로 O*E2 [110/10] HQ-R1 쪽', points: 2, type: 'show', device: 'HQ-D1', command: 'show ip route ospf', match: String.raw`O\*E2\s+0\.0\.0\.0/0 \[110/10\] via 10\.255\.0\.1,` },
    {
      id: 'sla-failover', title: 'ISP1 안쪽 장애 때 사내 기본 경로가 HQ-R2로 넘어가고 PUB → INET 통신 유지', points: 3, type: 'failover',
      fault: [{ device: 'ISP1', config: 'interface GigabitEthernet0/1\n shutdown' }],
      checks: [
        { id: 'fo-default', type: 'show', device: 'HQ-D1', command: 'show ip route ospf', match: String.raw`O\*E2\s+0\.0\.0\.0/0 \[110/50\]` },
        { id: 'fo-ping', type: 'ping', from: 'PUB', to: '203.0.113.200' },
      ],
    },
    { id: 'vrf-show', title: 'HQ-R2 show vrf: PT-A(Gi0/2), PT-B(Gi0/3)', points: 1, type: 'show', device: 'HQ-R2', command: 'show vrf', match: String.raw`PT-A\s+64500:11\s+ipv4\s+Gi0/2[\s\S]*PT-B\s+64500:12\s+ipv4\s+Gi0/3` },
    { id: 'vrf-ping-a', title: 'ping vrf PT-A 172.16.10.1', points: 1, type: 'show', device: 'HQ-R2', command: 'ping vrf PT-A 172.16.10.1', match: String.raw`Success rate is [1-9]\d* percent` },
    { id: 'vrf-ping-b', title: 'ping vrf PT-B 172.16.10.1', points: 1, type: 'show', device: 'HQ-R2', command: 'ping vrf PT-B 172.16.10.1', match: String.raw`Success rate is [1-9]\d* percent` },
    { id: 'vrf-global', title: 'HQ-R2 전역 표에 172.16.10 없음', points: 1, type: 'show', device: 'HQ-R2', command: 'show ip route', match: String.raw`172\.16\.10`, absent: true },
    { id: 'vrf-iso', title: '협력사(PT-A) → 사내 PC 불가', points: 1, type: 'ping', from: 'PT-A', to: '10.20.10.10', expect: false },
    { id: 'red-root10', title: 'HQ-D1이 VLAN 10 루트', points: 1, type: 'stpRoot', device: 'HQ-D1', vlan: 10 },
    { id: 'red-root30', title: 'HQ-D2가 VLAN 30 루트', points: 1, type: 'stpRoot', device: 'HQ-D2', vlan: 30 },
    { id: 'red-mst', title: 'HQ-A1 MST2: HQ-D2 쪽 Fa0/24 Root FWD(리전 경계 없음)', points: 2, type: 'show', device: 'HQ-A1', command: 'show spanning-tree mst 2', match: String.raw`Fa0/23\s+Altn BLK\s+\S+\s+\S+\s+P2p\s*\n\s*Fa0/24\s+Root FWD\s+\S+\s+\S+\s+P2p\s*$` },
    { id: 'red-hsrp10', title: 'VLAN 10 HSRP Active = HQ-D1', points: 1, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: String.raw`Vl10\s+10\s+\d+\s+P\s+Active` },
    { id: 'red-hsrp30', title: 'VLAN 30 HSRP Active = HQ-D2', points: 1, type: 'show', device: 'HQ-D2', command: 'show standby brief', match: String.raw`Vl30\s+30\s+\d+\s+P\s+Active` },
    { id: 'red-ping', title: 'PC30 → PUB(가상 게이트웨이 경유)', points: 1, type: 'ping', from: 'PC30', to: '192.0.2.10' },
    { id: 'v6-default', title: 'HQ-D1 OE2 ::/0 [110/10]', points: 2, type: 'show', device: 'HQ-D1', command: 'show ipv6 route ospf', match: String.raw`OE2 ::/0 \[110/10\]` },
    { id: 'v6-ping', title: 'PC10 → INET IPv6', points: 1, type: 'ping', from: 'PC10', to: '2001:db8:e5::100' },
    { id: 'ping-inet', title: 'PUB → INET', points: 1, type: 'ping', from: 'PUB', to: '203.0.113.200' },
    { id: 'ph-h', title: 'Phone-H1 등록(HQ-V1)', points: 1, type: 'phone', device: 'Phone-H1', cme: 'HQ-V1' },
    { id: 'ph-b', title: 'Phone-B1 등록(BS-R1)', points: 1, type: 'phone', device: 'Phone-B1', cme: 'BS-R1' },
    { id: 'ph-d', title: 'Phone-D1 등록(DJ-R1)', points: 1, type: 'phone', device: 'Phone-D1', cme: 'DJ-R1' },
    { id: 'call-hb', title: 'Phone-H1 → Phone-B1 연결됨', points: 2, type: 'call', from: 'Phone-H1', to: 'Phone-B1' },
    { id: 'call-bd', title: 'Phone-B1 → Phone-D1 연결됨', points: 2, type: 'call', from: 'Phone-B1', to: 'Phone-D1' },
    { id: 'call-dh', title: 'Phone-D1 → Phone-H1 연결됨', points: 2, type: 'call', from: 'Phone-D1', to: 'Phone-H1' },
    { id: 'call-nf', title: '없는 번호 2999는 "없는 번호"', points: 1, type: 'call', from: 'Phone-H1', number: '2999', expect: 'notfound' },
    ...LEARNER.map((d) => ({ id: `saved-${d.toLowerCase()}`, title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
  ],
  solution: {
    config: {
      'HQ-R1': `ip prefix-list NURI-OUT seq 5 permit 192.0.2.0/27
        route-map FROM-ISP1 permit 10
        set local-preference 200
        ip sla 1
        icmp-echo 203.0.113.200 source-interface g0/0
        frequency 5
        exit
        ip sla schedule 1 life forever start-time now
        track 1 ip sla 1 reachability
        ip route 203.0.113.200 255.255.255.255 203.0.113.1
        ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 1
        ipv6 route ::/0 GigabitEthernet0/0 2001:db8:e1::1
        router bgp 64500
        bgp router-id 10.0.20.1
        neighbor 203.0.113.1 remote-as 64501
        neighbor 203.0.113.1 route-map FROM-ISP1 in
        neighbor 203.0.113.1 prefix-list NURI-OUT out
        neighbor 10.0.20.4 remote-as 64500
        neighbor 10.0.20.4 update-source Loopback0
        neighbor 10.0.20.4 next-hop-self
        network 192.0.2.0 mask 255.255.255.240
        network 192.0.2.16 mask 255.255.255.240
        aggregate-address 192.0.2.0 255.255.255.224 summary-only
        router ospf 1
        default-information originate metric 10
        ipv6 router ospf 1
        default-information originate metric 10
        do write memory`,
      'HQ-R2': `ip prefix-list NURI-OUT seq 5 permit 192.0.2.0/27
        route-map TO-ISP2 permit 10
        set as-path prepend 64500 64500
        vrf definition PT-A
        rd 64500:11
        address-family ipv4
        exit-address-family
        vrf definition PT-B
        rd 64500:12
        address-family ipv4
        exit-address-family
        interface g0/2
        vrf forwarding PT-A
        ip address 10.255.10.1 255.255.255.252
        interface g0/3
        vrf forwarding PT-B
        ip address 10.255.10.1 255.255.255.252
        ip route vrf PT-A 172.16.10.0 255.255.255.0 10.255.10.2
        ip route vrf PT-B 172.16.10.0 255.255.255.0 10.255.10.2
        ip route 0.0.0.0 0.0.0.0 198.51.100.9
        ipv6 route ::/0 GigabitEthernet0/0 2001:db8:e2::1
        router bgp 64500
        bgp router-id 10.0.20.4
        neighbor 198.51.100.9 remote-as 64502
        neighbor 198.51.100.9 route-map TO-ISP2 out
        neighbor 198.51.100.9 prefix-list NURI-OUT out
        neighbor 10.0.20.1 remote-as 64500
        neighbor 10.0.20.1 update-source Loopback0
        neighbor 10.0.20.1 next-hop-self
        network 192.0.2.0 mask 255.255.255.240
        network 192.0.2.16 mask 255.255.255.240
        aggregate-address 192.0.2.0 255.255.255.224 summary-only
        router ospf 1
        default-information originate metric 50
        ipv6 router ospf 1
        default-information originate metric 50
        do write memory`,
      'HQ-D1': dist(1, '0-1', '2', 110, null),
      'HQ-D2': dist(2, '2', '0-1', null, 110),
      'HQ-A1': `${MST}
        do write memory`,
      'HQ-V1': dps([20, '2...', '10.0.30.1'], [30, '3...', '10.0.60.1']),
      'BS-R1': dps([10, '1...', '10.0.20.10'], [30, '3...', '10.0.60.1']),
      'DJ-R1': dps([10, '1...', '10.0.20.10'], [20, '2...', '10.0.30.1']),
    },
  },
};
