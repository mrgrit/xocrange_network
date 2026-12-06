// 캠퍼스망 단계별 구축 2단계: L3 (SVI·ip routing, 코어–EDGE OSPF, HSRP 이중화)
import { ifLine, scoreTable } from '../lib/util.mjs';
import { TOPOLOGY_TEXT, buildStage, STAGE2 } from '../lib/campus.mjs';

const PARTS = [
  ['l3', '1. L3 인터페이스'],
  ['hsrp', '2. HSRP'],
  ['ospf', '3. OSPF'],
  ['verify', '4. 통신 확인'],
];

const brief = (ifn, ip) => `^${ifn}\\s+${ip.replace(/\./g, '\\.')}\\s+YES manual up\\s+up`;
const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
const sviAll = (me) => all(...[10, 20, 30, 99].map((v) => brief(`Vlan${v}`, `172.16.${v}.${me}`)));
const stb = (v, state) => `^Vl${v}\\s+${v}\\s+\\d+\\s+P?\\s*${state}\\s`;
// OSPF neighbours on Vlan900 and the uplink only (user/server/management SVIs passive)
const nbrRe = '(?<![\\s\\S])' + all('FULL/\\S+\\s+\\S+\\s+172\\.16\\.0\\.\\d+\\s+Vlan900$', 'FULL/\\S+\\s+\\S+\\s+172\\.16\\.0\\.[15]\\s+GigabitEthernet0/1$') + '(?![\\s\\S]*Vlan(10|20|30|99)$)';

const checks = [
  // 1. L3 인터페이스
  { id: 'iprt-core1', part: 'l3', title: 'CORE1 ip routing', points: 2, type: 'config', device: 'CORE1', match: '^ip routing$' },
  { id: 'iprt-core2', part: 'l3', title: 'CORE2 ip routing', points: 2, type: 'config', device: 'CORE2', match: '^ip routing$' },
  { id: 'svi-core1', part: 'l3', title: 'CORE1 SVI 10·20·30·99 주소', points: 4, type: 'show', device: 'CORE1', command: 'show ip interface brief', match: sviAll(2) },
  { id: 'svi-core2', part: 'l3', title: 'CORE2 SVI 10·20·30·99 주소', points: 4, type: 'show', device: 'CORE2', command: 'show ip interface brief', match: sviAll(3) },
  { id: 'up-core1', part: 'l3', title: 'CORE1 Gi0/1 라우티드 포트', points: 2, type: 'show', device: 'CORE1', command: 'show ip interface brief', match: brief('GigabitEthernet0/1', '172.16.0.2') },
  { id: 'up-core2', part: 'l3', title: 'CORE2 Gi0/1 라우티드 포트', points: 2, type: 'show', device: 'CORE2', command: 'show ip interface brief', match: brief('GigabitEthernet0/1', '172.16.0.6') },
  { id: 'edge-addr', part: 'l3', title: 'EDGE Gi0/0·Gi0/1 주소', points: 2, type: 'show', device: 'EDGE', command: 'show ip interface brief', match: all(brief('GigabitEthernet0/0', '172.16.0.1'), brief('GigabitEthernet0/1', '172.16.0.5')) },
  { id: 'transit-vlan', part: 'l3', title: 'Po1 허용 VLAN 에 900 추가', points: 2, type: 'show', device: 'CORE2', command: 'show interfaces trunk', match: '^Port\\s+Vlans allowed on trunk\\n(?:.*\\n)*?Po1\\s+10,20,30,99,900,999$' },
  { id: 'transit-svi', part: 'l3', title: 'CORE1 Vlan900 주소', points: 2, type: 'show', device: 'CORE1', command: 'show ip interface brief', match: brief('Vlan900', '172.16.0.9') },
  { id: 'p-core-core', part: 'l3', title: 'CORE1 → CORE2 (Vlan900)', points: 2, type: 'ping', from: 'CORE1', to: '172.16.0.10' },
  // 2. HSRP
  { id: 'act10', part: 'hsrp', title: 'CORE1 VLAN 10 Active', points: 4, type: 'show', device: 'CORE1', command: 'show standby brief', match: stb(10, 'Active') },
  { id: 'act99', part: 'hsrp', title: 'CORE1 VLAN 99 Active', points: 3, type: 'show', device: 'CORE1', command: 'show standby brief', match: stb(99, 'Active') },
  { id: 'act20', part: 'hsrp', title: 'CORE2 VLAN 20 Active', points: 4, type: 'show', device: 'CORE2', command: 'show standby brief', match: stb(20, 'Active') },
  { id: 'act30', part: 'hsrp', title: 'CORE2 VLAN 30 Active', points: 3, type: 'show', device: 'CORE2', command: 'show standby brief', match: stb(30, 'Active') },
  { id: 'stby10', part: 'hsrp', title: 'CORE2 VLAN 10 Standby', points: 3, type: 'show', device: 'CORE2', command: 'show standby brief', match: stb(10, 'Standby') },
  { id: 'stby20', part: 'hsrp', title: 'CORE1 VLAN 20 Standby', points: 3, type: 'show', device: 'CORE1', command: 'show standby brief', match: stb(20, 'Standby') },
  { id: 'prio10', part: 'hsrp', title: 'CORE1 Vlan10 우선순위 110·preempt', points: 2, type: 'show', device: 'CORE1', command: 'show standby brief', match: '^Vl10\\s+10\\s+110\\s+P\\s' },
  { id: 'prio20', part: 'hsrp', title: 'CORE2 Vlan20 우선순위 110·preempt', points: 2, type: 'show', device: 'CORE2', command: 'show standby brief', match: '^Vl20\\s+20\\s+110\\s+P\\s' },
  { id: 'preempt-both', part: 'hsrp', title: 'CORE1 Vlan20 preempt(양쪽 모두)', points: 2, type: 'show', device: 'CORE1', command: 'show standby brief', match: '^Vl20\\s+20\\s+\\d+\\s+P\\s' },
  { id: 'p-vip10', part: 'hsrp', title: 'PC-ST1 → 172.16.10.1 (가상 게이트웨이)', points: 2, type: 'ping', from: 'PC-ST1', to: '172.16.10.1' },
  { id: 'p-vip20', part: 'hsrp', title: 'PC-SU2 → 172.16.20.1 (가상 게이트웨이)', points: 2, type: 'ping', from: 'PC-SU2', to: '172.16.20.1' },
  { id: 'p-acc1-edge', part: 'hsrp', title: 'ACC1 → EDGE (관리 게이트웨이 172.16.99.1)', points: 4, type: 'ping', from: 'ACC1', to: '172.16.0.1' },
  // 3. OSPF
  { id: 'nbr-edge', part: 'ospf', title: 'EDGE OSPF 이웃 2개', points: 4, type: 'ospfNeighbors', device: 'EDGE', count: 2 },
  { id: 'nbr-core1', part: 'ospf', title: 'CORE1 OSPF 이웃 2개', points: 3, type: 'ospfNeighbors', device: 'CORE1', count: 2 },
  { id: 'nbr-core2', part: 'ospf', title: 'CORE2 OSPF 이웃 2개', points: 3, type: 'ospfNeighbors', device: 'CORE2', count: 2 },
  { id: 'rt-edge-10', part: 'ospf', title: 'EDGE → 172.16.10.0/24 (OSPF)', points: 3, type: 'route', device: 'EDGE', prefix: '172.16.10.0/24', code: 'O' },
  { id: 'rt-edge-30', part: 'ospf', title: 'EDGE → 172.16.30.0/24 (OSPF)', points: 2, type: 'route', device: 'EDGE', prefix: '172.16.30.0/24', code: 'O' },
  { id: 'ecmp', part: 'ospf', title: 'EDGE 172.16.20.0/24 두 코어로 부하 분산', points: 3, type: 'show', device: 'EDGE', command: 'show ip route 172.16.20.0', match: all('172\\.16\\.0\\.2, via GigabitEthernet0/0', '172\\.16\\.0\\.6, via GigabitEthernet0/1') },
  { id: 'passive-core1', part: 'ospf', title: 'CORE1 사용자 SVI 에 OSPF 이웃 없음', points: 3, type: 'show', device: 'CORE1', command: 'show ip ospf neighbor', match: nbrRe },
  { id: 'passive-core2', part: 'ospf', title: 'CORE2 사용자 SVI 에 OSPF 이웃 없음', points: 3, type: 'show', device: 'CORE2', command: 'show ip ospf neighbor', match: nbrRe },
  { id: 'rid-core2', part: 'ospf', title: 'CORE2 router-id 3.3.3.3', points: 2, type: 'show', device: 'CORE2', command: 'show ip protocols', match: 'Router ID 3\\.3\\.3\\.3' },
  // 4. 통신
  { id: 'p-st-su', part: 'verify', title: 'PC-ST1 → PC-SU2 (VLAN 간)', points: 4, type: 'ping', from: 'PC-ST1', to: '172.16.20.52' },
  { id: 'p-su-srv', part: 'verify', title: 'PC-SU1 → SRV1', points: 4, type: 'ping', from: 'PC-SU1', to: '172.16.30.10' },
  { id: 'p-admin-edge', part: 'verify', title: 'ADMIN → EDGE', points: 4, type: 'ping', from: 'ADMIN', to: '172.16.0.1' },
  { id: 'p-st2-web', part: 'verify', title: 'PC-ST2 → WEB', points: 4, type: 'ping', from: 'PC-ST2', to: '172.16.30.20' },
];

export default {
  id: 'campus-2-l3',
  title: '캠퍼스망 구축 2단계 — L3 (SVI, OSPF, HSRP 이중화)',
  track: '기능경기',
  level: 3,
  minutes: 70,
  topics: ['ip routing', 'SVI', '라우티드 포트', '전송 VLAN', 'HSRP', 'preempt', 'OSPF', 'passive-interface', 'ECMP'],
  task: `[상황] 캠퍼스망 구축 2단계. 1단계(L2) 구성이 끝난 상태에서 시작한다. 코어 두 대가 VLAN 간 라우팅을 하고, HSRP 로 기본 게이트웨이를 이중화하며, EDGE 와 OSPF 로 경로를 주고받게 한다.
[시작 상태] 1단계 정답 구성. 단말의 기본 게이트웨이는 가상 게이트웨이(.1)로 이미 설정되어 있다.

${TOPOLOGY_TEXT}

[추가 주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| CORE1 | Gi0/1 (라우티드 포트) | 172.16.0.2/30 |
| CORE2 | Gi0/1 (라우티드 포트) | 172.16.0.6/30 |
| EDGE | Gi0/0 / Gi0/1 | 172.16.0.1/30 / 172.16.0.5/30 |
| CORE1 / CORE2 | VLAN 900 (TRANSIT) | 172.16.0.9/30 / 172.16.0.10/30 |

[요구사항]
1. L3 인터페이스
   - CORE1·CORE2 에서 IP 라우팅을 켠다.
   - 두 코어에 SVI 10, 20, 30, 99 를 만들고 위 VLAN 표의 코어 주소(CORE1 .2, CORE2 .3)를 넣는다.
   - 두 코어의 Gi0/1 을 라우티드 포트로 바꾸고 주소를 넣는다. EDGE Gi0/0, Gi0/1 에 주소를 넣고 켠다.
   - 코어 간 라우팅용 VLAN 900(이름 TRANSIT)을 두 코어에만 만들고, Port-channel 1 의 허용 VLAN 에 900 을 추가한다(기존 허용 VLAN 은 유지). 두 코어에 SVI 900 주소를 넣는다.
2. HSRP: 그룹 번호는 VLAN 번호와 같게 하고(10, 20, 30, 99), 가상 IP 는 각 서브넷의 .1 이다.
   - CORE1 은 VLAN 10·99 에서 우선순위 110, CORE2 는 VLAN 20·30 에서 우선순위 110. 나머지는 기본값(100)으로 둔다.
   - 두 코어의 모든 그룹에 preempt 를 켠다.
3. OSPF: 프로세스 1, 영역 0. router-id 는 EDGE 1.1.1.1, CORE1 2.2.2.2, CORE2 3.3.3.3.
   - 코어는 172.16.0.0/16 안의 직접 연결 네트워크를 모두 광고하되, SVI 10·20·30·99 에서는 OSPF 이웃을 맺지 않는다. 이웃은 Gi0/1(EDGE)과 SVI 900(상대 코어)에서만 맺는다.
   - EDGE 는 Gi0/0, Gi0/1 의 네트워크를 광고한다.

[확인]
- show standby brief 에서 CORE1 이 VLAN 10·99, CORE2 가 VLAN 20·30 의 Active 이다.
- EDGE 라우팅 표에 172.16.10.0/24 ~ 172.16.99.0/24 가 두 코어를 다음 홉으로 해서 들어온다.
- PC 간 VLAN 간 통신과 ADMIN → EDGE, ACC1 → EDGE ping 이 된다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) { buildStage(L, 2); },
  checks,
  solution: STAGE2,
};
