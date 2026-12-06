// NH 8-1: 보안 종합 평가 — 감사 지적 12건(장비 접근 3, 접근 포트 2, DHCP·ARP 2, 경계 ACL 2, 제어 평면 1, AAA 1, VPN 1)을
// 누리마켓 n2 축소판(본사 경계·분배·접근 + 부산 지사, GRE 터널)에서 조치한다. 영역별 배점표(scoreTable).
// 엔진 메모: 공격 단말이 없어 차단 시험의 상대는 불법 DHCP 서버(ROGUE-DHCP), 허가하지 않은 라우터(ROGUE-R),
// 빈 포트에 꽂힌 노트북(STRAY-NB), 인터넷 호스트(INET), 손님 PC다. RADIUS 서버 장애는 failover 검사로 시험한다.
import { ifLine, lineBlock, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['access', '1. 장비 접근(지적 1~3)'],
  ['port', '2. 접근 포트(지적 4·5)'],
  ['l2', '3. DHCP·ARP(지적 6·7)'],
  ['edge', '4. 경계 ACL(지적 8·9)'],
  ['ctrl', '5. 제어 평면(지적 10)'],
  ['aaa', '6. AAA(지적 11)'],
  ['vpn', '7. VPN(지적 12)'],
  ['save', '8. 저장'],
];

const psec = 'Port Security\\s+: Enabled\\n(?:.*\\n)*?Violation Mode\\s+: Restrict\\n(?:.*\\n)*?Maximum MAC Addresses\\s+: 2\\n';
const TEST = 'test aaa group radius netadmin Rad#Admin26 legacy';

const checks = [
  // 1. 장비 접근
  { id: 'r1-nopw', part: 'access', title: 'HQ-R1 enable password 없음', points: 2, type: 'config', device: 'HQ-R1', match: '^enable password ', absent: true },
  { id: 'd1-nopw', part: 'access', title: 'HQ-D1 enable password 없음', points: 2, type: 'config', device: 'HQ-D1', match: '^enable password ', absent: true },
  { id: 'r1-secret', part: 'access', title: 'HQ-R1 enable secret', points: 1, type: 'config', device: 'HQ-R1', match: '^enable secret 5 ' },
  { id: 'd1-secret', part: 'access', title: 'HQ-D1 enable secret', points: 1, type: 'config', device: 'HQ-D1', match: '^enable secret 5 ' },
  { id: 'ssh-r1', part: 'access', title: 'ADMIN → HQ-R1 SSH(통과)', points: 2, type: 'remote', from: 'ADMIN', to: '10.255.0.1', proto: 'ssh' },
  { id: 'ssh-d1', part: 'access', title: 'ADMIN → HQ-D1 SSH(통과)', points: 2, type: 'remote', from: 'ADMIN', to: '10.20.99.1', proto: 'ssh' },
  { id: 'telnet-r1', part: 'access', title: 'ADMIN → HQ-R1 텔넷(차단)', points: 2, type: 'remote', from: 'ADMIN', to: '10.255.0.1', proto: 'telnet', expect: false },
  { id: 'telnet-d1', part: 'access', title: 'ADMIN → HQ-D1 텔넷(차단)', points: 1, type: 'remote', from: 'ADMIN', to: '10.20.99.1', proto: 'telnet', expect: false },
  { id: 'sales-ssh', part: 'access', title: 'SALES-1 → HQ-R1 SSH(관리 VLAN 밖, 차단)', points: 2, type: 'remote', from: 'SALES-1', to: '10.255.0.1', proto: 'ssh', expect: false },
  { id: 'vty-acl', part: 'access', title: 'HQ-D1 VTY access-class MGMT-ONLY in', points: 1, type: 'config', device: 'HQ-D1', match: lineBlock('vty 0 4', 'access-class MGMT-ONLY in') },
  // 2. 접근 포트
  { id: 'psec-1', part: 'port', title: 'HQ-A1 Fa0/1 포트 보안 restrict·최대 2', points: 2, type: 'show', device: 'HQ-A1', command: 'show port-security interface fa0/1', match: psec },
  { id: 'psec-5', part: 'port', title: 'HQ-A1 Fa0/5 포트 보안 restrict·최대 2', points: 2, type: 'show', device: 'HQ-A1', command: 'show port-security interface fa0/5', match: psec },
  { id: 'psec-15', part: 'port', title: 'HQ-A1 Fa0/15 포트 보안 restrict·최대 2', points: 2, type: 'show', device: 'HQ-A1', command: 'show port-security interface fa0/15', match: psec },
  { id: 'stray-off', part: 'port', title: 'STRAY-NB가 꽂힌 Fa0/20 꺼짐', points: 3, type: 'show', device: 'HQ-A1', command: 'show interfaces status', match: '^Fa0/20\\s+disabled\\s' },
  { id: 'all-shut', part: 'port', title: 'HQ-A1 빈 포트 모두 꺼짐(notconnect 없음)', points: 3, type: 'show', device: 'HQ-A1', command: 'show interfaces status', match: 'notconnect', absent: true },
  // 3. DHCP·ARP
  { id: 'snoop', part: 'l2', title: 'HQ-A1 DHCP 스누핑 VLAN 10,40', points: 2, type: 'show', device: 'HQ-A1', command: 'show ip dhcp snooping', match: 'Switch DHCP snooping is enabled[\\s\\S]*DHCP snooping is configured on following VLANs:\\n10,40\\n' },
  { id: 'snoop-trust', part: 'l2', title: '업링크 Gi0/1 스누핑 신뢰', points: 1, type: 'show', device: 'HQ-A1', command: 'show ip dhcp snooping', match: '^GigabitEthernet0/1\\s+yes\\s' },
  { id: 'rogue-untrusted', part: 'l2', title: 'ROGUE-DHCP 포트 비신뢰', points: 1, type: 'show', device: 'HQ-A1', command: 'show ip dhcp snooping', match: '^FastEthernet0/15\\s+yes', absent: true },
  { id: 'ip-s1', part: 'l2', title: 'SALES-1 정상 주소(10.20.10.0/24)', points: 2, type: 'hostIp', device: 'SALES-1', dhcp: true, subnet: '10.20.10.0/24' },
  { id: 'ip-s2', part: 'l2', title: 'SALES-2 정상 주소', points: 1, type: 'hostIp', device: 'SALES-2', dhcp: true, subnet: '10.20.10.0/24' },
  { id: 'ip-g', part: 'l2', title: 'GUEST-PC 정상 주소(10.20.40.0/24)', points: 2, type: 'hostIp', device: 'GUEST-PC', dhcp: true, subnet: '10.20.40.0/24' },
  { id: 'binding', part: 'l2', title: '스누핑 바인딩 3개', points: 2, type: 'show', device: 'HQ-A1', command: 'show ip dhcp snooping binding', match: 'Total number of bindings: 3\\b' },
  { id: 'dai', part: 'l2', title: 'VLAN 10 DAI 활성', points: 2, type: 'show', device: 'HQ-A1', command: 'show ip arp inspection vlan 10', match: '^\\s*10\\s+Enabled\\s+Active' },
  { id: 'dai-trust', part: 'l2', title: '업링크 DAI 신뢰', points: 1, type: 'config', device: 'HQ-A1', match: ifLine('GigabitEthernet0/1', 'ip arp inspection trust') },
  { id: 'p-s1-srv', part: 'l2', title: 'SALES-1 → SRV', points: 2, type: 'ping', from: 'SALES-1', to: '10.20.100.10' },
  // 4. 경계 ACL
  { id: 'out-web', part: 'edge', title: 'SALES-1 → INET HTTP(통과)', points: 3, type: 'tcp', from: 'SALES-1', to: '198.51.100.200', port: 80 },
  { id: 'no-any', part: 'edge', title: 'OUTSIDE-IN의 permit ip any any 삭제', points: 3, type: 'config', device: 'HQ-R1', match: '^ip access-list extended OUTSIDE-IN\\n(?: .*\\n)*? permit ip any any$', absent: true },
  { id: 'est', part: 'edge', title: 'OUTSIDE-IN established 항목', points: 2, type: 'config', device: 'HQ-R1', match: '^ip access-list extended OUTSIDE-IN\\n(?: .*\\n)*? permit tcp any (?:any|host 203\\.0\\.113\\.2) established$' },
  { id: 'in-ssh', part: 'edge', title: 'INET → HQ-R1 SSH(차단)', points: 2, type: 'remote', from: 'INET', to: '203.0.113.2', proto: 'ssh', expect: false },
  { id: 'g-srv', part: 'edge', title: 'GUEST-PC → SRV(차단)', points: 2, type: 'ping', from: 'GUEST-PC', to: '10.20.100.10', expect: false },
  { id: 'g-admin', part: 'edge', title: 'GUEST-PC → ADMIN(차단)', points: 1, type: 'ping', from: 'GUEST-PC', to: '10.20.99.100', expect: false },
  { id: 'g-web', part: 'edge', title: 'GUEST-PC → INET HTTP(통과)', points: 2, type: 'tcp', from: 'GUEST-PC', to: '198.51.100.200', port: 80 },
  { id: 'g-acl', part: 'edge', title: 'HQ-D1 Vlan40에 GUEST-IN in', points: 1, type: 'config', device: 'HQ-D1', match: ifLine('Vlan40', 'ip access-group GUEST-IN in') },
  // 5. 제어 평면
  { id: 'rogue-nbr', part: 'ctrl', title: 'HQ-D1 OSPF 이웃에 ROGUE-R 없음', points: 3, type: 'show', device: 'HQ-D1', command: 'show ip ospf neighbor', match: '^10\\.40\\.100\\.1\\s', absent: true },
  { id: 'rogue-route', part: 'ctrl', title: 'HQ-R1에 주입 경로 10.40.100.0/24 없음', points: 2, type: 'route', device: 'HQ-R1', prefix: '10.40.100.0/24', expect: false },
  { id: 'md5-r1', part: 'ctrl', title: 'HQ-R1 Gi0/0 OSPF MD5 키', points: 1, type: 'config', device: 'HQ-R1', match: ifLine('GigabitEthernet0/0', 'ip ospf message-digest-key 1 md5 \\S+') },
  { id: 'md5-d1', part: 'ctrl', title: 'HQ-D1 Gi0/1 OSPF MD5 키', points: 1, type: 'config', device: 'HQ-D1', match: ifLine('GigabitEthernet0/1', 'ip ospf message-digest-key 1 md5 \\S+') },
  { id: 'nbr-r1', part: 'ctrl', title: 'HQ-R1 OSPF 이웃 2개(HQ-D1, BS-R1)', points: 2, type: 'ospfNeighbors', device: 'HQ-R1', count: 2 },
  { id: 'route-lan', part: 'ctrl', title: 'HQ-R1에 10.20.10.0/24 (O)', points: 1, type: 'route', device: 'HQ-R1', prefix: '10.20.10.0/24', code: 'O' },
  // 6. AAA
  { id: 'aaa-r1', part: 'aaa', title: 'HQ-R1 → RADIUS 인증 성공', points: 3, type: 'show', device: 'HQ-R1', command: TEST, match: 'successfully authenticated' },
  { id: 'aaa-d1', part: 'aaa', title: 'HQ-D1 → RADIUS 인증 성공', points: 2, type: 'show', device: 'HQ-D1', command: TEST, match: 'successfully authenticated' },
  { id: 'method-r1', part: 'aaa', title: 'HQ-R1 default 방식: radius 다음 local', points: 1, type: 'config', device: 'HQ-R1', match: '^aaa authentication login default group radius local$' },
  { id: 'method-d1', part: 'aaa', title: 'HQ-D1 default 방식: radius 다음 local', points: 1, type: 'config', device: 'HQ-D1', match: '^aaa authentication login default group radius local$' },
  { id: 'aaa-down', part: 'aaa', title: 'RADIUS 서버 장애 때 breakglass 콘솔 로그인', points: 3, type: 'failover', fault: [{ device: 'HQ-D1', config: 'interface FastEthernet0/1\nshutdown' }], checks: [{ id: 'local-r1', type: 'cli', device: 'HQ-R1', commands: ['breakglass', 'Em3rgency!'], match: '^HQ-R1#$' }] },
  // 7. VPN
  { id: 'p-bs', part: 'vpn', title: 'SALES-1 → BS-PC', points: 3, type: 'ping', from: 'SALES-1', to: '10.30.10.10' },
  { id: 'sa-r1', part: 'vpn', title: 'HQ-R1 IPsec SA 암호화·복호화 패킷', points: 3, type: 'ipsecSa', device: 'HQ-R1', peer: '203.0.113.6', minEncaps: 1, minDecaps: 1 },
  { id: 'sa-bs', part: 'vpn', title: 'BS-R1 IPsec SA 암호화·복호화 패킷', points: 2, type: 'ipsecSa', device: 'BS-R1', peer: '203.0.113.2', minEncaps: 1, minDecaps: 1 },
  { id: 'prot-r1', part: 'vpn', title: 'HQ-R1 Tunnel0 tunnel protection', points: 1, type: 'config', device: 'HQ-R1', match: ifLine('Tunnel0', 'tunnel protection ipsec profile \\S+') },
  { id: 'prot-bs', part: 'vpn', title: 'BS-R1 Tunnel0 tunnel protection', points: 1, type: 'config', device: 'BS-R1', match: ifLine('Tunnel0', 'tunnel protection ipsec profile \\S+') },
  { id: 'route-bs', part: 'vpn', title: 'HQ-R1에 부산 LAN 10.30.10.0/24 (O, 터널 너머)', points: 2, type: 'route', device: 'HQ-R1', prefix: '10.30.10.0/24', code: 'O' },
  // 8. 저장
  ...['HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1'].map((d) => ({ id: `saved-${d}`, part: 'save', title: `${d} 설정 저장`, points: 2, type: 'saved', device: d })),
];

const HQ_SSH = `ip domain-name hq.nurimarket.example
      crypto key generate rsa modulus 1024
      ip ssh version 2
      ip access-list standard MGMT-ONLY
      permit 10.20.99.0 0.0.0.255
      exit
      line vty 0 15
      transport input ssh
      access-class MGMT-ONLY in
      exit
      enable secret Nuri#Enable26
      no enable password
      username breakglass privilege 15 secret Em3rgency!
      aaa new-model
      radius server SRV
      address ipv4 10.20.100.10 auth-port 1812 acct-port 1813
      key Nuri#Radius
      exit
      aaa authentication login default group radius local`;
const VPN = (peer) => `crypto isakmp policy 10
      encryption aes 256
      hash sha256
      authentication pre-share
      group 14
      exit
      crypto isakmp key Nuri#Vpn26 address ${peer}
      crypto ipsec transform-set GRE-TS esp-aes 256 esp-sha256-hmac
      mode transport
      exit
      crypto ipsec profile GRE-PROF
      set transform-set GRE-TS
      exit
      interface Tunnel0
      tunnel protection ipsec profile GRE-PROF
      exit`;

export default {
  id: 'nh-08a-security-audit',
  title: 'NH 8-1 — 누리마켓 사내망 보안 보강(종합 평가)',
  track: 'NH 보안',
  level: 3,
  minutes: 120,
  topics: ['보안 감사', '위험도와 우선순위', 'enable secret', 'SSH·access-class', '포트 보안', '빈 포트 차단', 'DHCP 스누핑', 'DAI', 'established', '손님망 ACL', 'OSPF 인증·passive', 'RADIUS와 local 대체', 'GRE over IPsec', '통과·차단 시험표', '설정 저장'],
  task: `[평가 안내] 제한 시간 120분. 누리마켓 사내망(본사 경계 HQ-R1, 분배 HQ-D1, 접근 HQ-A1, 부산 지사 BS-R1)이 받은 보안 감사 보고서의 지적 사항 12건을 조치한다. 지적 사항마다 위험도와 조치 순서를 먼저 정하고(장비 하나, 기능 하나씩 바꾸고 바로 시험), 끝나면 허용해야 할 통신과 막아야 할 통신을 표로 만들어 직접 시험한 뒤 모든 장비 설정을 저장한다. 배점은 맨 아래 표와 같다.
ISP1, INET, SRV, 단말, ROGUE-DHCP, ROGUE-R, STRAY-NB는 수정하지 않는다(케이블도 그대로 둔다).

[주소]
| 장비 | 인터페이스·포트 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Gi0/1 | 203.0.113.2/30 | ISP1 쪽, NAT outside, OUTSIDE-IN in |
| HQ-R1 | Gi0/0 | 10.255.0.1/30 | HQ-D1 쪽, NAT inside, OSPF |
| HQ-R1 | Tunnel0 | 10.255.1.1/30 | BS-R1(203.0.113.6)으로 가는 GRE, OSPF |
| HQ-D1 | Gi0/1 (라우티드) | 10.255.0.2/30 | OSPF |
| HQ-D1 | Vlan10 / Vlan40 | 10.20.10.1/24, 10.20.40.1/24 | 영업, 손님. DHCP 풀 SALES·GUEST |
| HQ-D1 | Vlan99 / Vlan100 | 10.20.99.1/24, 10.20.100.1/24 | 관리, 서버 |
| HQ-D1 | Gi0/2 | 트렁크 | HQ-A1 Gi0/1 |
| BS-R1 | Gi0/1 / Gi0/0 | 203.0.113.6/30, 10.30.10.1/24 | 부산 |
| BS-R1 | Tunnel0 | 10.255.1.2/30 | HQ-R1로 가는 GRE |
| SRV | HQ-D1 Fa0/1 (VLAN 100) | 10.20.100.10 | RADIUS 서버(클라이언트 HQ-R1 10.255.0.1, HQ-D1 10.20.100.1 등록됨) |
| ADMIN | HQ-D1 Fa0/2 (VLAN 99) | 10.20.99.100 | 관리자 PC |
| ROGUE-R | HQ-D1 Fa0/3 (VLAN 99) | 10.20.99.66 | 허가하지 않은 라우터 |
| SALES-1, SALES-2 | HQ-A1 Fa0/1, Fa0/2 (VLAN 10) | DHCP | 영업 PC |
| GUEST-PC | HQ-A1 Fa0/5 (VLAN 40) | DHCP | 로비 손님용 PC |
| ROGUE-DHCP | HQ-A1 Fa0/15 (VLAN 10) | 192.168.0.1 | 회의실 벽면 포트(사용자 포트)에 꽂힌 공유기 |
| STRAY-NB | HQ-A1 Fa0/20 | 10.20.10.99 | 빈 포트에 꽂힌 노트북 |
| BS-PC | BS-R1 Gi0/0 | 10.30.10.10 | 부산 PC |
| INET | ISP1 뒤 | 198.51.100.200 | 인터넷 시험 호스트(웹) |

[값]
| 항목 | 값 |
|---|---|
| enable secret | Nuri#Enable26 |
| 비상 로컬 계정 | breakglass / secret Em3rgency! / privilege 15 |
| RADIUS 서버 SRV, 공유 키, 서버 계정 | 10.20.100.10 (1812/1813), Nuri#Radius, netadmin / Rad#Admin26 |
| SSH | 도메인 hq.nurimarket.example, RSA 1024비트, 버전 2 |
| OSPF MD5 키 | 번호 1, Nuri#Ospf26 |
| IPsec | 1단계 AES 256·SHA-256·사전 공유 키 Nuri#Vpn26·DH 그룹 14, 2단계 esp-aes 256 + esp-sha256-hmac 전송 모드 |

[감사 지적 사항] (근거 출력은 각 장비에서 직접 다시 만들어 본다)
1. HQ-R1·HQ-D1의 특권 모드 암호가 enable password(평문)다.
2. HQ-R1·HQ-D1의 VTY가 텔넷을 받는다.
3. HQ-R1·HQ-D1의 VTY에 출발지 제한이 없다. 관리는 관리 VLAN 99(10.20.99.0/24)에서만 한다(이름 ACL MGMT-ONLY).
4. HQ-A1의 사용자 포트(Fa0/1, Fa0/2, Fa0/5, Fa0/15)에 포트 보안이 없다. 기준: 최대 2개, 위반 시 restrict.
5. HQ-A1의 빈 포트(업링크 Gi0/1과 사용자 포트를 뺀 모든 포트)가 켜져 있고, Fa0/20에는 허가하지 않은 노트북이 붙어 있다.
6. 회의실 포트의 공유기가 영업 VLAN에 DHCP 응답을 보내 영업 PC가 엉뚱한 주소를 받는다. HQ-A1에서 VLAN 10·40을 보호한다. DHCP 서버는 HQ-D1(IOS)이다.
7. HQ-A1에 ARP 검사가 없다(VLAN 10·40).
8. HQ-R1의 OUTSIDE-IN이 permit ip any any로 끝난다. 안에서 시작한 TCP의 응답, ICMP 응답(echo-reply, unreachable), 부산 지사와의 VPN에 필요한 것만 받는다.
9. 손님 VLAN 40에서 사내 대역에 닿는다. 손님은 DHCP와 인터넷만 쓴다(HQ-D1 Vlan40에 들어오는 방향 이름 ACL GUEST-IN, 10.0.0.0/8 차단).
10. HQ-D1의 사용자·관리 VLAN SVI로 OSPF hello가 나가 관리 VLAN의 ROGUE-R가 경로를 넣는다. 단말 VLAN SVI에서는 hello를 보내지 않고, HQ-R1–HQ-D1 링크는 MD5로 인증한다.
11. HQ-R1·HQ-D1이 장비마다 따로 둔 계정만 쓴다. SRV(RADIUS)를 먼저 쓰고, 서버가 응답하지 않을 때만 비상 로컬 계정을 쓴다(기본 방식 목록).
12. 본사–부산 GRE 터널이 암호화되지 않는다. 터널을 IPsec 프로파일로 보호한다(터널 주소와 터널 위 OSPF는 유지).

[확인]
- 통과: SALES-1 → SRV·BS-PC ping, SALES-1·GUEST-PC → INET 웹(telnet 198.51.100.200 80), ADMIN → HQ-R1(10.255.0.1)·HQ-D1(10.20.99.1) SSH
- 차단: ADMIN → 텔넷, SALES-1 → HQ-R1 SSH, INET → 203.0.113.2 SSH, GUEST-PC → SRV·ADMIN
- show ip dhcp snooping binding, show ip arp inspection vlan 10, show ip ospf neighbor, show crypto ipsec sa, test aaa group radius netadmin Rad#Admin26 legacy

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 120, 60);
    L.dev('router', 'ISP1', 400, 60);
    L.dev('router', 'BS-R1', 760, 60);
    L.dev('pc', 'BS-PC', 960, 60);
    L.dev('router', 'HQ-R1', 400, 200);
    L.dev('l3switch', 'HQ-D1', 400, 340);
    L.dev('server', 'SRV', 700, 300);
    L.dev('pc', 'ADMIN', 700, 400);
    L.dev('router', 'ROGUE-R', 120, 340);
    L.dev('switch', 'HQ-A1', 400, 500);
    L.dev('pc', 'SALES-1', 120, 660);
    L.dev('pc', 'SALES-2', 280, 660);
    L.dev('pc', 'GUEST-PC', 440, 660);
    L.dev('server', 'ROGUE-DHCP', 600, 660);
    L.dev('laptop', 'STRAY-NB', 760, 620);
    L.link('ISP1', 'Gi0/1', 'INET', 'Fa0');
    L.link('ISP1', 'Gi0/0', 'HQ-R1', 'Gi0/1');
    L.link('ISP1', 'Gi0/2', 'BS-R1', 'Gi0/1');
    L.link('BS-R1', 'Gi0/0', 'BS-PC', 'Fa0');
    L.link('HQ-R1', 'Gi0/0', 'HQ-D1', 'Gi0/1');
    L.link('SRV', 'Fa0', 'HQ-D1', 'Fa0/1');
    L.link('ADMIN', 'Fa0', 'HQ-D1', 'Fa0/2');
    L.link('ROGUE-R', 'Gi0/0', 'HQ-D1', 'Fa0/3');
    L.link('HQ-D1', 'Gi0/2', 'HQ-A1', 'Gi0/1');
    L.link('SALES-1', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('SALES-2', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.link('GUEST-PC', 'Fa0', 'HQ-A1', 'Fa0/5');
    L.link('ROGUE-DHCP', 'Fa0', 'HQ-A1', 'Fa0/15');
    L.link('STRAY-NB', 'Fa0', 'HQ-A1', 'Fa0/20');
    L.cfg('ISP1', `hostname ISP1
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 203.0.113.5 255.255.255.252
      no shutdown`);
    L.cfg('HQ-R1', `hostname HQ-R1
      enable password Nuri2026
      username netops secret Ops#2026
      interface GigabitEthernet0/0
      ip address 10.255.0.1 255.255.255.252
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      ip access-group OUTSIDE-IN in
      no shutdown
      interface Loopback0
      ip address 10.0.20.1 255.255.255.255
      interface Tunnel0
      ip address 10.255.1.1 255.255.255.252
      tunnel source GigabitEthernet0/1
      tunnel destination 203.0.113.6
      exit
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      access-list 1 permit 10.20.0.0 0.0.255.255
      ip nat inside source list 1 interface GigabitEthernet0/1 overload
      ip access-list extended OUTSIDE-IN
      permit icmp any any echo-reply
      permit gre host 203.0.113.6 host 203.0.113.2
      permit ip any any
      exit
      router ospf 1
      router-id 10.0.20.1
      network 10.255.0.0 0.0.0.3 area 0
      network 10.255.1.0 0.0.0.3 area 0
      default-information originate
      exit
      line vty 0 15
      login local`);
    L.cfg('HQ-D1', `hostname HQ-D1
      enable password Nuri2026
      username netops secret Ops#2026
      ip routing
      vlan 10
      name SALES
      vlan 40
      name GUEST
      vlan 99
      name MGMT
      vlan 100
      name SERVER
      interface GigabitEthernet0/1
      no switchport
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 100
      interface range FastEthernet0/2 - 3
      switchport mode access
      switchport access vlan 99
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface vlan 40
      ip address 10.20.40.1 255.255.255.0
      no shutdown
      interface vlan 99
      ip address 10.20.99.1 255.255.255.0
      no shutdown
      interface vlan 100
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      exit
      ip dhcp excluded-address 10.20.10.1 10.20.10.99
      ip dhcp excluded-address 10.20.40.1 10.20.40.99
      ip dhcp pool SALES
      network 10.20.10.0 255.255.255.0
      default-router 10.20.10.1
      ip dhcp pool GUEST
      network 10.20.40.0 255.255.255.0
      default-router 10.20.40.1
      exit
      router ospf 1
      router-id 10.0.20.2
      network 10.255.0.0 0.0.0.3 area 0
      network 10.20.0.0 0.0.255.255 area 0
      exit
      line vty 0 15
      login local`);
    L.cfg('HQ-A1', `hostname HQ-A1
      vlan 10
      name SALES
      vlan 40
      name GUEST
      interface GigabitEthernet0/1
      switchport mode trunk
      interface range FastEthernet0/1 - 24
      switchport mode access
      switchport access vlan 10
      interface FastEthernet0/5
      switchport access vlan 40`);
    L.cfg('BS-R1', `hostname BS-R1
      enable secret Nuri#Enable26
      interface GigabitEthernet0/0
      ip address 10.30.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.6 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 10.0.30.1 255.255.255.255
      interface Tunnel0
      ip address 10.255.1.2 255.255.255.252
      tunnel source GigabitEthernet0/1
      tunnel destination 203.0.113.2
      exit
      ip route 0.0.0.0 0.0.0.0 203.0.113.5
      router ospf 1
      router-id 10.0.30.1
      network 10.255.1.0 0.0.0.3 area 0
      network 10.30.10.0 0.0.0.255 area 0
      passive-interface GigabitEthernet0/0`);
    L.cfg('ROGUE-R', `hostname ROGUE-R
      interface GigabitEthernet0/0
      ip address 10.20.99.66 255.255.255.0
      no shutdown
      interface Loopback1
      ip address 10.40.100.1 255.255.255.0
      ip ospf network point-to-point
      router ospf 1
      router-id 10.40.100.1
      network 0.0.0.0 255.255.255.255 area 0`);
    L.host('INET', { ip: '198.51.100.200/24', gw: '198.51.100.1' });
    L.server('INET', { http: true });
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.server('SRV', { http: true, aaa: { clients: [{ name: 'HQ-R1', ip: '10.255.0.1', key: 'Nuri#Radius', proto: 'radius' }, { name: 'HQ-D1', ip: '10.20.100.1', key: 'Nuri#Radius', proto: 'radius' }], users: [{ username: 'netadmin', password: 'Rad#Admin26', privilege: 15 }] } });
    L.host('ADMIN', { ip: '10.20.99.100/24', gw: '10.20.99.1' });
    L.host('BS-PC', { ip: '10.30.10.10/24', gw: '10.30.10.1' });
    L.host('ROGUE-DHCP', { ip: '192.168.0.1/24' });
    L.server('ROGUE-DHCP', { dhcp: [{ name: 'HOME', gateway: '192.168.0.1', dns: '192.168.0.1', start: '192.168.0.100', mask: '255.255.255.0' }] });
    L.host('STRAY-NB', { ip: '10.20.10.99/24', gw: '10.20.10.1' });
    for (const p of ['SALES-1', 'SALES-2', 'GUEST-PC']) L.host(p, { dhcp: true });
  },
  checks,
  solution: {
    config: {
      'HQ-R1': `${HQ_SSH}
        interface GigabitEthernet0/0
        ip ospf authentication message-digest
        ip ospf message-digest-key 1 md5 Nuri#Ospf26
        exit
        ${VPN('203.0.113.6')}
        ip access-list extended OUTSIDE-IN
        no permit ip any any
        no permit gre host 203.0.113.6 host 203.0.113.2
        permit tcp any any established
        permit icmp any any unreachable
        permit udp host 203.0.113.6 host 203.0.113.2 eq isakmp
        permit esp host 203.0.113.6 host 203.0.113.2
        exit
        do write memory`,
      'HQ-D1': `${HQ_SSH}
        interface GigabitEthernet0/1
        ip ospf authentication message-digest
        ip ospf message-digest-key 1 md5 Nuri#Ospf26
        exit
        router ospf 1
        passive-interface Vlan10
        passive-interface Vlan40
        passive-interface Vlan99
        passive-interface Vlan100
        exit
        ip dhcp relay information trust-all
        ip access-list extended GUEST-IN
        permit udp any any eq bootps
        deny ip any 10.0.0.0 0.255.255.255
        permit ip any any
        exit
        interface Vlan40
        ip access-group GUEST-IN in
        exit
        do write memory`,
      'HQ-A1': `interface range FastEthernet0/1 - 2 , FastEthernet0/5 , FastEthernet0/15
        switchport port-security
        switchport port-security maximum 2
        switchport port-security violation restrict
        interface range FastEthernet0/3 - 4 , FastEthernet0/6 - 14 , FastEthernet0/16 - 24 , GigabitEthernet0/2
        shutdown
        exit
        ip dhcp snooping
        ip dhcp snooping vlan 10,40
        ip arp inspection vlan 10,40
        interface GigabitEthernet0/1
        ip dhcp snooping trust
        ip arp inspection trust
        exit
        do write memory`,
      'BS-R1': `${VPN('203.0.113.2')}
        do write memory`,
    },
    // ipconfig /renew (스누핑과 옵션 82 처리 뒤)
    hosts: { 'SALES-1': { dhcp: true }, 'SALES-2': { dhcp: true }, 'GUEST-PC': { dhcp: true } },
  },
};
