// ND 1-1: 요구사항 문서로 주소 계획을 세워 적용하기 (VLSM, 배정 블록 10.80.200.0/23)
// 시작 상태: 연작 토폴로지(labs/lib/campus.mjs)에 1단계(L2) 정답을 적용한 뒤, 접근 스위치 관리 주소와
// 단말 주소를 지운 상태. 주소는 학습자가 정하므로 채점은 subnet·noOverlap·hostIp(gwIface)·ping(toHost)으로 한다.
// 2장부터는 보유 연작 계획표(10.80.v.0/24)를 쓰므로 이 랩의 결과는 다음 랩으로 넘기지 않는다.
import { scoreTable } from '../lib/util.mjs';
import { buildStage } from '../lib/campus.mjs';

const BLOCK = '10.80.200.0/23';
const PARTS = [
  ['plan', '1. 주소 설계(크기·블록·겹침)'],
  ['route', '2. 라우팅'],
  ['mgmt', '3. 스위치 관리 주소'],
  ['hosts', '4. 단말 주소'],
  ['verify', '5. 통신 확인'],
];

const svi = (v) => ({ device: 'CORE1', port: `Vlan${v}` });
const hostOk = (dev, v, pts = 2) => ({ id: `h-${dev.toLowerCase()}`, part: 'hosts', title: `${dev} 주소·게이트웨이(VLAN ${v})`, points: pts, type: 'hostIp', device: dev, gwIface: svi(v) });

const checks = [
  // 1. 주소 설계
  { id: 's10', part: 'plan', title: 'VLAN 10 OFFICE: 100개를 담는 가장 작은 서브넷, 블록 안, 첫 주소가 게이트웨이', points: 3, type: 'subnet', ...svi(10), hosts: 100, block: BLOCK, first: true },
  { id: 's20', part: 'plan', title: 'VLAN 20 WAREHOUSE: 200개, 블록 안, 첫 주소', points: 3, type: 'subnet', ...svi(20), hosts: 200, block: BLOCK, first: true },
  { id: 's99', part: 'plan', title: 'VLAN 99 MGMT: 12개, 블록 안, 첫 주소', points: 3, type: 'subnet', ...svi(99), hosts: 12, block: BLOCK, first: true },
  { id: 's100', part: 'plan', title: 'VLAN 100 SERVER: 20개, 블록 안, 첫 주소', points: 3, type: 'subnet', ...svi(100), hosts: 20, block: BLOCK, first: true },
  { id: 'l-core1', part: 'plan', title: 'CORE1 Gi0/1 링크 /30, 블록 안', points: 2, type: 'subnet', device: 'CORE1', port: 'GigabitEthernet0/1', hosts: 2, block: BLOCK },
  { id: 'l-core2', part: 'plan', title: 'CORE2 Gi0/1 링크 /30, 블록 안', points: 2, type: 'subnet', device: 'CORE2', port: 'GigabitEthernet0/1', hosts: 2, block: BLOCK },
  { id: 'l-edge0', part: 'plan', title: 'EDGE Gi0/0 /30, 블록 안', points: 1, type: 'subnet', device: 'EDGE', port: 'GigabitEthernet0/0', hosts: 2, block: BLOCK },
  { id: 'l-edge1', part: 'plan', title: 'EDGE Gi0/1 /30, 블록 안', points: 1, type: 'subnet', device: 'EDGE', port: 'GigabitEthernet0/1', hosts: 2, block: BLOCK },
  { id: 'overlap', part: 'plan', title: '네 VLAN과 두 링크의 서브넷이 서로 겹치지 않음', points: 4, type: 'noOverlap', ifaces: [svi(10), svi(20), svi(99), svi(100), { device: 'CORE1', port: 'GigabitEthernet0/1' }, { device: 'CORE2', port: 'GigabitEthernet0/1' }] },
  // 2. 라우팅
  { id: 'iprt', part: 'route', title: 'CORE1 ip routing', points: 2, type: 'config', device: 'CORE1', match: '^ip routing$' },
  { id: 'r-edge', part: 'route', title: 'EDGE → ADMIN (EDGE 정적 경로, CORE1 링크)', points: 3, type: 'ping', from: 'EDGE', toHost: 'ADMIN' },
  { id: 'r-core2', part: 'route', title: 'CORE2 → SRV1 (CORE2 링크와 기본 경로)', points: 3, type: 'ping', from: 'CORE2', toHost: 'SRV1' },
  // 3. 스위치 관리 주소
  { id: 'm-acc1', part: 'mgmt', title: 'ACC1 관리 주소(VLAN 99) → ADMIN', points: 2, type: 'ping', from: 'ACC1', toHost: 'ADMIN' },
  { id: 'm-acc2', part: 'mgmt', title: 'ACC2 관리 주소(VLAN 99) → ADMIN', points: 2, type: 'ping', from: 'ACC2', toHost: 'ADMIN' },
  { id: 'm-acc3', part: 'mgmt', title: 'ACC3 관리 주소와 기본 게이트웨이 → PC-ST1', points: 2, type: 'ping', from: 'ACC3', toHost: 'PC-ST1' },
  // 4. 단말 주소
  hostOk('PC-ST1', 10), hostOk('PC-ST2', 10), hostOk('PC-SU1', 20), hostOk('PC-SU2', 20),
  hostOk('SRV1', 100), hostOk('WEB', 100), hostOk('ADMIN', 99),
  // 5. 통신 확인
  { id: 'p-st-su', part: 'verify', title: 'PC-ST1 → PC-SU2 (VLAN 간)', points: 2, type: 'ping', from: 'PC-ST1', toHost: 'PC-SU2' },
  { id: 'p-su-srv', part: 'verify', title: 'PC-SU1 → SRV1', points: 2, type: 'ping', from: 'PC-SU1', toHost: 'SRV1' },
  { id: 'p-admin-web', part: 'verify', title: 'ADMIN → WEB', points: 2, type: 'ping', from: 'ADMIN', toHost: 'WEB' },
  { id: 'p-st2-admin', part: 'verify', title: 'PC-ST2 → ADMIN', points: 2, type: 'ping', from: 'PC-ST2', toHost: 'ADMIN' },
];

const HOSTS = ['PC-ST1', 'PC-ST2', 'PC-SU1', 'PC-SU2', 'SRV1', 'WEB', 'ADMIN'];

export default {
  id: 'nd-01a-addressing',
  title: 'ND 1-1 — 요구사항 문서로 주소 계획을 세워 적용하기',
  track: 'ND 캠퍼스망',
  level: 2,
  minutes: 50,
  topics: ['요구사항 문서', '주소 계획표', 'VLSM', '배정 블록', 'SVI', '라우티드 포트', '/30 링크', '정적 경로', '관리 VLAN'],
  task: `[상황] 누리마켓 물류센터 요구사항 문서가 확정됐다. 스위치 다섯 대의 L2 구성(VLAN, 트렁크, EtherChannel, STP)은 끝났고, 주소는 아직 하나도 정하지 않았다. 설계팀이 이 단계에 배정한 블록 하나 안에서 사용자·서버·관리 VLAN과 코어–EDGE 링크의 주소를 설계하고 장비와 단말에 넣는다. 이 블록은 설계 연습용이며, 2장부터는 연작 계획표(10.80.v.0/24)를 쓴다.

[토폴로지]
- 코어: CORE1, CORE2 (L3 스위치). CORE1 Fa0/23-24 ↔ CORE2 Fa0/23-24 (Po1, 트렁크)
- 접근: ACC1, ACC2, ACC3. 각 Gi0/1은 CORE1, Gi0/2는 CORE2로 올라간다(트렁크).
- 경계: CORE1 Gi0/1 ↔ EDGE Gi0/0, CORE2 Gi0/1 ↔ EDGE Gi0/1
- 단말: PC-ST1·PC-ST2(VLAN 10, ACC1 Fa0/1·ACC2 Fa0/2), PC-SU1·PC-SU2(VLAN 20, ACC1 Fa0/11·ACC2 Fa0/12), SRV1·WEB(VLAN 100, ACC3 Fa0/1·Fa0/2), ADMIN(VLAN 99, ACC3 Fa0/24)

[요구사항 문서 — 주소 부분]
배정 블록: ${BLOCK}
| VLAN | 이름 | 용도 | 필요 주소 수(성장 여유 포함, 게이트웨이 포함) |
|---|---|---|---|
| 10 | OFFICE | 사무동 PC·프린터 | 100 |
| 20 | WAREHOUSE | 창고 작업장 단말 | 200 |
| 99 | MGMT | 스위치 관리 주소, 관리자 PC | 12 |
| 100 | SERVER | 서버 | 20 |
| 링크 | CORE1–EDGE, CORE2–EDGE | 장비 간 연결 | 각 2 |

설계 규칙
- 서브넷마다 필요 주소 수를 담는 가장 작은 크기로 자른다. 모든 서브넷은 배정 블록 안에 있고 서로 겹치지 않는다.
- 이 단계에서는 CORE1이 모든 VLAN의 게이트웨이다(HSRP는 3장에서 넣는다). 게이트웨이는 각 서브넷의 첫 사용 가능 주소다.
- 단말과 관리 주소는 자기 VLAN 서브넷의 사용 가능 주소 중에서 고른다.

[과제]
1. 위 표로 주소 계획표(VLAN, 서브넷, 마스크, 게이트웨이, 장비별 주소)를 먼저 쓴다. 계획표는 제출물이고, 채점은 장비 상태로 한다.
2. CORE1에서 IP 라우팅을 켜고 SVI 10·20·99·100에 게이트웨이 주소를 넣는다.
3. CORE1 Gi0/1과 CORE2 Gi0/1을 라우티드 포트로 바꾸고, EDGE의 마주 보는 포트와 같은 링크 서브넷 주소를 넣는다. 모든 포트를 켠다.
4. 경로:
   - CORE1은 EDGE를 기본 경로로 쓴다.
   - CORE2는 아직 SVI가 없다. IP 라우팅을 켜고 EDGE를 기본 경로로 쓰게 한다.
   - EDGE는 배정 블록 전체로 가는 트래픽을 CORE1로 보낸다.
5. ACC1·ACC2·ACC3의 관리 SVI(VLAN 99)에 관리 주소를 넣고 기본 게이트웨이를 지정한다.
6. 단말 7대(PC-ST1, PC-ST2, PC-SU1, PC-SU2, SRV1, WEB, ADMIN)에 자기 VLAN의 주소·마스크·기본 게이트웨이를 고정으로 넣는다.

[확인]
- CORE1 show ip interface brief로 SVI와 Gi0/1 주소를 계획표와 대조한다.
- 단말에서 ipconfig, PC-ST1에서 PC-SU2로 ping, ADMIN에서 WEB으로 ping 한다.
- EDGE에서 ADMIN으로, CORE2에서 SRV1로 ping 한다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    buildStage(L, 2);
    for (const id of ['ACC1', 'ACC2', 'ACC3']) L.cfg(id, 'interface vlan 99\n no ip address\n exit\n no ip default-gateway');
    for (const id of HOSTS) Object.assign(L.net.devices.get(id).host, { ipMode: 'static', ip: null, prefix: 24, gateway: null, dns: null, lease: null });
    L.net.changed();
  },
  checks,
  // 참고 답: 큰 서브넷부터 블록 앞에서 배치(WAREHOUSE /24 → OFFICE /25 → SERVER /27 → MGMT /28 → 링크 /30 둘)
  solution: {
    config: {
      CORE1: `ip routing
        interface vlan 20
        ip address 10.80.200.1 255.255.255.0
        no shutdown
        interface vlan 10
        ip address 10.80.201.1 255.255.255.128
        no shutdown
        interface vlan 100
        ip address 10.80.201.129 255.255.255.224
        no shutdown
        interface vlan 99
        ip address 10.80.201.161 255.255.255.240
        no shutdown
        interface gi0/1
        no switchport
        ip address 10.80.201.178 255.255.255.252
        no shutdown
        ip route 0.0.0.0 0.0.0.0 10.80.201.177`,
      CORE2: `ip routing
        interface gi0/1
        no switchport
        ip address 10.80.201.182 255.255.255.252
        no shutdown
        ip route 0.0.0.0 0.0.0.0 10.80.201.181`,
      EDGE: `interface gi0/0
        ip address 10.80.201.177 255.255.255.252
        no shutdown
        interface gi0/1
        ip address 10.80.201.181 255.255.255.252
        no shutdown
        ip route 10.80.200.0 255.255.254.0 10.80.201.178`,
      ACC1: `interface vlan 99
        ip address 10.80.201.171 255.255.255.240
        no shutdown
        ip default-gateway 10.80.201.161`,
      ACC2: `interface vlan 99
        ip address 10.80.201.172 255.255.255.240
        no shutdown
        ip default-gateway 10.80.201.161`,
      ACC3: `interface vlan 99
        ip address 10.80.201.173 255.255.255.240
        no shutdown
        ip default-gateway 10.80.201.161`,
    },
    hosts: {
      'PC-ST1': { ip: '10.80.201.51/25', gw: '10.80.201.1' },
      'PC-ST2': { ip: '10.80.201.52/25', gw: '10.80.201.1' },
      'PC-SU1': { ip: '10.80.200.51/24', gw: '10.80.200.1' },
      'PC-SU2': { ip: '10.80.200.52/24', gw: '10.80.200.1' },
      SRV1: { ip: '10.80.201.140/27', gw: '10.80.201.129' },
      WEB: { ip: '10.80.201.141/27', gw: '10.80.201.129' },
      ADMIN: { ip: '10.80.201.174/28', gw: '10.80.201.161' },
    },
  },
};
