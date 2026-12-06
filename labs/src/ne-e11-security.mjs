// NE E-11: 보안 (4시간 종합 과제) — 장비 접근, AAA, 포트 보안, DHCP 스누핑·DAI·IP Source Guard, 경계 ACL
import { ifLine, lineBlock, secretRe, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['access', '1. 장비 접근 보안'],
  ['aaa', '2. AAA'],
  ['psec', '3. 포트 보안'],
  ['snoop', '4. 스누핑·DAI·IP Source Guard'],
  ['edge', '5. 경계 ACL'],
  ['done', '6. 마감'],
];

const NET_DEVS = ['EDGE', 'MLS', 'ACC1', 'ACC2'];
const PRN_MAC = '00ca.a158.1601';
const ACCT_MAC = '0050.56aa.0606';

// console session from the login prompt (AAA default list) ends at the privileged prompt
const login = (dev, user, pass, prompt) => ({ type: 'cli', device: dev, commands: [user, pass], match: `^Username: ${user}\nPassword: \n${prompt}$` });
const psecRe = 'Port Security\\s+: Enabled\\n(?:.*\\n)*?Violation Mode\\s+: Restrict\\n(?:.*\\n)*?Maximum MAC Addresses\\s+: 2\\n';
const bgRe = (port) => `(?:^spanning-tree portfast bpduguard default$|${ifLine(port, 'spanning-tree bpduguard enable')})`;
const snoopVlans = 'Switch DHCP snooping is enabled[\\s\\S]*DHCP snooping is configured on following VLANs:\\n10,20\\n';
const GUEST_PLUGS_IN = [{ device: 'GUEST-LT', exec: ['ping 172.16.30.1'] }];
const SRV_DOWN = [{ device: 'MLS', config: 'interface FastEthernet0/10\n shutdown' }];

const checks = [
  // 1. 장비 접근 보안
  { id: 'secret-edge', part: 'access', title: 'EDGE enable secret', points: 1, type: 'config', device: 'EDGE', match: `^enable secret ${secretRe('En@ble2026')}$` },
  { id: 'secret-acc2', part: 'access', title: 'ACC2 enable secret', points: 1, type: 'config', device: 'ACC2', match: `^enable secret ${secretRe('En@ble2026')}$` },
  { id: 'enc-mls', part: 'access', title: 'MLS 암호 암호화 서비스', points: 1, type: 'config', device: 'MLS', match: '^service password-encryption$' },
  { id: 'enc-acc1', part: 'access', title: 'ACC1 암호 암호화 서비스', points: 1, type: 'config', device: 'ACC1', match: '^service password-encryption$' },
  { id: 'banner', part: 'access', title: 'MLS 배너', points: 1, type: 'show', device: 'MLS', command: 'show running-config', match: '^banner motd \\^C.*Authorized access only' },
  { id: 'user', part: 'access', title: 'ACC1 로컬 사용자 netadmin(secret, 15)', points: 1, type: 'config', device: 'ACC1', match: `^username netadmin privilege 15 secret ${secretRe('Net#Adm1n')}$` },
  { id: 'ssh-mls', part: 'access', title: 'ADMIN → MLS SSH', points: 3, type: 'remote', from: 'ADMIN', to: '172.16.99.1', proto: 'ssh' },
  { id: 'ssh-acc2', part: 'access', title: 'ADMIN → ACC2 SSH', points: 2, type: 'remote', from: 'ADMIN', to: '172.16.99.12', proto: 'ssh' },
  { id: 'ssh-edge', part: 'access', title: 'ADMIN → EDGE SSH', points: 2, type: 'remote', from: 'ADMIN', to: '10.0.0.1', proto: 'ssh' },
  { id: 'sshv2', part: 'access', title: 'EDGE SSH 버전 2', points: 1, type: 'config', device: 'EDGE', match: '^ip ssh version 2$' },
  { id: 'telnet-off', part: 'access', title: 'ACC1 텔넷 거부', points: 1, type: 'remote', from: 'ADMIN', to: '172.16.99.11', proto: 'telnet', expect: false },
  { id: 'vty-deny', part: 'access', title: 'PC-A1 → MLS SSH 거부(VTY ACL)', points: 2, type: 'remote', from: 'PC-A1', to: '172.16.10.1', proto: 'ssh', expect: false },
  { id: 'vty-deny2', part: 'access', title: 'PC-B2 → EDGE SSH 거부(VTY ACL)', points: 1, type: 'remote', from: 'PC-B2', to: '10.0.0.1', proto: 'ssh', expect: false },
  // 2. AAA
  { id: 'aaa-mls', part: 'aaa', title: 'MLS 콘솔 RADIUS 로그인(opsuser)', points: 3, ...login('MLS', 'opsuser', 'Ops#2026', 'MLS#') },
  { id: 'aaa-acc1', part: 'aaa', title: 'ACC1 콘솔 RADIUS 로그인(opsuser)', points: 3, ...login('ACC1', 'opsuser', 'Ops#2026', 'ACC1#') },
  { id: 'aaa-edge', part: 'aaa', title: 'EDGE 콘솔 TACACS+ 로그인(edgeops)', points: 3, ...login('EDGE', 'edgeops', 'Edge#2026', 'EDGE>') },
  { id: 'aaa-reject', part: 'aaa', title: 'RADIUS가 답하면 로컬 계정은 거부', points: 1, type: 'cli', device: 'MLS', commands: ['netadmin', 'Net#Adm1n'], match: 'Authentication failed' },
  { id: 'aaa-srv', part: 'aaa', title: 'ACC2 RADIUS 서버 등록', points: 1, type: 'show', device: 'ACC2', command: 'show aaa servers', match: 'RADIUS: id \\d+, priority \\d+, host 172\\.16\\.100\\.10, auth-port \\d+' },
  { id: 'aaa-list', part: 'aaa', title: 'EDGE 방법 목록 tacacs+ 다음 local', points: 1, type: 'config', device: 'EDGE', match: '^aaa authentication login default group tacacs\\+ local$' },
  { id: 'fo-aaa', part: 'aaa', title: '[서버 장애] ACC1·EDGE에 로컬 계정으로 로그인', points: 5, type: 'failover', fault: SRV_DOWN, checks: [
    { id: 'acc1-local', ...login('ACC1', 'netadmin', 'Net#Adm1n', 'ACC1#') },
    { id: 'edge-local', ...login('EDGE', 'netadmin', 'Net#Adm1n', 'EDGE#') },
  ] },
  // 3. 포트 보안
  { id: 'psec-acc1', part: 'psec', title: 'ACC1 Fa0/1 포트 보안(최대 2, restrict)', points: 3, type: 'show', device: 'ACC1', command: 'show port-security interface fa0/1', match: psecRe },
  { id: 'psec-acc2', part: 'psec', title: 'ACC2 Fa0/2 포트 보안(최대 2, restrict)', points: 2, type: 'show', device: 'ACC2', command: 'show port-security interface fa0/2', match: psecRe },
  { id: 'sticky', part: 'psec', title: 'ACC2 Fa0/1 sticky 주소 학습', points: 2, type: 'config', device: 'ACC2', match: ifLine('FastEthernet0/1', 'switchport port-security mac-address sticky [0-9a-f]{4}\\.[0-9a-f]{4}\\.[0-9a-f]{4}') },
  { id: 'kiosk', part: 'psec', title: 'ACC1 Fa0/6 회계 PC MAC 정적 등록', points: 2, type: 'config', device: 'ACC1', match: ifLine('FastEthernet0/6', `switchport port-security mac-address ${ACCT_MAC.replace(/\./g, '\\.')}`) },
  { id: 'fo-kiosk', part: 'psec', title: '[외부 노트북 접속] ACC1 Fa0/6 err-disable', points: 5, type: 'failover', fault: GUEST_PLUGS_IN, checks: [
    { id: 'shutdown', type: 'show', device: 'ACC1', command: 'show port-security interface fa0/6', match: 'Port Status\\s+: Secure-shutdown' },
    { id: 'others', type: 'ping', from: 'PC-A1', to: '172.16.10.1' },
  ] },
  { id: 'errrec', part: 'psec', title: 'ACC1 errdisable 자동 복구(psecure-violation, 120초)', points: 2, type: 'show', device: 'ACC1', command: 'show errdisable recovery', match: 'psecure-violation\\s+Enabled[\\s\\S]*Timer interval: 120 seconds' },
  { id: 'bg-acc1', part: 'psec', title: 'ACC1 Fa0/1 BPDU Guard', points: 1, type: 'config', device: 'ACC1', match: bgRe('FastEthernet0/1') },
  { id: 'bg-acc2', part: 'psec', title: 'ACC2 Fa0/2 BPDU Guard', points: 1, type: 'config', device: 'ACC2', match: bgRe('FastEthernet0/2') },
  // 4. 스누핑·DAI·IP Source Guard
  { id: 'snoop-acc1', part: 'snoop', title: 'ACC1 스누핑 VLAN 10·20', points: 1, type: 'show', device: 'ACC1', command: 'show ip dhcp snooping', match: snoopVlans },
  { id: 'snoop-acc2', part: 'snoop', title: 'ACC2 스누핑 VLAN 10·20, 업링크만 신뢰', points: 2, type: 'show', device: 'ACC2', command: 'show ip dhcp snooping', match: `${snoopVlans}[\\s\\S]*^GigabitEthernet0/1\\s+yes\\s` },
  { id: 'rogue-untrusted', part: 'snoop', title: 'ROGUE 포트는 비신뢰', points: 1, type: 'show', device: 'ACC2', command: 'show ip dhcp snooping', match: '^FastEthernet0/9\\s+yes', absent: true },
  { id: 'rate', part: 'snoop', title: 'ACC2 Fa0/1 DHCP 속도 제한 10', points: 1, type: 'show', device: 'ACC2', command: 'show ip dhcp snooping', match: '^FastEthernet0/1\\s+no\\s+10\\b' },
  { id: 'ip-a1', part: 'snoop', title: 'PC-A1 정상 서버 주소(172.16.10.0/24)', points: 3, type: 'hostIp', device: 'PC-A1', dhcp: true, subnet: '172.16.10.0/24' },
  { id: 'ip-a2', part: 'snoop', title: 'PC-A2 정상 서버 주소(172.16.20.0/24)', points: 1, type: 'hostIp', device: 'PC-A2', dhcp: true, subnet: '172.16.20.0/24' },
  { id: 'ip-b1', part: 'snoop', title: 'PC-B1 정상 서버 주소(172.16.10.0/24)', points: 3, type: 'hostIp', device: 'PC-B1', dhcp: true, subnet: '172.16.10.0/24' },
  { id: 'ip-b2', part: 'snoop', title: 'PC-B2 정상 서버 주소(172.16.20.0/24)', points: 1, type: 'hostIp', device: 'PC-B2', dhcp: true, subnet: '172.16.20.0/24' },
  { id: 'dhcp-srv', part: 'snoop', title: 'PC-B1의 DHCP 서버가 SRV', points: 1, type: 'show', device: 'PC-B1', command: 'ipconfig /all', match: 'DHCP Servers[ .]*: 172\\.16\\.100\\.10' },
  { id: 'bind-acc2', part: 'snoop', title: 'ACC2 스누핑 바인딩 2개', points: 1, type: 'show', device: 'ACC2', command: 'show ip dhcp snooping binding', match: 'Total number of bindings: 2\\b' },
  { id: 'dai-acc1', part: 'snoop', title: 'ACC1 VLAN 10 DAI, ARP ACL PRN-ARP', points: 3, type: 'show', device: 'ACC1', command: 'show ip arp inspection vlan 10', match: '^\\s*10\\s+Enabled\\s+Active\\s+PRN-ARP' },
  { id: 'dai-acc2', part: 'snoop', title: 'ACC2 VLAN 20 DAI', points: 1, type: 'show', device: 'ACC2', command: 'show ip arp inspection vlan 20', match: '^\\s*20\\s+Enabled\\s+Active' },
  { id: 'prn-not-trusted', part: 'snoop', title: 'PRN 포트는 DAI 비신뢰', points: 1, type: 'config', device: 'ACC1', match: ifLine('FastEthernet0/12', 'ip arp inspection trust'), absent: true },
  { id: 'p-prn', part: 'snoop', title: 'PRN → 게이트웨이(DAI 통과)', points: 3, type: 'ping', from: 'PRN', to: '172.16.10.1' },
  { id: 'ipsg', part: 'snoop', title: 'ACC1 Fa0/1 IP Source Guard', points: 3, type: 'show', device: 'ACC1', command: 'show ip verify source', match: '^Fa0/1\\s+ip\\s+active\\s+172\\.16\\.10\\.' },
  { id: 'p-a1', part: 'snoop', title: 'PC-A1 → SRV', points: 1, type: 'ping', from: 'PC-A1', to: '172.16.100.10' },
  // 5. 경계 ACL
  { id: 'web-in', part: 'edge', title: 'INET → 공개 웹 HTTP 허용', points: 4, type: 'tcp', from: 'INET', to: '203.0.113.5', port: 80 },
  { id: 'https-in', part: 'edge', title: 'INET → 공개 웹 HTTPS 차단', points: 2, type: 'tcp', from: 'INET', to: '203.0.113.5', port: 443, expect: false },
  { id: 'ftp-in', part: 'edge', title: 'INET → 공개 웹 FTP 차단', points: 1, type: 'tcp', from: 'INET', to: '203.0.113.5', port: 21, expect: false },
  { id: 'ssh-in', part: 'edge', title: 'INET → EDGE SSH 차단', points: 1, type: 'tcp', from: 'INET', to: '203.0.113.2', port: 22, expect: false },
  { id: 'out-web', part: 'edge', title: 'PC-A1 → INET HTTP(내부 시작)', points: 4, type: 'tcp', from: 'PC-A1', to: '198.51.100.10', port: 80 },
  { id: 'out-ping', part: 'edge', title: 'PC-B2 → INET ping 응답 허용', points: 2, type: 'ping', from: 'PC-B2', to: '198.51.100.10' },
  { id: 'acl-where', part: 'edge', title: 'INET-IN을 EDGE Gi0/1 in에 적용', points: 1, type: 'config', device: 'EDGE', match: ifLine('GigabitEthernet0/1', 'ip access-group INET-IN in') },
  { id: 'acl-est', part: 'edge', title: 'INET-IN에 established 항목', points: 1, type: 'show', device: 'EDGE', command: 'show access-lists INET-IN', match: 'permit tcp any any established' },
  // 6. 마감
  ...NET_DEVS.map((d) => ({ id: `saved-${d.toLowerCase()}`, part: 'done', title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
];

const hardening = (d) => `enable secret En@ble2026
  service password-encryption
  banner motd #Authorized access only#
  username netadmin privilege 15 secret Net#Adm1n
  ip domain-name ws.example
  crypto key generate rsa modulus 1024
  ip ssh version 2
  ip access-list standard VTY-MGMT
  permit 172.16.99.0 0.0.0.255
  exit
  line vty 0 15
  transport input ssh
  access-class VTY-MGMT in
  exit
  aaa new-model
  ${d === 'EDGE' ? `tacacs-server host 172.16.100.10 key Tac!Key26
  aaa authentication login default group tacacs+ local` : `radius server SRV
  address ipv4 172.16.100.10 auth-port 1812 acct-port 1813
  key Rad!Key26
  exit
  aaa authentication login default group radius local`}`;

const access = (d) => `${hardening(d)}
  ip dhcp snooping
  ip dhcp snooping vlan 10,20
  no ip dhcp snooping information option
  ip arp inspection vlan 10,20
  errdisable recovery cause psecure-violation
  errdisable recovery interval 120
  interface GigabitEthernet0/1
  ip dhcp snooping trust
  ip arp inspection trust
  interface range FastEthernet0/1 - 2
  switchport port-security
  switchport port-security maximum 2
  switchport port-security mac-address sticky
  switchport port-security violation restrict
  spanning-tree portfast
  spanning-tree bpduguard enable
  ip dhcp snooping limit rate 10
  ip verify source`;

export default {
  id: 'ne-e11-security',
  title: 'NE E-11 — 보안',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['enable secret', 'service password-encryption', 'banner', 'SSH v2', 'VTY ACL', 'AAA', 'RADIUS', 'TACACS+', '포트 보안', 'errdisable recovery', 'BPDU Guard', 'DHCP 스누핑', '옵션 82', 'DAI', 'ARP ACL', 'IP Source Guard', 'established ACL'],
  task: `[과제 안내] 제한 시간 4시간. 주소·VLAN·트렁크·라우팅(OSPF, 기본 경로)·DHCP 중계·NAT는 구성되어 있고, 사내망은 지금 열려 있다. 경계 라우터, L3 스위치, 접근 스위치 두 대를 겹겹이 잠그되, 허용해야 할 통신은 그대로 되어야 한다. SRV의 DHCP·RADIUS·TACACS+ 서비스와 계정은 이미 설정되어 있다. ISP, INET, WEB, SRV, ROGUE는 수정하지 않는다. ACC2 Fa0/9에는 누군가 DHCP를 켠 서버(ROGUE)를 꽂아 두었고, ACC1 Fa0/6(회계 PC 자리)에는 지금 외부인 노트북 GUEST-LT가 꽂혀 있다. 배점은 맨 아래 표와 같다.

[주소]
| VLAN·구간 | 서브넷 | 비고 |
|---|---|---|
| VLAN 10 STAFF | 172.16.10.0/24 | 게이트웨이 MLS .1, DHCP(SRV) |
| VLAN 20 DEV | 172.16.20.0/24 | 게이트웨이 MLS .1, DHCP(SRV) |
| VLAN 30 ACCT | 172.16.30.0/24 | 게이트웨이 MLS .1, 고정 주소(회계 PC) |
| VLAN 99 MGMT | 172.16.99.0/24 | MLS .1, ACC1 .11, ACC2 .12, ADMIN .100 |
| VLAN 100 SERVER | 172.16.100.0/24 | MLS .1, SRV .10 |
| MLS Gi0/1 – EDGE Gi0/0 | 10.0.0.0/30 | EDGE .1, MLS .2 |
| EDGE Gi0/2 DMZ | 172.16.200.0/24 | EDGE .1, WEB .10 (공인 203.0.113.5 정적 NAT) |
| EDGE Gi0/1 – ISP | 203.0.113.0/29 | EDGE .2, ISP .1 |
| INET | 198.51.100.10 | 인터넷 서버 |

| 장비 | 포트 | 연결 |
|---|---|---|
| ACC1 | Fa0/1, Fa0/2, Fa0/6, Fa0/12, Gi0/1 | PC-A1(VLAN 10), PC-A2(VLAN 20), GUEST-LT(VLAN 30), PRN(VLAN 10, 고정 172.16.10.50, MAC ${PRN_MAC}), MLS 업링크 |
| ACC2 | Fa0/1, Fa0/2, Fa0/9, Gi0/1 | PC-B1(VLAN 10), PC-B2(VLAN 20), ROGUE(VLAN 10), MLS 업링크 |

| SRV 서비스 | 값 |
|---|---|
| RADIUS 클라이언트 | MLS(172.16.100.1), ACC1(172.16.99.11), ACC2(172.16.99.12), 키 Rad!Key26 |
| TACACS+ 클라이언트 | EDGE(10.0.0.1), 키 Tac!Key26 |
| 서버 계정 | RADIUS opsuser / Ops#2026 (권한 15), TACACS+ edgeops / Edge#2026 |

[요구사항]
1. 장비 접근 보안 (EDGE, MLS, ACC1, ACC2 모두)
   - enable 암호는 해시로 저장되는 En@ble2026, 설정 파일의 평문 암호는 모두 암호화한다.
   - 로그인 배너(MOTD)에 "Authorized access only"를 넣는다.
   - 로컬 사용자 netadmin, 권한 15, 해시 암호 Net#Adm1n.
   - 도메인 ws.example로 SSH 버전 2만 쓴다. VTY 0-15는 SSH만 받고, 표준 이름 ACL VTY-MGMT로 관리 VLAN(172.16.99.0/24)에서 온 접속만 허용한다.
2. AAA
   - 네 장비 모두 AAA를 켜고 기본 로그인 방법 목록을 쓴다(콘솔·VTY 공통).
   - MLS·ACC1·ACC2: SRV(172.16.100.10)의 RADIUS를 먼저 쓰고, 서버가 응답하지 않을 때만 로컬 계정을 쓴다.
   - EDGE: SRV의 TACACS+를 먼저 쓰고, 서버가 응답하지 않을 때만 로컬 계정을 쓴다.
3. 포트 보안 (ACC1, ACC2)
   - PC 포트 Fa0/1-2: 포트 보안, MAC 최대 2개, 학습한 주소는 설정에 남기고, 위반 시 포트는 살려 두되 위반을 기록한다. 바로 전달 상태가 되게 하고 BPDU를 받으면 err-disable 시킨다.
   - ACC1 Fa0/6: 회계 PC(MAC ${ACCT_MAC})만 쓰는 포트다. 이 MAC 하나만 정적으로 허용하고 다른 단말이 붙으면 포트를 err-disable 시킨다.
   - ACC1·ACC2: 포트 보안 위반으로 꺼진 포트는 120초 뒤 자동으로 되살아나게 한다.
4. DHCP 스누핑·DAI·IP Source Guard (ACC1, ACC2)
   - VLAN 10·20에 DHCP 스누핑을 켠다. MLS 쪽 업링크(Gi0/1)만 신뢰하고, PC 포트 Fa0/1-2는 초당 DHCP 패킷 10개로 제한한다.
   - 스누핑을 켠 뒤에도 MLS의 DHCP 중계를 거쳐 SRV에서 주소를 받아야 한다(DHCP 서버·MLS 중계 설정은 바꾸지 않는다). 주소를 잘못 받은 PC는 다시 받게 한다.
   - VLAN 10·20에 DAI를 켠다. 업링크만 신뢰한다. PRN은 고정 주소 단말이므로 ACC1에 ARP ACL PRN-ARP를 만들어 PRN의 주소·MAC만 예외로 허용한다(PRN 포트를 신뢰로 두지 않는다).
   - PC 포트 Fa0/1-2에 IP Source Guard를 켠다.
5. 경계 ACL (EDGE)
   - 확장 이름 ACL INET-IN을 Gi0/1 들어오는 방향에 건다. 인터넷에서는 공개 웹(203.0.113.5)의 HTTP만 새 연결로 받는다.
   - 내부에서 시작한 TCP 연결의 응답과 내부에서 보낸 ping의 응답(echo-reply)은 들어오게 한다. 그 밖의 들어오는 트래픽은 모두 막는다.
6. 마감: 네 장비의 설정을 저장한다.

[확인]
- 콘솔에서 opsuser(MLS·ACC), edgeops(EDGE)로 로그인되는지, show aaa servers
- show port-security interface, show errdisable recovery, show ip dhcp snooping (binding), show ip arp inspection vlan 10, show ip verify source
- PC에서 ipconfig /renew, ipconfig /all의 DHCP Server
- INET에서 telnet 203.0.113.5 80은 되고 443·21은 안 되는지, PC에서 INET 웹·ping이 되는지
- ADMIN에서 장비로 ssh가 되고 PC에서는 안 되는지

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 120, 40);
    L.dev('router', 'ISP', 320, 40);
    L.dev('router', 'EDGE', 520, 120);
    L.dev('server', 'WEB', 780, 120);
    L.dev('l3switch', 'MLS', 520, 270);
    L.dev('server', 'SRV', 800, 270);
    L.dev('pc', 'ADMIN', 800, 360);
    L.dev('switch', 'ACC1', 300, 420);
    L.dev('switch', 'ACC2', 700, 420);
    L.dev('pc', 'PC-A1', 120, 580);
    L.dev('pc', 'PC-A2', 230, 580);
    L.dev('pc', 'GUEST-LT', 340, 580);
    L.dev('server', 'PRN', 450, 580);
    L.dev('pc', 'PC-B1', 600, 580);
    L.dev('pc', 'PC-B2', 710, 580);
    L.dev('server', 'ROGUE', 840, 580);
    L.link('INET', 'Fa0', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'EDGE', 'Gi0/1');
    L.link('EDGE', 'Gi0/2', 'WEB', 'Fa0');
    L.link('EDGE', 'Gi0/0', 'MLS', 'Gi0/1');
    L.link('MLS', 'Fa0/10', 'SRV', 'Fa0');
    L.link('MLS', 'Fa0/11', 'ADMIN', 'Fa0');
    L.link('MLS', 'Fa0/1', 'ACC1', 'Gi0/1');
    L.link('MLS', 'Fa0/2', 'ACC2', 'Gi0/1');
    L.link('PC-A1', 'Fa0', 'ACC1', 'Fa0/1');
    L.link('PC-A2', 'Fa0', 'ACC1', 'Fa0/2');
    L.link('GUEST-LT', 'Fa0', 'ACC1', 'Fa0/6');
    L.link('PRN', 'Fa0', 'ACC1', 'Fa0/12');
    L.link('PC-B1', 'Fa0', 'ACC2', 'Fa0/1');
    L.link('PC-B2', 'Fa0', 'ACC2', 'Fa0/2');
    L.link('ROGUE', 'Fa0', 'ACC2', 'Fa0/9');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 198.51.100.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.1 255.255.255.248
      no shutdown`);
    L.cfg('EDGE', `hostname EDGE
      interface GigabitEthernet0/0
      ip address 10.0.0.1 255.255.255.252
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.2 255.255.255.248
      ip nat outside
      no shutdown
      interface GigabitEthernet0/2
      ip address 172.16.200.1 255.255.255.0
      ip nat inside
      no shutdown
      access-list 1 permit 172.16.0.0 0.0.255.255
      ip nat inside source list 1 interface GigabitEthernet0/1 overload
      ip nat inside source static 172.16.200.10 203.0.113.5
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      router ospf 1
      router-id 10.0.0.1
      network 10.0.0.0 0.0.0.3 area 0
      network 172.16.200.0 0.0.0.255 area 0
      passive-interface GigabitEthernet0/2
      default-information originate`);
    const vlans = `vlan 10
      name STAFF
      vlan 20
      name DEV
      vlan 30
      name ACCT
      vlan 99
      name MGMT
      vlan 100
      name SERVER`;
    L.cfg('MLS', `hostname MLS
      ip routing
      ${vlans}
      interface range FastEthernet0/1 - 2
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface FastEthernet0/10
      switchport mode access
      switchport access vlan 100
      interface FastEthernet0/11
      switchport mode access
      switchport access vlan 99
      interface GigabitEthernet0/1
      no switchport
      ip address 10.0.0.2 255.255.255.252
      interface Vlan10
      ip address 172.16.10.1 255.255.255.0
      ip helper-address 172.16.100.10
      interface Vlan20
      ip address 172.16.20.1 255.255.255.0
      ip helper-address 172.16.100.10
      interface Vlan30
      ip address 172.16.30.1 255.255.255.0
      interface Vlan99
      ip address 172.16.99.1 255.255.255.0
      interface Vlan100
      ip address 172.16.100.1 255.255.255.0
      router ospf 1
      router-id 10.0.0.2
      network 10.0.0.0 0.0.0.3 area 0
      network 172.16.0.0 0.0.255.255 area 0
      passive-interface Vlan10
      passive-interface Vlan20
      passive-interface Vlan30
      passive-interface Vlan99
      passive-interface Vlan100`);
    for (const [a, me, ports] of [['ACC1', 11, `interface range FastEthernet0/1 , FastEthernet0/12
      switchport mode access
      switchport access vlan 10
      interface FastEthernet0/6
      switchport mode access
      switchport access vlan 30
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 20`], ['ACC2', 12, `interface range FastEthernet0/1 , FastEthernet0/9
      switchport mode access
      switchport access vlan 10
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 20`]]) {
      L.cfg(a, `hostname ${a}
        ${vlans}
        interface GigabitEthernet0/1
        switchport mode trunk
        ${ports}
        interface Vlan99
        ip address 172.16.99.${me} 255.255.255.0
        ip default-gateway 172.16.99.1`);
    }
    L.host('INET', { ip: '198.51.100.10/24', gw: '198.51.100.1' });
    L.server('INET', { http: true });
    L.host('WEB', { ip: '172.16.200.10/24', gw: '172.16.200.1' });
    L.server('WEB', { http: true });
    L.host('SRV', { ip: '172.16.100.10/24', gw: '172.16.100.1' });
    L.server('SRV', {
      dhcp: [
        { name: 'STAFF', gateway: '172.16.10.1', dns: '172.16.100.10', start: '172.16.10.101', mask: '255.255.255.0', max: 100 },
        { name: 'DEV', gateway: '172.16.20.1', dns: '172.16.100.10', start: '172.16.20.101', mask: '255.255.255.0', max: 100 },
      ],
      aaa: {
        clients: [
          { ip: '172.16.100.1', key: 'Rad!Key26', proto: 'radius' },
          { ip: '172.16.99.11', key: 'Rad!Key26', proto: 'radius' },
          { ip: '172.16.99.12', key: 'Rad!Key26', proto: 'radius' },
          { ip: '10.0.0.1', key: 'Tac!Key26', proto: 'tacacs' },
        ],
        users: [{ username: 'opsuser', password: 'Ops#2026', privilege: 15 }, { username: 'edgeops', password: 'Edge#2026' }],
      },
    });
    L.host('ROGUE', { ip: '192.168.1.1/24' });
    L.server('ROGUE', { dhcp: [{ name: 'FREE', gateway: '192.168.1.1', dns: '192.168.1.1', start: '192.168.1.100', mask: '255.255.255.0' }] });
    L.host('ADMIN', { ip: '172.16.99.100/24', gw: '172.16.99.1' });
    L.host('PRN', { ip: '172.16.10.50/24', gw: '172.16.10.1' });
    L.host('GUEST-LT', { ip: '172.16.30.66/24', gw: '172.16.30.1' });
    for (const p of ['PC-A1', 'PC-A2', 'PC-B1', 'PC-B2']) L.host(p, { dhcp: true });
  },
  checks,
  solution: {
    config: {
      EDGE: `${hardening('EDGE')}
        ip access-list extended INET-IN
        permit tcp any host 203.0.113.5 eq 80
        permit tcp any any established
        permit icmp any any echo-reply
        exit
        interface GigabitEthernet0/1
        ip access-group INET-IN in
        do write memory`,
      MLS: `${hardening('MLS')}
        do write memory`,
      ACC1: `${access('ACC1')}
        interface FastEthernet0/6
        switchport port-security
        switchport port-security mac-address ${ACCT_MAC}
        arp access-list PRN-ARP
        permit ip host 172.16.10.50 mac host ${PRN_MAC}
        exit
        ip arp inspection filter PRN-ARP vlan 10`,
      ACC2: access('ACC2'),
    },
    // ipconfig /renew on the PCs, then save the access switches (sticky addresses are learned by then)
    hosts: { 'PC-A1': { dhcp: true }, 'PC-A2': { dhcp: true }, 'PC-B1': { dhcp: true }, 'PC-B2': { dhcp: true } },
    steps: [
      { device: 'ACC1', exec: ['copy running-config startup-config', ''] },
      { device: 'ACC2', exec: ['copy running-config startup-config', ''] },
    ],
  },
};
