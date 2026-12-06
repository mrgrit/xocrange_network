// NB 10-3: 누리마켓 n2 종합 평가(120분) — 요구사항 문서만 보고 HQ-R1·HQ-D1·HQ-D2·BS-R1을 빈 설정에서 구축
// 1~8장 누리마켓 랩 사슬(nb-01c … nb-08b)의 최종 구성과 같은 망을 처음부터 다시 짓는다. 넘김(HSRP, 릴레이, 손님 ACL)은 failover 검사로 채점한다.
import { scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['route', '1. 라우팅(OSPF·기본 경로)'],
  ['svc', '2. 서비스(DHCP·NAT)'],
  ['ha', '3. 게이트웨이 이중화(HSRP)'],
  ['sec', '4. 보안(손님 격리·관리 접속)'],
  ['br', '5. 부산 지사(PPP·GRE)'],
  ['save', '6. 설정 저장'],
];

const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
const VL = [10, 20, 30, 40, 99];
const DH = [10, 20, 30, 40];
const ACT = { 'HQ-D1': [10, 30, 99], 'HQ-D2': [20, 40] };
const stb = (v, prio, state) => `^Vl${v}\\s+${v}\\s+${prio}\\s+P\\s+${state}\\s`;
const vtyAcl = '^line vty 0 4\\n(?: .*\\n)*? access-class MGMT-ONLY in$';

const checks = [
  // 1. 라우팅
  { id: 'nbr-r1', part: 'route', title: 'HQ-R1 OSPF 이웃 3개(HQ-D1, HQ-D2, BS-R1)', points: 4, type: 'ospfNeighbors', device: 'HQ-R1', count: 3 },
  { id: 'rid-r1', part: 'route', title: 'HQ-R1 라우터 ID 10.0.20.1', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip protocols', match: 'Router ID 10\\.0\\.20\\.1$' },
  { id: 'svi-nonbr', part: 'route', title: 'HQ-D1 SVI에서 OSPF 이웃을 맺지 않음', points: 2, type: 'show', device: 'HQ-D1', command: 'show ip ospf neighbor', match: '(?<![\\s\\S])(?=[\\s\\S]*FULL\\S*\\s+\\S+\\s+10\\.255\\.0\\.1\\s+GigabitEthernet0/1$)(?![\\s\\S]*Vlan\\d+$)' },
  { id: 'r1-ecmp', part: 'route', title: 'HQ-R1 10.20.10.0/24가 OSPF, 다음 홉 두 개', points: 3, type: 'show', device: 'HQ-R1', command: 'show ip route 10.20.10.0', match: all('Routing entry for 10\\.20\\.10\\.0/24', 'Known via "ospf 1"', '10\\.255\\.0\\.2, via GigabitEthernet0/0', '10\\.255\\.0\\.6, via GigabitEthernet0/1') },
  { id: 'r1-isp', part: 'route', title: 'HQ-R1 정적 기본 경로 → ISP1', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip route static', match: '^S\\*\\s+0\\.0\\.0\\.0/0 \\[1/0\\] via 203\\.0\\.113\\.1' },
  { id: 'def-d1', part: 'route', title: 'HQ-D1 기본 경로 O*E2', points: 2, type: 'route', device: 'HQ-D1', prefix: '0.0.0.0/0', code: 'O' },
  { id: 'def-d2', part: 'route', title: 'HQ-D2 기본 경로 O*E2', points: 2, type: 'route', device: 'HQ-D2', prefix: '0.0.0.0/0', code: 'O' },
  { id: 'bs-tun', part: 'route', title: 'BS-R1 본사 VLAN 경로가 Tunnel0 경유(OSPF)', points: 3, type: 'show', device: 'BS-R1', command: 'show ip route ospf', match: '^O\\s+10\\.20\\.10\\.0/24 \\[110/\\d+\\] via 10\\.255\\.1\\.1, [^\\n]*Tunnel0$' },
  { id: 'd1-bs', part: 'route', title: 'HQ-D1 부산 LAN 경로가 OSPF', points: 2, type: 'show', device: 'HQ-D1', command: 'show ip route 10.30.10.0', match: 'Routing entry for 10\\.30\\.10\\.0/24\\n\\s+Known via "ospf 1"' },
  { id: 'hq-nopub', part: 'route', title: 'HQ-R1 공인 링크는 OSPF에 넣지 않음', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip ospf interface brief', match: '^Gi0/2\\s', absent: true },
  { id: 'bs-nopub', part: 'route', title: 'BS-R1 공인 링크는 OSPF에 넣지 않음', points: 1, type: 'show', device: 'BS-R1', command: 'show ip ospf interface brief', match: '^Se0/1/0\\s', absent: true },
  // 2. 서비스
  { id: 'dhcp-10', part: 'svc', title: 'PC-10 DHCP 주소(VLAN 10)', points: 2, type: 'hostIp', device: 'PC-10', dhcp: true, subnet: '10.20.10.0/24' },
  { id: 'dhcp-20', part: 'svc', title: 'PC-20 DHCP 주소(VLAN 20)', points: 2, type: 'hostIp', device: 'PC-20', dhcp: true, subnet: '10.20.20.0/24' },
  { id: 'dhcp-30', part: 'svc', title: 'PC-30 DHCP 주소(VLAN 30)', points: 2, type: 'hostIp', device: 'PC-30', dhcp: true, subnet: '10.20.30.0/24' },
  { id: 'dhcp-40', part: 'svc', title: 'PC-40 DHCP 주소(VLAN 40)', points: 2, type: 'hostIp', device: 'PC-40', dhcp: true, subnet: '10.20.40.0/24' },
  { id: 'dhcp-excl', part: 'svc', title: '제외 범위 적용(대역마다 첫 주소 .11)', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip dhcp binding', match: all(...DH.map((v) => `^10\\.20\\.${v}\\.11\\s`)) },
  { id: 'dhcp-opt', part: 'svc', title: 'PC-20 게이트웨이 10.20.20.1, DNS 203.0.113.200', points: 1, type: 'show', device: 'PC-20', command: 'ipconfig /all', match: all('Default Gateway[. ]*: 10\\.20\\.20\\.1$', '203\\.0\\.113\\.200$') },
  {
    id: 'relay-both', part: 'svc', title: 'HQ-D1 SVI 20이 멈춰도 HQ-D2 릴레이로 주소를 받음', points: 2, type: 'failover',
    fault: [{ device: 'HQ-D1', config: 'interface Vlan20\nshutdown' }, { device: 'PC-20', exec: ['ipconfig /release', 'ipconfig /renew'] }],
    checks: [{ id: 'pc20', type: 'hostIp', device: 'PC-20', dhcp: true, subnet: '10.20.20.0/24' }],
  },
  { id: 'inet-10', part: 'svc', title: 'PC-10 → INET', points: 2, type: 'ping', from: 'PC-10', to: '203.0.113.200' },
  { id: 'inet-30', part: 'svc', title: 'PC-30 → INET', points: 1, type: 'ping', from: 'PC-30', to: '203.0.113.200' },
  { id: 'pat', part: 'svc', title: 'HQ-R1 PAT 항목 203.0.113.2:포트', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip nat translations', match: '^icmp\\s+203\\.0\\.113\\.2:\\d+\\s+10\\.20\\.\\d+\\.\\d+:\\d+' },
  { id: 'pf-http', part: 'svc', title: 'INET → 192.0.2.10 TCP 80(포트 포워딩)', points: 3, type: 'tcp', from: 'INET', to: '192.0.2.10', port: 80 },
  { id: 'pf-only', part: 'svc', title: '192.0.2.10은 TCP 80만 공개(ping 응답 없음)', points: 1, type: 'ping', from: 'INET', to: '192.0.2.10', expect: false },
  // 3. 이중화
  { id: 'act-d1', part: 'ha', title: 'HQ-D1 VLAN 10·30·99 Active(110, preempt)', points: 3, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: all(stb(10, 110, 'Active'), stb(30, 110, 'Active'), stb(99, 110, 'Active')) },
  { id: 'act-d2', part: 'ha', title: 'HQ-D2 VLAN 20·40 Active(110, preempt)', points: 3, type: 'show', device: 'HQ-D2', command: 'show standby brief', match: all(stb(20, 110, 'Active'), stb(40, 110, 'Active')) },
  { id: 'stby-d2', part: 'ha', title: 'HQ-D2 VLAN 10·30·99 Standby', points: 1, type: 'show', device: 'HQ-D2', command: 'show standby brief', match: all(stb(10, 100, 'Standby'), stb(30, 100, 'Standby'), stb(99, 100, 'Standby')) },
  { id: 'stby-d1', part: 'ha', title: 'HQ-D1 VLAN 20·40 Standby', points: 1, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: all(stb(20, 100, 'Standby'), stb(40, 100, 'Standby')) },
  {
    id: 'fo-d1', part: 'ha', title: 'HQ-D1 상향 링크 장애: VLAN 10을 HQ-D2가 넘겨받고 PC-10 → INET 유지', points: 3, type: 'failover',
    fault: [{ device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nshutdown' }],
    checks: [
      { id: 'd2-act10', type: 'show', device: 'HQ-D2', command: 'show standby brief', match: '^Vl10\\s+10\\s+100\\s+P\\s+Active\\s' },
      { id: 'p10', type: 'ping', from: 'PC-10', to: '203.0.113.200' },
    ],
  },
  {
    id: 'fo-d2', part: 'ha', title: 'HQ-D2 상향 링크 장애: VLAN 20을 HQ-D1이 넘겨받고 PC-20 → INET 유지', points: 2, type: 'failover',
    fault: [{ device: 'HQ-D2', config: 'interface GigabitEthernet0/1\nshutdown' }],
    checks: [
      { id: 'd1-act20', type: 'show', device: 'HQ-D1', command: 'show standby brief', match: '^Vl20\\s+20\\s+100\\s+P\\s+Active\\s' },
      { id: 'p20', type: 'ping', from: 'PC-20', to: '203.0.113.200' },
    ],
  },
  {
    id: 'fo-back', part: 'ha', title: '상향 링크 복구 후 HQ-D1이 VLAN 10 Active를 되찾음', points: 1, type: 'failover',
    fault: [{ device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nshutdown' }, { device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nno shutdown' }],
    checks: [{ id: 'd1-act10', type: 'show', device: 'HQ-D1', command: 'show standby brief', match: '^Vl10\\s+10\\s+110\\s+P\\s+Active\\s' }],
  },
  { id: 'vip99', part: 'ha', title: 'PC-99 → 관리 VLAN 가상 게이트웨이 10.20.99.1', points: 1, type: 'ping', from: 'PC-99', to: '10.20.99.1' },
  // 4. 보안
  { id: 'guest-staff', part: 'sec', title: 'PC-40(손님) → PC-10 차단', points: 3, type: 'ping', from: 'PC-40', toHost: 'PC-10', expect: false },
  { id: 'guest-web', part: 'sec', title: 'PC-40 → WEB-HQ 차단', points: 1, type: 'ping', from: 'PC-40', to: '10.20.30.5', expect: false },
  { id: 'guest-inet', part: 'sec', title: 'PC-40 → INET 허용', points: 2, type: 'ping', from: 'PC-40', to: '203.0.113.200' },
  {
    id: 'guest-d1', part: 'sec', title: 'VLAN 40이 HQ-D1로 넘어가도 손님 격리 유지', points: 1, type: 'failover',
    fault: [{ device: 'HQ-D2', config: 'interface GigabitEthernet0/2\nshutdown' }],
    checks: [
      { id: 'blocked', type: 'ping', from: 'PC-40', toHost: 'PC-10', expect: false },
      { id: 'inet', type: 'ping', from: 'PC-40', to: '203.0.113.200' },
    ],
  },
  { id: 'ssh-99-r1', part: 'sec', title: 'PC-99 → HQ-R1 SSH 허용', points: 2, type: 'remote', from: 'PC-99', to: '10.0.20.1', proto: 'ssh' },
  { id: 'ssh-10-r1', part: 'sec', title: 'PC-10 → HQ-R1 SSH 거부', points: 2, type: 'remote', from: 'PC-10', to: '10.0.20.1', proto: 'ssh', expect: false },
  { id: 'ssh-99-d2', part: 'sec', title: 'PC-99 → HQ-D2 SSH 허용', points: 1, type: 'remote', from: 'PC-99', to: '10.0.20.3', proto: 'ssh' },
  { id: 'ssh-20-d1', part: 'sec', title: 'PC-20 → HQ-D1 SSH 거부', points: 1, type: 'remote', from: 'PC-20', to: '10.0.20.2', proto: 'ssh', expect: false },
  { id: 'telnet-r1', part: 'sec', title: 'PC-99 → HQ-R1 텔넷 거부(SSH만)', points: 1, type: 'remote', from: 'PC-99', to: '10.0.20.1', proto: 'telnet', expect: false },
  // 5. 부산 지사
  { id: 'bs-serial', part: 'br', title: 'BS-R1 Se0/1/0 up/up', points: 2, type: 'iface', device: 'BS-R1', port: 'Serial0/1/0', status: 'up' },
  { id: 'bs-lcp', part: 'br', title: 'BS-R1 PPP LCP Open', points: 1, type: 'show', device: 'BS-R1', command: 'show interfaces serial 0/1/0', match: 'Encapsulation PPP, LCP Open' },
  { id: 'bs-chap', part: 'br', title: 'BS-R1도 CHAP으로 ISP1을 인증', points: 1, type: 'config', device: 'BS-R1', match: '^interface Serial0/1/0\\n(?: .*\\n)*? ppp authentication chap' },
  { id: 'bs-default', part: 'br', title: 'BS-R1 기본 경로 → 203.0.113.5', points: 1, type: 'show', device: 'BS-R1', command: 'show ip route static', match: '^S\\*\\s+0\\.0\\.0\\.0/0 \\[1/0\\] via 203\\.0\\.113\\.5' },
  { id: 'tun-ping', part: 'br', title: 'HQ-R1 → 10.255.1.2 (터널 건너편)', points: 2, type: 'ping', from: 'HQ-R1', to: '10.255.1.2' },
  { id: 'bs-rid', part: 'br', title: 'BS-R1 라우터 ID 10.0.30.1', points: 1, type: 'show', device: 'BS-R1', command: 'show ip protocols', match: 'Router ID 10\\.0\\.30\\.1$' },
  { id: 'bs-passive', part: 'br', title: 'BS-R1 부산 LAN passive', points: 1, type: 'show', device: 'BS-R1', command: 'show ip protocols', match: '^\\s+Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/0$' },
  { id: 'p-bs-hq', part: 'br', title: 'PC-BS1 → PC-10', points: 3, type: 'ping', from: 'PC-BS1', toHost: 'PC-10' },
  { id: 'p-hq-bs', part: 'br', title: 'PC-20 → PC-BS2', points: 1, type: 'ping', from: 'PC-20', to: '10.30.10.22' },
  { id: 'trace', part: 'br', title: 'PC-BS1 → WEB-HQ 경로에 ISP 주소 없음(터널)', points: 2, type: 'show', device: 'PC-BS1', command: 'tracert 10.20.30.5', match: '(?<![\\s\\S])(?![\\s\\S]*203\\.0\\.113\\.)[\\s\\S]*\\d+ ms\\s+10\\.20\\.30\\.5\\s*$' },
  { id: 'bs-inet', part: 'br', title: 'PC-BS1 → INET (부산 PAT)', points: 2, type: 'ping', from: 'PC-BS1', to: '203.0.113.200' },
  { id: 'bs-pat', part: 'br', title: 'BS-R1 PAT 항목 203.0.113.6:포트', points: 1, type: 'show', device: 'BS-R1', command: 'show ip nat translations', match: '^icmp\\s+203\\.0\\.113\\.6:\\d+\\s+10\\.30\\.10\\.\\d+:\\d+' },
  { id: 'isp-untouched', part: 'br', title: 'ISP1에 사설 대역 경로 없음', points: 1, type: 'show', device: 'ISP1', command: 'show ip route', match: '\\b10\\.\\d+\\.\\d+\\.\\d+', absent: true },
  // 6. 저장
  { id: 'saved-r1', part: 'save', title: 'HQ-R1 설정 저장', points: 2, type: 'saved', device: 'HQ-R1' },
  { id: 'saved-d1', part: 'save', title: 'HQ-D1 설정 저장', points: 2, type: 'saved', device: 'HQ-D1' },
  { id: 'saved-d2', part: 'save', title: 'HQ-D2 설정 저장', points: 2, type: 'saved', device: 'HQ-D2' },
  { id: 'saved-bs', part: 'save', title: 'BS-R1 설정 저장', points: 2, type: 'saved', device: 'BS-R1' },
];

const SSH = `ip domain-name hq.nurimarket.example
  username netadmin secret NuriOps2026
  crypto key generate rsa modulus 1024
  ip ssh version 2
  ip access-list standard MGMT-ONLY
  permit 10.20.99.0 0.0.0.255
  exit
  line vty 0 4
  login local
  transport input ssh
  access-class MGMT-ONLY in
  exit`;

function dist(dev, me, lo, up) {
  const mine = ACT[dev];
  return `ip routing
  interface GigabitEthernet0/1
  no switchport
  ip address ${up} 255.255.255.252
  no shutdown
  interface Loopback0
  ip address 10.0.20.${lo} 255.255.255.255
  ${VL.map((v) => [
    `interface Vlan${v}`,
    `ip address 10.20.${v}.${me} 255.255.255.0`,
    'standby version 2',
    `standby ${v} ip 10.20.${v}.1`,
    ...(mine.includes(v) ? [`standby ${v} priority 110`, `standby ${v} track GigabitEthernet0/1 20`] : []),
    `standby ${v} preempt`,
    ...(DH.includes(v) ? ['ip helper-address 10.0.20.1'] : []),
    ...(v === 40 ? ['ip access-group GUEST-IN in'] : []),
    'no shutdown',
  ].join('\n')).join('\n')}
  ip access-list extended GUEST-IN
  permit udp any any eq bootps
  permit udp any any eq domain
  deny ip any 10.0.0.0 0.255.255.255
  permit ip any any
  exit
  router ospf 1
  router-id 10.0.20.${lo}
  passive-interface default
  no passive-interface GigabitEthernet0/1
  network ${up.replace(/\d+$/, (x) => String(Number(x) - 2))} 0.0.0.3 area 0
  network 10.20.0.0 0.0.255.255 area 0
  network 10.0.20.${lo} 0.0.0.0 area 0
  exit
  ${SSH}`;
}

const SOLUTION = {
  config: {
    'HQ-R1': `interface GigabitEthernet0/0
      ip address 10.255.0.1 255.255.255.252
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.5 255.255.255.252
      ip nat inside
      no shutdown
      interface GigabitEthernet0/2
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      no shutdown
      interface Loopback0
      ip address 10.0.20.1 255.255.255.255
      interface Tunnel0
      ip address 10.255.1.1 255.255.255.252
      tunnel source GigabitEthernet0/2
      tunnel destination 203.0.113.6
      exit
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      router ospf 1
      router-id 10.0.20.1
      passive-interface default
      no passive-interface GigabitEthernet0/0
      no passive-interface GigabitEthernet0/1
      no passive-interface Tunnel0
      network 10.255.0.0 0.0.0.7 area 0
      network 10.255.1.0 0.0.0.3 area 0
      network 10.0.20.1 0.0.0.0 area 0
      default-information originate
      exit
      ${DH.map((v) => `ip dhcp excluded-address 10.20.${v}.1 10.20.${v}.10\nip dhcp pool VLAN${v}\nnetwork 10.20.${v}.0 255.255.255.0\ndefault-router 10.20.${v}.1\ndns-server 203.0.113.200`).join('\n')}
      exit
      access-list 1 permit 10.20.0.0 0.0.255.255
      ip nat inside source list 1 interface GigabitEthernet0/2 overload
      ip nat inside source static tcp 10.20.30.5 80 192.0.2.10 80
      ${SSH}`,
    'HQ-D1': dist('HQ-D1', 2, 2, '10.255.0.2'),
    'HQ-D2': dist('HQ-D2', 3, 3, '10.255.0.6'),
    'BS-R1': `username ISP1 password nuriBusan30
      interface Serial0/1/0
      ip address 203.0.113.6 255.255.255.252
      encapsulation ppp
      ppp authentication chap
      ip nat outside
      no shutdown
      interface GigabitEthernet0/0
      ip address 10.30.10.1 255.255.255.0
      ip nat inside
      no shutdown
      interface Loopback0
      ip address 10.0.30.1 255.255.255.255
      interface Tunnel0
      ip address 10.255.1.2 255.255.255.252
      tunnel source Serial0/1/0
      tunnel destination 203.0.113.2
      exit
      ip route 0.0.0.0 0.0.0.0 203.0.113.5
      access-list 1 permit 10.30.10.0 0.0.0.255
      ip nat inside source list 1 interface Serial0/1/0 overload
      router ospf 1
      router-id 10.0.30.1
      passive-interface GigabitEthernet0/0
      network 10.255.1.0 0.0.0.3 area 0
      network 10.30.10.0 0.0.0.255 area 0
      network 10.0.30.1 0.0.0.0 area 0`,
  },
  steps: ['HQ-R1', 'HQ-D1', 'HQ-D2', 'BS-R1'].map((d) => ({ device: d, exec: ['write memory'] })),
};

export default {
  id: 'nb-10c-n2-assessment',
  title: 'NB 10-3 — 누리마켓 n2 종합',
  track: 'NB 라우팅·서비스',
  level: 3,
  minutes: 120,
  topics: ['요구사항 분석', '주소 계획', 'OSPF', 'DHCP 릴레이', 'PAT', '포트 포워딩', 'HSRP', 'ACL', 'SSH', 'PPP CHAP', 'GRE', '설정 저장'],
  task: `[평가 안내] 제한 시간 120분. 누리마켓 본사와 부산 물류센터의 라우터·분배 스위치를 새 장비로 바꾸면서 설정이 모두 사라졌다. 남은 것은 아래 요구사항 문서뿐이다. 먼저 주소표, 경로 표(무엇을 OSPF로 광고하고 어디서 이웃을 맺는지), NAT 규칙, ACL 정책을 종이에 쓴 뒤 구축한다. 배점은 맨 아래 표와 같다.
[시작 상태] 케이블은 모두 연결되어 있다. HQ-R1·HQ-D1·HQ-D2·BS-R1에는 호스트 이름만 들어 있고, HQ-D1·HQ-D2에는 2계층 설정(VLAN, HQ-A1 쪽 트렁크 Gi0/2, VLAN별 STP 루트)도 들어 있다. 접근 스위치 HQ-A1·BS-A1은 설정이 끝났다. ISP1·INET은 통신사 장비이므로 수정하지 않는다(ISP1은 사설 대역을 라우팅하지 않는다). 부서 PC(PC-10·20·30·40)는 DHCP로 설정되어 있다.

[요구사항 문서]
A. 장비와 연결
| 장비 | 포트 | 상대 |
|---|---|---|
| HQ-R1 | Gi0/0 / Gi0/1 / Gi0/2 | HQ-D1 Gi0/1 / HQ-D2 Gi0/1 / ISP1 Gi0/0 |
| HQ-D1·HQ-D2 | Gi0/2 | HQ-A1 (트렁크) |
| BS-R1 | Se0/1/0 / Gi0/0 | ISP1 Se0/1/0 (DCE) / BS-A1 (부산 LAN) |
| HQ-A1 | Fa0/1~Fa0/6 | PC-10(VLAN 10), PC-20(20), PC-30(30), PC-40(40, 손님), WEB-HQ(30), PC-99(99) |

B. 주소 계획(누리마켓 규칙: 사이트 번호 본사 20, 부산 30)
- 본사 VLAN v(10 영업, 20 개발, 30 경영지원, 40 손님, 99 관리)는 10.20.v.0/24. 게이트웨이는 HSRP 가상 주소 .1, 실주소는 HQ-D1 .2, HQ-D2 .3.
- 루프백: HQ-R1 10.0.20.1, HQ-D1 10.0.20.2, HQ-D2 10.0.20.3, BS-R1 10.0.30.1 (모두 /32, OSPF 라우터 ID로 쓴다).
- 장비 간 링크: HQ-R1–HQ-D1 10.255.0.0/30, HQ-R1–HQ-D2 10.255.0.4/30(두 링크 모두 HQ-R1이 앞 주소), 본사–부산 터널 Tunnel0 10.255.1.0/30(HQ-R1 .1, BS-R1 .2).
- ISP 쪽: HQ-R1 Gi0/2 203.0.113.2/30(ISP1 .1), BS-R1 Se0/1/0 203.0.113.6/30(ISP1 .5). 회사 공인 블록 192.0.2.0/28은 ISP1이 HQ-R1로 라우팅해 준다.
- 부산 LAN 10.30.10.0/24, 게이트웨이 BS-R1 .1. 고정 주소: WEB-HQ 10.20.30.5, PC-99 10.20.99.21, PC-BS1·PC-BS2 10.30.10.21·.22.
- 인터넷 시험 서버 INET 203.0.113.200(DNS 서버를 겸한다).

C. 라우팅
- HQ-R1·HQ-D1·HQ-D2·BS-R1은 OSPF 프로세스 1, 영역 0. 이웃은 장비 간 링크와 터널에서만 맺고, 부서 VLAN·부산 LAN·루프백은 광고만 한다. 공인 대역은 OSPF에 넣지 않는다.
- 인터넷으로 가는 기본 경로는 HQ-R1의 정적 경로 하나이고 OSPF로 본사에 전파한다. BS-R1은 자기 ISP 쪽 정적 기본 경로로 인터넷에 나간다.

D. 서비스
- HQ-R1이 VLAN 10·20·30·40에 DHCP를 준다. 대역마다 .1 ~ .10은 나눠 주지 않고, 게이트웨이(.1)와 DNS 서버(INET)를 준다. 두 분배 스위치가 모두 HQ-R1 Loopback0으로 요청을 전달한다.
- 본사 대역 10.20.0.0/16은 HQ-R1 Gi0/2 주소로 PAT 한다(표준 ACL 1). WEB-HQ의 TCP 80만 공인 주소 192.0.2.10의 TCP 80으로 공개한다.

E. 게이트웨이 이중화
- 다섯 VLAN 모두 HSRP 버전 2, 그룹 번호 = VLAN 번호. 평소 Active는 VLAN 10·30·99가 HQ-D1, 20·40이 HQ-D2(우선순위 110, 상대는 기본값). 모든 그룹에서 preempt.
- Active 쪽은 자기 HQ-R1 쪽 상향 링크를 추적해 끊기면 우선순위를 20 낮춘다.

F. 보안
- 손님 VLAN 40: 두 분배 스위치의 SVI 40 들어오는 방향에 이름 확장 ACL GUEST-IN. DHCP(UDP 67)와 DNS(UDP 53)는 허용, 목적지 10.0.0.0/8 거부, 나머지 허용.
- HQ-R1·HQ-D1·HQ-D2: 도메인 이름 hq.nurimarket.example, 사용자 netadmin(암호 NuriOps2026, secret 형식), RSA 키 1024비트, SSH 버전 2. VTY 0 4는 로컬 사용자로 로그인하고 SSH만 받으며, 이름 표준 ACL MGMT-ONLY로 관리 VLAN(10.20.99.0/24)에서 오는 접속만 받는다.

G. 부산 지사
- 직렬 회선은 PPP·CHAP. ISP1에는 username BS-R1 password nuriBusan30이 등록되어 있고, BS-R1도 ISP1을 인증한다.
- 부산 LAN은 BS-R1 Se0/1/0 주소로 PAT 한다(표준 ACL 1). 본사와의 사내 통신은 HQ-R1 Gi0/2 ↔ BS-R1 Se0/1/0 사이의 GRE 터널로 한다.

H. 마무리
- 네 장비의 설정을 저장한다.

[점검표]
- HQ-R1 show ip ospf neighbor(이웃 3개), BS-R1 show ip route ospf(본사 대역이 Tunnel0 경유), HQ-D1의 O*E2
- 풀을 다 만든 뒤 부서 PC에서 ipconfig /renew로 주소를 다시 받고 ipconfig /all, HQ-R1 show ip dhcp binding, PC → INET ping, INET에서 telnet 192.0.2.10 80
- show standby brief(VLAN별 Active), PC-40 → PC-10 차단·INET 허용, PC-99만 SSH
- BS-R1 show interfaces serial 0/1/0(LCP Open), PC-BS1 → PC-10 ping과 tracert

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 820, 60);
    L.dev('router', 'ISP1', 600, 60);
    L.dev('router', 'HQ-R1', 400, 170);
    L.dev('l3switch', 'HQ-D1', 240, 310);
    L.dev('l3switch', 'HQ-D2', 560, 310);
    L.dev('switch', 'HQ-A1', 400, 450);
    L.dev('pc', 'PC-10', 100, 620);
    L.dev('pc', 'PC-20', 220, 620);
    L.dev('pc', 'PC-30', 340, 620);
    L.dev('pc', 'PC-40', 460, 620);
    L.dev('server', 'WEB-HQ', 580, 620);
    L.dev('pc', 'PC-99', 700, 620);
    L.dev('router', 'BS-R1', 860, 220);
    L.dev('switch', 'BS-A1', 900, 380);
    L.dev('pc', 'PC-BS1', 840, 520);
    L.dev('pc', 'PC-BS2', 960, 520);
    L.link('ISP1', 'Gi0/1', 'INET', 'Fa0');
    L.link('ISP1', 'Gi0/0', 'HQ-R1', 'Gi0/2');
    L.link('HQ-R1', 'Gi0/0', 'HQ-D1', 'Gi0/1');
    L.link('HQ-R1', 'Gi0/1', 'HQ-D2', 'Gi0/1');
    L.link('HQ-D1', 'Gi0/2', 'HQ-A1', 'Gi0/1');
    L.link('HQ-D2', 'Gi0/2', 'HQ-A1', 'Gi0/2');
    ['PC-10', 'PC-20', 'PC-30', 'PC-40', 'WEB-HQ', 'PC-99'].forEach((h, i) => L.link(h, 'Fa0', 'HQ-A1', `Fa0/${i + 1}`));
    L.link('BS-R1', 'Se0/1/0', 'ISP1', 'Se0/1/0', { dce: 'b' });
    L.link('BS-R1', 'Gi0/0', 'BS-A1', 'Gi0/1');
    L.link('PC-BS1', 'Fa0', 'BS-A1', 'Fa0/1');
    L.link('PC-BS2', 'Fa0', 'BS-A1', 'Fa0/2');
    L.cfg('ISP1', `hostname ISP1
      username BS-R1 password nuriBusan30
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.193 255.255.255.192
      no shutdown
      interface Serial0/1/0
      ip address 203.0.113.5 255.255.255.252
      encapsulation ppp
      ppp authentication chap
      clock rate 128000
      no shutdown
      ip route 192.0.2.0 255.255.255.240 203.0.113.2`);
    L.host('INET', { ip: '203.0.113.200/26', gw: '203.0.113.193' });
    L.server('INET', { http: true, dns: [{ name: 'www.nurimarket.example', value: '192.0.2.10' }] });
    const vlans = 'vlan 10\nname SALES\nvlan 20\nname DEV\nvlan 30\nname OFFICE\nvlan 40\nname GUEST\nvlan 99\nname MGMT';
    L.cfg('HQ-A1', `hostname HQ-A1
      ${vlans}
      interface range GigabitEthernet0/1 - 2
      switchport mode trunk
      ${[10, 20, 30, 40, 30, 99].map((v, i) => `interface FastEthernet0/${i + 1}\nswitchport mode access\nswitchport access vlan ${v}`).join('\n')}`);
    L.cfg('HQ-D1', `hostname HQ-D1\n${vlans}\nspanning-tree vlan 10,30,99 root primary\nspanning-tree vlan 20,40 root secondary\ninterface GigabitEthernet0/2\nswitchport mode trunk`);
    L.cfg('HQ-D2', `hostname HQ-D2\n${vlans}\nspanning-tree vlan 20,40 root primary\nspanning-tree vlan 10,30,99 root secondary\ninterface GigabitEthernet0/2\nswitchport mode trunk`);
    L.cfg('HQ-R1', 'hostname HQ-R1');
    L.cfg('BS-R1', 'hostname BS-R1');
    L.cfg('BS-A1', 'hostname BS-A1');
    for (const pc of ['PC-10', 'PC-20', 'PC-30', 'PC-40']) L.host(pc, { dhcp: true });
    L.host('WEB-HQ', { ip: '10.20.30.5/24', gw: '10.20.30.1' });
    L.server('WEB-HQ', { http: true });
    L.host('PC-99', { ip: '10.20.99.21/24', gw: '10.20.99.1' });
    L.host('PC-BS1', { ip: '10.30.10.21/24', gw: '10.30.10.1' });
    L.host('PC-BS2', { ip: '10.30.10.22/24', gw: '10.30.10.1' });
  },
  checks,
  solution: SOLUTION,
};
