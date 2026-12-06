// ND 4-2: 창고 스캐너 무선 붙이기 — VLAN 40 추가, HSRP·릴레이, WLC·경량 AP(옵션 43), WPA2-PSK (가지 실습)
// 시작 상태: 연작 3단계(nd-04a-services) 정답 = buildStage(L, 4)에 WLC1, LAP1·LAP2, 스캐너 노트북 2대를 더한 것.
// AP용 풀은 CORE1의 IOS DHCP 서버로 만들어 option 43 hex(TLV)를 연습한다(서버 DHCP 풀의 WLC 칸·setServer wlc로도
// 옵션 43을 줄 수 있지만 이 랩은 IOS 풀을 채점한다). 5장(nd-05a)은 이 랩에 기대지 않는다.
import { scoreTable, ifLine } from '../lib/util.mjs';
import { TOPOLOGY_TEXT, buildStage } from '../lib/campus.mjs';

const PARTS = [
  ['l2', '1. VLAN 40과 트렁크'],
  ['l3', '2. 게이트웨이·릴레이'],
  ['wlan', '3. AP 조인과 WLAN'],
  ['client', '4. 스캐너 연결'],
  ['keep', '5. 기존 서비스 유지'],
];

const allowed = (port) => `Vlans allowed on trunk\\n(?:.*\\n)*?${port}\\s+(?:\\S*,)?(?:\\d+-)?40(?:[,-]\\S*)?$`;
const brief = (ifn, ip) => `^${ifn}\\s+${ip.replace(/\./g, '\\.')}\\s+YES manual up\\s+up`;
const vlan40 = (dev) => ({ id: `v-${dev.toLowerCase()}`, part: 'l2', title: `${dev} VLAN 40 SCANNER`, points: 1, type: 'vlan', device: dev, vlan: 40, name: 'SCANNER' });

const checks = [
  // 1. L2
  vlan40('CORE1'), vlan40('CORE2'), vlan40('ACC1'), vlan40('ACC2'), vlan40('ACC3'),
  { id: 'tr-po1', part: 'l2', title: 'Po1 허용 VLAN에 40 추가(기존 유지)', points: 2, type: 'show', device: 'CORE1', command: 'show interfaces trunk', match: `${allowed('Po1')}` },
  { id: 'tr-acc3', part: 'l2', title: 'ACC3 업링크 Gi0/1·Gi0/2에 VLAN 40', points: 2, type: 'show', device: 'ACC3', command: 'show interfaces trunk', match: `(?=[\\s\\S]*${allowed('Gi0/1')})(?=[\\s\\S]*${allowed('Gi0/2')})` },
  { id: 'tr-wlc', part: 'l2', title: 'ACC3 Fa0/20(WLC1) 트렁크', points: 2, type: 'trunk', device: 'ACC3', port: 'Fa0/20' },
  { id: 'root40', part: 'l2', title: 'VLAN 40 STP 루트 CORE2', points: 2, type: 'stpRoot', device: 'CORE2', vlan: 40 },
  { id: 'lap-port', part: 'l2', title: 'LAP 포트(ACC1·ACC2 Fa0/21) VLAN 99', points: 2, type: 'vlan', device: 'ACC1', vlan: 99, ports: ['Fa0/21'] },
  // 2. L3
  { id: 'svi-c1', part: 'l3', title: 'CORE1 Vlan40 10.80.40.2', points: 2, type: 'show', device: 'CORE1', command: 'show ip interface brief', match: brief('Vlan40', '10.80.40.2') },
  { id: 'svi-c2', part: 'l3', title: 'CORE2 Vlan40 10.80.40.3', points: 2, type: 'show', device: 'CORE2', command: 'show ip interface brief', match: brief('Vlan40', '10.80.40.3') },
  { id: 'hsrp-c2', part: 'l3', title: 'CORE2 VLAN 40 Active(우선순위 110, preempt)', points: 3, type: 'show', device: 'CORE2', command: 'show standby brief', match: '^Vl40\\s+40\\s+110\\s+P\\s+Active\\s.*10\\.80\\.40\\.1$' },
  { id: 'hsrp-c1', part: 'l3', title: 'CORE1 VLAN 40 Standby(preempt)', points: 2, type: 'show', device: 'CORE1', command: 'show standby brief', match: '^Vl40\\s+40\\s+100\\s+P\\s+Standby\\s' },
  { id: 'passive-c1', part: 'l3', title: 'CORE1 Vlan40 OSPF passive', points: 1, type: 'show', device: 'CORE1', command: 'show ip ospf interface Vlan40', match: 'No Hellos \\(Passive interface\\)' },
  { id: 'passive-c2', part: 'l3', title: 'CORE2 Vlan40 OSPF passive', points: 1, type: 'show', device: 'CORE2', command: 'show ip ospf interface Vlan40', match: 'No Hellos \\(Passive interface\\)' },
  { id: 'helper-c1', part: 'l3', title: 'CORE1 Vlan40 릴레이 → SRV1', points: 2, type: 'config', device: 'CORE1', match: ifLine('Vlan40', 'ip helper-address 10\\.80\\.100\\.10') },
  { id: 'helper-c2', part: 'l3', title: 'CORE2 Vlan40 릴레이 → SRV1', points: 2, type: 'config', device: 'CORE2', match: ifLine('Vlan40', 'ip helper-address 10\\.80\\.100\\.10') },
  { id: 'ap-pool', part: 'l3', title: 'CORE1 AP 풀(옵션 43)', points: 2, type: 'config', device: 'CORE1', match: '^ip dhcp pool \\S+\\n(?: .*\\n)*? option 43 hex [0-9a-fA-F.]+$' },
  // 3. AP·WLAN
  { id: 'lap1', part: 'wlan', title: 'LAP1이 WLC1에 조인', points: 3, type: 'wireless', device: 'LAP1', wlc: 'WLC1' },
  { id: 'lap2', part: 'wlan', title: 'LAP2가 WLC1에 조인', points: 2, type: 'wireless', device: 'LAP2', wlc: 'WLC1' },
  { id: 'wlan', part: 'wlan', title: 'WLAN NURI-SCAN: WPA2-PSK, VLAN 40', points: 3, type: 'wireless', device: 'WLC1', ssid: 'NURI-SCAN', security: 'wpa2-psk', vlan: 40 },
  // 4. 스캐너
  { id: 'sc1', part: 'client', title: 'SC-1이 LAP1로 NURI-SCAN에 연결', points: 2, type: 'wireless', device: 'SC-1', ssid: 'NURI-SCAN', ap: 'LAP1', security: 'wpa2-psk' },
  { id: 'sc2', part: 'client', title: 'SC-2가 LAP2로 NURI-SCAN에 연결', points: 2, type: 'wireless', device: 'SC-2', ssid: 'NURI-SCAN', ap: 'LAP2', security: 'wpa2-psk' },
  { id: 'sc1-ip', part: 'client', title: 'SC-1 DHCP 주소(10.80.40.0/24)', points: 2, type: 'hostIp', device: 'SC-1', dhcp: true, subnet: '10.80.40.0/24' },
  { id: 'sc2-ip', part: 'client', title: 'SC-2 DHCP 주소(10.80.40.0/24)', points: 2, type: 'hostIp', device: 'SC-2', dhcp: true, subnet: '10.80.40.0/24' },
  { id: 'sc1-srv', part: 'client', title: 'SC-1 → SRV1', points: 2, type: 'ping', from: 'SC-1', to: '10.80.100.10' },
  { id: 'sc2-dns', part: 'client', title: 'SC-2 → www.campus.nurimarket.example (DNS)', points: 2, type: 'show', device: 'SC-2', command: 'ping www.campus.nurimarket.example', match: 'Reply from 10\\.80\\.100\\.20' },
  // 5. 유지
  { id: 'k-inet', part: 'keep', title: 'PC-ST1 → INET (기존 PAT)', points: 2, type: 'ping', from: 'PC-ST1', to: '203.0.113.200' },
  { id: 'k-su2', part: 'keep', title: 'PC-SU2 DHCP 주소 유지(WAREHOUSE 풀)', points: 1, type: 'hostIp', device: 'PC-SU2', dhcp: true, subnet: '10.80.20.0/24' },
  { id: 'k-act20', part: 'keep', title: 'CORE2 VLAN 20 Active 유지', points: 1, type: 'show', device: 'CORE2', command: 'show standby brief', match: '^Vl20\\s+20\\s+110\\s+P\\s+Active\\s' },
];

export default {
  id: 'nd-04b-wireless',
  title: 'ND 4-2 — 창고 스캐너 무선 붙이기 (VLAN 추가, WLC·경량 AP)',
  track: 'ND 캠퍼스망',
  level: 3,
  minutes: 50,
  topics: ['VLAN 추가', 'switchport trunk allowed vlan add', 'HSRP', 'DHCP 릴레이', 'WLC', '경량 AP(CAPWAP)', 'DHCP 옵션 43', 'WPA2-PSK'],
  task: `[상황] 서비스 구축(nd-04a)까지 끝난 물류 캠퍼스에 추가 요구가 들어왔다. "창고 현장에서 핸디 스캐너를 무선으로 쓴다. 스캐너는 전용 VLAN 40(SCANNER, 10.80.40.0/24)에 두고, 기존 사무·창고 단말과 인터넷은 그대로 동작해야 한다." 무선 LAN 컨트롤러 WLC1은 ACC3 Fa0/20에, 경량 AP LAP1·LAP2는 ACC1 Fa0/21·ACC2 Fa0/21에 연결해 두었다. 스캐너 SC-1·SC-2는 노트북으로 대신한다.
[시작 상태] 서비스 구축 정답 구성(SRV1의 DHCP·DNS·NTP·Syslog, 코어 릴레이, EDGE PAT·포트 포워딩).

${TOPOLOGY_TEXT}

[추가 장비와 주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| CORE1 / CORE2 | VLAN 40 | 10.80.40.2 / 10.80.40.3 (/24) | HSRP 가상 게이트웨이 10.80.40.1 |
| WLC1 | 관리 인터페이스 | 10.80.100.5/24, GW 10.80.100.1 | VLAN 100(태그), ACC3 Fa0/20 |
| WLC1 | 동적 인터페이스 scanner | 10.80.40.5/24, GW 10.80.40.1 | VLAN 40 |
| LAP1 / LAP2 | Gi0 | DHCP (VLAN 99, 10.80.99.0/24) | ACC1 Fa0/21 / ACC2 Fa0/21 |
| SC-1 / SC-2 | 무선 | DHCP (VLAN 40) | |

무선 설정: SSID NURI-SCAN, 보안 WPA2-PSK, 암호 Scan#Nuri26

[과제]
1. 다섯 스위치에 VLAN 40(이름 SCANNER)을 만든다. 코어–접근 업링크와 Po1의 허용 VLAN에 40을 더한다. 기존 허용 VLAN은 그대로 둔다.
2. ACC3 Fa0/20을 WLC1용 802.1Q 트렁크로 만든다(VLAN 40, 100이 지나가야 한다). ACC1 Fa0/21, ACC2 Fa0/21은 LAP용 VLAN 99 접근 포트로 한다.
3. VLAN 40의 STP 루트와 HSRP Active는 CORE2로 맞춘다(창고 쪽 VLAN은 CORE2가 맡는다는 연작의 규칙). 두 코어에 SVI 40과 HSRP 그룹 40(가상 IP 10.80.40.1)을 만들고, CORE2 우선순위 110, 두 코어 모두 preempt를 켠다. Vlan40에서는 OSPF 이웃을 맺지 않는다.
4. 스캐너 주소는 SRV1이 준다. 두 코어 Vlan40에 SRV1(10.80.100.10)로 가는 릴레이를 넣고, SRV1에 SCANNER 풀(게이트웨이 10.80.40.1, DNS 10.80.100.10, 시작 10.80.40.101, 최대 100)을 더한다. 기존 OFFICE·WAREHOUSE 풀은 그대로 둔다.
5. LAP는 VLAN 99에서 DHCP로 주소를 받고, 다른 서브넷(VLAN 100)에 있는 WLC1을 DHCP 옵션 43으로 찾는다. 이 실습에서는 AP용 풀을 CORE1의 DHCP 서버로 만들고 옵션 43을 TLV hex로 쓴다(네트워크 10.80.99.0/24, 기본 게이트웨이 10.80.99.1, 옵션 43). SRV1 DHCP 화면의 WLC 칸으로도 옵션 43을 줄 수 있지만 여기서는 IOS 풀을 쓴다. 스위치·관리자 PC가 쓰는 10.80.99.1~10.80.99.150은 나눠 주지 않는다.
6. WLC1 설정 창에서 관리 인터페이스, 동적 인터페이스 scanner, WLAN NURI-SCAN을 만든다. WLAN ID와 프로필 이름은 자유다.
7. SC-1·SC-2를 NURI-SCAN에 연결하고 IP 설정을 DHCP로 바꾼다.

[확인]
- WLC1 설정 창의 "AP·클라이언트" 탭에서 LAP1·LAP2 조인과 스캐너가 붙은 AP를 본다.
- SC-1에서 ipconfig, SRV1로 ping, SC-2에서 ping www.campus.nurimarket.example.
- CORE2 show standby brief에서 Vl40 Active, PC-ST1에서 203.0.113.200 ping이 그대로 되는지 본다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    buildStage(L, 4);
    L.dev('wlc', 'WLC1', 1000, 300);
    L.dev('lap', 'LAP1', 120, 720);
    L.dev('lap', 'LAP2', 520, 720);
    L.dev('laptop', 'SC-1', 60, 830);
    L.dev('laptop', 'SC-2', 600, 830);
    L.link('WLC1', 'Gi0/1', 'ACC3', 'Fa0/20');
    L.link('LAP1', 'Gi0', 'ACC1', 'Fa0/21');
    L.link('LAP2', 'Gi0', 'ACC2', 'Fa0/21');
  },
  checks,
  solution: {
    config: {
      CORE1: `vlan 40
        name SCANNER
        interface port-channel 1
        switchport trunk allowed vlan add 40
        interface range fa0/1 - 3
        switchport trunk allowed vlan add 40
        spanning-tree vlan 40 root secondary
        interface vlan 40
        ip address 10.80.40.2 255.255.255.0
        standby 40 ip 10.80.40.1
        standby 40 preempt
        ip helper-address 10.80.100.10
        no shutdown
        router ospf 1
        passive-interface vlan 40
        ip dhcp excluded-address 10.80.99.1 10.80.99.150
        ip dhcp pool AP
        network 10.80.99.0 255.255.255.0
        default-router 10.80.99.1
        option 43 hex f104.0a50.6405`,
      CORE2: `vlan 40
        name SCANNER
        interface port-channel 1
        switchport trunk allowed vlan add 40
        interface range fa0/1 - 3
        switchport trunk allowed vlan add 40
        spanning-tree vlan 40 root primary
        interface vlan 40
        ip address 10.80.40.3 255.255.255.0
        standby 40 ip 10.80.40.1
        standby 40 priority 110
        standby 40 preempt
        ip helper-address 10.80.100.10
        no shutdown
        router ospf 1
        passive-interface vlan 40`,
      ACC1: `vlan 40
        name SCANNER
        interface range gi0/1 - 2
        switchport trunk allowed vlan add 40
        interface fa0/21
        switchport mode access
        switchport access vlan 99
        spanning-tree portfast`,
      ACC2: `vlan 40
        name SCANNER
        interface range gi0/1 - 2
        switchport trunk allowed vlan add 40
        interface fa0/21
        switchport mode access
        switchport access vlan 99
        spanning-tree portfast`,
      ACC3: `vlan 40
        name SCANNER
        interface range gi0/1 - 2
        switchport trunk allowed vlan add 40
        interface fa0/20
        switchport mode trunk
        switchport trunk native vlan 999
        switchport trunk allowed vlan 40,100,999`,
    },
    wireless: {
      WLC1: {
        mgmt: { ip: '10.80.100.5/24', gateway: '10.80.100.1', vlan: 100 },
        ifaces: [{ name: 'scanner', vlan: 40, ip: '10.80.40.5/24', gateway: '10.80.40.1' }],
        wlans: [{ id: 1, profile: 'SCAN', ssid: 'NURI-SCAN', security: 'wpa2-psk', psk: 'Scan#Nuri26', iface: 'scanner' }],
      },
      'SC-1': { ssid: 'NURI-SCAN', security: 'wpa2-psk', psk: 'Scan#Nuri26' },
      'SC-2': { ssid: 'NURI-SCAN', security: 'wpa2-psk', psk: 'Scan#Nuri26' },
    },
    hosts: { 'SC-1': { dhcp: true }, 'SC-2': { dhcp: true } },
    servers: {
      SRV1: {
        dhcp: [
          { name: 'OFFICE', gateway: '10.80.10.1', dns: '10.80.100.10', start: '10.80.10.101', mask: '255.255.255.0', max: 100 },
          { name: 'WAREHOUSE', gateway: '10.80.20.1', dns: '10.80.100.10', start: '10.80.20.101', mask: '255.255.255.0', max: 100 },
          { name: 'SCANNER', gateway: '10.80.40.1', dns: '10.80.100.10', start: '10.80.40.101', mask: '255.255.255.0', max: 100 },
        ],
      },
    },
  },
};
