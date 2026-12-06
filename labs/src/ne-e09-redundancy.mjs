// NE E-09: 이중화 (4시간 종합 과제) — MST·LACP·PAgP, HSRP·VRRP 추적, 경계 HSRP, IP SLA·플로팅 기본 경로, 장애 전환
import { ifLine, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['l2', '1. L2 이중화'],
  ['fhrp', '2. 게이트웨이 이중화'],
  ['edge', '3. 경계 이중화'],
  ['fail', '4. 장애 전환'],
  ['done', '5. 마감'],
];

const stb = (ifn, g, state) => `^${ifn}\\s+${g}\\s+\\d+\\s+P\\s+${state}\\s`;
const vr = (ifn, g, state) => `^${ifn}\\s+${g}\\s+\\d+\\s+\\d+\\s+Y\\s+${state}\\s`;
const bpdu = (ifn) => `(^spanning-tree portfast bpduguard default$|^interface ${ifn}\\n(?: .*\\n)*? spanning-tree bpduguard enable$)`;
const ACCESS = ['ACC1', 'ACC2', 'ACC3'];

const ISP1_DOWN = [{ device: 'ISP1', config: 'interface GigabitEthernet0/0\n shutdown' }];
const CORE1_UP_DOWN = [{ device: 'CORE1', config: 'interface GigabitEthernet0/1\n shutdown' }];
const CORE2_UP_DOWN = [{ device: 'CORE2', config: 'interface GigabitEthernet0/1\n shutdown' }];

const checks = [
  // 1. L2 이중화
  { id: 'mst-region', part: 'l2', title: 'ACC2 MST 리전 이름·리비전', points: 2, type: 'show', device: 'ACC2', command: 'show spanning-tree mst configuration', match: 'Name\\s+\\[CAMPUS\\]\\nRevision\\s+3' },
  { id: 'mst-map', part: 'l2', title: 'ACC3 인스턴스 대응(1: 10,20 / 2: 30,40)', points: 2, type: 'show', device: 'ACC3', command: 'show spanning-tree mst configuration', match: '\\n1\\s+10,20\\n2\\s+30,40' },
  { id: 'root-10', part: 'l2', title: 'CORE1이 VLAN 10(MST1) 루트', points: 2, type: 'stpRoot', device: 'CORE1', vlan: 10 },
  { id: 'root-20', part: 'l2', title: 'CORE1이 VLAN 20(MST1) 루트', points: 1, type: 'stpRoot', device: 'CORE1', vlan: 20 },
  { id: 'root-30', part: 'l2', title: 'CORE2가 VLAN 30(MST2) 루트', points: 2, type: 'stpRoot', device: 'CORE2', vlan: 30 },
  { id: 'root-40', part: 'l2', title: 'CORE2가 VLAN 40(MST2) 루트', points: 1, type: 'stpRoot', device: 'CORE2', vlan: 40 },
  { id: 'acc1-mst1', part: 'l2', title: 'ACC1 MST1: Fa0/23 Root, Fa0/24 차단', points: 2, type: 'show', device: 'ACC1', command: 'show spanning-tree mst 1', match: 'Fa0/23\\s+Root FWD[\\s\\S]*Fa0/24\\s+Altn BLK' },
  { id: 'acc1-mst2', part: 'l2', title: 'ACC1 MST2: Fa0/23 차단, Fa0/24 Root', points: 2, type: 'show', device: 'ACC1', command: 'show spanning-tree mst 2', match: 'Fa0/23\\s+Altn BLK[\\s\\S]*Fa0/24\\s+Root FWD' },
  { id: 'po1', part: 'l2', title: 'CORE1–CORE2 LACP Po1', points: 4, type: 'show', device: 'CORE1', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)' },
  { id: 'po1-trunk', part: 'l2', title: 'Po1 트렁크', points: 1, type: 'trunk', device: 'CORE2', port: 'Fa0/23' },
  { id: 'po2', part: 'l2', title: 'ACC3–CORE1 PAgP Po2', points: 4, type: 'show', device: 'ACC3', command: 'show etherchannel summary', match: 'Po2\\(SU\\)\\s+PAgP\\s+Fa0/21\\(P\\) Fa0/22\\(P\\)' },
  { id: 'po2-desir', part: 'l2', title: 'ACC3이 PAgP 협상 시작(desirable)', points: 1, type: 'config', device: 'ACC3', match: ifLine('FastEthernet0/21', 'channel-group 2 mode desirable') },
  { id: 'po2-trunk', part: 'l2', title: 'Po2 트렁크', points: 1, type: 'trunk', device: 'CORE1', port: 'Fa0/3' },
  { id: 'pf-acc1', part: 'l2', title: 'ACC1 Fa0/1 PortFast(Edge)', points: 1, type: 'show', device: 'ACC1', command: 'show spanning-tree vlan 10', match: '^Fa0/1\\s+Desg FWD\\s.*P2p Edge' },
  { id: 'pf-acc3', part: 'l2', title: 'ACC3 Fa0/1 PortFast(Edge)', points: 1, type: 'show', device: 'ACC3', command: 'show spanning-tree vlan 40', match: '^Fa0/1\\s+Desg FWD\\s.*P2p Edge' },
  { id: 'bg-acc1', part: 'l2', title: 'ACC1 사용자 포트 BPDU Guard', points: 1, type: 'config', device: 'ACC1', match: bpdu('FastEthernet0/1') },
  { id: 'bg-acc2', part: 'l2', title: 'ACC2 사용자 포트 BPDU Guard', points: 1, type: 'config', device: 'ACC2', match: bpdu('FastEthernet0/11') },
  // 2. 게이트웨이 이중화
  { id: 'hsrp10', part: 'fhrp', title: 'CORE1 VLAN 10 HSRP Active', points: 2, type: 'show', device: 'CORE1', command: 'show standby brief', match: stb('Vl10', 10, 'Active') },
  { id: 'hsrp20', part: 'fhrp', title: 'CORE1 VLAN 20 HSRP Active', points: 2, type: 'show', device: 'CORE1', command: 'show standby brief', match: stb('Vl20', 20, 'Active') },
  { id: 'hsrp-sb', part: 'fhrp', title: 'CORE2 VLAN 10·20 Standby(preempt)', points: 2, type: 'show', device: 'CORE2', command: 'show standby brief', match: `${stb('Vl10', 10, 'Standby')}[\\s\\S]*${stb('Vl20', 20, 'Standby')}` },
  { id: 'hsrp-track', part: 'fhrp', title: 'CORE1 HSRP가 Gi0/1 추적(감소 20)', points: 2, type: 'config', device: 'CORE1', match: ifLine('Vlan10', 'standby 10 track GigabitEthernet0/1 20') },
  { id: 'vrrp30', part: 'fhrp', title: 'CORE2 VLAN 30 VRRP Master', points: 2, type: 'show', device: 'CORE2', command: 'show vrrp brief', match: vr('Vl30', 30, 'Master') },
  { id: 'vrrp40', part: 'fhrp', title: 'CORE2 VLAN 40 VRRP Master', points: 2, type: 'show', device: 'CORE2', command: 'show vrrp brief', match: vr('Vl40', 40, 'Master') },
  { id: 'vrrp-bk', part: 'fhrp', title: 'CORE1 VLAN 30·40 Backup', points: 1, type: 'show', device: 'CORE1', command: 'show vrrp brief', match: `${vr('Vl30', 30, 'Backup')}[\\s\\S]*${vr('Vl40', 40, 'Backup')}` },
  { id: 'vrrp-track', part: 'fhrp', title: 'CORE2 VRRP가 track 2 추적(감소 20)', points: 2, type: 'config', device: 'CORE2', match: ifLine('Vlan30', 'vrrp 30 track 2 decrement 20') },
  { id: 'p-10', part: 'fhrp', title: 'PC-10 → WEB', points: 3, type: 'ping', from: 'PC-10', to: '172.16.100.10' },
  { id: 'p-40', part: 'fhrp', title: 'PC-40 → WEB', points: 3, type: 'ping', from: 'PC-40', to: '172.16.100.10' },
  // 3. 경계 이중화
  { id: 'sla', part: 'edge', title: 'EDGE1 IP SLA 10 → 203.0.113.1', points: 2, type: 'config', device: 'EDGE1', match: '^ip sla 10\\n icmp-echo 203\\.0\\.113\\.1' },
  { id: 'track10', part: 'edge', title: 'EDGE1 track 10 Up', points: 3, type: 'show', device: 'EDGE1', command: 'show track 10', match: 'ip sla 10 reachability[\\s\\S]*Reachability is Up' },
  { id: 'def-e1', part: 'edge', title: 'EDGE1 추적 기본 경로', points: 2, type: 'config', device: 'EDGE1', match: '^ip route 0\\.0\\.0\\.0 0\\.0\\.0\\.0 203\\.0\\.113\\.1 track 10$' },
  { id: 'float-e2', part: 'edge', title: 'EDGE2 플로팅 기본 경로(AD 200)', points: 2, type: 'config', device: 'EDGE2', match: '^ip route 0\\.0\\.0\\.0 0\\.0\\.0\\.0 198\\.51\\.100\\.1 200$' },
  { id: 'def-e2', part: 'edge', title: 'EDGE2 평소 기본 경로는 OSPF(O*E2)', points: 2, type: 'route', device: 'EDGE2', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'def-core2', part: 'edge', title: 'CORE2 기본 경로 O*E2', points: 3, type: 'route', device: 'CORE2', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'dmz-act', part: 'edge', title: 'EDGE1 DMZ HSRP Active', points: 2, type: 'show', device: 'EDGE1', command: 'show standby brief', match: stb('Gi0/1', 100, 'Active') },
  { id: 'dmz-track', part: 'edge', title: 'EDGE1 DMZ HSRP가 track 10 추적', points: 1, type: 'config', device: 'EDGE1', match: ifLine('GigabitEthernet0/1', 'standby 100 track 10 decrement 20') },
  { id: 'inet-20', part: 'edge', title: 'PC-20 → INET', points: 3, type: 'ping', from: 'PC-20', to: '192.0.2.140' },
  { id: 'inet-30', part: 'edge', title: 'PC-30 → INET', points: 3, type: 'ping', from: 'PC-30', to: '192.0.2.140' },
  // 4. 장애 전환 (채점 때 장비 사본에 장애를 넣어 본다)
  { id: 'fo-isp-route', part: 'fail', title: '[ISP1 장애] EDGE2 플로팅 경로 설치, CORE1 기본 경로 유지', points: 4, type: 'failover', fault: ISP1_DOWN, checks: [
    { id: 'track-down', type: 'show', device: 'EDGE1', command: 'show track 10', match: 'Reachability is Down' },
    { id: 'e2-float', type: 'show', device: 'EDGE2', command: 'show ip route static', match: 'S\\*\\s+0\\.0\\.0\\.0/0 \\[200/0\\] via 198\\.51\\.100\\.1' },
    { id: 'core1-def', type: 'route', device: 'CORE1', prefix: '0.0.0.0/0', code: 'O*E2' },
  ] },
  { id: 'fo-isp-dmz', part: 'fail', title: '[ISP1 장애] EDGE2가 DMZ HSRP Active', points: 3, type: 'failover', fault: ISP1_DOWN, checks: [
    { id: 'e2-act', type: 'show', device: 'EDGE2', command: 'show standby brief', match: stb('Gi0/1', 100, 'Active') },
  ] },
  { id: 'fo-isp-ping', part: 'fail', title: '[ISP1 장애] PC-10·WEB → INET', points: 4, type: 'failover', fault: ISP1_DOWN, checks: [
    { id: 'pc10', type: 'ping', from: 'PC-10', to: '192.0.2.140' },
    { id: 'web', type: 'ping', from: 'WEB', to: '192.0.2.140' },
  ] },
  { id: 'fo-c1-hsrp', part: 'fail', title: '[CORE1 업링크 장애] CORE2가 VLAN 10·20 Active', points: 3, type: 'failover', fault: CORE1_UP_DOWN, checks: [
    { id: 'c2-act', type: 'show', device: 'CORE2', command: 'show standby brief', match: `${stb('Vl10', 10, 'Active')}[\\s\\S]*${stb('Vl20', 20, 'Active')}` },
  ] },
  { id: 'fo-c1-ping', part: 'fail', title: '[CORE1 업링크 장애] PC-10 → INET', points: 4, type: 'failover', fault: CORE1_UP_DOWN, checks: [
    { id: 'pc10', type: 'ping', from: 'PC-10', to: '192.0.2.140' },
  ] },
  { id: 'fo-c2-vrrp', part: 'fail', title: '[CORE2 업링크 장애] CORE1이 VLAN 30 Master, PC-30 → INET', points: 4, type: 'failover', fault: CORE2_UP_DOWN, checks: [
    { id: 'c1-master', type: 'show', device: 'CORE1', command: 'show vrrp brief', match: vr('Vl30', 30, 'Master') },
    { id: 'pc30', type: 'ping', from: 'PC-30', to: '192.0.2.140' },
  ] },
  // 5. 마감
  ...['CORE1', 'CORE2', 'EDGE1', 'EDGE2'].map((d) => ({ id: `saved-${d.toLowerCase()}`, part: 'done', title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
  { id: 'saved-acc3', part: 'done', title: 'ACC3 설정 저장', points: 1, type: 'saved', device: 'ACC3' },
];

const vlans = `vlan 10
  name SALES
  vlan 20
  name TECH
  vlan 30
  name OFFICE
  vlan 40
  name GUEST`;

export default {
  id: 'ne-e09-redundancy',
  title: 'NE E-09 — 이중화',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['MST', 'LACP', 'PAgP', 'PortFast', 'BPDU Guard', 'HSRP', 'HSRP 인터페이스 추적', 'VRRP', 'track', 'IP SLA', '플로팅 정적 경로', 'default-information originate', '장애 전환'],
  task: `[과제 안내] 제한 시간 4시간. 코어 두 대, 접근 스위치 세 대, 경계 라우터 두 대로 된 사내망에 이중화를 구성한다. 장비 하나, 링크 하나, 회선 하나가 빠져도 서비스가 이어져야 한다. 모든 인터페이스 주소, VLAN·access 포트·트렁크, 코어의 ip routing·SVI, OSPF(프로세스 1, 영역 0)의 network 문과 passive 설정, 경계 라우터의 PAT는 이미 구성되어 있다. 단말의 기본 게이트웨이는 각 VLAN의 가상 주소(.1)로 설정되어 있다. ISP1, ISP2, ISP1-SW(통신사 회선 장비), INET은 통신사 장비이므로 수정하지 않는다. 배점은 맨 아래 표와 같다.

[주소]
| VLAN | 이름 | 서브넷 | CORE1 / CORE2 | 가상 주소 |
|---|---|---|---|---|
| 10 | SALES | 172.16.10.0/24 | .2 / .3 | .1 |
| 20 | TECH | 172.16.20.0/24 | .2 / .3 | .1 |
| 30 | OFFICE | 172.16.30.0/24 | .2 / .3 | .1 |
| 40 | GUEST | 172.16.40.0/24 | .2 / .3 | .1 |

| 장비 | 인터페이스 | 주소 | 연결 |
|---|---|---|---|
| CORE1 | Gi0/1 (라우티드) | 10.1.1.2/30 | EDGE1 Gi0/0 (10.1.1.1) |
| CORE2 | Gi0/1 (라우티드) | 10.1.1.6/30 | EDGE2 Gi0/0 (10.1.1.5) |
| EDGE1 / EDGE2 | Gi0/1 | 172.16.100.2 / .3 /24 | DMZ-SW, 가상 주소 172.16.100.1 |
| EDGE1 | Gi0/2 | 203.0.113.2/30 | ISP1-SW 경유 ISP1 (203.0.113.1) |
| EDGE2 | Gi0/2 | 198.51.100.2/30 | ISP2 (198.51.100.1) |
| WEB | NIC | 172.16.100.10/24 | DMZ 서버 |
| INET | NIC | 192.0.2.140 | 인터넷 서버 |

| 연결 | 포트 |
|---|---|
| CORE1 – CORE2 | Fa0/23–24 ↔ Fa0/23–24 |
| ACC1 | Fa0/23 → CORE1 Fa0/1, Fa0/24 → CORE2 Fa0/1 |
| ACC2 | Fa0/23 → CORE1 Fa0/2, Fa0/24 → CORE2 Fa0/2 |
| ACC3 | Fa0/21–22 → CORE1 Fa0/3–4, Fa0/24 → CORE2 Fa0/3 |
| 단말 | PC-10 ACC1 Fa0/1 (VLAN 10), PC-20 ACC2 Fa0/1 (VLAN 20), PC-30 ACC2 Fa0/11 (VLAN 30), PC-40 ACC3 Fa0/1 (VLAN 40) |

[요구사항]
1. L2 이중화
   - 다섯 스위치 모두 MST를 쓴다. 리전 이름 CAMPUS, 리비전 3, 인스턴스 1 = VLAN 10·20, 인스턴스 2 = VLAN 30·40.
   - CORE1은 인스턴스 0·1의 루트, 인스턴스 2의 보조 루트다. CORE2는 인스턴스 2의 루트, 인스턴스 1의 보조 루트다.
   - CORE1–CORE2 두 링크를 LACP로 묶어 Port-channel 1 트렁크로 쓴다.
   - ACC3–CORE1 두 링크를 PAgP로 묶어 Port-channel 2 트렁크로 쓴다. 협상은 ACC3 쪽이 먼저 시작하게 한다.
   - 접근 스위치의 단말 포트(위 단말 표의 포트)는 바로 전달 상태가 되게 하고, BPDU를 받으면 포트를 err-disable 시킨다.
2. 게이트웨이 이중화 (코어)
   - VLAN 10·20은 HSRP, 그룹 번호는 VLAN 번호와 같다. CORE1 우선순위 110, CORE2는 기본값. 두 코어 모두 선점을 켠다.
   - CORE1은 업링크 Gi0/1이 내려가면 VLAN 10·20 그룹의 우선순위를 20 낮춘다.
   - VLAN 30·40은 VRRP, 그룹 번호는 VLAN 번호와 같다. CORE2 우선순위 110, CORE1은 기본값.
   - CORE2는 track 2로 자기 Gi0/1의 line protocol을 추적하고, 내려가면 VLAN 30·40 그룹의 우선순위를 20 낮춘다.
3. 경계 이중화
   - EDGE1: IP SLA 10으로 ISP1(203.0.113.1)에 Gi0/2에서 5초마다 ICMP echo를 보내고 바로 시작해 계속 돈다. track 10이 이 SLA의 도달성을 따른다.
   - EDGE1의 ISP1 기본 경로는 track 10에 묶는다.
   - EDGE2에는 ISP2로 가는 기본 경로를 관리 거리 200으로 둔다.
   - EDGE1·EDGE2 모두 기본 경로가 있을 때 OSPF로 기본 경로를 전파한다.
   - DMZ(Gi0/1)는 HSRP 그룹 100, 가상 주소 172.16.100.1. EDGE1 우선순위 110, EDGE2 기본값, 둘 다 선점. EDGE1은 track 10이 내려가면 우선순위를 20 낮춘다.
4. 장애 전환: 채점은 정상 상태와 다음 세 장애 상태에서 한다(채점기가 장비 사본에 장애를 넣는다).
   - ISP1 회선 장애(ISP1 쪽 포트 down, EDGE1 Gi0/2는 up으로 남음): 인터넷이 ISP2로 넘어가고 DMZ 게이트웨이는 EDGE2가 맡는다.
   - CORE1 업링크(Gi0/1) 장애: VLAN 10·20 게이트웨이가 CORE2로 넘어가고 인터넷이 된다.
   - CORE2 업링크(Gi0/1) 장애: VLAN 30·40 게이트웨이가 CORE1로 넘어가고 인터넷이 된다.
5. 마감: 설정을 바꾼 모든 장비의 설정을 저장한다.

[확인]
- show spanning-tree mst configuration, show spanning-tree mst 1 / 2, show etherchannel summary
- show standby brief, show vrrp brief, show track, show ip sla statistics
- show ip route (EDGE2의 기본 경로가 평소에는 O*E2인지), PC → WEB·INET ping
- CORE1·CORE2의 Gi0/1을 직접 내렸다 올려 보며 show standby brief, show vrrp brief로 전환을 확인하고 원래대로 되돌린다. ISP1 회선 장애는 통신사 장비라 직접 넣을 수 없으므로 show ip sla statistics와 show track으로 감시 동작을 확인한다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 120, 40);
    L.dev('router', 'ISP1', 320, 40);
    L.dev('router', 'ISP2', 720, 40);
    L.dev('switch', 'ISP1-SW', 320, 140);
    L.dev('router', 'EDGE1', 320, 240);
    L.dev('router', 'EDGE2', 720, 240);
    L.dev('switch', 'DMZ-SW', 520, 240);
    L.dev('server', 'WEB', 520, 140);
    L.dev('l3switch', 'CORE1', 320, 380);
    L.dev('l3switch', 'CORE2', 720, 380);
    L.dev('switch', 'ACC1', 220, 520);
    L.dev('switch', 'ACC2', 520, 520);
    L.dev('switch', 'ACC3', 820, 520);
    L.dev('pc', 'PC-10', 160, 660);
    L.dev('pc', 'PC-20', 440, 660);
    L.dev('pc', 'PC-30', 600, 660);
    L.dev('pc', 'PC-40', 820, 660);
    L.link('INET', 'Fa0', 'ISP1', 'Gi0/2');
    L.link('ISP1', 'Gi0/1', 'ISP2', 'Gi0/1');
    L.link('ISP1', 'Gi0/0', 'ISP1-SW', 'Gi0/1');
    L.link('EDGE1', 'Gi0/2', 'ISP1-SW', 'Gi0/2');
    L.link('EDGE2', 'Gi0/2', 'ISP2', 'Gi0/0');
    L.link('EDGE1', 'Gi0/1', 'DMZ-SW', 'Fa0/1');
    L.link('EDGE2', 'Gi0/1', 'DMZ-SW', 'Fa0/2');
    L.link('WEB', 'Fa0', 'DMZ-SW', 'Fa0/10');
    L.link('EDGE1', 'Gi0/0', 'CORE1', 'Gi0/1');
    L.link('EDGE2', 'Gi0/0', 'CORE2', 'Gi0/1');
    L.link('CORE1', 'Fa0/23', 'CORE2', 'Fa0/23');
    L.link('CORE1', 'Fa0/24', 'CORE2', 'Fa0/24');
    L.link('ACC1', 'Fa0/23', 'CORE1', 'Fa0/1');
    L.link('ACC1', 'Fa0/24', 'CORE2', 'Fa0/1');
    L.link('ACC2', 'Fa0/23', 'CORE1', 'Fa0/2');
    L.link('ACC2', 'Fa0/24', 'CORE2', 'Fa0/2');
    L.link('ACC3', 'Fa0/21', 'CORE1', 'Fa0/3');
    L.link('ACC3', 'Fa0/22', 'CORE1', 'Fa0/4');
    L.link('ACC3', 'Fa0/24', 'CORE2', 'Fa0/3');
    L.link('PC-10', 'Fa0', 'ACC1', 'Fa0/1');
    L.link('PC-20', 'Fa0', 'ACC2', 'Fa0/1');
    L.link('PC-30', 'Fa0', 'ACC2', 'Fa0/11');
    L.link('PC-40', 'Fa0', 'ACC3', 'Fa0/1');
    L.cfg('ISP1', `hostname ISP1
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 192.0.2.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 192.0.2.129 255.255.255.192
      no shutdown
      ip route 198.51.100.0 255.255.255.252 192.0.2.2`);
    L.cfg('ISP2', `hostname ISP2
      interface GigabitEthernet0/0
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 192.0.2.2 255.255.255.252
      no shutdown
      ip route 203.0.113.0 255.255.255.252 192.0.2.1
      ip route 192.0.2.128 255.255.255.192 192.0.2.1`);
    L.cfg('ISP1-SW', 'hostname ISP1-SW');
    L.cfg('DMZ-SW', 'hostname DMZ-SW');
    for (const [e, up, dmz, out, rid] of [['EDGE1', '10.1.1.1', 2, '203.0.113.2', '1.1.1.1'], ['EDGE2', '10.1.1.5', 3, '198.51.100.2', '2.2.2.2']]) {
      L.cfg(e, `hostname ${e}
        interface GigabitEthernet0/0
        ip address ${up} 255.255.255.252
        ip nat inside
        no shutdown
        interface GigabitEthernet0/1
        ip address 172.16.100.${dmz} 255.255.255.0
        ip nat inside
        no shutdown
        interface GigabitEthernet0/2
        ip address ${out} 255.255.255.252
        ip nat outside
        no shutdown
        access-list 1 permit 172.16.0.0 0.0.255.255
        ip nat inside source list 1 interface GigabitEthernet0/2 overload
        router ospf 1
        router-id ${rid}
        network ${up.replace(/\d+$/, (x) => String(Number(x) - 1))} 0.0.0.3 area 0
        network 172.16.100.0 0.0.0.255 area 0`);
    }
    for (const [c, me, up, rid] of [['CORE1', 2, '10.1.1.2', '3.3.3.3'], ['CORE2', 3, '10.1.1.6', '4.4.4.4']]) {
      L.cfg(c, `hostname ${c}
        ip routing
        ${vlans}
        interface range FastEthernet0/1 - 4
        switchport trunk encapsulation dot1q
        switchport mode trunk
        interface range FastEthernet0/23 - 24
        switchport trunk encapsulation dot1q
        switchport mode trunk
        interface GigabitEthernet0/1
        no switchport
        ip address ${up} 255.255.255.252
        interface Vlan10
        ip address 172.16.10.${me} 255.255.255.0
        interface Vlan20
        ip address 172.16.20.${me} 255.255.255.0
        interface Vlan30
        ip address 172.16.30.${me} 255.255.255.0
        interface Vlan40
        ip address 172.16.40.${me} 255.255.255.0
        router ospf 1
        router-id ${rid}
        network ${up.replace(/\d+$/, (x) => String(Number(x) - 2))} 0.0.0.3 area 0
        network 172.16.0.0 0.0.255.255 area 0
        passive-interface Vlan10
        passive-interface Vlan20
        passive-interface Vlan30
        passive-interface Vlan40`);
    }
    L.cfg('ACC1', `hostname ACC1
      ${vlans}
      interface range FastEthernet0/23 - 24
      switchport mode trunk
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 10`);
    L.cfg('ACC2', `hostname ACC2
      ${vlans}
      interface range FastEthernet0/23 - 24
      switchport mode trunk
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 20
      interface FastEthernet0/11
      switchport mode access
      switchport access vlan 30`);
    L.cfg('ACC3', `hostname ACC3
      ${vlans}
      interface range FastEthernet0/21 - 22
      switchport mode trunk
      interface FastEthernet0/24
      switchport mode trunk
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 40`);
    L.host('INET', { ip: '192.0.2.140/26', gw: '192.0.2.129' });
    L.host('WEB', { ip: '172.16.100.10/24', gw: '172.16.100.1' });
    L.server('WEB', { http: true });
    L.host('PC-10', { ip: '172.16.10.11/24', gw: '172.16.10.1' });
    L.host('PC-20', { ip: '172.16.20.11/24', gw: '172.16.20.1' });
    L.host('PC-30', { ip: '172.16.30.11/24', gw: '172.16.30.1' });
    L.host('PC-40', { ip: '172.16.40.11/24', gw: '172.16.40.1' });
  },
  checks,
  solution: {
    config: {
      CORE1: `spanning-tree mode mst
        spanning-tree mst configuration
        name CAMPUS
        revision 3
        instance 1 vlan 10,20
        instance 2 vlan 30,40
        exit
        spanning-tree mst 0-1 root primary
        spanning-tree mst 2 root secondary
        interface range FastEthernet0/23 - 24
        channel-group 1 mode active
        interface Port-channel1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        interface range FastEthernet0/3 - 4
        channel-group 2 mode auto
        interface Port-channel2
        switchport trunk encapsulation dot1q
        switchport mode trunk
        interface Vlan10
        standby 10 ip 172.16.10.1
        standby 10 priority 110
        standby 10 preempt
        standby 10 track GigabitEthernet0/1 20
        interface Vlan20
        standby 20 ip 172.16.20.1
        standby 20 priority 110
        standby 20 preempt
        standby 20 track GigabitEthernet0/1 20
        interface Vlan30
        vrrp 30 ip 172.16.30.1
        interface Vlan40
        vrrp 40 ip 172.16.40.1
        do write memory`,
      CORE2: `spanning-tree mode mst
        spanning-tree mst configuration
        name CAMPUS
        revision 3
        instance 1 vlan 10,20
        instance 2 vlan 30,40
        exit
        spanning-tree mst 2 root primary
        spanning-tree mst 1 root secondary
        interface range FastEthernet0/23 - 24
        channel-group 1 mode active
        interface Port-channel1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        track 2 interface GigabitEthernet0/1 line-protocol
        interface Vlan10
        standby 10 ip 172.16.10.1
        standby 10 preempt
        interface Vlan20
        standby 20 ip 172.16.20.1
        standby 20 preempt
        interface Vlan30
        vrrp 30 ip 172.16.30.1
        vrrp 30 priority 110
        vrrp 30 track 2 decrement 20
        interface Vlan40
        vrrp 40 ip 172.16.40.1
        vrrp 40 priority 110
        vrrp 40 track 2 decrement 20
        do write memory`,
      ACC1: `spanning-tree mode mst
        spanning-tree mst configuration
        name CAMPUS
        revision 3
        instance 1 vlan 10,20
        instance 2 vlan 30,40
        exit
        interface FastEthernet0/1
        spanning-tree portfast
        spanning-tree bpduguard enable
        do write memory`,
      ACC2: `spanning-tree mode mst
        spanning-tree mst configuration
        name CAMPUS
        revision 3
        instance 1 vlan 10,20
        instance 2 vlan 30,40
        exit
        interface FastEthernet0/1
        spanning-tree portfast
        spanning-tree bpduguard enable
        interface FastEthernet0/11
        spanning-tree portfast
        spanning-tree bpduguard enable
        do write memory`,
      ACC3: `spanning-tree mode mst
        spanning-tree mst configuration
        name CAMPUS
        revision 3
        instance 1 vlan 10,20
        instance 2 vlan 30,40
        exit
        interface range FastEthernet0/21 - 22
        channel-group 2 mode desirable
        interface Port-channel2
        switchport mode trunk
        interface FastEthernet0/1
        spanning-tree portfast
        spanning-tree bpduguard enable
        do write memory`,
      EDGE1: `ip sla 10
        icmp-echo 203.0.113.1 source-interface GigabitEthernet0/2
        frequency 5
        exit
        ip sla schedule 10 life forever start-time now
        track 10 ip sla 10 reachability
        ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 10
        router ospf 1
        default-information originate
        interface GigabitEthernet0/1
        standby 100 ip 172.16.100.1
        standby 100 priority 110
        standby 100 preempt
        standby 100 track 10 decrement 20
        do write memory`,
      EDGE2: `ip route 0.0.0.0 0.0.0.0 198.51.100.1 200
        router ospf 1
        default-information originate
        interface GigabitEthernet0/1
        standby 100 ip 172.16.100.1
        standby 100 preempt
        do write memory`,
    },
  },
};
