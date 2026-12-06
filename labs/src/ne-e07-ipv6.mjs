// NE E-07: IPv6 이중 스택 사내망 (4시간 종합 과제)
import { ifLine, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['addr', '1. IPv6 주소와 링크 로컬'],
  ['host', '2. 단말 주소(SLAAC·고정)'],
  ['ospf', '3. OSPFv3'],
  ['default', '4. 기본 경로와 예비 경로'],
  ['reach', '5. 도달과 필터'],
  ['save', '6. 마감'],
];

const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
// "show ipv6 interface brief" block: interface up, then its addresses (regex fragments, upper case)
const brief6 = (ifn, ...addrs) => `^${ifn}\\s+\\[up/up\\]${addrs.map((a) => `\\n\\s+${a}`).join('')}$`;
const EUI = '2001:DB8:10:50:[0-9A-F]{1,4}:[0-9A-F]{0,2}FF:FE[0-9A-F]{2}:[0-9A-F]{1,4}';
const SRV6 = '2001:db8:10:100::100';
const EXT6 = '2001:db8:ffff::1';
const passive = () => 'No Hellos \\(Passive interface\\)';

const checks = [
  // 1. 주소
  { id: 'v6rt-hq', part: 'addr', title: 'R-HQ ipv6 unicast-routing', points: 1, type: 'config', device: 'R-HQ', match: '^ipv6 unicast-routing$' },
  { id: 'v6rt-mls', part: 'addr', title: 'MLS ipv6 unicast-routing', points: 1, type: 'config', device: 'MLS', match: '^ipv6 unicast-routing$' },
  { id: 'v6rt-br', part: 'addr', title: 'R-BR ipv6 unicast-routing', points: 1, type: 'config', device: 'R-BR', match: '^ipv6 unicast-routing$' },
  { id: 'mls-v10', part: 'addr', title: 'MLS VLAN 10: FE80::1, 2001:DB8:10:10::1', points: 2, type: 'show', device: 'MLS', command: 'show ipv6 interface brief', match: brief6('Vlan10', 'FE80::1', '2001:DB8:10:10::1') },
  { id: 'mls-v20', part: 'addr', title: 'MLS VLAN 20: FE80::1, 2001:DB8:10:20::1', points: 1, type: 'show', device: 'MLS', command: 'show ipv6 interface brief', match: brief6('Vlan20', 'FE80::1', '2001:DB8:10:20::1') },
  { id: 'mls-v100', part: 'addr', title: 'MLS VLAN 100: FE80::1, 2001:DB8:10:100::1', points: 2, type: 'show', device: 'MLS', command: 'show ipv6 interface brief', match: brief6('Vlan100', 'FE80::1', '2001:DB8:10:100::1') },
  { id: 'mls-up', part: 'addr', title: 'MLS Gi0/1 2001:DB8:10:FF01::2', points: 1, type: 'show', device: 'MLS', command: 'show ipv6 interface brief', match: brief6('GigabitEthernet0/1', 'FE80::\\S+', '2001:DB8:10:FF01::2') },
  { id: 'br-eui', part: 'addr', title: 'R-BR Gi0/0: FE80::1과 EUI-64 주소', points: 3, type: 'show', device: 'R-BR', command: 'show ipv6 interface brief', match: brief6('GigabitEthernet0/0', 'FE80::1', EUI) },
  { id: 'hq-links', part: 'addr', title: 'R-HQ 링크 주소 4개', points: 3, type: 'show', device: 'R-HQ', command: 'show ipv6 interface brief', match: all(brief6('GigabitEthernet0/0', 'FE80::\\S+', '2001:DB8:10:FF01::1'), brief6('GigabitEthernet0/1', 'FE80::\\S+', '2001:DB8:10:FF02::1'), brief6('GigabitEthernet0/2', 'FE80::\\S+', '2001:DB8:F0::2'), brief6('Serial0/1/0', 'FE80::\\S+', '2001:DB8:F1::2')) },
  { id: 'p-isp', part: 'addr', title: 'R-HQ → ISP6 Gi0/0 (IPv6)', points: 1, type: 'ping', from: 'R-HQ', to: '2001:db8:f0::1' },
  // 2. 단말
  { id: 'slaac-st', part: 'host', title: 'PC-ST SLAAC 주소(2001:DB8:10:10::/64)', points: 2, type: 'show', device: 'PC-ST', command: 'ipv6config', match: 'IPv6 Address\\.+: 2001:DB8:10:10:[0-9A-F:]+/64' },
  { id: 'gw-st', part: 'host', title: 'PC-ST 게이트웨이 FE80::1', points: 1, type: 'show', device: 'PC-ST', command: 'ipv6config', match: 'Default Gateway\\.+: FE80::1$' },
  { id: 'slaac-gu', part: 'host', title: 'PC-GU SLAAC 주소(2001:DB8:10:20::/64)', points: 2, type: 'show', device: 'PC-GU', command: 'ipv6config', match: 'IPv6 Address\\.+: 2001:DB8:10:20:[0-9A-F:]+/64' },
  { id: 'slaac-br1', part: 'host', title: 'PC-BR1 SLAAC 주소(2001:DB8:10:50::/64)', points: 2, type: 'show', device: 'PC-BR1', command: 'ipv6config', match: 'IPv6 Address\\.+: 2001:DB8:10:50:[0-9A-F:]+/64' },
  { id: 'gw-br1', part: 'host', title: 'PC-BR1 게이트웨이 FE80::1', points: 2, type: 'show', device: 'PC-BR1', command: 'ipv6config', match: 'Default Gateway\\.+: FE80::1$' },
  { id: 'slaac-br2', part: 'host', title: 'PC-BR2 SLAAC 주소', points: 1, type: 'show', device: 'PC-BR2', command: 'ipv6config', match: 'IPv6 Address\\.+: 2001:DB8:10:50:[0-9A-F:]+/64' },
  { id: 'srv6', part: 'host', title: 'SRV 고정 IPv6 주소와 게이트웨이', points: 3, type: 'show', device: 'SRV', command: 'ipv6config', match: 'IPv6 Address\\.+: 2001:DB8:10:100::100/64\\n\\s+Default Gateway\\.+: FE80::1$' },
  // 3. OSPFv3
  { id: 'nbr-mls', part: 'ospf', title: 'R-HQ OSPFv3 이웃 MLS(FULL)', points: 3, type: 'show', device: 'R-HQ', command: 'show ipv6 ospf neighbor', match: '^10\\.255\\.255\\.2\\s+\\d+\\s+FULL' },
  { id: 'nbr-br', part: 'ospf', title: 'R-HQ OSPFv3 이웃 R-BR(FULL)', points: 3, type: 'show', device: 'R-HQ', command: 'show ipv6 ospf neighbor', match: '^10\\.255\\.255\\.3\\s+\\d+\\s+FULL' },
  { id: 'abr', part: 'ospf', title: 'R-HQ가 ABR(영역 0·1), router-id 10.255.255.1', points: 3, type: 'show', device: 'R-HQ', command: 'show ipv6 protocols', match: '"ospf 6"\\n\\s+Router ID 10\\.255\\.255\\.1\\n\\s+Area border router' },
  { id: 'rid-mls', part: 'ospf', title: 'MLS router-id 10.255.255.2', points: 1, type: 'show', device: 'MLS', command: 'show ipv6 protocols', match: '"ospf 6"\\n\\s+Router ID 10\\.255\\.255\\.2' },
  { id: 'rid-br', part: 'ospf', title: 'R-BR router-id 10.255.255.3', points: 1, type: 'show', device: 'R-BR', command: 'show ipv6 protocols', match: '"ospf 6"\\n\\s+Router ID 10\\.255\\.255\\.3' },
  { id: 'area-br', part: 'ospf', title: 'R-BR Gi0/0·Gi0/1이 영역 1', points: 1, type: 'show', device: 'R-BR', command: 'show ipv6 ospf interface brief', match: all('^Gi0/0\\s+6\\s+1\\s', '^Gi0/1\\s+6\\s+1\\s') },
  { id: 'oi-br', part: 'ospf', title: 'R-BR에 서버 VLAN OI 경로', points: 3, type: 'show', device: 'R-BR', command: 'show ipv6 route', match: '^OI\\s+2001:DB8:10:100::/64 \\[110/\\d+\\]' },
  { id: 'oi-mls', part: 'ospf', title: 'MLS에 지사 LAN OI 경로', points: 3, type: 'show', device: 'MLS', command: 'show ipv6 route', match: '^OI\\s+2001:DB8:10:50::/64 \\[110/\\d+\\]' },
  { id: 'pas-mls', part: 'ospf', title: 'MLS VLAN 20 passive', points: 1, type: 'show', device: 'MLS', command: 'show ipv6 ospf interface Vlan20', match: passive() },
  { id: 'pas-br', part: 'ospf', title: 'R-BR Gi0/0 passive', points: 1, type: 'show', device: 'R-BR', command: 'show ipv6 ospf interface GigabitEthernet0/0', match: passive() },
  { id: 'no-isp-ospf', part: 'ospf', title: 'ISP 구간은 OSPFv3에 넣지 않음', points: 1, type: 'show', device: 'MLS', command: 'show ipv6 route', match: '2001:DB8:F[01]::/64', absent: true },
  // 4. 기본 경로
  { id: 'def-hq', part: 'default', title: 'R-HQ 주 기본 경로 ::/0 → 2001:DB8:F0::1', points: 3, type: 'show', device: 'R-HQ', command: 'show ipv6 route static', match: '^S   ::/0 \\[1/0\\]\\n\\s+via 2001:DB8:F0::1' },
  { id: 'float-cfg', part: 'default', title: 'R-HQ 예비 기본 경로(거리 200, 2001:DB8:F1::1)', points: 2, type: 'config', device: 'R-HQ', match: '^ipv6 route ::/0 (?:Serial0/1/0 )?2001:DB8:F1::1 200$' },
  { id: 'oe2-br', part: 'default', title: 'R-BR 기본 경로 OE2', points: 3, type: 'show', device: 'R-BR', command: 'show ipv6 route', match: '^OE2 ::/0 \\[110/\\d+\\]' },
  { id: 'oe2-mls', part: 'default', title: 'MLS 기본 경로 OE2', points: 2, type: 'show', device: 'MLS', command: 'show ipv6 route', match: '^OE2 ::/0 \\[110/\\d+\\]' },
  { id: 'ext-br1', part: 'default', title: 'PC-BR1 → 외부 2001:db8:ffff::1', points: 4, type: 'ping', from: 'PC-BR1', to: EXT6 },
  { id: 'fo-float', part: 'default', title: '주 회선 장애: 예비 경로로 외부 도달', points: 4, type: 'failover', fault: [{ device: 'R-HQ', config: 'interface GigabitEthernet0/2\n shutdown' }], checks: [
    { id: 'float', type: 'show', device: 'R-HQ', command: 'show ipv6 route static', match: '^S   ::/0 \\[200/0\\]\\n\\s+via 2001:DB8:F1::1' },
    { id: 'ext', type: 'ping', from: 'PC-ST', to: EXT6 },
  ] },
  // 5. 도달·필터
  { id: 'st-srv6', part: 'reach', title: 'PC-ST → SRV (IPv6)', points: 4, type: 'ping', from: 'PC-ST', to: SRV6 },
  { id: 'br-srv6', part: 'reach', title: 'PC-BR2 → SRV (IPv6, 영역 간)', points: 4, type: 'ping', from: 'PC-BR2', to: SRV6 },
  { id: 'br-srv4', part: 'reach', title: 'PC-BR1 → SRV (IPv4 유지)', points: 2, type: 'ping', from: 'PC-BR1', to: '172.16.100.100' },
  { id: 'st-inet4', part: 'reach', title: 'PC-ST → 198.51.100.1 (IPv4 PAT 유지)', points: 1, type: 'ping', from: 'PC-ST', to: '198.51.100.1' },
  { id: 'gu-srv6', part: 'reach', title: 'PC-GU → SRV IPv6 차단', points: 3, type: 'ping', from: 'PC-GU', to: SRV6, expect: false },
  { id: 'gu-srv4', part: 'reach', title: 'PC-GU → SRV IPv4 차단', points: 3, type: 'ping', from: 'PC-GU', to: '172.16.100.100', expect: false },
  { id: 'gu-ext6', part: 'reach', title: 'PC-GU → 외부 IPv6 허용', points: 2, type: 'ping', from: 'PC-GU', to: EXT6 },
  { id: 'gu-st4', part: 'reach', title: 'PC-GU → PC-ST IPv4 허용', points: 1, type: 'ping', from: 'PC-GU', to: '172.16.10.10' },
  { id: 'acl6-where', part: 'reach', title: 'GUEST6-IN을 MLS VLAN 20 in에 적용', points: 2, type: 'config', device: 'MLS', match: ifLine('Vlan20', 'ipv6 traffic-filter GUEST6-IN in') },
  { id: 'acl4-where', part: 'reach', title: 'GUEST4-IN을 MLS VLAN 20 in에 적용', points: 1, type: 'config', device: 'MLS', match: ifLine('Vlan20', 'ip access-group GUEST4-IN in') },
  // 6. 마감
  { id: 'saved-hq', part: 'save', title: 'R-HQ 설정 저장', points: 3, type: 'saved', device: 'R-HQ' },
  { id: 'saved-mls', part: 'save', title: 'MLS 설정 저장', points: 3, type: 'saved', device: 'MLS' },
  { id: 'saved-br', part: 'save', title: 'R-BR 설정 저장', points: 3, type: 'saved', device: 'R-BR' },
];

export default {
  id: 'ne-e07-ipv6',
  title: 'NE E-07 — IPv6 이중 스택 사내망',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['IPv6 이중 스택', 'ipv6 unicast-routing', '링크 로컬 주소', 'EUI-64', 'SLAAC', 'OSPFv3 다중 영역', 'router-id', '::/0 기본 경로', 'default-information originate', '플로팅 정적 경로', 'IPv6 ACL', 'ipv6 traffic-filter'],
  task: `[과제 안내] 제한 시간 4시간. IPv4로 운영 중인 본사·지사 망에 IPv6을 더해 이중 스택으로 만든다. IPv4 주소, VLAN·트렁크, OSPFv2(프로세스 1), R-HQ의 IPv4 PAT는 구성되어 있으며 바꾸지 않는다. ISP6은 통신사 장비이므로 수정하지 않는다(회사 /48로 가는 경로, 외부 주소 2001:db8:ffff::1, 예비 직렬 회선의 DCE clock rate가 이미 들어 있다). 회사에 할당된 IPv6 대역은 2001:db8:10::/48이다. 배점은 맨 아래 표와 같다.

[IPv6 주소]
| 장비 | 인터페이스 | IPv6 주소 | 링크 로컬 | IPv4 (설정됨) |
|---|---|---|---|---|
| R-HQ | Gi0/0 (MLS) | 2001:db8:10:ff01::1/64 | 자동 | 10.1.1.1/30 |
| R-HQ | Gi0/1 (R-BR) | 2001:db8:10:ff02::1/64 | 자동 | 10.1.1.5/30 |
| R-HQ | Gi0/2 (ISP6 주 회선) | 2001:db8:f0::2/64 | 자동 | 203.0.113.2/30 |
| R-HQ | Se0/1/0 (ISP6 예비 회선) | 2001:db8:f1::2/64 | 자동 | 203.0.113.6/30 |
| MLS | Gi0/1 (R-HQ) | 2001:db8:10:ff01::2/64 | 자동 | 10.1.1.2/30 |
| MLS | VLAN 10 직원 | 2001:db8:10:10::1/64 | fe80::1 | 172.16.10.1/24 |
| MLS | VLAN 20 손님 | 2001:db8:10:20::1/64 | fe80::1 | 172.16.20.1/24 |
| MLS | VLAN 100 서버 | 2001:db8:10:100::1/64 | fe80::1 | 172.16.100.1/24 |
| R-BR | Gi0/1 (R-HQ) | 2001:db8:10:ff02::2/64 | 자동 | 10.1.1.6/30 |
| R-BR | Gi0/0 지사 LAN | 2001:db8:10:50::/64 EUI-64 | fe80::1 | 172.16.50.1/24 |
| ISP6 | Gi0/0 / Se0/1/0 | 2001:db8:f0::1 / 2001:db8:f1::1 | | 203.0.113.1 / 203.0.113.5 |

| 단말 | 위치 | IPv6 | IPv4 (설정됨) |
|---|---|---|---|
| PC-ST | VLAN 10 (SW1 Fa0/1) | SLAAC | 172.16.10.10 |
| PC-GU | VLAN 20 (SW1 Fa0/11) | SLAAC | 172.16.20.10 |
| SRV | VLAN 100 (MLS Fa0/1) | 2001:db8:10:100::100/64, 게이트웨이 fe80::1 | 172.16.100.100 |
| PC-BR1, PC-BR2 | 지사 LAN (SW-BR) | SLAAC | 172.16.50.10, .11 |

[요구사항]
1. IPv6 라우팅: R-HQ, MLS, R-BR에서 IPv6 유니캐스트 라우팅을 켠다.
2. 주소: 위 표대로 IPv6 주소를 넣는다. 게이트웨이 역할 인터페이스(MLS VLAN 10·20·100, R-BR Gi0/0)의 링크 로컬 주소는 fe80::1로 고정한다. R-BR Gi0/0의 전역 주소는 접두사 2001:db8:10:50::/64에서 EUI-64로 만든다.
3. 단말: PC-ST, PC-GU, PC-BR1, PC-BR2는 SLAAC로 주소와 게이트웨이를 받게 한다. SRV에는 표의 고정 주소와 게이트웨이를 넣는다.
4. OSPFv3
   - 프로세스 6. router-id는 R-HQ 10.255.255.1, MLS 10.255.255.2, R-BR 10.255.255.3.
   - 영역 0: R-HQ Gi0/0, MLS Gi0/1과 VLAN 10·20·100. 영역 1: R-HQ Gi0/1, R-BR Gi0/1과 Gi0/0.
   - 단말·서버 쪽 인터페이스(MLS VLAN 10·20·100, R-BR Gi0/0)에서는 hello를 보내지 않는다.
   - ISP6 쪽 링크는 OSPFv3에 넣지 않는다.
5. 기본 경로
   - R-HQ에 ISP6 주 회선(2001:db8:f0::1)으로 가는 IPv6 기본 경로를 둔다.
   - 주 회선이 끊기면 예비 회선(2001:db8:f1::1)으로 넘어가도록 관리 거리 200의 예비 기본 경로를 둔다.
   - R-HQ는 기본 경로를 OSPFv3로 전파한다. 기본 경로가 없을 때는 전파하지 않는다.
   - 채점기는 망을 복사해 R-HQ Gi0/2를 shutdown한 상태에서 예비 경로 항목을 시험한다.
6. 필터 (MLS): 손님 VLAN 20은 서버 VLAN 100에 IPv4·IPv6 모두 닿지 못하게 하고, 나머지 통신은 허용한다. IPv6 ACL 이름은 GUEST6-IN, IPv4 확장 ACL 이름은 GUEST4-IN으로 하고 둘 다 VLAN 20 인터페이스 들어오는 방향에 건다.
7. R-HQ, MLS, R-BR의 설정을 저장한다.

[확인]
- show ipv6 interface brief, show ipv6 ospf neighbor, show ipv6 protocols, show ipv6 route, show ipv6 ospf interface
- PC에서 ipv6config, ping 2001:db8:10:100::100, ping 2001:db8:ffff::1
- 손님 PC에서 서버로 IPv4·IPv6 ping이 모두 실패하는지, 외부로는 되는지 본다. show ipv6 access-list, show access-lists

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('router', 'ISP6', 520, 40);
    L.dev('router', 'R-HQ', 520, 180);
    L.dev('l3switch', 'MLS', 300, 320);
    L.dev('switch', 'SW1', 200, 470);
    L.dev('server', 'SRV', 440, 470);
    L.dev('pc', 'PC-ST', 100, 620);
    L.dev('pc', 'PC-GU', 300, 620);
    L.dev('router', 'R-BR', 760, 320);
    L.dev('switch', 'SW-BR', 760, 470);
    L.dev('pc', 'PC-BR1', 660, 620);
    L.dev('pc', 'PC-BR2', 860, 620);
    L.link('R-HQ', 'Gi0/2', 'ISP6', 'Gi0/0');
    L.link('R-HQ', 'Se0/1/0', 'ISP6', 'Se0/1/0');
    L.link('R-HQ', 'Gi0/0', 'MLS', 'Gi0/1');
    L.link('R-HQ', 'Gi0/1', 'R-BR', 'Gi0/1');
    L.link('MLS', 'Gi0/2', 'SW1', 'Gi0/1');
    L.link('MLS', 'Fa0/1', 'SRV', 'Fa0');
    L.link('PC-ST', 'Fa0', 'SW1', 'Fa0/1');
    L.link('PC-GU', 'Fa0', 'SW1', 'Fa0/11');
    L.link('R-BR', 'Gi0/0', 'SW-BR', 'Gi0/1');
    L.link('PC-BR1', 'Fa0', 'SW-BR', 'Fa0/1');
    L.link('PC-BR2', 'Fa0', 'SW-BR', 'Fa0/2');
    L.cfg('ISP6', `hostname ISP6
      ipv6 unicast-routing
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      ipv6 address 2001:db8:f0::1/64
      no shutdown
      interface Serial0/1/0
      ip address 203.0.113.5 255.255.255.252
      ipv6 address 2001:db8:f1::1/64
      clock rate 2000000
      no shutdown
      interface Loopback0
      ip address 198.51.100.1 255.255.255.255
      ipv6 address 2001:db8:ffff::1/128
      ipv6 route 2001:db8:10::/48 2001:db8:f0::2
      ipv6 route 2001:db8:10::/48 2001:db8:f1::2 200`);
    L.cfg('SW1', `hostname SW1
      vlan 10
      name STAFF
      vlan 20
      name GUEST
      interface GigabitEthernet0/1
      switchport mode trunk
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 10
      interface FastEthernet0/11
      switchport mode access
      switchport access vlan 20`);
    L.cfg('SW-BR', 'hostname SW-BR');
    L.cfg('MLS', `hostname MLS
      ip routing
      vlan 10
      name STAFF
      vlan 20
      name GUEST
      vlan 100
      name SERVER
      interface GigabitEthernet0/2
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 100
      interface GigabitEthernet0/1
      no switchport
      ip address 10.1.1.2 255.255.255.252
      interface Vlan10
      ip address 172.16.10.1 255.255.255.0
      interface Vlan20
      ip address 172.16.20.1 255.255.255.0
      interface Vlan100
      ip address 172.16.100.1 255.255.255.0
      router ospf 1
      router-id 10.255.255.2
      network 10.1.1.0 0.0.0.3 area 0
      network 172.16.0.0 0.0.255.255 area 0
      passive-interface Vlan10
      passive-interface Vlan20
      passive-interface Vlan100`);
    L.cfg('R-HQ', `hostname R-HQ
      interface GigabitEthernet0/0
      ip address 10.1.1.1 255.255.255.252
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.1.1.5 255.255.255.252
      ip nat inside
      no shutdown
      interface GigabitEthernet0/2
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      no shutdown
      interface Serial0/1/0
      ip address 203.0.113.6 255.255.255.252
      ip nat outside
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      ip route 0.0.0.0 0.0.0.0 203.0.113.5 200
      access-list 1 permit 172.16.0.0 0.0.255.255
      ip nat inside source list 1 interface GigabitEthernet0/2 overload
      router ospf 1
      router-id 10.255.255.1
      network 10.1.1.0 0.0.0.3 area 0
      network 10.1.1.4 0.0.0.3 area 1
      default-information originate`);
    L.cfg('R-BR', `hostname R-BR
      interface GigabitEthernet0/0
      ip address 172.16.50.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.1.1.6 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.255.255.3
      network 10.1.1.4 0.0.0.3 area 1
      network 172.16.50.0 0.0.0.255 area 1
      passive-interface GigabitEthernet0/0`);
    L.host('PC-ST', { ip: '172.16.10.10/24', gw: '172.16.10.1' });
    L.host('PC-GU', { ip: '172.16.20.10/24', gw: '172.16.20.1' });
    L.host('SRV', { ip: '172.16.100.100/24', gw: '172.16.100.1' });
    L.host('PC-BR1', { ip: '172.16.50.10/24', gw: '172.16.50.1' });
    L.host('PC-BR2', { ip: '172.16.50.11/24', gw: '172.16.50.1' });
  },
  checks,
  solution: {
    config: {
      'R-HQ': `ipv6 unicast-routing
        interface GigabitEthernet0/0
        ipv6 address 2001:db8:10:ff01::1/64
        ipv6 ospf 6 area 0
        interface GigabitEthernet0/1
        ipv6 address 2001:db8:10:ff02::1/64
        ipv6 ospf 6 area 1
        interface GigabitEthernet0/2
        ipv6 address 2001:db8:f0::2/64
        interface Serial0/1/0
        ipv6 address 2001:db8:f1::2/64
        ipv6 route ::/0 2001:db8:f0::1
        ipv6 route ::/0 2001:db8:f1::1 200
        ipv6 router ospf 6
        router-id 10.255.255.1
        default-information originate
        do write memory`,
      MLS: `ipv6 unicast-routing
        interface GigabitEthernet0/1
        ipv6 address 2001:db8:10:ff01::2/64
        ipv6 ospf 6 area 0
        interface Vlan10
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:10:10::1/64
        ipv6 ospf 6 area 0
        interface Vlan20
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:10:20::1/64
        ipv6 ospf 6 area 0
        interface Vlan100
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:10:100::1/64
        ipv6 ospf 6 area 0
        ipv6 router ospf 6
        router-id 10.255.255.2
        passive-interface Vlan10
        passive-interface Vlan20
        passive-interface Vlan100
        ipv6 access-list GUEST6-IN
        deny ipv6 2001:db8:10:20::/64 2001:db8:10:100::/64
        permit ipv6 any any
        ip access-list extended GUEST4-IN
        deny ip 172.16.20.0 0.0.0.255 172.16.100.0 0.0.0.255
        permit ip any any
        interface Vlan20
        ipv6 traffic-filter GUEST6-IN in
        ip access-group GUEST4-IN in
        do write memory`,
      'R-BR': `ipv6 unicast-routing
        interface GigabitEthernet0/0
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:10:50::/64 eui-64
        ipv6 ospf 6 area 1
        interface GigabitEthernet0/1
        ipv6 address 2001:db8:10:ff02::2/64
        ipv6 ospf 6 area 1
        ipv6 router ospf 6
        router-id 10.255.255.3
        passive-interface GigabitEthernet0/0
        do write memory`,
    },
    hosts: {
      'PC-ST': { ipv6: 'auto' },
      'PC-GU': { ipv6: 'auto' },
      'PC-BR1': { ipv6: 'auto' },
      'PC-BR2': { ipv6: 'auto' },
      SRV: { ipv6: '2001:db8:10:100::100/64', gw6: 'fe80::1' },
    },
  },
};
