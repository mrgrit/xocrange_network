// ND 4-1: 물류 캠퍼스 단계별 구축 3단계 — 서비스 (DHCP 서버·릴레이, DNS·웹, 인터넷 NAT, NTP·Syslog)
import { ifLine, scoreTable } from '../lib/util.mjs';
import { TOPOLOGY_TEXT, buildStage, STAGE3 } from '../lib/campus.mjs';

const PARTS = [
  ['dhcp', '1. DHCP (서버·릴레이)'],
  ['dns', '2. DNS·웹'],
  ['nat', '3. 인터넷 연결·NAT'],
  ['mgmt', '4. NTP·Syslog'],
];

const ntpOk = 'Clock is synchronized, stratum 2, reference is 10\\.80\\.100\\.10';
const helper = (v) => ifLine(`Vlan${v}`, 'ip helper-address 10\\.80\\.100\\.10');

const checks = [
  // 1. DHCP
  { id: 'dhcp-st1', part: 'dhcp', title: 'PC-ST1 DHCP (OFFICE)', points: 4, type: 'hostIp', device: 'PC-ST1', dhcp: true, subnet: '10.80.10.0/24' },
  { id: 'dhcp-su2', part: 'dhcp', title: 'PC-SU2 DHCP (WAREHOUSE)', points: 4, type: 'hostIp', device: 'PC-SU2', dhcp: true, subnet: '10.80.20.0/24' },
  { id: 'dhcp-st2', part: 'dhcp', title: 'PC-ST2 DHCP (OFFICE)', points: 3, type: 'hostIp', device: 'PC-ST2', dhcp: true, subnet: '10.80.10.0/24' },
  { id: 'dhcp-su1', part: 'dhcp', title: 'PC-SU1 DHCP (WAREHOUSE)', points: 3, type: 'hostIp', device: 'PC-SU1', dhcp: true, subnet: '10.80.20.0/24' },
  { id: 'dhcp-range', part: 'dhcp', title: '임대 범위 .101 ~ .200', points: 3, type: 'show', device: 'PC-ST1', command: 'ipconfig', match: 'IPv4 Address[.]+: 10\\.80\\.10\\.(1\\d\\d|200)$' },
  { id: 'dhcp-gw', part: 'dhcp', title: '임대 게이트웨이 = 가상 게이트웨이(SRV1 임대)', points: 3, type: 'show', device: 'PC-SU2', command: 'ipconfig /all', match: 'Default Gateway[.]+: 10\\.80\\.20\\.1\\n\\s+DHCP Servers[.]+: 10\\.80\\.100\\.10$' },
  { id: 'dhcp-dns', part: 'dhcp', title: '임대 DNS 10.80.100.10', points: 2, type: 'show', device: 'PC-SU1', command: 'ipconfig /all', match: 'DNS Servers[.]+: ::\\n\\s+10\\.80\\.100\\.10$' },
  { id: 'helper-c1-10', part: 'dhcp', title: 'CORE1 Vlan10 릴레이', points: 2, type: 'config', device: 'CORE1', match: helper(10) },
  { id: 'helper-c1-20', part: 'dhcp', title: 'CORE1 Vlan20 릴레이', points: 2, type: 'config', device: 'CORE1', match: helper(20) },
  { id: 'helper-c2-10', part: 'dhcp', title: 'CORE2 Vlan10 릴레이', points: 2, type: 'config', device: 'CORE2', match: helper(10) },
  { id: 'helper-c2-20', part: 'dhcp', title: 'CORE2 Vlan20 릴레이', points: 2, type: 'config', device: 'CORE2', match: helper(20) },
  // 2. DNS·웹
  { id: 'dns-www', part: 'dns', title: 'PC-ST1 → www.campus.nurimarket.example', points: 4, type: 'show', device: 'PC-ST1', command: 'ping www.campus.nurimarket.example', match: 'Reply from 10\\.80\\.100\\.20' },
  { id: 'dns-srv1', part: 'dns', title: 'PC-SU2 → srv1.campus.nurimarket.example', points: 3, type: 'show', device: 'PC-SU2', command: 'ping srv1.campus.nurimarket.example', match: 'Reply from 10\\.80\\.100\\.10' },
  { id: 'web-in', part: 'dns', title: 'PC-SU1 → WEB HTTP', points: 3, type: 'tcp', from: 'PC-SU1', to: '10.80.100.20', port: 80 },
  { id: 'web-out', part: 'dns', title: 'INET → 203.0.113.2:80 (포트 포워딩)', points: 4, type: 'tcp', from: 'INET', to: '203.0.113.2', port: 80 },
  // 3. 인터넷·NAT
  { id: 'def-edge', part: 'nat', title: 'EDGE 정적 기본 경로', points: 2, type: 'route', device: 'EDGE', prefix: '0.0.0.0/0', code: 'S' },
  { id: 'def-core1', part: 'nat', title: 'CORE1 기본 경로 O*E2', points: 3, type: 'route', device: 'CORE1', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'def-core2', part: 'nat', title: 'CORE2 기본 경로 O*E2', points: 2, type: 'route', device: 'CORE2', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'inet-st1', part: 'nat', title: 'PC-ST1 → INET', points: 4, type: 'ping', from: 'PC-ST1', to: '203.0.113.200' },
  { id: 'inet-su2', part: 'nat', title: 'PC-SU2 → INET', points: 3, type: 'ping', from: 'PC-SU2', to: '203.0.113.200' },
  { id: 'inet-st2', part: 'nat', title: 'PC-ST2 → INET', points: 2, type: 'ping', from: 'PC-ST2', to: '203.0.113.200' },
  { id: 'inet-acc3', part: 'nat', title: 'ACC3 → INET (관리 대역도 변환)', points: 2, type: 'ping', from: 'ACC3', to: '203.0.113.200' },
  { id: 'pat', part: 'nat', title: 'EDGE PAT 변환(Gi0/2 주소)', points: 3, type: 'show', device: 'EDGE', command: 'show ip nat translations', match: '203\\.0\\.113\\.2:\\d+\\s+10\\.80\\.' },
  { id: 'pf', part: 'nat', title: 'EDGE 포트 포워딩 항목', points: 3, type: 'show', device: 'EDGE', command: 'show ip nat translations', match: '^tcp\\s+203\\.0\\.113\\.2:80\\s+10\\.80\\.100\\.20:80\\s' },
  { id: 'nat-in', part: 'nat', title: 'EDGE Gi0/0·Gi0/1 NAT inside', points: 2, type: 'config', device: 'EDGE', match: `${ifLine('GigabitEthernet0/0', 'ip nat inside')}[\\s\\S]*${ifLine('GigabitEthernet0/1', 'ip nat inside')}` },
  // 4. NTP·Syslog
  { id: 'ntp-core1', part: 'mgmt', title: 'CORE1 NTP 동기화', points: 3, type: 'show', device: 'CORE1', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-core2', part: 'mgmt', title: 'CORE2 NTP 동기화', points: 2, type: 'show', device: 'CORE2', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-acc1', part: 'mgmt', title: 'ACC1 NTP 동기화', points: 2, type: 'show', device: 'ACC1', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-acc3', part: 'mgmt', title: 'ACC3 NTP 동기화', points: 2, type: 'show', device: 'ACC3', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-edge', part: 'mgmt', title: 'EDGE NTP 동기화', points: 3, type: 'show', device: 'EDGE', command: 'show ntp status', match: ntpOk },
  { id: 'log-core1', part: 'mgmt', title: 'CORE1 로그가 SRV1에 도착', points: 3, type: 'syslog', device: 'CORE1', server: 'SRV1' },
  { id: 'log-acc2', part: 'mgmt', title: 'ACC2 로그가 SRV1에 도착', points: 3, type: 'syslog', device: 'ACC2', server: 'SRV1' },
  { id: 'log-acc3', part: 'mgmt', title: 'ACC3 로그가 SRV1에 도착', points: 2, type: 'syslog', device: 'ACC3', server: 'SRV1' },
  { id: 'log-edge', part: 'mgmt', title: 'EDGE 로그가 SRV1에 도착', points: 3, type: 'syslog', device: 'EDGE', server: 'SRV1' },
  { id: 'trap-core2', part: 'mgmt', title: 'CORE2 trap 수준 notifications', points: 2, type: 'show', device: 'CORE2', command: 'show logging', match: 'Trap logging: level notifications' },
  { id: 'trap-acc1', part: 'mgmt', title: 'ACC1 trap 수준 notifications', points: 2, type: 'show', device: 'ACC1', command: 'show logging', match: 'Trap logging: level notifications' },
  { id: 'ts-core1', part: 'mgmt', title: 'CORE1 로그 타임스탬프', points: 2, type: 'config', device: 'CORE1', match: '^service timestamps log datetime msec$' },
  { id: 'ts-acc3', part: 'mgmt', title: 'ACC3 로그 타임스탬프', points: 1, type: 'config', device: 'ACC3', match: '^service timestamps log datetime msec$' },
];

export default {
  id: 'nd-04a-services',
  title: 'ND 4-1 — 물류 캠퍼스 서비스 구축 (DHCP, DNS·웹, NAT, NTP·Syslog)',
  track: 'ND 캠퍼스망',
  level: 3,
  minutes: 70,
  topics: ['DHCP 서버', 'ip helper-address', 'DNS', '웹 서버', '정적 기본 경로', 'default-information originate', 'PAT', '포트 포워딩', 'NTP', 'Syslog'],
  task: `[상황] 누리마켓 물류 캠퍼스 구축 3단계. 2단계(L3·HSRP·OSPF) 구성이 끝난 상태에서 시작한다. 서버 SRV1에 DHCP·DNS·NTP·Syslog 서비스를 올리고, EDGE에서 인터넷 연결과 NAT를 구성한다.
[시작 상태] 2단계 정답 구성. PC 네 대는 아직 고정 주소(10.80.10.51·52, 10.80.20.51·52)를 쓴다.

${TOPOLOGY_TEXT}

[추가 주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| EDGE | Gi0/2 (ISP 쪽) | 203.0.113.2/30, 다음 홉 203.0.113.1 |

[요구사항]
1. DHCP
   - SRV1의 DHCP 서비스에 풀 두 개를 만든다.
     | 풀 이름 | 기본 게이트웨이 | DNS 서버 | 시작 주소 | 서브넷 마스크 | 최대 사용자 수 |
     |---|---|---|---|---|---|
     | OFFICE | 10.80.10.1 | 10.80.100.10 | 10.80.10.101 | 255.255.255.0 | 100 |
     | WAREHOUSE | 10.80.20.1 | 10.80.100.10 | 10.80.20.101 | 255.255.255.0 | 100 |
   - CORE1·CORE2의 SVI 10, 20에서 DHCP 요청을 SRV1로 전달한다(어느 코어가 Active가 되어도 동작하도록 두 코어 모두).
   - PC-ST1, PC-ST2, PC-SU1, PC-SU2를 DHCP로 바꾼다.
2. DNS·웹
   - SRV1의 DNS 서비스에 A 레코드 www.campus.nurimarket.example → 10.80.100.20, srv1.campus.nurimarket.example → 10.80.100.10을 넣는다.
   - WEB(10.80.100.20)의 HTTP 서비스는 켜져 있다. 인터넷에서 EDGE Gi0/2 주소의 TCP 80으로 들어온 연결을 WEB의 TCP 80으로 전달한다(포트 포워딩).
3. 인터넷 연결·NAT (EDGE)
   - Gi0/2에 주소를 넣고, ISP(203.0.113.1)로 정적 기본 경로를 둔 뒤 OSPF로 코어에 전파한다.
   - Gi0/0, Gi0/1은 NAT 내부, Gi0/2는 NAT 외부. 표준 이름 ACL NAT-INSIDE로 10.80.0.0/16을 지정해 Gi0/2 주소로 PAT 한다.
4. NTP·Syslog (CORE1, CORE2, ACC1, ACC2, ACC3, EDGE 여섯 대 모두)
   - SRV1의 NTP·Syslog 서비스를 켠다.
   - NTP 서버를 10.80.100.10으로 지정한다.
   - 로그 타임스탬프를 날짜·시간·밀리초 형식(datetime msec)으로 하고, Syslog 서버 10.80.100.10으로 심각도 0~5(emergencies ~ notifications)의 로그를 보낸다.

[확인]
- PC 들이 .101부터 주소를 받고, 기본 게이트웨이가 가상 게이트웨이(.1)이다.
- PC에서 www.campus.nurimarket.example, INET(203.0.113.200)으로 ping 된다.
- INET에서 203.0.113.2의 TCP 80으로 접속하면 WEB이 응답한다(INET 명령 프롬프트에서 telnet 203.0.113.2 80).
- 여섯 장비의 show ntp status가 10.80.100.10에 동기화되어 있다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) { buildStage(L, 3); },
  checks,
  solution: STAGE3,
};
