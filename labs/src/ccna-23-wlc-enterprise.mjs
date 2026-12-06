// CCNA 23: WLC 와 경량 AP — DHCP 옵션 43 조인, WLAN-VLAN 대응, WPA2-Enterprise(RADIUS), WPA2-PSK
export default {
  id: 'ccna-23-wlc-enterprise',
  title: 'CCNA 23 — WLC 와 경량 AP, 직원 WPA2-Enterprise·손님 WPA2-PSK',
  track: 'CCNA',
  level: 3,
  minutes: 50,
  topics: ['WLC', '경량 AP(CAPWAP)', 'DHCP 옵션 43', '동적 인터페이스', 'WLAN', 'WPA2-Enterprise', 'RADIUS', 'WPA2-PSK', '트렁크'],
  task: `[상황] 사무실에 무선 LAN 컨트롤러 WLC1 과 경량 AP 두 대(LAP1, LAP2)를 설치한다. AP 는 VLAN 20 에서 DHCP 로 주소를 받고, 관리 VLAN 10 에 있는 WLC1 을 찾아 조인해야 한다. AP 와 WLC 가 서로 다른 서브넷에 있으므로 AP 는 DHCP 옵션 43 으로 WLC 주소를 받는다. 직원 무선(CORP-STAFF)은 RADIUS 서버 SRV 로 사용자 인증(WPA2-Enterprise)을 하고 VLAN 30 으로 나가며, 손님 무선(CORP-GUEST)은 공유 암호(WPA2-PSK)를 쓰고 VLAN 40 으로 나간다. 무선 사용자의 기본 게이트웨이와 DHCP 는 R1(라우터 온 어 스틱)이 맡는다.

R1 의 서브인터페이스, VLAN 30·40 용 DHCP 풀, SW1 의 VLAN 과 R1·SRV·AP 쪽 포트는 이미 설정되어 있다. WLC1, LAP, 노트북은 장비를 더블클릭해 여는 설정 창에서 구성한다. 퇴사자 노트북 OLD-NB 와 WEB 은 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| R1 | Gi0/0.10 | 10.10.10.1/24 | VLAN 10 관리 |
| R1 | Gi0/0.20 | 10.10.20.1/24 | VLAN 20 AP |
| R1 | Gi0/0.30 | 10.10.30.1/24 | VLAN 30 직원 무선, DHCP 풀 STAFF |
| R1 | Gi0/0.40 | 10.10.40.1/24 | VLAN 40 손님 무선, DHCP 풀 GUEST |
| R1 | Gi0/1 | 198.18.0.1/24 | 외부망 |
| WEB | Fa0 | 198.18.0.80/24, GW 198.18.0.1 | 외부 웹 서버 |
| SRV | Fa0 | 10.10.10.10/24, GW 10.10.10.1 | RADIUS(AAA) 서버, SW1 Fa0/2 (VLAN 10) |
| WLC1 | 관리 인터페이스 | 10.10.10.5/24, GW 10.10.10.1 | VLAN 10, SW1 Fa0/1 |
| WLC1 | 동적 인터페이스 staff | 10.10.30.5/24, GW 10.10.30.1 | VLAN 30 |
| WLC1 | 동적 인터페이스 guest | 10.10.40.5/24, GW 10.10.40.1 | VLAN 40 |
| LAP1, LAP2 | Gi0 | DHCP (10.10.20.0/24) | SW1 Fa0/3, Fa0/4 (VLAN 20) |
| STAFF-1, STAFF-2, GUEST-1 | 무선 | DHCP | |

[계정]
| 항목 | 값 |
|---|---|
| RADIUS 공유 비밀(WLC1 ↔ SRV) | Radius#Key1 |
| 직원 사용자 | kim / Kim#Pass1, lee / Lee#Pass2 |
| 손님 WLAN 암호 | GuestPass2026 |

[과제]
1. SW1 의 Fa0/1(WLC1 연결)을 802.1Q 트렁크로 만든다. VLAN 10, 30, 40 이 지나가야 한다.
2. R1 에 AP 용 DHCP 풀을 만든다: 네트워크 10.10.20.0/24, 기본 게이트웨이 10.10.20.1, 옵션 43 으로 WLC1 관리 주소를 준다. 옵션 값은 TLV 형식 hex 로 쓴다(유형 f1, 길이 04, 주소 4바이트: option 43 hex f104.0a0a.0a05).
3. WLC1 관리 인터페이스를 10.10.10.5/24, 게이트웨이 10.10.10.1, VLAN 10 으로 설정한다. VLAN 10 을 태그로 보내도 되고, SW1 트렁크의 native VLAN 을 10 으로 하고 태그 없이(VLAN 0) 보내도 된다.
4. WLC1 에 동적 인터페이스 staff(VLAN 30)와 guest(VLAN 40)를 주소표대로 만든다.
5. WLC1 에 RADIUS 서버 10.10.10.10(포트 1812, 공유 비밀 Radius#Key1)을 등록한다.
6. WLC1 에 WLAN 두 개를 만든다. WLAN ID 와 프로필 이름은 자유다.
   - SSID CORP-STAFF: 보안 WPA2-Enterprise, 인터페이스 staff
   - SSID CORP-GUEST: 보안 WPA2-PSK(암호 GuestPass2026), 인터페이스 guest
7. SRV 의 AAA 서비스를 켜고, RADIUS 클라이언트 WLC1(10.10.10.5, 키 Radius#Key1)과 직원 사용자 kim, lee 를 등록한다. 퇴사자 park 는 등록하지 않는다.
8. STAFF-1 은 kim, STAFF-2 는 lee 계정으로 CORP-STAFF 에 연결하고, GUEST-1 은 CORP-GUEST 에 연결한다. 세 노트북 모두 IP 설정을 DHCP 로 바꾼다.

[확인]
- WLC1 설정 창의 "AP·클라이언트" 탭에서 LAP1, LAP2 가 조인했는지, 노트북이 어느 AP·WLAN 으로 붙었는지 본다.
- STAFF-1 에서 netsh wlan show interfaces 로 Authentication WPA2-Enterprise 를 확인하고, ipconfig 로 10.10.30.0/24 주소를 받았는지 본다.
- STAFF-2 에서 SRV(10.10.10.10), GUEST-1 에서 WEB(198.18.0.80)로 ping 한다.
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
      interface GigabitEthernet0/0.10
      encapsulation dot1Q 10
      ip address 10.10.10.1 255.255.255.0
      interface GigabitEthernet0/0.20
      encapsulation dot1Q 20
      ip address 10.10.20.1 255.255.255.0
      interface GigabitEthernet0/0.30
      encapsulation dot1Q 30
      ip address 10.10.30.1 255.255.255.0
      interface GigabitEthernet0/0.40
      encapsulation dot1Q 40
      ip address 10.10.40.1 255.255.255.0
      interface GigabitEthernet0/1
      ip address 198.18.0.1 255.255.255.0
      no shutdown
      ip dhcp excluded-address 10.10.30.1 10.10.30.10
      ip dhcp excluded-address 10.10.40.1 10.10.40.10
      ip dhcp pool STAFF
      network 10.10.30.0 255.255.255.0
      default-router 10.10.30.1
      ip dhcp pool GUEST
      network 10.10.40.0 255.255.255.0
      default-router 10.10.40.1`);
    L.cfg('SW1', `hostname SW1
      vlan 10
      name MGMT
      vlan 20
      name AP
      vlan 30
      name STAFF
      vlan 40
      name GUEST
      interface GigabitEthernet0/1
      switchport mode trunk
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 10
      interface range FastEthernet0/3 - 4
      switchport mode access
      switchport access vlan 20`);
    L.host('WEB', { ip: '198.18.0.80/24', gw: '198.18.0.1' });
    L.host('SRV', { ip: '10.10.10.10/24', gw: '10.10.10.1' });
    L.wifi('OLD-NB', { ssid: 'CORP-STAFF', security: 'wpa2-ent', user: 'park', password: 'Park#Pass3' });
    L.host('OLD-NB', { dhcp: true });
  },
  checks: [
    { id: 'lap1', title: 'LAP1 이 WLC1 에 조인', points: 2, type: 'wireless', device: 'LAP1', wlc: 'WLC1' },
    { id: 'lap2', title: 'LAP2 가 WLC1 에 조인', points: 1, type: 'wireless', device: 'LAP2', wlc: 'WLC1' },
    { id: 'opt43', title: 'R1 DHCP 풀의 옵션 43', points: 1, type: 'config', device: 'R1', match: '^ip dhcp pool \\S+\\n(?: .*\\n)*? option 43 hex [0-9a-fA-F.]+$' },
    { id: 'wlan-staff', title: 'WLAN CORP-STAFF: WPA2-Enterprise, VLAN 30', points: 2, type: 'wireless', device: 'WLC1', ssid: 'CORP-STAFF', security: 'wpa2-ent', vlan: 30 },
    { id: 'wlan-guest', title: 'WLAN CORP-GUEST: WPA2-PSK, VLAN 40', points: 1, type: 'wireless', device: 'WLC1', ssid: 'CORP-GUEST', security: 'wpa2-psk', vlan: 40 },
    { id: 's1', title: 'STAFF-1 이 LAP1 을 통해 CORP-STAFF 에 연결(RADIUS 인증)', points: 2, type: 'wireless', device: 'STAFF-1', ssid: 'CORP-STAFF', ap: 'LAP1', security: 'wpa2-ent' },
    { id: 's2', title: 'STAFF-2 가 LAP2 를 통해 CORP-STAFF 에 연결', points: 2, type: 'wireless', device: 'STAFF-2', ssid: 'CORP-STAFF', ap: 'LAP2', security: 'wpa2-ent' },
    { id: 'g1', title: 'GUEST-1 이 CORP-GUEST 에 연결', points: 2, type: 'wireless', device: 'GUEST-1', ssid: 'CORP-GUEST', security: 'wpa2-psk' },
    { id: 's1-ip', title: 'STAFF-1 DHCP 주소(VLAN 30)', points: 1, type: 'hostIp', device: 'STAFF-1', dhcp: true, subnet: '10.10.30.0/24' },
    { id: 'g1-ip', title: 'GUEST-1 DHCP 주소(VLAN 40)', points: 1, type: 'hostIp', device: 'GUEST-1', dhcp: true, subnet: '10.10.40.0/24' },
    { id: 's2-srv', title: 'STAFF-2 → SRV', points: 1, type: 'ping', from: 'STAFF-2', to: '10.10.10.10' },
    { id: 'g1-web', title: 'GUEST-1 → WEB', points: 1, type: 'ping', from: 'GUEST-1', to: '198.18.0.80' },
    { id: 'old', title: '퇴사자 OLD-NB 는 연결되지 않음', points: 1, type: 'wireless', device: 'OLD-NB', expect: false },
  ],
  solution: {
    config: {
      SW1: `interface FastEthernet0/1
        switchport mode trunk
        switchport trunk allowed vlan 10,30,40`,
      R1: `ip dhcp excluded-address 10.10.20.1 10.10.20.10
        ip dhcp pool AP-POOL
        network 10.10.20.0 255.255.255.0
        default-router 10.10.20.1
        option 43 hex f104.0a0a.0a05`,
    },
    wireless: {
      WLC1: {
        mgmt: { ip: '10.10.10.5/24', gateway: '10.10.10.1', vlan: 10 },
        ifaces: [
          { name: 'staff', vlan: 30, ip: '10.10.30.5/24', gateway: '10.10.30.1' },
          { name: 'guest', vlan: 40, ip: '10.10.40.5/24', gateway: '10.10.40.1' },
        ],
        radius: [{ ip: '10.10.10.10', port: 1812, secret: 'Radius#Key1' }],
        wlans: [
          { id: 1, profile: 'STAFF', ssid: 'CORP-STAFF', security: 'wpa2-ent', iface: 'staff' },
          { id: 2, profile: 'GUEST', ssid: 'CORP-GUEST', security: 'wpa2-psk', psk: 'GuestPass2026', iface: 'guest' },
        ],
      },
      'STAFF-1': { ssid: 'CORP-STAFF', security: 'wpa2-ent', user: 'kim', password: 'Kim#Pass1' },
      'STAFF-2': { ssid: 'CORP-STAFF', security: 'wpa2-ent', user: 'lee', password: 'Lee#Pass2' },
      'GUEST-1': { ssid: 'CORP-GUEST', security: 'wpa2-psk', psk: 'GuestPass2026' },
    },
    hosts: { 'STAFF-1': { dhcp: true }, 'STAFF-2': { dhcp: true }, 'GUEST-1': { dhcp: true } },
    servers: {
      SRV: { aaa: { clients: [{ name: 'WLC1', ip: '10.10.10.5', key: 'Radius#Key1', proto: 'radius' }], users: [{ username: 'kim', password: 'Kim#Pass1' }, { username: 'lee', password: 'Lee#Pass2' }] } },
    },
  },
};
