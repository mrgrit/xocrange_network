// NE E-03: 무선 LAN 통합 (4시간 종합 과제)
// 매장 무선 공유기, 회의실 단독 AP(SSID 두 개 → VLAN 두 개, WPA2-Enterprise, 숨긴 SSID),
// WLC와 경량 AP 두 대(DHCP 옵션 43), 서버 DHCP·RADIUS, 손님 VLAN 격리 ACL.
import { ifLine, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['wired', '1. 유선 스위칭'],
  ['shop', '2. 매장 무선 공유기'],
  ['conf', '3. 회의실 AP'],
  ['wlc', '4. WLC와 경량 AP'],
  ['sec', '5. 서비스와 손님 격리'],
];

const checks = [
  // 1. 유선
  { id: 'sw1-lap-vlan', part: 'wired', title: 'SW1 Fa0/1·Fa0/2가 VLAN 99 access', points: 2, type: 'vlan', device: 'SW1', vlan: 99, name: 'AP-MGMT', ports: ['Fa0/1', 'Fa0/2'] },
  { id: 'sw1-trunk', part: 'wired', title: 'SW1 Gi0/1 트렁크', points: 1, type: 'trunk', device: 'SW1', port: 'Gi0/1' },
  { id: 'sw2-ap-trunk', part: 'wired', title: 'SW2 Fa0/1(AP1) 트렁크', points: 2, type: 'trunk', device: 'SW2', port: 'Fa0/1' },
  { id: 'sw2-native', part: 'wired', title: 'SW2 Fa0/1 native VLAN 99', points: 2, type: 'show', device: 'SW2', command: 'show interfaces trunk', match: '^Fa0/1\\s+on\\s+802\\.1q\\s+trunking\\s+99\\s*$' },
  { id: 'sw2-allowed', part: 'wired', title: 'SW2 Fa0/1 허용 VLAN 10,30,99', points: 2, type: 'config', device: 'SW2', match: ifLine('FastEthernet0/1', 'switchport trunk allowed vlan 10,30,99') },
  { id: 'mls-wlc-trunk', part: 'wired', title: 'MLS1 Fa0/1(WLC1) 트렁크', points: 2, type: 'trunk', device: 'MLS1', port: 'Fa0/1' },
  { id: 'mls-wlc-allowed', part: 'wired', title: 'MLS1 Fa0/1 허용 VLAN 10,20,100', points: 2, type: 'config', device: 'MLS1', match: ifLine('FastEthernet0/1', 'switchport trunk allowed vlan 10,20,100') },
  { id: 'mls1-saved', part: 'wired', title: 'MLS1 설정 저장', points: 2, type: 'saved', device: 'MLS1' },
  { id: 'sw1-saved', part: 'wired', title: 'SW1 설정 저장', points: 1, type: 'saved', device: 'SW1' },
  { id: 'sw2-saved', part: 'wired', title: 'SW2 설정 저장', points: 2, type: 'saved', device: 'SW2' },
  // 2. 매장
  { id: 'shop-ssid', part: 'shop', title: 'WR-SHOP SSID WS-SHOP, WPA2-PSK, 채널 1', points: 3, type: 'wireless', device: 'WR-SHOP', ssid: 'WS-SHOP', security: 'wpa2-psk', channel: 1 },
  { id: 'shop-nb', part: 'shop', title: 'SHOP-NB가 WR-SHOP의 WS-SHOP에 연결', points: 3, type: 'wireless', device: 'SHOP-NB', ssid: 'WS-SHOP', ap: 'WR-SHOP', security: 'wpa2-psk' },
  { id: 'shop-nb-ip', part: 'shop', title: 'SHOP-NB DHCP 주소(192.168.10.0/24)', points: 2, type: 'hostIp', device: 'SHOP-NB', dhcp: true, subnet: '192.168.10.0/24' },
  { id: 'shop-range', part: 'shop', title: '매장 DHCP 범위 .50 ~ .79', points: 2, type: 'show', device: 'SHOP-NB', command: 'ipconfig', match: 'IPv4 Address[. ]*: 192\\.168\\.10\\.([5-7]\\d)$' },
  { id: 'shop-pc-ip', part: 'shop', title: 'SHOP-PC(유선) DHCP 주소', points: 1, type: 'hostIp', device: 'SHOP-PC', dhcp: true, subnet: '192.168.10.0/24' },
  { id: 'shop-dns', part: 'shop', title: 'SHOP-NB → www.ws.example', points: 3, type: 'show', device: 'SHOP-NB', command: 'ping www.ws.example', match: 'Reply from 198\\.51\\.100\\.100' },
  { id: 'shop-pc-inet', part: 'shop', title: 'SHOP-PC → INET (WAN 정적 주소, NAT)', points: 2, type: 'ping', from: 'SHOP-PC', to: '198.51.100.100' },
  // 3. 회의실 AP
  { id: 'ap-conf', part: 'conf', title: 'AP1 SSID WS-CONF: WPA2-Enterprise, VLAN 30', points: 3, type: 'wireless', device: 'AP1', ssid: 'WS-CONF', security: 'wpa2-ent', vlan: 30 },
  { id: 'ap-board', part: 'conf', title: 'AP1 SSID WS-BOARD: WPA2-PSK, VLAN 10, 숨김', points: 3, type: 'wireless', device: 'AP1', ssid: 'WS-BOARD', security: 'wpa2-psk', vlan: 10, hidden: true },
  { id: 'ap-mgmt', part: 'conf', title: 'MLS1 → AP1 관리 주소 172.16.99.10', points: 1, type: 'ping', from: 'MLS1', to: '172.16.99.10' },
  { id: 'conf-nb', part: 'conf', title: 'CONF-NB가 AP1의 WS-CONF에 연결(RADIUS 인증)', points: 3, type: 'wireless', device: 'CONF-NB', ssid: 'WS-CONF', ap: 'AP1', security: 'wpa2-ent' },
  { id: 'conf-nb-ip', part: 'conf', title: 'CONF-NB DHCP 주소(VLAN 30)', points: 2, type: 'hostIp', device: 'CONF-NB', dhcp: true, subnet: '172.16.30.0/24' },
  { id: 'board-nb', part: 'conf', title: 'BOARD-NB가 숨긴 SSID WS-BOARD에 연결', points: 2, type: 'wireless', device: 'BOARD-NB', ssid: 'WS-BOARD', ap: 'AP1', security: 'wpa2-psk' },
  { id: 'board-nb-ip', part: 'conf', title: 'BOARD-NB DHCP 주소(VLAN 10)', points: 2, type: 'hostIp', device: 'BOARD-NB', dhcp: true, subnet: '172.16.10.0/24' },
  { id: 'conf-srv', part: 'conf', title: 'CONF-NB → SRV1', points: 2, type: 'ping', from: 'CONF-NB', to: '172.16.100.10' },
  // 4. WLC·LAP
  { id: 'lap1', part: 'wlc', title: 'LAP1이 WLC1에 가입', points: 3, type: 'wireless', device: 'LAP1', wlc: 'WLC1' },
  { id: 'lap2', part: 'wlc', title: 'LAP2가 WLC1에 가입', points: 2, type: 'wireless', device: 'LAP2', wlc: 'WLC1' },
  { id: 'opt43', part: 'wlc', title: 'MLS1 AP 풀의 옵션 43', points: 2, type: 'config', device: 'MLS1', match: '^ip dhcp pool \\S+\\n(?: .*\\n)*? option 43 hex [0-9a-fA-F.]+$' },
  { id: 'wlan-staff', part: 'wlc', title: 'WLAN WS-STAFF: WPA2-Enterprise, VLAN 10', points: 3, type: 'wireless', device: 'WLC1', ssid: 'WS-STAFF', security: 'wpa2-ent', vlan: 10 },
  { id: 'wlan-guest', part: 'wlc', title: 'WLAN WS-GUEST: WPA2-PSK, VLAN 20', points: 2, type: 'wireless', device: 'WLC1', ssid: 'WS-GUEST', security: 'wpa2-psk', vlan: 20 },
  { id: 'staff-nb', part: 'wlc', title: 'STAFF-NB가 LAP1을 거쳐 WS-STAFF에 연결', points: 3, type: 'wireless', device: 'STAFF-NB', ssid: 'WS-STAFF', ap: 'LAP1', security: 'wpa2-ent' },
  { id: 'guest-nb', part: 'wlc', title: 'GUEST-NB가 LAP2를 거쳐 WS-GUEST에 연결', points: 3, type: 'wireless', device: 'GUEST-NB', ssid: 'WS-GUEST', ap: 'LAP2', security: 'wpa2-psk' },
  { id: 'staff-nb-ip', part: 'wlc', title: 'STAFF-NB DHCP 주소(VLAN 10)', points: 2, type: 'hostIp', device: 'STAFF-NB', dhcp: true, subnet: '172.16.10.0/24' },
  { id: 'guest-nb-ip', part: 'wlc', title: 'GUEST-NB DHCP 주소(VLAN 20)', points: 2, type: 'hostIp', device: 'GUEST-NB', dhcp: true, subnet: '172.16.20.0/24' },
  { id: 'staff-srv', part: 'wlc', title: 'STAFF-NB → SRV1', points: 2, type: 'ping', from: 'STAFF-NB', to: '172.16.100.10' },
  // 5. 서비스·격리
  { id: 'staff-range', part: 'sec', title: '서버 DHCP 풀 STAFF가 .100부터', points: 2, type: 'show', device: 'STAFF-NB', command: 'ipconfig', match: 'IPv4 Address[. ]*: 172\\.16\\.10\\.1\\d\\d$' },
  { id: 'helper30', part: 'sec', title: 'MLS1 VLAN 30 SVI DHCP 릴레이', points: 1, type: 'config', device: 'MLS1', match: ifLine('Vlan30', 'ip helper-address 172\\.16\\.100\\.10') },
  { id: 'ap-excl', part: 'sec', title: 'AP 풀 .1 ~ .20 제외', points: 1, type: 'config', device: 'MLS1', match: '^ip dhcp excluded-address 172\\.16\\.99\\.1 172\\.16\\.99\\.20$' },
  { id: 'retired', part: 'sec', title: '퇴직자 OUT-NB(kang)는 WS-STAFF에 연결되지 않음', points: 2, type: 'wireless', device: 'OUT-NB', expect: false },
  { id: 'staff-dns', part: 'sec', title: 'STAFF-NB → www.ws.example', points: 2, type: 'show', device: 'STAFF-NB', command: 'ping www.ws.example', match: 'Reply from 198\\.51\\.100\\.100' },
  { id: 'staff-web', part: 'sec', title: 'STAFF-NB → INET HTTP', points: 2, type: 'tcp', from: 'STAFF-NB', to: '198.51.100.100', port: 80 },
  { id: 'guest-web', part: 'sec', title: 'GUEST-NB → INET HTTP', points: 4, type: 'tcp', from: 'GUEST-NB', to: '198.51.100.100', port: 80 },
  { id: 'guest-dns', part: 'sec', title: 'GUEST-NB → www.ws.example', points: 2, type: 'show', device: 'GUEST-NB', command: 'ping www.ws.example', match: 'Reply from 198\\.51\\.100\\.100' },
  { id: 'guest-deny-srv', part: 'sec', title: 'GUEST-NB → SRV1 차단', points: 4, type: 'ping', from: 'GUEST-NB', to: '172.16.100.10', expect: false },
  { id: 'guest-deny-conf', part: 'sec', title: 'GUEST-NB → 172.16.30.1 차단', points: 2, type: 'ping', from: 'GUEST-NB', to: '172.16.30.1', expect: false },
  { id: 'guest-acl-where', part: 'sec', title: '손님 ACL을 MLS1 VLAN 20 SVI in에 적용', points: 2, type: 'config', device: 'MLS1', match: ifLine('Vlan20', 'ip access-group \\S+ in') },
];

export default {
  id: 'ne-e03-wireless',
  title: 'NE E-03 — 무선 LAN 통합',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['무선 공유기', 'WPA2-PSK', '단독 AP', 'SSID-VLAN 대응', '숨긴 SSID', 'WLC', '경량 AP', 'DHCP 옵션 43', 'WPA2-Enterprise', 'RADIUS', '서버 DHCP·릴레이', '트렁크 native VLAN', '손님망 격리 ACL'],
  task: `[과제 안내] 제한 시간 4시간. 본사 무선(WLC와 경량 AP), 회의실 단독 AP, 매장 무선 공유기를 한 번에 정비한다. 이미 구성된 것: EDGE(인터넷 연결과 PAT), MLS1의 VLAN·SVI·라우팅, MLS1과 SW1·SW2 사이 트렁크, 서버 주소. ISP·INET은 통신사 장비이므로 수정하지 않는다. 노트북 OUT-NB는 퇴직자 장비이므로 수정하지 않는다. 무선 장비(WR-SHOP, AP1, WLC1, LAP)와 노트북은 장비를 더블클릭해 여는 설정 창에서 구성한다. 배점은 맨 아래 표와 같다.

[주소]
| VLAN | 이름 | 서브넷 | 게이트웨이(MLS1 SVI) | 용도 |
|---|---|---|---|---|
| 10 | STAFF | 172.16.10.0/24 | 172.16.10.1 | 직원 무선 |
| 20 | GUEST | 172.16.20.0/24 | 172.16.20.1 | 손님 무선 |
| 30 | CONF | 172.16.30.0/24 | 172.16.30.1 | 회의실 무선 |
| 99 | AP-MGMT | 172.16.99.0/24 | 172.16.99.1 | AP 관리 |
| 100 | SERVER | 172.16.100.0/24 | 172.16.100.1 | 서버·WLC |

| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| SRV1 | Fa0 | 172.16.100.10/24 | DHCP·RADIUS 서버, MLS1 Fa0/2 |
| WLC1 | 관리 | 172.16.100.5/24, GW 172.16.100.1, VLAN 100(태그) | MLS1 Fa0/1 |
| WLC1 | 동적 staff / guest | 172.16.10.5/24 (VLAN 10) / 172.16.20.5/24 (VLAN 20) | 게이트웨이는 각 VLAN의 .1 |
| AP1 | 관리 | 172.16.99.10/24, GW 172.16.99.1 | SW2 Fa0/1, 태그 없이 |
| LAP1, LAP2 | Gi0 | DHCP (172.16.99.0/24) | SW1 Fa0/1, Fa0/2 |
| WR-SHOP | Internet0 | 203.0.113.6/30, GW 203.0.113.5 | ISP Gi0/2 |
| WR-SHOP | LAN | 192.168.10.1/24 | 매장 |
| INET | Fa0 | 198.51.100.100/24 | 인터넷 웹·DNS 서버 |

[계정·키]
| 항목 | 값 |
|---|---|
| RADIUS 공유 키(WLC1·AP1 ↔ SRV1, 포트 1812) | WsRad#2026 |
| 직원 사용자 | hong / Hong#2026 (STAFF-NB), choi / Choi#2026 (CONF-NB) |
| WS-GUEST 암호 | Guest#2026 |
| WS-BOARD 암호 | Board#2026 |
| WS-SHOP 암호 | Shop#2026 |
| 공용 DNS | 198.51.100.100 (www.ws.example) |

[요구사항]
1. 유선 스위칭
   - SW1: VLAN 99 이름 AP-MGMT를 만들고 Fa0/1·Fa0/2(LAP)를 VLAN 99 access로 둔다. Gi0/1(MLS1 쪽)은 트렁크로 한다.
   - SW2: VLAN 10·30·99를 이름표대로 만들고 Gi0/1(MLS1 쪽)은 트렁크로 한다. Fa0/1(AP1)은 802.1Q 트렁크로 하고, native VLAN은 99, 허용 VLAN은 10,30,99만 둔다.
   - MLS1 Fa0/1(WLC1)은 802.1Q 트렁크로 하고 허용 VLAN은 10,20,100만 둔다.
   - MLS1, SW1, SW2의 설정을 저장한다.
2. 매장 무선 공유기 WR-SHOP
   - WAN은 정적 주소(주소표), DNS 198.51.100.100. LAN 192.168.10.1/24, DHCP는 192.168.10.50부터 30개, DNS 198.51.100.100. NAT를 켠다.
   - SSID WS-SHOP, WPA2-PSK, 채널 1.
   - SHOP-NB는 무선으로, SHOP-PC는 유선(Ethernet1)으로 DHCP 주소를 받는다.
3. 회의실 단독 AP AP1
   - 관리 주소는 주소표대로 정적으로 두고, 채널 11을 쓴다.
   - SSID WS-CONF: WPA2-Enterprise, VLAN 30, RADIUS 서버 SRV1.
   - SSID WS-BOARD: WPA2-PSK, VLAN 10, 방송하지 않는다(숨김).
   - CONF-NB는 choi 계정으로 WS-CONF에, BOARD-NB는 WS-BOARD에 연결하고 DHCP로 주소를 받는다.
4. WLC와 경량 AP
   - MLS1에 AP용 DHCP 풀(VLAN 99, 게이트웨이 172.16.99.1)을 만들고 172.16.99.1 ~ 172.16.99.20은 나눠 주지 않는다. AP가 다른 서브넷의 WLC1을 찾도록 옵션 43(TLV, 유형 f1)으로 WLC1 관리 주소를 준다.
   - WLC1에 관리 인터페이스, 동적 인터페이스 staff·guest, RADIUS 서버 SRV1을 주소표대로 설정한다.
   - WLC1 WLAN: SSID WS-STAFF(WPA2-Enterprise, 인터페이스 staff), SSID WS-GUEST(WPA2-PSK, 인터페이스 guest). WLAN ID·프로필 이름은 자유다.
   - LAP1·LAP2가 WLC1에 가입해야 한다. STAFF-NB는 hong 계정으로 WS-STAFF에, GUEST-NB는 WS-GUEST에 연결하고 DHCP로 주소를 받는다.
5. 서비스와 손님 격리
   - SRV1의 DHCP 서비스에 풀 세 개를 만든다: STAFF(172.16.10.100부터 100개), GUEST(172.16.20.100부터 100개), CONF(172.16.30.100부터 100개). 게이트웨이는 각 VLAN의 .1, DNS는 198.51.100.100.
   - MLS1의 VLAN 10·20·30 SVI는 DHCP 요청을 SRV1로 중계한다.
   - SRV1의 AAA 서비스를 켜고 RADIUS 클라이언트 WLC1·AP1(키 WsRad#2026)과 직원 사용자 hong, choi를 등록한다. 퇴직자 kang은 등록하지 않는다.
   - 손님 VLAN 20에서 사내 대역 172.16.0.0/16으로 가는 IP는 모두 막고 나머지(인터넷)는 허용한다. 확장 ACL을 출발지에 가장 가까운 L3 인터페이스에 건다.

[확인]
- 노트북에서 netsh wlan show interfaces(SSID·AP), ipconfig(서브넷), ping www.ws.example
- WLC1 설정 창의 AP·클라이언트 목록, AP1 설정 창의 SSID·VLAN
- SW2·MLS1에서 show interfaces trunk, MLS1에서 show ip dhcp pool, show access-lists
- GUEST-NB에서 SRV1 ping 실패, INET 웹(TCP 80) 접속 성공

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 100, 60);
    L.dev('router', 'ISP', 340, 60);
    L.dev('router', 'EDGE', 560, 60);
    L.dev('wrouter', 'WR-SHOP', 1160, 160);
    L.dev('pc', 'SHOP-PC', 1040, 330);
    L.dev('laptop', 'SHOP-NB', 1220, 330);
    L.dev('wlc', 'WLC1', 300, 200);
    L.dev('l3switch', 'MLS1', 560, 200);
    L.dev('server', 'SRV1', 800, 200);
    L.dev('switch', 'SW1', 380, 360);
    L.dev('switch', 'SW2', 780, 360);
    L.dev('lap', 'LAP1', 240, 500);
    L.dev('lap', 'LAP2', 520, 500);
    L.dev('ap', 'AP1', 840, 520);
    L.dev('laptop', 'STAFF-NB', 200, 640);
    L.dev('laptop', 'OUT-NB', 340, 680);
    L.dev('laptop', 'GUEST-NB', 560, 640);
    L.dev('laptop', 'CONF-NB', 780, 660);
    L.dev('laptop', 'BOARD-NB', 920, 660);
    L.link('INET', 'Fa0', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'EDGE', 'Gi0/1');
    L.link('ISP', 'Gi0/2', 'WR-SHOP', 'Internet0');
    L.link('SHOP-PC', 'Fa0', 'WR-SHOP', 'Ethernet1');
    L.link('EDGE', 'Gi0/0', 'MLS1', 'Gi0/1');
    L.link('WLC1', 'Gi0/1', 'MLS1', 'Fa0/1');
    L.link('SRV1', 'Fa0', 'MLS1', 'Fa0/2');
    L.link('MLS1', 'Fa0/3', 'SW1', 'Gi0/1');
    L.link('MLS1', 'Fa0/4', 'SW2', 'Gi0/1');
    L.link('LAP1', 'Gi0', 'SW1', 'Fa0/1');
    L.link('LAP2', 'Gi0', 'SW1', 'Fa0/2');
    L.link('AP1', 'Gi0', 'SW2', 'Fa0/1');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 198.51.100.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 203.0.113.5 255.255.255.252
      no shutdown`);
    L.cfg('EDGE', `hostname EDGE
      interface GigabitEthernet0/0
      ip address 10.1.1.1 255.255.255.252
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      ip route 172.16.0.0 255.255.0.0 10.1.1.2
      access-list 1 permit 172.16.0.0 0.0.255.255
      ip nat inside source list 1 interface GigabitEthernet0/1 overload`);
    L.cfg('MLS1', `hostname MLS1
      ip routing
      vlan 10
      name STAFF
      vlan 20
      name GUEST
      vlan 30
      name CONF
      vlan 99
      name AP-MGMT
      vlan 100
      name SERVER
      interface GigabitEthernet0/1
      no switchport
      ip address 10.1.1.2 255.255.255.252
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 100
      interface range FastEthernet0/3 - 4
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface Vlan10
      ip address 172.16.10.1 255.255.255.0
      interface Vlan20
      ip address 172.16.20.1 255.255.255.0
      interface Vlan30
      ip address 172.16.30.1 255.255.255.0
      interface Vlan99
      ip address 172.16.99.1 255.255.255.0
      interface Vlan100
      ip address 172.16.100.1 255.255.255.0
      ip route 0.0.0.0 0.0.0.0 10.1.1.1`);
    L.cfg('SW1', 'hostname SW1');
    L.cfg('SW2', 'hostname SW2');
    L.host('INET', { ip: '198.51.100.100/24', gw: '198.51.100.1' });
    L.server('INET', { http: true, dns: [{ name: 'www.ws.example', value: '198.51.100.100' }] });
    L.host('SRV1', { ip: '172.16.100.10/24', gw: '172.16.100.1' });
    L.wifi('OUT-NB', { ssid: 'WS-STAFF', security: 'wpa2-ent', user: 'kang', password: 'Kang#2026' });
    L.host('OUT-NB', { dhcp: true });
  },
  checks,
  solution: {
    config: {
      SW1: `vlan 99
        name AP-MGMT
        interface range FastEthernet0/1 - 2
        switchport mode access
        switchport access vlan 99
        interface GigabitEthernet0/1
        switchport mode trunk
        do write memory`,
      SW2: `vlan 10
        name STAFF
        vlan 30
        name CONF
        vlan 99
        name AP-MGMT
        interface GigabitEthernet0/1
        switchport mode trunk
        interface FastEthernet0/1
        switchport mode trunk
        switchport trunk native vlan 99
        switchport trunk allowed vlan 10,30,99
        do write memory`,
      MLS1: `interface FastEthernet0/1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        switchport trunk allowed vlan 10,20,100
        ip dhcp excluded-address 172.16.99.1 172.16.99.20
        ip dhcp pool AP-POOL
        network 172.16.99.0 255.255.255.0
        default-router 172.16.99.1
        option 43 hex f104.ac10.6405
        interface Vlan10
        ip helper-address 172.16.100.10
        interface Vlan20
        ip helper-address 172.16.100.10
        interface Vlan30
        ip helper-address 172.16.100.10
        ip access-list extended GUEST-IN
        deny ip 172.16.20.0 0.0.0.255 172.16.0.0 0.0.255.255
        permit ip any any
        interface Vlan20
        ip access-group GUEST-IN in
        do write memory`,
    },
    servers: {
      SRV1: {
        dhcp: [
          { name: 'STAFF', gateway: '172.16.10.1', dns: '198.51.100.100', start: '172.16.10.100', mask: '255.255.255.0', max: 100 },
          { name: 'GUEST', gateway: '172.16.20.1', dns: '198.51.100.100', start: '172.16.20.100', mask: '255.255.255.0', max: 100 },
          { name: 'CONF', gateway: '172.16.30.1', dns: '198.51.100.100', start: '172.16.30.100', mask: '255.255.255.0', max: 100 },
        ],
        aaa: {
          clients: [{ name: 'WLC1', ip: '172.16.100.5', key: 'WsRad#2026', proto: 'radius' }, { name: 'AP1', ip: '172.16.99.10', key: 'WsRad#2026', proto: 'radius' }],
          users: [{ username: 'hong', password: 'Hong#2026' }, { username: 'choi', password: 'Choi#2026' }],
        },
      },
    },
    wireless: {
      'WR-SHOP': {
        wan: { mode: 'static', ip: '203.0.113.6/30', gateway: '203.0.113.5', dns: '198.51.100.100' },
        lan: { ip: '192.168.10.1/24' },
        dhcp: { enabled: true, start: '192.168.10.50', count: 30, dns: '198.51.100.100' },
        nat: true,
        radio: { enabled: true, ssid: 'WS-SHOP', security: 'wpa2-psk', psk: 'Shop#2026', channel: 1 },
      },
      AP1: {
        mgmt: { mode: 'static', ip: '172.16.99.10/24', gateway: '172.16.99.1' },
        channel: 11,
        nativeVlan: 99,
        ssids: [
          { ssid: 'WS-CONF', security: 'wpa2-ent', vlan: 30 },
          { ssid: 'WS-BOARD', security: 'wpa2-psk', psk: 'Board#2026', vlan: 10, hidden: true },
        ],
        radius: { ip: '172.16.100.10', secret: 'WsRad#2026' },
      },
      WLC1: {
        mgmt: { ip: '172.16.100.5/24', gateway: '172.16.100.1', vlan: 100 },
        ifaces: [
          { name: 'staff', vlan: 10, ip: '172.16.10.5/24', gateway: '172.16.10.1' },
          { name: 'guest', vlan: 20, ip: '172.16.20.5/24', gateway: '172.16.20.1' },
        ],
        radius: [{ ip: '172.16.100.10', port: 1812, secret: 'WsRad#2026' }],
        wlans: [
          { id: 1, profile: 'STAFF', ssid: 'WS-STAFF', security: 'wpa2-ent', iface: 'staff' },
          { id: 2, profile: 'GUEST', ssid: 'WS-GUEST', security: 'wpa2-psk', psk: 'Guest#2026', iface: 'guest' },
        ],
      },
      'SHOP-NB': { ssid: 'WS-SHOP', security: 'wpa2-psk', psk: 'Shop#2026' },
      'CONF-NB': { ssid: 'WS-CONF', security: 'wpa2-ent', user: 'choi', password: 'Choi#2026' },
      'BOARD-NB': { ssid: 'WS-BOARD', security: 'wpa2-psk', psk: 'Board#2026' },
      'STAFF-NB': { ssid: 'WS-STAFF', security: 'wpa2-ent', user: 'hong', password: 'Hong#2026' },
      'GUEST-NB': { ssid: 'WS-GUEST', security: 'wpa2-psk', psk: 'Guest#2026' },
    },
    hosts: {
      'SHOP-NB': { dhcp: true }, 'SHOP-PC': { dhcp: true }, 'CONF-NB': { dhcp: true }, 'BOARD-NB': { dhcp: true },
      'STAFF-NB': { dhcp: true }, 'GUEST-NB': { dhcp: true },
    },
  },
};
