// NE E-08: 서버 서비스 (4시간 종합 과제) — DNS·DHCP·웹·FTP·TFTP·NTP·Syslog·RADIUS와 망 장비 연동
import { ifLine, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['dns', '1. DNS·DHCP'],
  ['file', '2. 웹·파일 서비스'],
  ['mgmt', '3. 시간·로그'],
  ['aaa', '4. AAA'],
  ['edge', '5. 경계·접근 제어'],
];

const ntpOk = 'Clock is synchronized, stratum 2, reference is 192\\.168\\.100\\.40';
const helper = (v) => ifLine(`Vlan${v}`, 'ip helper-address 192\\.168\\.100\\.10');
const loginAs = (user, pass) => ({ commands: [user, pass, 'show privilege'], match: 'User Access Verification[\\s\\S]*Current privilege level is 15' });

const checks = [
  // 1. DNS·DHCP
  { id: 'dhcp-pc1', part: 'dns', title: 'PC1 DHCP(USER-A)', points: 4, type: 'hostIp', device: 'PC1', dhcp: true, subnet: '192.168.10.0/24' },
  { id: 'dhcp-pc3', part: 'dns', title: 'PC3 DHCP(USER-B)', points: 4, type: 'hostIp', device: 'PC3', dhcp: true, subnet: '192.168.20.0/24' },
  { id: 'dhcp-admin', part: 'dns', title: 'ADMIN DHCP(ADMIN)', points: 3, type: 'hostIp', device: 'ADMIN', dhcp: true, subnet: '192.168.30.0/24' },
  { id: 'dhcp-range', part: 'dns', title: '임대 시작 주소 .101 이후', points: 2, type: 'show', device: 'PC2', command: 'ipconfig', match: 'IPv4 Address[.]+: 192\\.168\\.10\\.1(0[1-9]|[1-4]\\d|50)$' },
  { id: 'dhcp-dns', part: 'dns', title: '임대 DNS 192.168.100.10', points: 2, type: 'show', device: 'PC3', command: 'ipconfig /all', match: 'DNS Servers[.]+:[\\s\\S]*?192\\.168\\.100\\.10$' },
  { id: 'relay', part: 'dns', title: 'MLS1 SVI 10·20·30 DHCP 릴레이', points: 3, type: 'config', device: 'MLS1', match: `${helper(10)}[\\s\\S]*${helper(20)}[\\s\\S]*${helper(30)}` },
  { id: 'dns-www', part: 'dns', title: 'PC1 → www.ws.example', points: 4, type: 'show', device: 'PC1', command: 'ping www.ws.example', match: 'Reply from 192\\.168\\.100\\.20' },
  { id: 'dns-cname', part: 'dns', title: 'PC3 → web.ws.example (CNAME)', points: 3, type: 'show', device: 'PC3', command: 'ping web.ws.example', match: 'Reply from 192\\.168\\.100\\.20' },
  { id: 'dns-ftp', part: 'dns', title: 'ADMIN → ftp.ws.example', points: 3, type: 'show', device: 'ADMIN', command: 'ping ftp.ws.example', match: 'Reply from 192\\.168\\.100\\.30' },
  // 2. 웹·파일
  { id: 'web-80', part: 'file', title: 'PC1 → SRV-WEB HTTP', points: 3, type: 'tcp', from: 'PC1', to: '192.168.100.20', port: 80 },
  { id: 'web-443', part: 'file', title: 'PC2 → SRV-WEB HTTPS', points: 2, type: 'tcp', from: 'PC2', to: '192.168.100.20', port: 443 },
  { id: 'ftp-21', part: 'file', title: 'PC3 → SRV-FILE FTP', points: 3, type: 'tcp', from: 'PC3', to: '192.168.100.30', port: 21 },
  { id: 'ftp-web-off', part: 'file', title: 'SRV-WEB FTP 꺼짐', points: 2, type: 'tcp', from: 'PC1', to: '192.168.100.20', port: 21, expect: false },
  { id: 'bk-mls1', part: 'file', title: 'MLS1.cfg 백업(TFTP)', points: 4, type: 'tftpFile', device: 'SRV-FILE', file: 'MLS1.cfg', match: '^hostname MLS1$' },
  { id: 'bk-edge', part: 'file', title: 'EDGE.cfg 백업(TFTP)', points: 4, type: 'tftpFile', device: 'SRV-FILE', file: 'EDGE.cfg', match: '^hostname EDGE$' },
  // 3. 시간·로그
  { id: 'ntp-edge', part: 'mgmt', title: 'EDGE NTP 동기화', points: 3, type: 'show', device: 'EDGE', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-mls1', part: 'mgmt', title: 'MLS1 NTP 동기화', points: 3, type: 'show', device: 'MLS1', command: 'show ntp status', match: ntpOk },
  { id: 'log-edge', part: 'mgmt', title: 'EDGE 로그가 SRV-MGMT에 도착', points: 3, type: 'syslog', device: 'EDGE', server: 'SRV-MGMT' },
  { id: 'log-mls1', part: 'mgmt', title: 'MLS1 로그가 SRV-MGMT에 도착', points: 3, type: 'syslog', device: 'MLS1', server: 'SRV-MGMT' },
  { id: 'admin-mgmt', part: 'mgmt', title: 'ADMIN → SRV-MGMT 허용', points: 2, type: 'ping', from: 'ADMIN', to: '192.168.100.40' },
  // 4. AAA
  { id: 'aaa-test', part: 'aaa', title: 'EDGE → RADIUS 인증 성공(test aaa)', points: 3, type: 'show', device: 'EDGE', command: 'test aaa group radius netadmin Net#2026 legacy', match: 'successfully authenticated' },
  { id: 'rad-edge', part: 'aaa', title: 'EDGE 콘솔 RADIUS 사용자 로그인', points: 4, type: 'cli', device: 'EDGE', ...loginAs('netadmin', 'Net#2026') },
  { id: 'rad-mls1', part: 'aaa', title: 'MLS1 콘솔 RADIUS 사용자 로그인', points: 4, type: 'cli', device: 'MLS1', ...loginAs('netadmin', 'Net#2026') },
  { id: 'ssh-edge', part: 'aaa', title: 'ADMIN → EDGE SSH', points: 2, type: 'remote', from: 'ADMIN', to: '10.10.0.1', proto: 'ssh' },
  { id: 'telnet-off', part: 'aaa', title: 'ADMIN → MLS1 텔넷 거부', points: 2, type: 'remote', from: 'ADMIN', to: '192.168.30.1', proto: 'telnet', expect: false },
  {
    id: 'fallback', part: 'aaa', title: 'RADIUS 서버에 닿지 않을 때 로컬 계정 로그인', points: 5, type: 'failover',
    fault: [{ device: 'MLS1', config: 'interface Vlan100\n shutdown' }],
    checks: [
      { id: 'local-edge', type: 'cli', device: 'EDGE', ...loginAs('localadm', 'Local#2026') },
      { id: 'local-mls1', type: 'cli', device: 'MLS1', ...loginAs('localadm', 'Local#2026') },
    ],
  },
  // 5. 경계·접근 제어
  { id: 'inet-80', part: 'edge', title: 'INET → 203.0.113.5 HTTP', points: 4, type: 'tcp', from: 'INET', to: '203.0.113.5', port: 80 },
  { id: 'inet-443', part: 'edge', title: 'INET → 203.0.113.5 HTTPS', points: 3, type: 'tcp', from: 'INET', to: '203.0.113.5', port: 443 },
  { id: 'inet-ping-deny', part: 'edge', title: 'INET → 203.0.113.5 ping 차단', points: 2, type: 'ping', from: 'INET', to: '203.0.113.5', expect: false },
  { id: 'inet-21-deny', part: 'edge', title: 'INET → 203.0.113.5 FTP 차단', points: 2, type: 'tcp', from: 'INET', to: '203.0.113.5', port: 21, expect: false },
  { id: 'static-nat', part: 'edge', title: 'EDGE 정적 NAT 항목', points: 2, type: 'show', device: 'EDGE', command: 'show ip nat translations', match: '203\\.0\\.113\\.5\\s+192\\.168\\.100\\.20\\s' },
  { id: 'pc-inet', part: 'edge', title: 'PC1 → INET (PAT, 응답 허용)', points: 3, type: 'ping', from: 'PC1', to: '198.51.100.100' },
  { id: 'user-mgmt-deny', part: 'edge', title: 'PC3 → SRV-MGMT 차단', points: 2, type: 'ping', from: 'PC3', to: '192.168.100.40', expect: false },
  { id: 'saved-edge', part: 'edge', title: 'EDGE 설정 저장', points: 1, type: 'saved', device: 'EDGE' },
  { id: 'saved-mls1', part: 'edge', title: 'MLS1 설정 저장', points: 1, type: 'saved', device: 'MLS1' },
];

const AAA = `ip domain-name ws.example
  crypto key generate rsa modulus 1024
  ip ssh version 2
  username localadm privilege 15 secret Local#2026
  aaa new-model
  radius server RAD1
  address ipv4 192.168.100.40 auth-port 1812 acct-port 1813
  key Rad#Key26
  exit
  aaa authentication login default group radius local
  line vty 0 15
  transport input ssh
  exit
  ntp server 192.168.100.40
  logging host 192.168.100.40`;

export default {
  id: 'ne-e08-servers',
  title: 'NE E-08 — 서버 서비스',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['DNS A·CNAME', '서버 DHCP', 'ip helper-address', 'HTTP·HTTPS', 'FTP 계정', 'TFTP 백업', 'NTP', 'Syslog', 'RADIUS', 'aaa new-model', '정적 NAT', 'PAT', '확장 ACL', 'established'],
  task: `[과제 안내] 제한 시간 4시간. 서버 네 대에 서비스를 올리고 망 장비 설정과 맞물리게 한다. 망 장비의 VLAN·트렁크·SVI·정적 경로와 서버·PC의 주소 방식은 구성되어 있다. 서버 서비스는 모두 꺼져 있다(SRV-WEB의 HTTPS·FTP는 출고 상태대로 켜져 있다). ISP·INET은 통신사 장비이므로 수정하지 않는다. 배점은 맨 아래 표와 같다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| EDGE | Gi0/0 | 10.10.0.1/30 | MLS1 쪽 |
| EDGE | Gi0/1 | 203.0.113.2/29 | ISP 쪽(ISP 203.0.113.1) |
| MLS1 | Gi0/1 | 10.10.0.2/30 | EDGE 쪽 |
| MLS1 | Vlan10 / 20 / 30 / 100 | 192.168.10.1 / 20.1 / 30.1 / 100.1 (/24) | USER-A / USER-B / ADMIN / SERVER |
| SRV-DNS | | 192.168.100.10 | DNS·DHCP |
| SRV-WEB | | 192.168.100.20 | 웹, 공인 주소 203.0.113.5 |
| SRV-FILE | | 192.168.100.30 | FTP·TFTP |
| SRV-MGMT | | 192.168.100.40 | NTP·Syslog·RADIUS |
| PC1, PC2 / PC3 / ADMIN | | DHCP | VLAN 10 / 20 / 30 |
| INET | | 198.51.100.100 | 인터넷 서버 |

[요구사항]
1. DNS(SRV-DNS): 도메인 ws.example
   | 이름 | 종류 | 값 |
   |---|---|---|
   | www.ws.example | A | 192.168.100.20 |
   | ftp.ws.example | A | 192.168.100.30 |
   | mgmt.ws.example | A | 192.168.100.40 |
   | web.ws.example | CNAME | www.ws.example |
2. DHCP(SRV-DNS) — 마스크는 모두 255.255.255.0, DNS 서버는 192.168.100.10
   | 풀 | 기본 게이트웨이 | 시작 주소 | 최대 수 |
   |---|---|---|---|
   | USER-A | 192.168.10.1 | 192.168.10.101 | 50 |
   | USER-B | 192.168.20.1 | 192.168.20.101 | 50 |
   | ADMIN | 192.168.30.1 | 192.168.30.101 | 10 |
   - MLS1은 VLAN 10·20·30의 DHCP 요청을 SRV-DNS로 전달한다.
3. 웹·파일
   - SRV-WEB의 HTTP를 켠다. FTP는 SRV-FILE에서만 연다(다른 서버의 FTP는 끈다).
   - SRV-FILE: FTP 계정 fileuser / File#2026을 만들고 TFTP를 켠다.
   - EDGE와 MLS1의 running-config를 SRV-FILE의 TFTP에 「장비 이름.cfg」(EDGE.cfg, MLS1.cfg)로 올린다.
4. 시간·로그: SRV-MGMT의 NTP·Syslog를 켜고, EDGE·MLS1이 192.168.100.40을 NTP 서버와 Syslog 서버로 쓴다.
5. AAA (EDGE, MLS1)
   - SRV-MGMT의 RADIUS: 클라이언트는 EDGE(10.10.0.1)와 MLS1(192.168.100.1), 공유 키 Rad#Key26. 사용자 netadmin / Net#2026, 권한 15.
   - 두 장비: AAA를 켜고 로그인 기본 방식은 RADIUS(서버 이름 RAD1, 192.168.100.40, 인증 포트 1812, 키 Rad#Key26) 다음 로컬이다. 로컬 비상 계정은 localadm / Local#2026(권한 15, secret).
   - 도메인 이름 ws.example, RSA 키 1024비트, SSH 버전 2. VTY는 SSH만 받는다.
6. 경계(EDGE)
   - Gi0/0은 NAT 내부, Gi0/1은 NAT 외부. SRV-WEB을 203.0.113.5로 정적 변환하고, 사내 대역 192.168.0.0/16은 Gi0/1 주소로 PAT 한다.
   - Gi0/1에 들어오는 방향 확장 ACL을 건다. 인터넷에서 새로 들어오는 연결은 203.0.113.5의 TCP 80·443만 허용한다. 사내에서 시작한 통신의 응답(203.0.113.2로 오는 TCP 응답 세그먼트, ICMP echo-reply)은 통과시킨다. 나머지는 막는다.
7. 접근 제어: USER-A·USER-B 대역은 SRV-MGMT(192.168.100.40)에 닿지 못하게 한다. ADMIN 대역과 망 장비는 닿아야 하고, 다른 서버로 가는 통신은 막지 않는다. 거는 장비와 위치는 스스로 정한다.
8. EDGE와 MLS1의 설정을 저장한다.

[확인]
- PC에서 ipconfig /all(주소·게이트웨이·DNS), ping www.ws.example, ping web.ws.example
- INET 명령 프롬프트에서 telnet 203.0.113.5 80, telnet 203.0.113.5 443
- EDGE: show ip nat translations, show access-lists, test aaa group radius netadmin Net#2026 legacy
- EDGE·MLS1: show ntp status, show logging, 콘솔 로그아웃 뒤 netadmin으로 로그인

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 120, 60);
    L.dev('router', 'ISP', 340, 60);
    L.dev('router', 'EDGE', 560, 60);
    L.dev('l3switch', 'MLS1', 560, 240);
    L.dev('switch', 'SW1', 340, 420);
    L.dev('switch', 'SW2', 800, 420);
    L.dev('pc', 'PC1', 200, 600); L.dev('pc', 'PC2', 340, 600); L.dev('pc', 'PC3', 480, 600);
    L.dev('server', 'SRV-DNS', 660, 600); L.dev('server', 'SRV-WEB', 780, 600);
    L.dev('server', 'SRV-FILE', 900, 600); L.dev('server', 'SRV-MGMT', 1020, 600);
    L.dev('pc', 'ADMIN', 1020, 420);
    L.link('INET', 'Fa0', 'ISP', 'Gi0/1');
    L.link('ISP', 'Gi0/0', 'EDGE', 'Gi0/1');
    L.link('EDGE', 'Gi0/0', 'MLS1', 'Gi0/1');
    L.link('MLS1', 'Fa0/1', 'SW1', 'Gi0/1');
    L.link('MLS1', 'Fa0/2', 'SW2', 'Gi0/1');
    L.link('PC1', 'Fa0', 'SW1', 'Fa0/1');
    L.link('PC2', 'Fa0', 'SW1', 'Fa0/2');
    L.link('PC3', 'Fa0', 'SW1', 'Fa0/11');
    L.link('SRV-DNS', 'Fa0', 'SW2', 'Fa0/1');
    L.link('SRV-WEB', 'Fa0', 'SW2', 'Fa0/2');
    L.link('SRV-FILE', 'Fa0', 'SW2', 'Fa0/3');
    L.link('SRV-MGMT', 'Fa0', 'SW2', 'Fa0/4');
    L.link('ADMIN', 'Fa0', 'SW2', 'Fa0/10');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.248
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.0
      no shutdown`);
    L.cfg('EDGE', `hostname EDGE
      interface GigabitEthernet0/0
      ip address 10.10.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.2 255.255.255.248
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      ip route 192.168.0.0 255.255.0.0 10.10.0.2`);
    L.cfg('MLS1', `hostname MLS1
      ip routing
      vlan 10
      name USER-A
      vlan 20
      name USER-B
      vlan 30
      name ADMIN
      vlan 100
      name SERVER
      interface range FastEthernet0/1 - 2
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface GigabitEthernet0/1
      no switchport
      ip address 10.10.0.2 255.255.255.252
      interface Vlan10
      ip address 192.168.10.1 255.255.255.0
      interface Vlan20
      ip address 192.168.20.1 255.255.255.0
      interface Vlan30
      ip address 192.168.30.1 255.255.255.0
      interface Vlan100
      ip address 192.168.100.1 255.255.255.0
      ip route 0.0.0.0 0.0.0.0 10.10.0.1`);
    L.cfg('SW1', `hostname SW1
      vlan 10
      name USER-A
      vlan 20
      name USER-B
      interface GigabitEthernet0/1
      switchport mode trunk
      interface range FastEthernet0/1 - 10
      switchport mode access
      switchport access vlan 10
      interface range FastEthernet0/11 - 20
      switchport mode access
      switchport access vlan 20`);
    L.cfg('SW2', `hostname SW2
      vlan 30
      name ADMIN
      vlan 100
      name SERVER
      interface GigabitEthernet0/1
      switchport mode trunk
      interface range FastEthernet0/1 - 9
      switchport mode access
      switchport access vlan 100
      interface range FastEthernet0/10 - 20
      switchport mode access
      switchport access vlan 30`);
    L.host('INET', { ip: '198.51.100.100/24', gw: '198.51.100.1' });
    const srv = [['SRV-DNS', '10'], ['SRV-WEB', '20'], ['SRV-FILE', '30'], ['SRV-MGMT', '40']];
    for (const [id, n] of srv) {
      L.host(id, { ip: `192.168.100.${n}/24`, gw: '192.168.100.1' });
      L.server(id, { http: false, tftp: { enabled: false }, ftp: { enabled: id === 'SRV-WEB' } });
      if (id !== 'SRV-WEB') L.net.devices.get(id).host.services.https.enabled = false;
    }
    for (const p of ['PC1', 'PC2', 'PC3', 'ADMIN']) L.host(p, { dhcp: true });
  },
  checks,
  solution: {
    config: {
      MLS1: `interface Vlan10
        ip helper-address 192.168.100.10
        interface Vlan20
        ip helper-address 192.168.100.10
        interface Vlan30
        ip helper-address 192.168.100.10
        ip access-list extended TO-MGMT
        deny ip 192.168.10.0 0.0.0.255 host 192.168.100.40
        deny ip 192.168.20.0 0.0.0.255 host 192.168.100.40
        permit ip any any
        interface Vlan100
        ip access-group TO-MGMT out
        ${AAA}`,
      EDGE: `interface GigabitEthernet0/0
        ip nat inside
        interface GigabitEthernet0/1
        ip nat outside
        ip nat inside source static 192.168.100.20 203.0.113.5
        access-list 1 permit 192.168.0.0 0.0.255.255
        ip nat inside source list 1 interface GigabitEthernet0/1 overload
        ip access-list extended INET-IN
        permit tcp any host 203.0.113.5 eq 80
        permit tcp any host 203.0.113.5 eq 443
        permit tcp any host 203.0.113.2 established
        permit icmp any host 203.0.113.2 echo-reply
        deny ip any any
        interface GigabitEthernet0/1
        ip access-group INET-IN in
        ${AAA}`,
    },
    servers: {
      'SRV-DNS': {
        dns: [
          { name: 'www.ws.example', value: '192.168.100.20' },
          { name: 'ftp.ws.example', value: '192.168.100.30' },
          { name: 'mgmt.ws.example', value: '192.168.100.40' },
          { name: 'web.ws.example', type: 'CNAME', value: 'www.ws.example' },
        ],
        dhcp: [
          { name: 'USER-A', gateway: '192.168.10.1', dns: '192.168.100.10', start: '192.168.10.101', mask: '255.255.255.0', max: 50 },
          { name: 'USER-B', gateway: '192.168.20.1', dns: '192.168.100.10', start: '192.168.20.101', mask: '255.255.255.0', max: 50 },
          { name: 'ADMIN', gateway: '192.168.30.1', dns: '192.168.100.10', start: '192.168.30.101', mask: '255.255.255.0', max: 10 },
        ],
      },
      'SRV-WEB': { http: true, ftp: { enabled: false } },
      'SRV-FILE': { ftp: { enabled: true, users: [{ username: 'fileuser', password: 'File#2026' }] }, tftp: { enabled: true } },
      'SRV-MGMT': {
        ntp: true, syslog: true,
        aaa: { clients: [{ ip: '10.10.0.1', key: 'Rad#Key26', proto: 'radius' }, { ip: '192.168.100.1', key: 'Rad#Key26', proto: 'radius' }], users: [{ username: 'netadmin', password: 'Net#2026', privilege: 15 }] },
      },
    },
    steps: [
      { device: 'MLS1', exec: ['copy running-config tftp:', '192.168.100.30', 'MLS1.cfg'] },
      { device: 'EDGE', exec: ['copy running-config tftp:', '192.168.100.30', 'EDGE.cfg'] },
      { device: 'MLS1', exec: ['copy running-config startup-config', ''] },
      { device: 'EDGE', exec: ['copy running-config startup-config', ''] },
    ],
  },
};
