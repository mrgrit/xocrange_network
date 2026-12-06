// NA 10-4: 누리마켓 본사 3계층·무선·IPv6 완성(종합 평가 2) — 5·8·9장 범위, n1 완성
// 시작 상태 = na-10c-hq-l2-build 정답(저장됨) + WLC1(HQ-D1 Fa0/1), LAP1·LAP2(층 스위치 Fa0/19, 꺼진 미사용 포트),
// RADIUS 서버 SRV(HQ-A2 Fa0/24, VLAN 99), 노트북 두 대(무선 프로필 설정됨), HQ-D1의 무선 사용자용 DHCP 풀.
// DHCP(NB 4장)와 RADIUS 서버 설정(NH 5장)은 아직 배우지 않았으므로 시작 상태에 넣어 두었다.
// IPv6 PC 간 ping의 목적지는 SLAAC(EUI-64) 주소라 장비 MAC에서 계산한다(장비 seed = '<이름>@<종류>').
import { applySolution } from '../../tools/lab-kit.mjs';
import { macFrom, eui64, parseIPv6, fmtIPv6 } from '../../src/util/ip.js';
import prev from './na-10c-hq-l2-build.mjs';

const RADIUS_KEY = 'Radius#Key1';
const GUEST_PSK = 'NuriGuest2026';
const slaacOf = (pc, v) => fmtIPv6(eui64(parseIPv6(`2001:db8:20:${v}::`), macFrom(`${pc}@pc`, 1))).toLowerCase();
const PCS = ['PC10-1', 'PC20-1', 'PC30-1', 'PC10-2', 'PC20-2', 'PC30-2'];
const SAVE = ['copy running-config startup-config', ''];
const svi4 = (v) => `^Vlan${v}\\s+10\\.20\\.${v}\\.1\\s+YES\\s+\\S+\\s+up\\s+up`;
const svi6 = (v) => `^Vlan${v}\\s+\\[up/up\\]\\n\\s+FE80::1\\n\\s+2001:DB8:20:${v}::1$`;
const slaac = (v) => `IPv6 Address[. ]*: 2001:DB8:20:${v}:[0-9A-F]{1,4}:[0-9A-F]{0,2}FF:FE[0-9A-F]{2}:[0-9A-F]{1,4}/64\\n\\s+Default Gateway[. ]*: FE80::1$`;

export default {
  id: 'na-10d-hq-l3-complete',
  title: 'NA 10-4 — 누리마켓 본사 3계층·무선·IPv6 완성(종합 평가 2)',
  track: 'NA 기초·스위칭',
  level: 3,
  minutes: 60,
  topics: ['L3 스위치 SVI 라우팅', 'WLC', '경량 AP 정적 컨트롤러', 'WLAN–VLAN 대응', 'WPA2-Enterprise', 'WPA2-PSK', 'SVI IPv6', 'SLAAC', '이중 스택', '설정 저장'],
  task: `[상황] 10-3에서 2계층을 끝낸 누리마켓 본사에 부서 사이 라우팅, 무선 LAN, IPv6를 올려 n1을 완성한다. 아래 요구사항 문서대로 구축하고 저장한다.
새로 들어온 장비: 무선 LAN 컨트롤러 WLC1(HQ-D1 Fa0/1), 경량 AP LAP1(HQ-A1 Fa0/19)·LAP2(HQ-A2 Fa0/19), RADIUS 서버 SRV(HQ-A2 Fa0/24). 케이블은 연결되어 있다. LAP 자리 Fa0/19는 10-3에서 미사용으로 꺼 둔 포트다.
미리 되어 있는 것: HQ-D1의 무선 사용자용 DHCP 풀(VLAN 10, 40), SRV의 RADIUS 서비스(클라이언트 WLC1, 직원 계정), 노트북 두 대의 무선 프로필(STAFF1은 직원 계정 kim, GUEST1은 손님 암호)과 DHCP 설정. WLC1과 LAP는 장비를 더블클릭해 여는 설정 창에서 구성한다.

[요구사항 1 — 부서 사이 라우팅]
- HQ-D1이 VLAN 사이 패킷을 라우팅한다. VLAN 10, 20, 30, 40의 게이트웨이 10.20.v.1을 HQ-D1 SVI로 만든다(Vlan99 10.20.99.1은 10-3에서 만들었다).

[요구사항 2 — 무선 유선 구간]
- HQ-D1 Fa0/1(WLC1)은 트렁크로 고정하고 협상하지 않는다. native VLAN 999, 허용 VLAN 10, 40, 99.
- 층 스위치 Fa0/19(LAP)는 VLAN 99 액세스 포트로 켠다. 사용자 포트와 같은 보호(PortFast·BPDU Guard)를 적용한다.

[요구사항 3 — 무선]
| 장비 | 항목 | 값 |
|---|---|---|
| LAP1 | 주소(고정), 게이트웨이, 컨트롤러 | 10.20.99.21/24, 10.20.99.1, 10.20.99.5 |
| LAP2 | 주소(고정), 게이트웨이, 컨트롤러 | 10.20.99.22/24, 10.20.99.1, 10.20.99.5 |
| WLC1 | 관리 인터페이스 | 10.20.99.5/24, 게이트웨이 10.20.99.1, VLAN 99 |
| WLC1 | 동적 인터페이스 staff | 10.20.10.5/24, 게이트웨이 10.20.10.1, VLAN 10 |
| WLC1 | 동적 인터페이스 guest | 10.20.40.5/24, 게이트웨이 10.20.40.1, VLAN 40 |
| WLC1 | RADIUS 서버 | 10.20.99.10, 포트 1812, 공유 비밀 ${RADIUS_KEY} |
| WLC1 | WLAN 직원 | SSID NURI-STAFF, WPA2-Enterprise, 인터페이스 staff |
| WLC1 | WLAN 손님 | SSID NURI-GUEST, WPA2-PSK(암호 ${GUEST_PSK}), 인터페이스 guest |
WLAN ID와 프로필 이름은 자유다.

[요구사항 4 — IPv6]
| VLAN | 접두사 | HQ-D1 SVI | 링크 로컬 |
|---|---|---|---|
| 10 | 2001:db8:20:10::/64 | 2001:db8:20:10::1 | fe80::1 |
| 20 | 2001:db8:20:20::/64 | 2001:db8:20:20::1 | fe80::1 |
| 30 | 2001:db8:20:30::/64 | 2001:db8:20:30::1 | fe80::1 |
- HQ-D1이 IPv6를 라우팅한다. 여섯 부서 PC는 SLAAC로 주소를 받는다. VLAN 40, 99는 IPv4만 쓴다.

[요구사항 5] 설정을 바꾼 스위치를 모두 저장한다.

[확인]
- HQ-D1: show ip interface brief, show ipv6 interface brief, show ip route, show interfaces trunk
- WLC1 설정 창의 "AP·클라이언트" 탭, 노트북 netsh wlan show interfaces와 ipconfig
- PC: ipv6config
- PC10-1 → PC20-2(IPv4·IPv6), NMS1 → PC30-2, STAFF1 → SRV, GUEST1 → 10.20.40.1 ping`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    L.dev('wlc', 'WLC1', 80, 90);
    L.dev('lap', 'LAP1', 120, 620);
    L.dev('lap', 'LAP2', 860, 620);
    L.dev('server', 'SRV', 940, 330);
    L.dev('laptop', 'STAFF1', 260, 720);
    L.dev('laptop', 'GUEST1', 760, 720);
    L.link('WLC1', 'Gi0/1', 'HQ-D1', 'Fa0/1');
    L.link('LAP1', 'Gi0', 'HQ-A1', 'Fa0/19');
    L.link('LAP2', 'Gi0', 'HQ-A2', 'Fa0/19');
    L.link('SRV', 'Fa0', 'HQ-A2', 'Fa0/24');
    L.host('SRV', { ip: '10.20.99.10/24', gw: '10.20.99.1' });
    L.server('SRV', { aaa: { clients: [{ name: 'WLC1', ip: '10.20.99.5', key: RADIUS_KEY, proto: 'radius' }], users: [{ username: 'kim', password: 'Kim#Pass1' }, { username: 'lee', password: 'Lee#Pass2' }] } });
    // 무선 사용자용 DHCP 풀(NB 4장 전이므로 미리 둔다). 유선 PC는 고정 주소라 .1-.50을 제외한다.
    L.cfg('HQ-D1', `ip dhcp excluded-address 10.20.10.1 10.20.10.50
      ip dhcp excluded-address 10.20.40.1 10.20.40.50
      ip dhcp pool WL-STAFF
      network 10.20.10.0 255.255.255.0
      default-router 10.20.10.1
      ip dhcp pool WL-GUEST
      network 10.20.40.0 255.255.255.0
      default-router 10.20.40.1`);
    L.exec('HQ-D1', SAVE);
    L.wifi('STAFF1', { ssid: 'NURI-STAFF', security: 'wpa2-ent', user: 'kim', password: 'Kim#Pass1' });
    L.wifi('GUEST1', { ssid: 'NURI-GUEST', security: 'wpa2-psk', psk: GUEST_PSK });
    L.host('STAFF1', { dhcp: true });
    L.host('GUEST1', { dhcp: true });
  },
  checks: [
    // 요구사항 1
    { id: 'routing', title: 'HQ-D1 ip routing', points: 1, type: 'config', device: 'HQ-D1', match: '^ip routing$' },
    ...[10, 20, 30, 40].map((v) => ({ id: `svi${v}`, title: `HQ-D1 Vlan${v} 10.20.${v}.1 up/up`, points: 1, type: 'show', device: 'HQ-D1', command: 'show ip interface brief', match: svi4(v) })),
    // 요구사항 2
    { id: 'wlc-trunk', title: 'HQ-D1 Fa0/1 트렁크, native 999', points: 1, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: '^Fa0/1\\s+on\\s+802\\.1q\\s+trunking\\s+999$' },
    { id: 'wlc-allowed', title: 'HQ-D1 Fa0/1 허용 VLAN 10,40,99', points: 1, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\nFa0/1\\s+10,40,99$' },
    { id: 'lap-port1', title: 'HQ-A1 Fa0/19 VLAN 99 액세스', points: 1, type: 'vlan', device: 'HQ-A1', vlan: 99, ports: ['Fa0/19', 'Fa0/24'] },
    { id: 'lap-port2', title: 'HQ-A2 Fa0/19 VLAN 99 액세스', points: 1, type: 'vlan', device: 'HQ-A2', vlan: 99, ports: ['Fa0/19', 'Fa0/24'] },
    { id: 'lap-edge', title: 'HQ-A2 Fa0/19 PortFast·BPDU Guard', points: 1, type: 'config', device: 'HQ-A2', match: '^interface FastEthernet0/19\\n(?: .*\\n)*? spanning-tree portfast\\n(?: .*\\n)*? spanning-tree bpduguard enable$' },
    // 요구사항 3
    { id: 'lap1', title: 'LAP1이 WLC1에 조인', points: 2, type: 'wireless', device: 'LAP1', wlc: 'WLC1' },
    { id: 'lap2', title: 'LAP2가 WLC1에 조인', points: 1, type: 'wireless', device: 'LAP2', wlc: 'WLC1' },
    { id: 'wlan-staff', title: 'WLAN NURI-STAFF: WPA2-Enterprise, VLAN 10', points: 2, type: 'wireless', device: 'WLC1', ssid: 'NURI-STAFF', security: 'wpa2-ent', vlan: 10 },
    { id: 'wlan-guest', title: 'WLAN NURI-GUEST: WPA2-PSK, VLAN 40', points: 1, type: 'wireless', device: 'WLC1', ssid: 'NURI-GUEST', security: 'wpa2-psk', vlan: 40 },
    { id: 'staff1', title: 'STAFF1이 LAP1을 통해 NURI-STAFF에 연결(RADIUS 인증)', points: 2, type: 'wireless', device: 'STAFF1', ssid: 'NURI-STAFF', ap: 'LAP1', security: 'wpa2-ent' },
    { id: 'guest1', title: 'GUEST1이 LAP2를 통해 NURI-GUEST에 연결', points: 1, type: 'wireless', device: 'GUEST1', ssid: 'NURI-GUEST', ap: 'LAP2', security: 'wpa2-psk' },
    { id: 'staff1-ip', title: 'STAFF1 DHCP 주소(VLAN 10)', points: 1, type: 'hostIp', device: 'STAFF1', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'guest1-ip', title: 'GUEST1 DHCP 주소(VLAN 40)', points: 1, type: 'hostIp', device: 'GUEST1', dhcp: true, subnet: '10.20.40.0/24' },
    // 요구사항 4
    { id: 'v6routing', title: 'HQ-D1 ipv6 unicast-routing', points: 1, type: 'config', device: 'HQ-D1', match: '^ipv6 unicast-routing$' },
    ...[10, 20, 30].map((v) => ({ id: `v6svi${v}`, title: `HQ-D1 Vlan${v} FE80::1과 2001:db8:20:${v}::1`, points: 1, type: 'show', device: 'HQ-D1', command: 'show ipv6 interface brief', match: svi6(v) })),
    { id: 'slaac-10-1', title: 'PC10-1 SLAAC 주소와 게이트웨이', points: 1, type: 'show', device: 'PC10-1', command: 'ipv6config', match: slaac(10) },
    { id: 'slaac-20-2', title: 'PC20-2 SLAAC 주소와 게이트웨이', points: 1, type: 'show', device: 'PC20-2', command: 'ipv6config', match: slaac(20) },
    { id: 'slaac-30-1', title: 'PC30-1 SLAAC 주소와 게이트웨이', points: 1, type: 'show', device: 'PC30-1', command: 'ipv6config', match: slaac(30) },
    // 확인
    { id: 'p4-10-20', title: 'PC10-1 → PC20-2 (IPv4)', points: 1, type: 'ping', from: 'PC10-1', to: '10.20.20.22' },
    { id: 'p4-nms-30', title: 'NMS1 → PC30-2 (IPv4, VLAN 99 → 30)', points: 1, type: 'ping', from: 'NMS1', to: '10.20.30.22' },
    { id: 'p4-staff-srv', title: 'STAFF1 → SRV (무선 VLAN 10 → 99)', points: 1, type: 'ping', from: 'STAFF1', to: '10.20.99.10' },
    { id: 'p4-guest-gw', title: 'GUEST1 → 10.20.40.1', points: 1, type: 'ping', from: 'GUEST1', to: '10.20.40.1' },
    { id: 'p6-10-20', title: 'PC10-1 → PC20-2 (IPv6)', points: 2, type: 'ping', from: 'PC10-1', to: slaacOf('PC20-2', 20) },
    { id: 'p6-30-10', title: 'PC30-1 → PC10-2 (IPv6)', points: 1, type: 'ping', from: 'PC30-1', to: slaacOf('PC10-2', 10) },
    // 요구사항 5
    ...['HQ-D1', 'HQ-A1', 'HQ-A2'].map((d) => ({ id: `saved-${d.slice(3).toLowerCase()}`, title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
  ],
  solution: {
    config: {
      'HQ-D1': `ip routing
        interface Vlan10
        ip address 10.20.10.1 255.255.255.0
        no shutdown
        interface Vlan20
        ip address 10.20.20.1 255.255.255.0
        no shutdown
        interface Vlan30
        ip address 10.20.30.1 255.255.255.0
        no shutdown
        interface Vlan40
        ip address 10.20.40.1 255.255.255.0
        no shutdown
        interface FastEthernet0/1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        switchport nonegotiate
        switchport trunk native vlan 999
        switchport trunk allowed vlan 10,40,99
        exit
        ipv6 unicast-routing
        interface Vlan10
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:20:10::1/64
        interface Vlan20
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:20:20::1/64
        interface Vlan30
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:20:30::1/64`,
      'HQ-A1': `interface FastEthernet0/19
        switchport mode access
        switchport access vlan 99
        spanning-tree portfast
        spanning-tree bpduguard enable
        no shutdown`,
      'HQ-A2': `interface FastEthernet0/19
        switchport mode access
        switchport access vlan 99
        spanning-tree portfast
        spanning-tree bpduguard enable
        no shutdown`,
    },
    wireless: {
      LAP1: { mode: 'static', ip: '10.20.99.21/24', gateway: '10.20.99.1', wlcIp: '10.20.99.5' },
      LAP2: { mode: 'static', ip: '10.20.99.22/24', gateway: '10.20.99.1', wlcIp: '10.20.99.5' },
      WLC1: {
        mgmt: { ip: '10.20.99.5/24', gateway: '10.20.99.1', vlan: 99 },
        ifaces: [
          { name: 'staff', vlan: 10, ip: '10.20.10.5/24', gateway: '10.20.10.1' },
          { name: 'guest', vlan: 40, ip: '10.20.40.5/24', gateway: '10.20.40.1' },
        ],
        radius: [{ ip: '10.20.99.10', port: 1812, secret: RADIUS_KEY }],
        wlans: [
          { id: 1, profile: 'STAFF', ssid: 'NURI-STAFF', security: 'wpa2-ent', iface: 'staff' },
          { id: 2, profile: 'GUEST', ssid: 'NURI-GUEST', security: 'wpa2-psk', psk: GUEST_PSK, iface: 'guest' },
        ],
      },
    },
    hosts: Object.fromEntries(PCS.map((pc) => [pc, { ipv6: 'auto' }])),
    steps: ['HQ-D1', 'HQ-A1', 'HQ-A2'].map((device) => ({ device, exec: SAVE })),
  },
};
