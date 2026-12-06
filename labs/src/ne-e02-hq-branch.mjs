// NE E-02: 본사·지사 라우팅과 인터넷 연결 (4시간 종합 과제)
// 지사 BR1은 전용 직렬선(PPP CHAP), 지사 BR2는 인터넷 위 GRE 터널로 본사에 붙는다.
// 세 구간 OSPF, 지사 DHCP, 본사 경계 PAT·정적 NAT, 표준·확장·이름 ACL, 장비 접근 보안, 저장.
import { ifLine, lineBlock, secretRe, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['lan', '1. 본사 스위칭·주소'],
  ['wan', '2. WAN 링크'],
  ['route', '3. 라우팅'],
  ['svc', '4. DHCP·DNS·NAT'],
  ['acl', '5. 접근 제어·장비 보안'],
  ['save', '6. 마감'],
];

const brief = (ifn, ip) => `^${ifn}\\s+${ip.replace(/\./g, '\\.')}\\s+YES \\S+ up\\s+up`;
const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
const passive = (ifn) => `Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+${ifn}$`;

const checks = [
  // 1. 본사 스위칭·주소
  { id: 'vlan-mls', part: 'lan', title: 'HQ-MLS VLAN 10 USER, 99 MGMT, 100 SERVER', points: 2, type: 'show', device: 'HQ-MLS', command: 'show vlan brief', match: all('^10\\s+USER\\s', '^99\\s+MGMT\\s', '^100\\s+SERVER\\s') },
  { id: 'vlan-sw', part: 'lan', title: 'HQ-SW VLAN 99 MGMT, Fa0/2 할당', points: 2, type: 'vlan', device: 'HQ-SW', vlan: 99, name: 'MGMT', ports: ['Fa0/2'] },
  { id: 'access-sw', part: 'lan', title: 'HQ-SW Fa0/1 → VLAN 10', points: 1, type: 'vlan', device: 'HQ-SW', vlan: 10, name: 'USER', ports: ['Fa0/1'] },
  { id: 'trunk-sw', part: 'lan', title: 'HQ-SW Gi0/1 트렁크', points: 2, type: 'trunk', device: 'HQ-SW', port: 'Gi0/1' },
  { id: 'svi', part: 'lan', title: 'HQ-MLS SVI·라우티드 포트 주소', points: 2, type: 'show', device: 'HQ-MLS', command: 'show ip interface brief', match: all(brief('Vlan10', '172.16.10.1'), brief('Vlan99', '172.16.99.1'), brief('Vlan100', '172.16.100.1'), brief('GigabitEthernet0/1', '172.16.255.2')) },
  { id: 'p-mls-hqr', part: 'lan', title: 'HQ-MLS → HQ-R (172.16.255.1)', points: 2, type: 'ping', from: 'HQ-MLS', to: '172.16.255.1' },
  { id: 'p-admin-dns', part: 'lan', title: 'ADMIN → DNS 서버 (VLAN 간)', points: 2, type: 'ping', from: 'ADMIN', to: '172.16.100.10' },
  // 2. WAN 링크
  { id: 'ser-up', part: 'wan', title: 'HQ-R Se0/1/0 up/up (PPP CHAP 성립)', points: 3, type: 'iface', device: 'HQ-R', port: 'Serial0/1/0', status: 'up' },
  { id: 'ppp', part: 'wan', title: 'BR1-R Se0/1/0 PPP 캡슐화', points: 1, type: 'show', device: 'BR1-R', command: 'show interfaces serial 0/1/0', match: 'Encapsulation PPP' },
  { id: 'chap-hq', part: 'wan', title: 'HQ-R Se0/1/0 CHAP 인증', points: 2, type: 'config', device: 'HQ-R', match: ifLine('Serial0/1/0', 'ppp authentication chap') },
  { id: 'chap-br1', part: 'wan', title: 'BR1-R Se0/1/0 CHAP 인증', points: 1, type: 'config', device: 'BR1-R', match: ifLine('Serial0/1/0', 'ppp authentication chap') },
  { id: 'clock', part: 'wan', title: 'DCE(HQ-R Se0/1/0) clock rate 128000', points: 1, type: 'config', device: 'HQ-R', match: ifLine('Serial0/1/0', 'clock rate 128000') },
  { id: 'tun-hq', part: 'wan', title: 'HQ-R Tunnel0 10.0.13.1 up/up', points: 2, type: 'show', device: 'HQ-R', command: 'show ip interface brief', match: brief('Tunnel0', '10.0.13.1') },
  { id: 'tun-br2', part: 'wan', title: 'BR2-R Tunnel0 10.0.13.2 up/up', points: 1, type: 'show', device: 'BR2-R', command: 'show ip interface brief', match: brief('Tunnel0', '10.0.13.2') },
  { id: 'tun-ping', part: 'wan', title: 'HQ-R → 10.0.13.2 (터널 건너편)', points: 2, type: 'ping', from: 'HQ-R', to: '10.0.13.2' },
  { id: 'br2-static', part: 'wan', title: 'BR2-R 터널 목적지 /32 정적 경로', points: 2, type: 'route', device: 'BR2-R', prefix: '203.0.113.2/32', code: 'S' },
  { id: 'isp-clean', part: 'wan', title: 'ISP에 사설 대역 경로 없음', points: 1, type: 'show', device: 'ISP', command: 'show ip route', match: '(172\\.16|192\\.168)\\.', absent: true },
  // 3. 라우팅
  { id: 'nbr-hqr', part: 'route', title: 'HQ-R OSPF 이웃 3개', points: 4, type: 'ospfNeighbors', device: 'HQ-R', count: 3 },
  { id: 'nbr-tun', part: 'route', title: 'BR2-R 터널 위 OSPF FULL', points: 2, type: 'show', device: 'BR2-R', command: 'show ip ospf neighbor', match: '^1\\.1\\.1\\.1\\s+\\d+\\s+FULL/\\s*-\\s+\\S+\\s+10\\.0\\.13\\.1\\s+Tunnel0' },
  { id: 'rid', part: 'route', title: 'HQ-R router-id 1.1.1.1', points: 1, type: 'show', device: 'HQ-R', command: 'show ip protocols', match: 'Router ID 1\\.1\\.1\\.1' },
  { id: 'def-br1', part: 'route', title: 'BR1-R 기본 경로 O*E2', points: 2, type: 'route', device: 'BR1-R', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'def-br2', part: 'route', title: 'BR2-R 기본 경로 O*E2', points: 2, type: 'route', device: 'BR2-R', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'def-mls', part: 'route', title: 'HQ-MLS 기본 경로 O*E2', points: 1, type: 'route', device: 'HQ-MLS', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'rt-hq-br2', part: 'route', title: 'HQ-R → BR2 LAN OSPF 경로', points: 2, type: 'route', device: 'HQ-R', prefix: '192.168.2.0/24', code: 'O' },
  { id: 'rt-br1-br2', part: 'route', title: 'BR1-R → BR2 LAN OSPF 경로', points: 1, type: 'route', device: 'BR1-R', prefix: '192.168.2.0/24', code: 'O' },
  { id: 'no-recursion', part: 'route', title: 'ISP 구간을 OSPF로 배우지 않음', points: 1, type: 'route', device: 'BR2-R', prefix: '203.0.113.0/29', code: 'O', expect: false },
  { id: 'pas-br1', part: 'route', title: 'BR1-R Gi0/0 passive', points: 1, type: 'show', device: 'BR1-R', command: 'show ip protocols', match: passive('GigabitEthernet0/0') },
  { id: 'pas-mls', part: 'route', title: 'HQ-MLS Vlan10 passive', points: 1, type: 'show', device: 'HQ-MLS', command: 'show ip protocols', match: passive('Vlan10') },
  // 4. DHCP·DNS·NAT
  { id: 'dhcp-hq', part: 'svc', title: 'HQ-PC DHCP (172.16.10.0/24)', points: 2, type: 'hostIp', device: 'HQ-PC', dhcp: true, subnet: '172.16.10.0/24' },
  { id: 'dhcp-b11', part: 'svc', title: 'BR1-PC1 DHCP (192.168.1.0/24)', points: 2, type: 'hostIp', device: 'BR1-PC1', dhcp: true, subnet: '192.168.1.0/24' },
  { id: 'dhcp-b12', part: 'svc', title: 'BR1-PC2 DHCP (192.168.1.0/24)', points: 2, type: 'hostIp', device: 'BR1-PC2', dhcp: true, subnet: '192.168.1.0/24' },
  { id: 'dhcp-b21', part: 'svc', title: 'BR2-PC1 DHCP (192.168.2.0/24)', points: 2, type: 'hostIp', device: 'BR2-PC1', dhcp: true, subnet: '192.168.2.0/24' },
  { id: 'dhcp-b22', part: 'svc', title: 'BR2-PC2 DHCP (192.168.2.0/24)', points: 2, type: 'hostIp', device: 'BR2-PC2', dhcp: true, subnet: '192.168.2.0/24' },
  { id: 'dns-opt', part: 'svc', title: 'BR2-PC1 DNS 서버 172.16.100.10', points: 1, type: 'show', device: 'BR2-PC1', command: 'ipconfig /all', match: '^\\s+172\\.16\\.100\\.10$' },
  { id: 'name-www', part: 'svc', title: 'BR1-PC1 → www.ws.example', points: 3, type: 'show', device: 'BR1-PC1', command: 'ping www.ws.example', match: 'Reply from 172\\.16\\.100\\.20' },
  { id: 'name-inet', part: 'svc', title: 'BR2-PC1 → inet.ws.example (터널·PAT)', points: 3, type: 'show', device: 'BR2-PC1', command: 'ping inet.ws.example', match: 'Reply from 192\\.0\\.2\\.100' },
  { id: 'inet-hq', part: 'svc', title: 'HQ-PC → INET', points: 2, type: 'ping', from: 'HQ-PC', to: '192.0.2.100' },
  { id: 'inet-br2', part: 'svc', title: 'BR2-PC2 → INET', points: 2, type: 'ping', from: 'BR2-PC2', to: '192.0.2.100' },
  { id: 'pat', part: 'svc', title: 'HQ-R PAT 변환(Gi0/1 주소)', points: 2, type: 'show', device: 'HQ-R', command: 'show ip nat translations', match: '203\\.0\\.113\\.2:\\d+\\s+192\\.168\\.' },
  { id: 'static', part: 'svc', title: 'WEB 정적 NAT 항목', points: 2, type: 'show', device: 'HQ-R', command: 'show ip nat translations', match: '203\\.0\\.113\\.5\\s+172\\.16\\.100\\.20\\s' },
  { id: 'inet-http', part: 'svc', title: 'INET → 203.0.113.5 HTTP', points: 3, type: 'tcp', from: 'INET', to: '203.0.113.5', port: 80 },
  // 5. 접근 제어·장비 보안
  { id: 'mgmt-deny1', part: 'acl', title: 'BR1-PC1 → ADMIN 차단', points: 2, type: 'ping', from: 'BR1-PC1', to: '172.16.99.10', expect: false },
  { id: 'mgmt-deny2', part: 'acl', title: 'BR2-PC2 → ADMIN 차단', points: 2, type: 'ping', from: 'BR2-PC2', to: '172.16.99.10', expect: false },
  { id: 'br-web-ok', part: 'acl', title: 'BR2-PC1 → WEB HTTP 허용', points: 1, type: 'tcp', from: 'BR2-PC1', to: '172.16.100.20', port: 80 },
  { id: 'where-br1', part: 'acl', title: 'BLOCK-MGMT를 BR1-R Gi0/0 in에 적용', points: 1, type: 'config', device: 'BR1-R', match: ifLine('GigabitEthernet0/0', 'ip access-group BLOCK-MGMT in') },
  { id: 'where-br2', part: 'acl', title: 'BLOCK-MGMT를 BR2-R Gi0/0 in에 적용', points: 1, type: 'config', device: 'BR2-R', match: ifLine('GigabitEthernet0/0', 'ip access-group BLOCK-MGMT in') },
  { id: 'inet-https-deny', part: 'acl', title: 'INET → 203.0.113.5 HTTPS 차단', points: 2, type: 'tcp', from: 'INET', to: '203.0.113.5', port: 443, expect: false },
  { id: 'inet-ping-deny', part: 'acl', title: 'INET → 203.0.113.5 ping 차단', points: 1, type: 'ping', from: 'INET', to: '203.0.113.5', expect: false },
  { id: 'web-out', part: 'acl', title: 'HQ-PC → INET HTTP (돌아오는 TCP 허용)', points: 1, type: 'tcp', from: 'HQ-PC', to: '192.0.2.100', port: 80 },
  { id: 'where-inet', part: 'acl', title: 'INET-IN을 HQ-R Gi0/1 in에 적용', points: 1, type: 'config', device: 'HQ-R', match: ifLine('GigabitEthernet0/1', 'ip access-group INET-IN in') },
  { id: 'ssh-hq', part: 'acl', title: 'ADMIN → HQ-R SSH', points: 2, type: 'remote', from: 'ADMIN', to: '172.16.255.1', proto: 'ssh' },
  { id: 'ssh-br2', part: 'acl', title: 'ADMIN → BR2-R SSH (터널 너머)', points: 1, type: 'remote', from: 'ADMIN', to: '10.0.13.2', proto: 'ssh' },
  { id: 'ssh-deny-hq', part: 'acl', title: 'HQ-PC → HQ-R SSH 거부', points: 2, type: 'remote', from: 'HQ-PC', to: '172.16.255.1', proto: 'ssh', expect: false },
  { id: 'ssh-deny-br1', part: 'acl', title: 'BR1-PC1 → BR1-R SSH 거부', points: 2, type: 'remote', from: 'BR1-PC1', to: '192.168.1.1', proto: 'ssh', expect: false },
  { id: 'telnet-off', part: 'acl', title: 'ADMIN → HQ-R 텔넷 거부', points: 1, type: 'remote', from: 'ADMIN', to: '172.16.255.1', proto: 'telnet', expect: false },
  { id: 'secret', part: 'acl', title: 'HQ-R enable secret', points: 1, type: 'config', device: 'HQ-R', match: `^enable secret ${secretRe('En4ble26')}$` },
  // 6. 마감
  { id: 'save-hqr', part: 'save', title: 'HQ-R 설정 저장', points: 1, type: 'saved', device: 'HQ-R' },
  { id: 'save-mls', part: 'save', title: 'HQ-MLS 설정 저장', points: 1, type: 'saved', device: 'HQ-MLS' },
  { id: 'save-br1', part: 'save', title: 'BR1-R 설정 저장', points: 1, type: 'saved', device: 'BR1-R' },
  { id: 'save-br2', part: 'save', title: 'BR2-R 설정 저장', points: 1, type: 'saved', device: 'BR2-R' },
];

export default {
  id: 'ne-e02-hq-branch',
  title: 'NE E-02 — 본사·지사 라우팅과 인터넷 연결',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['VLAN·트렁크', 'L3 스위치', 'PPP CHAP', 'GRE 터널', 'OSPF', 'passive-interface', 'default-information originate', 'DHCP 서버·릴레이', 'DNS', 'PAT', '정적 NAT', '표준 ACL', '확장 이름 ACL', 'SSH', '설정 저장'],
  task: `[과제 안내] 제한 시간 4시간. 본사와 지사 두 곳을 잇고 인터넷 연결과 접근 제어를 구성한다. 지사 BR1은 전용 직렬선으로, 지사 BR2는 인터넷 회선뿐이라 ISP를 거치는 GRE 터널로 본사에 붙는다. 모든 장비의 호스트 이름과 서버·ADMIN의 고정 주소는 넣어 두었다. ISP 라우터와 INET 서버는 통신사 장비이므로 수정하지 않는다(ISP는 사설 대역 경로를 갖고 있지 않다). 지사 스위치는 설정하지 않아도 된다. 배점은 맨 아래 표와 같다.

[주소]
| 장비 | 인터페이스 | 주소 | 연결·용도 |
|---|---|---|---|
| HQ-R | Gi0/0 | 172.16.255.1/30 | HQ-MLS Gi0/1 |
| HQ-R | Gi0/1 | 203.0.113.2/29 | ISP Gi0/0 (203.0.113.1) |
| HQ-R | Se0/1/0 (DCE) | 10.0.12.1/30 | BR1-R Se0/1/0 |
| HQ-R | Tunnel0 | 10.0.13.1/30 | BR2-R로 가는 GRE 터널 |
| HQ-MLS | Gi0/1 (라우티드) | 172.16.255.2/30 | HQ-R |
| HQ-MLS | Vlan10 / Vlan99 / Vlan100 | 172.16.10.1 / 172.16.99.1 / 172.16.100.1 (/24) | USER / MGMT / SERVER |
| BR1-R | Se0/1/0 | 10.0.12.2/30 | HQ-R |
| BR1-R | Gi0/0 | 192.168.1.1/24 | 지사 1 LAN |
| BR2-R | Gi0/1 | 198.51.100.2/30 | ISP Gi0/1 (198.51.100.1) |
| BR2-R | Tunnel0 | 10.0.13.2/30 | HQ-R로 가는 GRE 터널 |
| BR2-R | Gi0/0 | 192.168.2.1/24 | 지사 2 LAN |
| DNS / WEB | NIC | 172.16.100.10 / 172.16.100.20 | 본사 서버 (HQ-MLS Fa0/10, Fa0/11) |
| ADMIN | NIC | 172.16.99.10 | 관리 PC (HQ-SW Fa0/2) |
| HQ-PC | NIC | DHCP | 본사 사용자 (HQ-SW Fa0/1) |
| BR1-PC1·2 / BR2-PC1·2 | NIC | DHCP | 지사 사용자 |
| INET | NIC | 192.0.2.100 | 인터넷 서버 |

[요구사항]
1. 본사 스위칭
   - HQ-MLS와 HQ-SW에 VLAN 10 USER, 99 MGMT, 100 SERVER를 만든다.
   - HQ-SW Fa0/1은 VLAN 10, Fa0/2는 VLAN 99 액세스 포트로 둔다. HQ-MLS Fa0/10·Fa0/11은 VLAN 100 액세스 포트다.
   - HQ-SW Gi0/1 ↔ HQ-MLS Fa0/1은 802.1Q 트렁크로 한다.
   - HQ-MLS는 라우팅을 켜고 위 표의 SVI와 라우티드 포트 주소를 넣는다.
2. WAN 링크
   - HQ-R–BR1-R 직렬 링크는 PPP로 캡슐화하고 양방향 CHAP 인증을 건다. 공유 암호는 WanLink26이다. DCE 쪽에 clock rate 128000을 넣는다.
   - HQ-R과 BR2-R 사이에 GRE 터널(Tunnel0)을 만든다. 출발지는 각자의 ISP 쪽 인터페이스, 목적지는 상대의 ISP 쪽 주소다.
   - HQ-R은 ISP(203.0.113.1)로 가는 정적 기본 경로를 둔다. BR2-R은 터널 목적지(HQ-R 공인 주소) 하나로 가는 /32 정적 경로만 ISP 쪽에 두고, 기본 경로는 본사에서 받는다.
3. 라우팅
   - OSPF 프로세스 1, 영역 0: HQ-R, HQ-MLS, BR1-R, BR2-R. router-id는 HQ-R 1.1.1.1, HQ-MLS 2.2.2.2, BR1-R 3.3.3.3, BR2-R 4.4.4.4.
   - 직렬·터널·본사 내부 링크와 모든 사내 LAN을 광고한다. ISP 쪽 인터페이스는 OSPF에 넣지 않는다.
   - 사용자·서버 LAN 쪽 인터페이스(HQ-MLS의 SVI 셋, 지사 라우터 Gi0/0)는 hello를 보내지 않는다.
   - HQ-R은 기본 경로를 OSPF로 전파한다.
4. DHCP·DNS·NAT
   - HQ-R: 풀 HQ-USER(172.16.10.0/24, 게이트웨이 .1). HQ-MLS는 VLAN 10의 요청을 HQ-R 172.16.255.1로 중계한다.
   - BR1-R: 풀 BR1-LAN(192.168.1.0/24, 게이트웨이 .1). BR2-R: 풀 BR2-LAN(192.168.2.0/24, 게이트웨이 .1).
   - 모든 풀은 DNS 서버 172.16.100.10, 도메인 ws.example을 알려 주고 각 대역의 .1 ~ .10은 나눠 주지 않는다. 풀을 고친 뒤에는 PC에서 ipconfig /renew로 주소를 다시 받는다.
   - DNS 서버에 A 레코드 www.ws.example → 172.16.100.20, inet.ws.example → 192.0.2.100을 넣는다.
   - HQ-R: 사내 대역(172.16.0.0/16, 192.168.0.0/16)을 Gi0/1 주소로 PAT 변환한다. NAT 내부는 Gi0/0, Se0/1/0, Tunnel0이다.
   - WEB(172.16.100.20)을 공인 주소 203.0.113.5로 정적 변환한다.
5. 접근 제어·장비 보안
   - 확장 이름 ACL BLOCK-MGMT: 지사 LAN에서 본사 관리 VLAN(172.16.99.0/24)으로 가는 IP를 막고 나머지는 허용한다. 두 지사 라우터의 LAN 인터페이스(Gi0/0)에 들어오는 방향으로 건다.
   - 확장 이름 ACL INET-IN을 HQ-R Gi0/1에 들어오는 방향으로 건다. 인터넷에서 새로 들어오는 연결은 WEB 공인 주소의 HTTP(TCP 80)만 허용한다. 단, BR2-R과의 GRE 터널, 사내에서 시작한 TCP 연결의 응답, 사내에서 보낸 ping의 응답은 들어와야 한다.
   - HQ-R, BR1-R, BR2-R: enable secret En4ble26, 로컬 사용자 netadmin / secret Adm1nPass, 도메인 ws.example, RSA 키 1024비트, SSH 버전 2. VTY 0-15는 로컬 로그인·SSH만 허용하고, 표준 ACL로 관리 VLAN(172.16.99.0/24)에서만 접속을 받는다.
6. 마감: HQ-R, HQ-MLS, BR1-R, BR2-R의 설정을 저장한다.

[확인]
- show interfaces serial 0/1/0, show interfaces tunnel 0, show ip ospf neighbor (HQ-R 이웃 3개)
- 지사 라우터 show ip route의 O*E2 기본 경로, PC의 ipconfig /all
- 지사 PC에서 ping www.ws.example, ping inet.ws.example
- show ip nat translations (PAT 항목과 WEB 정적 항목), INET에서 telnet 203.0.113.5 80
- 지사 PC → ADMIN ping 실패, ADMIN에서 ssh -l netadmin 172.16.255.1 성공, HQ-PC에서는 거부
- show access-lists 일치 횟수

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 520, 30);
    L.dev('router', 'ISP', 520, 140);
    L.dev('router', 'HQ-R', 300, 260);
    L.dev('router', 'BR1-R', 80, 260);
    L.dev('router', 'BR2-R', 780, 260);
    L.dev('l3switch', 'HQ-MLS', 300, 390);
    L.dev('switch', 'HQ-SW', 200, 520);
    L.dev('server', 'DNS', 400, 520);
    L.dev('server', 'WEB', 520, 520);
    L.dev('pc', 'HQ-PC', 120, 650);
    L.dev('pc', 'ADMIN', 280, 650);
    L.dev('switch', 'BR1-SW', 80, 400);
    L.dev('pc', 'BR1-PC1', 20, 530);
    L.dev('pc', 'BR1-PC2', 140, 530);
    L.dev('switch', 'BR2-SW', 780, 400);
    L.dev('pc', 'BR2-PC1', 720, 530);
    L.dev('pc', 'BR2-PC2', 840, 530);
    L.link('INET', 'Fa0', 'ISP', 'Gi0/2');
    L.link('ISP', 'Gi0/0', 'HQ-R', 'Gi0/1');
    L.link('ISP', 'Gi0/1', 'BR2-R', 'Gi0/1');
    L.link('HQ-R', 'Se0/1/0', 'BR1-R', 'Se0/1/0', { dce: 'a' });
    L.link('HQ-R', 'Gi0/0', 'HQ-MLS', 'Gi0/1');
    L.link('HQ-MLS', 'Fa0/1', 'HQ-SW', 'Gi0/1');
    L.link('DNS', 'Fa0', 'HQ-MLS', 'Fa0/10');
    L.link('WEB', 'Fa0', 'HQ-MLS', 'Fa0/11');
    L.link('HQ-PC', 'Fa0', 'HQ-SW', 'Fa0/1');
    L.link('ADMIN', 'Fa0', 'HQ-SW', 'Fa0/2');
    L.link('BR1-R', 'Gi0/0', 'BR1-SW', 'Gi0/1');
    L.link('BR1-PC1', 'Fa0', 'BR1-SW', 'Fa0/1');
    L.link('BR1-PC2', 'Fa0', 'BR1-SW', 'Fa0/2');
    L.link('BR2-R', 'Gi0/0', 'BR2-SW', 'Gi0/1');
    L.link('BR2-PC1', 'Fa0', 'BR2-SW', 'Fa0/1');
    L.link('BR2-PC2', 'Fa0', 'BR2-SW', 'Fa0/2');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.248
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 192.0.2.1 255.255.255.0
      no shutdown`);
    for (const n of ['HQ-R', 'BR1-R', 'BR2-R', 'HQ-MLS', 'HQ-SW', 'BR1-SW', 'BR2-SW']) L.cfg(n, `hostname ${n}`);
    L.host('INET', { ip: '192.0.2.100/24', gw: '192.0.2.1' });
    L.server('INET', { http: true });
    L.host('DNS', { ip: '172.16.100.10/24', gw: '172.16.100.1' });
    L.host('WEB', { ip: '172.16.100.20/24', gw: '172.16.100.1' });
    L.server('WEB', { http: true });
    L.host('ADMIN', { ip: '172.16.99.10/24', gw: '172.16.99.1', dns: '172.16.100.10' });
    for (const p of ['HQ-PC', 'BR1-PC1', 'BR1-PC2', 'BR2-PC1', 'BR2-PC2']) L.host(p, { dhcp: true });
  },
  checks,
  solution: {
    config: {
      'HQ-SW': `vlan 10
        name USER
        vlan 99
        name MGMT
        vlan 100
        name SERVER
        interface FastEthernet0/1
        switchport mode access
        switchport access vlan 10
        interface FastEthernet0/2
        switchport mode access
        switchport access vlan 99
        interface GigabitEthernet0/1
        switchport mode trunk`,
      'HQ-MLS': `ip routing
        vlan 10
        name USER
        vlan 99
        name MGMT
        vlan 100
        name SERVER
        interface FastEthernet0/1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        interface range FastEthernet0/10 - 11
        switchport mode access
        switchport access vlan 100
        interface GigabitEthernet0/1
        no switchport
        ip address 172.16.255.2 255.255.255.252
        interface Vlan10
        ip address 172.16.10.1 255.255.255.0
        ip helper-address 172.16.255.1
        interface Vlan99
        ip address 172.16.99.1 255.255.255.0
        interface Vlan100
        ip address 172.16.100.1 255.255.255.0
        router ospf 1
        router-id 2.2.2.2
        network 172.16.0.0 0.0.255.255 area 0
        passive-interface Vlan10
        passive-interface Vlan99
        passive-interface Vlan100
        do write memory`,
      'HQ-R': `enable secret En4ble26
        username netadmin secret Adm1nPass
        username BR1-R password WanLink26
        ip domain-name ws.example
        crypto key generate rsa modulus 1024
        ip ssh version 2
        interface GigabitEthernet0/0
        ip address 172.16.255.1 255.255.255.252
        ip nat inside
        no shutdown
        interface GigabitEthernet0/1
        ip address 203.0.113.2 255.255.255.248
        ip nat outside
        no shutdown
        interface Serial0/1/0
        ip address 10.0.12.1 255.255.255.252
        encapsulation ppp
        ppp authentication chap
        clock rate 128000
        ip nat inside
        no shutdown
        interface Tunnel0
        ip address 10.0.13.1 255.255.255.252
        tunnel source GigabitEthernet0/1
        tunnel destination 198.51.100.2
        ip nat inside
        ip route 0.0.0.0 0.0.0.0 203.0.113.1
        router ospf 1
        router-id 1.1.1.1
        network 172.16.255.0 0.0.0.3 area 0
        network 10.0.12.0 0.0.0.3 area 0
        network 10.0.13.0 0.0.0.3 area 0
        default-information originate
        ip dhcp excluded-address 172.16.10.1 172.16.10.10
        ip dhcp pool HQ-USER
        default-router 172.16.10.1
        dns-server 172.16.100.10
        domain-name ws.example
        network 172.16.10.0 255.255.255.0
        access-list 1 permit 172.16.0.0 0.0.255.255
        access-list 1 permit 192.168.0.0 0.0.255.255
        ip nat inside source list 1 interface GigabitEthernet0/1 overload
        ip nat inside source static 172.16.100.20 203.0.113.5
        ip access-list extended INET-IN
        permit gre host 198.51.100.2 host 203.0.113.2
        permit tcp any host 203.0.113.5 eq 80
        permit tcp any any established
        permit icmp any any echo-reply
        interface GigabitEthernet0/1
        ip access-group INET-IN in
        access-list 10 permit 172.16.99.0 0.0.0.255
        line vty 0 15
        login local
        transport input ssh
        access-class 10 in
        do write memory`,
      'BR1-R': `enable secret En4ble26
        username netadmin secret Adm1nPass
        username HQ-R password WanLink26
        ip domain-name ws.example
        crypto key generate rsa modulus 1024
        ip ssh version 2
        interface Serial0/1/0
        ip address 10.0.12.2 255.255.255.252
        encapsulation ppp
        ppp authentication chap
        no shutdown
        interface GigabitEthernet0/0
        ip address 192.168.1.1 255.255.255.0
        no shutdown
        router ospf 1
        router-id 3.3.3.3
        network 10.0.12.0 0.0.0.3 area 0
        network 192.168.1.0 0.0.0.255 area 0
        passive-interface GigabitEthernet0/0
        ip dhcp excluded-address 192.168.1.1 192.168.1.10
        ip dhcp pool BR1-LAN
        default-router 192.168.1.1
        dns-server 172.16.100.10
        domain-name ws.example
        network 192.168.1.0 255.255.255.0
        ip access-list extended BLOCK-MGMT
        deny ip 192.168.1.0 0.0.0.255 172.16.99.0 0.0.0.255
        permit ip any any
        interface GigabitEthernet0/0
        ip access-group BLOCK-MGMT in
        access-list 10 permit 172.16.99.0 0.0.0.255
        line vty 0 15
        login local
        transport input ssh
        access-class 10 in
        do write memory`,
      'BR2-R': `enable secret En4ble26
        username netadmin secret Adm1nPass
        ip domain-name ws.example
        crypto key generate rsa modulus 1024
        ip ssh version 2
        interface GigabitEthernet0/1
        ip address 198.51.100.2 255.255.255.252
        no shutdown
        interface GigabitEthernet0/0
        ip address 192.168.2.1 255.255.255.0
        no shutdown
        ip route 203.0.113.2 255.255.255.255 198.51.100.1
        interface Tunnel0
        ip address 10.0.13.2 255.255.255.252
        tunnel source GigabitEthernet0/1
        tunnel destination 203.0.113.2
        router ospf 1
        router-id 4.4.4.4
        network 10.0.13.0 0.0.0.3 area 0
        network 192.168.2.0 0.0.0.255 area 0
        passive-interface GigabitEthernet0/0
        ip dhcp excluded-address 192.168.2.1 192.168.2.10
        ip dhcp pool BR2-LAN
        default-router 192.168.2.1
        dns-server 172.16.100.10
        domain-name ws.example
        network 192.168.2.0 255.255.255.0
        ip access-list extended BLOCK-MGMT
        deny ip 192.168.2.0 0.0.0.255 172.16.99.0 0.0.0.255
        permit ip any any
        interface GigabitEthernet0/0
        ip access-group BLOCK-MGMT in
        access-list 10 permit 172.16.99.0 0.0.0.255
        line vty 0 15
        login local
        transport input ssh
        access-class 10 in
        do write memory`,
    },
    servers: { DNS: { dns: [{ name: 'www.ws.example', value: '172.16.100.20' }, { name: 'inet.ws.example', value: '192.0.2.100' }] } },
  },
};
