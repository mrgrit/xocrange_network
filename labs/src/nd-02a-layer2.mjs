// ND 2-1: 물류 캠퍼스 단계별 구축 1단계 — L2 (VLAN, 트렁크, EtherChannel, STP 루트 배치)
import { ifLine, scoreTable } from '../lib/util.mjs';
import { TOPOLOGY_TEXT, buildStage, STAGE1 } from '../lib/campus.mjs';

const PARTS = [
  ['vlan', '1. VLAN·VTP·access 포트'],
  ['trunk', '2. 트렁크'],
  ['ec', '3. EtherChannel'],
  ['stp', '4. STP'],
  ['mgmt', '5. 관리 SVI·통신 확인'],
];

const vlansRe = '^10\\s+OFFICE\\s[\\s\\S]*^20\\s+WAREHOUSE\\s[\\s\\S]*^99\\s+MGMT\\s[\\s\\S]*^100\\s+SERVER\\s[\\s\\S]*^999\\s+NATIVE\\s';
const nativeRe = (port) => `^${port}\\s+on\\s+802\\.1q\\s+trunking\\s+999$`;
const allowedRe = (port) => `^Port\\s+Vlans allowed on trunk\\n(?:.*\\n)*?${port}\\s+10,20,99,100,999$`;
const brief = (ifn, ip) => `^${ifn}\\s+${ip.replace(/\./g, '\\.')}\\s+YES manual up\\s+up`;
const ecRe = 'Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)';
const pfRe = (port) => `(?:^spanning-tree portfast default$|${ifLine(port, 'spanning-tree portfast')})`;

const checks = [
  // 1. VLAN
  { id: 'vl-core1', part: 'vlan', title: 'CORE1 VLAN 이름', points: 3, type: 'show', device: 'CORE1', command: 'show vlan brief', match: vlansRe },
  { id: 'vl-core2', part: 'vlan', title: 'CORE2 VLAN 이름', points: 2, type: 'show', device: 'CORE2', command: 'show vlan brief', match: vlansRe },
  { id: 'vl-acc1', part: 'vlan', title: 'ACC1 VLAN 이름', points: 2, type: 'show', device: 'ACC1', command: 'show vlan brief', match: vlansRe },
  { id: 'vl-acc2', part: 'vlan', title: 'ACC2 VLAN 이름', points: 2, type: 'show', device: 'ACC2', command: 'show vlan brief', match: vlansRe },
  { id: 'vl-acc3', part: 'vlan', title: 'ACC3 VLAN 이름', points: 2, type: 'show', device: 'ACC3', command: 'show vlan brief', match: vlansRe },
  { id: 'vtp-core1', part: 'vlan', title: 'CORE1 VTP transparent', points: 2, type: 'show', device: 'CORE1', command: 'show vtp status', match: 'VTP Operating Mode\\s+: Transparent' },
  { id: 'vtp-acc2', part: 'vlan', title: 'ACC2 VTP transparent', points: 2, type: 'show', device: 'ACC2', command: 'show vtp status', match: 'VTP Operating Mode\\s+: Transparent' },
  { id: 'ac-acc1-10', part: 'vlan', title: 'ACC1 Fa0/1-10 → VLAN 10', points: 1, type: 'vlan', device: 'ACC1', vlan: 10, ports: ['Fa0/1', 'Fa0/10'] },
  { id: 'ac-acc1-20', part: 'vlan', title: 'ACC1 Fa0/11-20 → VLAN 20', points: 1, type: 'vlan', device: 'ACC1', vlan: 20, ports: ['Fa0/11', 'Fa0/20'] },
  { id: 'ac-acc2-20', part: 'vlan', title: 'ACC2 Fa0/11-20 → VLAN 20', points: 1, type: 'vlan', device: 'ACC2', vlan: 20, ports: ['Fa0/12', 'Fa0/20'] },
  { id: 'ac-acc3-100', part: 'vlan', title: 'ACC3 Fa0/1-10 → VLAN 100', points: 1, type: 'vlan', device: 'ACC3', vlan: 100, ports: ['Fa0/1', 'Fa0/2', 'Fa0/10'] },
  { id: 'ac-acc3-99', part: 'vlan', title: 'ACC3 Fa0/24 → VLAN 99', points: 1, type: 'vlan', device: 'ACC3', vlan: 99, ports: ['Fa0/24'] },
  // 2. 트렁크
  { id: 'tr-acc1-g1', part: 'trunk', title: 'ACC1 Gi0/1 트렁크', points: 2, type: 'trunk', device: 'ACC1', port: 'Gi0/1' },
  { id: 'tr-acc1-g2', part: 'trunk', title: 'ACC1 Gi0/2 트렁크', points: 2, type: 'trunk', device: 'ACC1', port: 'Gi0/2' },
  { id: 'tr-acc2-g2', part: 'trunk', title: 'ACC2 Gi0/2 트렁크', points: 2, type: 'trunk', device: 'ACC2', port: 'Gi0/2' },
  { id: 'tr-acc3-g1', part: 'trunk', title: 'ACC3 Gi0/1 트렁크', points: 2, type: 'trunk', device: 'ACC3', port: 'Gi0/1' },
  { id: 'tr-core2-f3', part: 'trunk', title: 'CORE2 Fa0/3 트렁크', points: 2, type: 'trunk', device: 'CORE2', port: 'Fa0/3' },
  { id: 'native-acc2', part: 'trunk', title: 'ACC2 트렁크 native VLAN 999', points: 3, type: 'show', device: 'ACC2', command: 'show interfaces trunk', match: `${nativeRe('Gi0/1')}\\n${nativeRe('Gi0/2')}` },
  { id: 'allowed-acc3', part: 'trunk', title: 'ACC3 트렁크 허용 VLAN', points: 3, type: 'show', device: 'ACC3', command: 'show interfaces trunk', match: allowedRe('Gi0/1') },
  { id: 'core1-f1', part: 'trunk', title: 'CORE1 Fa0/1 native·허용 VLAN', points: 2, type: 'show', device: 'CORE1', command: 'show interfaces trunk', match: `${nativeRe('Fa0/1')}[\\s\\S]*${allowedRe('Fa0/1')}` },
  // 3. EtherChannel
  { id: 'ec-core1', part: 'ec', title: 'CORE1 Po1 LACP', points: 5, type: 'show', device: 'CORE1', command: 'show etherchannel summary', match: ecRe },
  { id: 'ec-core2', part: 'ec', title: 'CORE2 Po1 LACP', points: 3, type: 'show', device: 'CORE2', command: 'show etherchannel summary', match: ecRe },
  { id: 'ec-trunk', part: 'ec', title: 'Po1 트렁크 native·허용 VLAN', points: 4, type: 'show', device: 'CORE2', command: 'show interfaces trunk', match: `${nativeRe('Po1')}[\\s\\S]*${allowedRe('Po1')}` },
  // 4. STP
  { id: 'rstp-acc1', part: 'stp', title: 'ACC1 Rapid PVST+', points: 2, type: 'show', device: 'ACC1', command: 'show spanning-tree vlan 10', match: 'Spanning tree enabled protocol rstp' },
  { id: 'rstp-core2', part: 'stp', title: 'CORE2 Rapid PVST+', points: 2, type: 'show', device: 'CORE2', command: 'show spanning-tree vlan 20', match: 'Spanning tree enabled protocol rstp' },
  { id: 'root10', part: 'stp', title: 'CORE1 VLAN 10 루트', points: 3, type: 'stpRoot', device: 'CORE1', vlan: 10 },
  { id: 'root99', part: 'stp', title: 'CORE1 VLAN 99 루트', points: 3, type: 'stpRoot', device: 'CORE1', vlan: 99 },
  { id: 'root20', part: 'stp', title: 'CORE2 VLAN 20 루트', points: 3, type: 'stpRoot', device: 'CORE2', vlan: 20 },
  { id: 'root100', part: 'stp', title: 'CORE2 VLAN 100 루트', points: 3, type: 'stpRoot', device: 'CORE2', vlan: 100 },
  { id: 'sec10', part: 'stp', title: 'CORE2 VLAN 10 보조 루트(28672)', points: 2, type: 'show', device: 'CORE2', command: 'show spanning-tree vlan 10', match: 'Bridge ID\\s+Priority\\s+28682\\s' },
  { id: 'sec20', part: 'stp', title: 'CORE1 VLAN 20 보조 루트(28672)', points: 2, type: 'show', device: 'CORE1', command: 'show spanning-tree vlan 20', match: 'Bridge ID\\s+Priority\\s+28692\\s' },
  { id: 'blk10', part: 'stp', title: 'ACC1 Gi0/2 VLAN 10 대체 포트', points: 2, type: 'show', device: 'ACC1', command: 'show spanning-tree vlan 10', match: '^Gi0/2\\s+Altn BLK' },
  { id: 'blk20', part: 'stp', title: 'ACC1 Gi0/1 VLAN 20 대체 포트', points: 2, type: 'show', device: 'ACC1', command: 'show spanning-tree vlan 20', match: '^Gi0/1\\s+Altn BLK' },
  { id: 'pf-acc1', part: 'stp', title: 'ACC1 Fa0/1 PortFast', points: 2, type: 'config', device: 'ACC1', match: pfRe('FastEthernet0/1') },
  { id: 'pf-acc2', part: 'stp', title: 'ACC2 Fa0/12 PortFast', points: 2, type: 'config', device: 'ACC2', match: pfRe('FastEthernet0/12') },
  { id: 'pf-acc3', part: 'stp', title: 'ACC3 Fa0/24 PortFast', points: 2, type: 'config', device: 'ACC3', match: pfRe('FastEthernet0/24') },
  // 5. 관리
  { id: 'svi-acc1', part: 'mgmt', title: 'ACC1 관리 SVI', points: 2, type: 'show', device: 'ACC1', command: 'show ip interface brief', match: brief('Vlan99', '10.80.99.11') },
  { id: 'svi-acc2', part: 'mgmt', title: 'ACC2 관리 SVI', points: 2, type: 'show', device: 'ACC2', command: 'show ip interface brief', match: brief('Vlan99', '10.80.99.12') },
  { id: 'svi-acc3', part: 'mgmt', title: 'ACC3 관리 SVI', points: 2, type: 'show', device: 'ACC3', command: 'show ip interface brief', match: brief('Vlan99', '10.80.99.13') },
  { id: 'gw-acc2', part: 'mgmt', title: 'ACC2 기본 게이트웨이', points: 2, type: 'config', device: 'ACC2', match: '^ip default-gateway 10\\.80\\.99\\.1$' },
  { id: 'p-admin-acc1', part: 'mgmt', title: 'ADMIN → ACC1 관리 주소', points: 3, type: 'ping', from: 'ADMIN', to: '10.80.99.11' },
  { id: 'p-admin-acc2', part: 'mgmt', title: 'ADMIN → ACC2 관리 주소', points: 3, type: 'ping', from: 'ADMIN', to: '10.80.99.12' },
  { id: 'p-st', part: 'mgmt', title: 'PC-ST1 → PC-ST2 (VLAN 10)', points: 3, type: 'ping', from: 'PC-ST1', to: '10.80.10.52' },
  { id: 'p-su', part: 'mgmt', title: 'PC-SU1 → PC-SU2 (VLAN 20)', points: 3, type: 'ping', from: 'PC-SU1', to: '10.80.20.52' },
];

export default {
  id: 'nd-02a-layer2',
  title: 'ND 2-1 — 물류 캠퍼스 2계층 구축 (VLAN, 트렁크, EtherChannel, STP 루트 배치)',
  track: 'ND 캠퍼스망',
  level: 2,
  minutes: 70,
  topics: ['VLAN', 'VTP transparent', '트렁크', 'native VLAN', 'EtherChannel LACP', 'Rapid PVST+', '루트 브리지 배치', 'PortFast', '관리 SVI'],
  task: `[상황] 누리마켓이 새로 지은 물류 캠퍼스의 망을 코어 L3 스위치 2대와 액세스 스위치 3대로 네 단계에 걸쳐 구축한다. 이 실습은 1단계로, L2 구성을 한다. 각 단계의 정답 상태가 다음 단계의 시작 상태가 된다.
[시작 상태] 케이블이 연결되어 있고 스위치에는 호스트 이름만 있다. 단말 주소는 설정되어 있다. EDGE는 다음 단계에서 구성하므로 이 단계에서는 건드리지 않는다.

${TOPOLOGY_TEXT}

[요구사항]
1. VLAN·VTP
   - 다섯 스위치 모두 VTP transparent 모드로 두고, 위 표의 VLAN 10, 20, 99, 100, 999를 이름과 함께 각 스위치에 만든다.
   - access 포트: ACC1·ACC2 Fa0/1-10은 VLAN 10, Fa0/11-20은 VLAN 20. ACC3 Fa0/1-10은 VLAN 100, Fa0/24는 VLAN 99.
2. 트렁크: 액세스–코어 링크(코어 Fa0/1-3, 액세스 Gi0/1-2)를 802.1Q 트렁크로 고정한다. native VLAN 999, 허용 VLAN은 10,20,99,100,999만. 코어는 L3 스위치이므로 캡슐화를 먼저 지정한다.
3. EtherChannel: CORE1–CORE2의 Fa0/23-24를 LACP(양쪽 active)로 묶어 Port-channel 1을 만들고 2번과 같은 조건의 트렁크로 쓴다.
4. STP
   - 다섯 스위치 모두 Rapid PVST+를 쓴다.
   - CORE1은 VLAN 10·99의 루트(root primary), VLAN 20·100의 보조 루트(root secondary).
   - CORE2는 VLAN 20·100의 루트(root primary), VLAN 10·99의 보조 루트(root secondary).
   - 액세스 스위치의 access 포트(ACC1·ACC2 Fa0/1-20, ACC3 Fa0/1-10·Fa0/24)는 PortFast를 켠다.
5. 관리: ACC1~3에 VLAN 99 관리 주소를 넣고 기본 게이트웨이를 10.80.99.1로 둔다(게이트웨이는 2단계에서 생긴다).

[확인]
- 같은 VLAN의 PC 끼리(PC-ST1 ↔ PC-ST2, PC-SU1 ↔ PC-SU2) ping이 되고, ADMIN에서 ACC1~3 관리 주소로 ping이 된다.
- ACC1에서 VLAN 10은 Gi0/1, VLAN 20은 Gi0/2가 루트 포트이고 나머지 업링크는 대체(Alternate) 포트로 차단된다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) { buildStage(L, 1); },
  checks,
  solution: STAGE1,
};
