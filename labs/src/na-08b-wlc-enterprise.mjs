// NA 8-2: WLC와 경량 AP — DHCP 옵션 43 조인, WLAN-VLAN 대응, WPA2-Enterprise(RADIUS), WPA2-PSK
export default {
  id: 'na-08b-wlc-enterprise',
  title: 'NA 8-2 — WLC와 경량 AP, 직원 WPA2-Enterprise·손님 WPA2-PSK',
  track: 'NA 기초·스위칭',
  level: 3,
  minutes: 50,
  topics: ['WLC', '경량 AP(CAPWAP)', 'DHCP 옵션 43', '동적 인터페이스', 'WLAN', 'WPA2-Enterprise', 'RADIUS', 'WPA2-PSK', '트렁크'],
  task: `[상황] 누리마켓 본사에 무선 LAN 컨트롤러 WLC1과 경량 AP 두 대(LAP1, LAP2)를 설치한다. AP는 관리 VLAN 99에서 DHCP로 주소를 받고, 서버 VLAN 100에 있는 WLC1을 찾아 조인해야 한다. AP와 WLC가 서로 다른 서브넷에 있으므로 AP는 DHCP 옵션 43으로 WLC 주소를 받는다. 직원 무선(NURI-STAFF)은 RADIUS 서버 SRV로 사용자 인증(WPA2-Enterprise)을 하고 영업 VLAN 10으로 나가며, 손님 무선(NURI-GUEST)은 공유 암호(WPA2-PSK)를 쓰고 VLAN 40으로 나간다. 무선 사용자의 기본 게이트웨이와 DHCP는 R1(라우터 온 어 스틱)이 맡는다.

R1의 서브인터페이스, VLAN 10·40 용 DHCP 풀, SW1의 VLAN과 R1·SRV·AP 쪽 포트는 이미 설정되어 있다. WLC1, LAP, 노트북은 장비를 더블클릭해 여는 설정 창에서 구성한다. 퇴사자 노트북 OLD-NB와 WEB은 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| R1 | Gi0/0.100 | 10.20.100.1/24 | VLAN 100 서버 |
| R1 | Gi0/0.99 | 10.20.99.1/24 | VLAN 99 관리(AP) |
| R1 | Gi0/0.10 | 10.20.10.1/24 | VLAN 10 직원 무선, DHCP 풀 STAFF |
| R1 | Gi0/0.40 | 10.20.40.1/24 | VLAN 40 손님 무선, DHCP 풀 GUEST |
| R1 | Gi0/1 | 203.0.113.1/24 | 외부망(ISP1 쪽) |
| WEB | Fa0 | 203.0.113.80/24, GW 203.0.113.1 | 외부 웹 서버 |
| SRV | Fa0 | 10.20.100.10/24, GW 10.20.100.1 | RADIUS(AAA) 서버, SW1 Fa0/2 (VLAN 100) |
| WLC1 | 관리 인터페이스 | 10.20.100.5/24, GW 10.20.100.1 | VLAN 100(서버), SW1 Fa0/1 |
| WLC1 | 동적 인터페이스 staff | 10.20.10.5/24, GW 10.20.10.1 | VLAN 10 |
| WLC1 | 동적 인터페이스 guest | 10.20.40.5/24, GW 10.20.40.1 | VLAN 40 |
| LAP1, LAP2 | Gi0 | DHCP (10.20.99.0/24) | SW1 Fa0/3, Fa0/4 (VLAN 99) |
| STAFF-1, STAFF-2, GUEST-1 | 무선 | DHCP | |

[계정]
| 항목 | 값 |
|---|---|
| RADIUS 공유 비밀(WLC1 ↔ SRV) | Radius#Key1 |
| 직원 사용자 | kim / Kim#Pass1, lee / Lee#Pass2 |
| 손님 WLAN 암호 | NuriGuest2026 |

[과제]
1. SW1의 Fa0/1(WLC1 연결)을 802.1Q 트렁크로 만든다. VLAN 10, 40, 100이 지나가야 한다.
2. R1에 AP 용 DHCP 풀을 만든다: 네트워크 10.20.99.0/24, 기본 게이트웨이 10.20.99.1, 옵션 43으로 WLC1 관리 주소를 준다. 옵션 값은 TLV 형식 hex로 쓴다(유형 f1, 길이 04, 주소 4바이트: option 43 hex f104.0a14.6405).
3. WLC1 관리 인터페이스를 10.20.100.5/24, 게이트웨이 10.20.100.1, VLAN 100으로 설정한다. VLAN 100을 태그로 보내도 되고, SW1 트렁크의 native VLAN을 100으로 하고 태그 없이(VLAN 0) 보내도 된다.
4. WLC1에 동적 인터페이스 staff(VLAN 10)와 guest(VLAN 40)를 주소표대로 만든다.
5. WLC1에 RADIUS 서버 10.20.100.10(포트 1812, 공유 비밀 Radius#Key1)을 등록한다.
6. WLC1에 WLAN 두 개를 만든다. WLAN ID와 프로필 이름은 자유다.
   - SSID NURI-STAFF: 보안 WPA2-Enterprise, 인터페이스 staff
   - SSID NURI-GUEST: 보안 WPA2-PSK(암호 NuriGuest2026), 인터페이스 guest
7. SRV의 AAA 서비스를 켜고, RADIUS 클라이언트 WLC1(10.20.100.5, 키 Radius#Key1)과 직원 사용자 kim, lee를 등록한다. 퇴사자 park는 등록하지 않는다.
8. STAFF-1은 kim, STAFF-2는 lee 계정으로 NURI-STAFF에 연결하고, GUEST-1은 NURI-GUEST에 연결한다. 세 노트북 모두 IP 설정을 DHCP로 바꾼다.

[확인]
- WLC1 설정 창의 "AP·클라이언트" 탭에서 LAP1, LAP2가 조인했는지, 노트북이 어느 AP·WLAN으로 붙었는지 본다.
- STAFF-1에서 netsh wlan show interfaces로 Authentication WPA2-Enterprise를 확인하고, ipconfig로 10.20.10.0/24 주소를 받았는지 본다.
- STAFF-2에서 SRV(10.20.100.10), GUEST-1에서 WEB(203.0.113.80)로 ping 한다.
- OLD-NB(park 계정)는 연결되지 않아야 한다.`,
  build(L) {
    L.dev('router', 'R1', 480, 80);
    L.dev('server', 'WEB', 760, 80);
    L.dev('switch', 'SW1', 480, 260);
    L.dev('wlc', 'WLC1', 200, 260);
    L.dev('server', 'SRV', 760, 260);
    L.dev('lap', 'LAP1', 300, 440);
    L.dev('lap', 'LAP2', 680, 440);
    L.dev('laptop', 'STAFF-1', 220, 600);
    L.dev('laptop', 'GUEST-1', 400, 600);
    L.dev('laptop', 'OLD-NB', 560, 620);
    L.dev('laptop', 'STAFF-2', 760, 600);
    L.link('R1', 'Gi0/0', 'SW1', 'Gi0/1');
    L.link('R1', 'Gi0/1', 'WEB', 'Fa0');
    L.link('WLC1', 'Gi0/1', 'SW1', 'Fa0/1');
    L.link('SRV', 'Fa0', 'SW1', 'Fa0/2');
    L.link('LAP1', 'Gi0', 'SW1', 'Fa0/3');
    L.link('LAP2', 'Gi0', 'SW1', 'Fa0/4');
    L.cfg('R1', `hostname R1
      interface GigabitEthernet0/0
      no shutdown
      interface GigabitEthernet0/0.100
      encapsulation dot1Q 100
      ip address 10.20.100.1 255.255.255.0
      interface GigabitEthernet0/0.99
      encapsulation dot1Q 99
      ip address 10.20.99.1 255.255.255.0
      interface GigabitEthernet0/0.10
      encapsulation dot1Q 10
      ip address 10.20.10.1 255.255.255.0
      interface GigabitEthernet0/0.40
      encapsulation dot1Q 40
      ip address 10.20.40.1 255.255.255.0
      interface GigabitEthernet0/1
      ip address 203.0.113.1 255.255.255.0
      no shutdown
      ip dhcp excluded-address 10.20.10.1 10.20.10.10
      ip dhcp excluded-address 10.20.40.1 10.20.40.10
      ip dhcp pool STAFF
      network 10.20.10.0 255.255.255.0
      default-router 10.20.10.1
      ip dhcp pool GUEST
      network 10.20.40.0 255.255.255.0
      default-router 10.20.40.1`);
    L.cfg('SW1', `hostname SW1
      vlan 100
      name SERVER
      vlan 99
      name MGMT
      vlan 10
      name SALES
      vlan 40
      name GUEST
      interface GigabitEthernet0/1
      switchport mode trunk
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 100
      interface range FastEthernet0/3 - 4
      switchport mode access
      switchport access vlan 99`);
    L.host('WEB', { ip: '203.0.113.80/24', gw: '203.0.113.1' });
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.wifi('OLD-NB', { ssid: 'NURI-STAFF', security: 'wpa2-ent', user: 'park', password: 'Park#Pass3' });
    L.host('OLD-NB', { dhcp: true });
  },
  checks: [
    { id: 'lap1', title: 'LAP1이 WLC1에 조인', points: 2, type: 'wireless', device: 'LAP1', wlc: 'WLC1' },
    { id: 'lap2', title: 'LAP2가 WLC1에 조인', points: 1, type: 'wireless', device: 'LAP2', wlc: 'WLC1' },
    { id: 'opt43', title: 'R1 DHCP 풀의 옵션 43', points: 1, type: 'config', device: 'R1', match: '^ip dhcp pool \\S+\\n(?: .*\\n)*? option 43 hex [0-9a-fA-F.]+$' },
    { id: 'wlan-staff', title: 'WLAN NURI-STAFF: WPA2-Enterprise, VLAN 10', points: 2, type: 'wireless', device: 'WLC1', ssid: 'NURI-STAFF', security: 'wpa2-ent', vlan: 10 },
    { id: 'wlan-guest', title: 'WLAN NURI-GUEST: WPA2-PSK, VLAN 40', points: 1, type: 'wireless', device: 'WLC1', ssid: 'NURI-GUEST', security: 'wpa2-psk', vlan: 40 },
    { id: 's1', title: 'STAFF-1이 LAP1을 통해 NURI-STAFF에 연결(RADIUS 인증)', points: 2, type: 'wireless', device: 'STAFF-1', ssid: 'NURI-STAFF', ap: 'LAP1', security: 'wpa2-ent' },
    { id: 's2', title: 'STAFF-2가 LAP2를 통해 NURI-STAFF에 연결', points: 2, type: 'wireless', device: 'STAFF-2', ssid: 'NURI-STAFF', ap: 'LAP2', security: 'wpa2-ent' },
    { id: 'g1', title: 'GUEST-1이 NURI-GUEST에 연결', points: 2, type: 'wireless', device: 'GUEST-1', ssid: 'NURI-GUEST', security: 'wpa2-psk' },
    { id: 's1-ip', title: 'STAFF-1 DHCP 주소(VLAN 10)', points: 1, type: 'hostIp', device: 'STAFF-1', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'g1-ip', title: 'GUEST-1 DHCP 주소(VLAN 40)', points: 1, type: 'hostIp', device: 'GUEST-1', dhcp: true, subnet: '10.20.40.0/24' },
    { id: 's2-srv', title: 'STAFF-2 → SRV', points: 1, type: 'ping', from: 'STAFF-2', to: '10.20.100.10' },
    { id: 'g1-web', title: 'GUEST-1 → WEB', points: 1, type: 'ping', from: 'GUEST-1', to: '203.0.113.80' },
    { id: 'old', title: '퇴사자 OLD-NB는 연결되지 않음', points: 1, type: 'wireless', device: 'OLD-NB', expect: false },
  ],
  solution: {
    config: {
      SW1: `interface FastEthernet0/1
        switchport mode trunk
        switchport trunk allowed vlan 10,40,100`,
      R1: `ip dhcp excluded-address 10.20.99.1 10.20.99.10
        ip dhcp pool AP-POOL
        network 10.20.99.0 255.255.255.0
        default-router 10.20.99.1
        option 43 hex f104.0a14.6405`,
    },
    wireless: {
      WLC1: {
        mgmt: { ip: '10.20.100.5/24', gateway: '10.20.100.1', vlan: 100 },
        ifaces: [
          { name: 'staff', vlan: 10, ip: '10.20.10.5/24', gateway: '10.20.10.1' },
          { name: 'guest', vlan: 40, ip: '10.20.40.5/24', gateway: '10.20.40.1' },
        ],
        radius: [{ ip: '10.20.100.10', port: 1812, secret: 'Radius#Key1' }],
        wlans: [
          { id: 1, profile: 'STAFF', ssid: 'NURI-STAFF', security: 'wpa2-ent', iface: 'staff' },
          { id: 2, profile: 'GUEST', ssid: 'NURI-GUEST', security: 'wpa2-psk', psk: 'NuriGuest2026', iface: 'guest' },
        ],
      },
      'STAFF-1': { ssid: 'NURI-STAFF', security: 'wpa2-ent', user: 'kim', password: 'Kim#Pass1' },
      'STAFF-2': { ssid: 'NURI-STAFF', security: 'wpa2-ent', user: 'lee', password: 'Lee#Pass2' },
      'GUEST-1': { ssid: 'NURI-GUEST', security: 'wpa2-psk', psk: 'NuriGuest2026' },
    },
    hosts: { 'STAFF-1': { dhcp: true }, 'STAFF-2': { dhcp: true }, 'GUEST-1': { dhcp: true } },
    servers: {
      SRV: { aaa: { clients: [{ name: 'WLC1', ip: '10.20.100.5', key: 'Radius#Key1', proto: 'radius' }], users: [{ username: 'kim', password: 'Kim#Pass1' }, { username: 'lee', password: 'Lee#Pass2' }] } },
    },
  },
};
