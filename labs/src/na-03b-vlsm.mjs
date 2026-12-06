// NA 3-2: VLSM 주소 설계 (학생이 서브넷을 직접 나눈다. 채점은 조건으로 한다)
const BLOCK = '10.20.200.0/23';
const LANS = [
  { id: 'a', lan: 'LAN-A', dev: 'R-MAIN', port: 'GigabitEthernet0/0', pc: 'PC-A', hosts: 210 },
  { id: 'b', lan: 'LAN-B', dev: 'R-MAIN', port: 'GigabitEthernet0/1', pc: 'PC-B', hosts: 100 },
  { id: 'c', lan: 'LAN-C', dev: 'R-EAST', port: 'GigabitEthernet0/0', pc: 'PC-C', hosts: 62 },
  { id: 'd', lan: 'LAN-D', dev: 'R-EAST', port: 'GigabitEthernet0/1', pc: 'PC-D', hosts: 27 },
  { id: 'e', lan: 'LAN-E', dev: 'R-WEST', port: 'GigabitEthernet0/0', pc: 'PC-E', hosts: 14 },
];

export default {
  id: 'na-03b-vlsm',
  title: 'NA 3-2 — VLSM 주소 설계와 적용',
  track: 'NA 기초·스위칭',
  level: 2,
  minutes: 50,
  topics: ['VLSM', '서브넷 크기 계산', '주소 블록 배치', '겹침 없는 설계', 'OSPF로 검증'],
  task: `[상황] 누리마켓 본사는 새로 꾸미는 사무 구역에 본사 실습용 임시 블록(10.20.200.0/24)을 /23으로 넓힌 ${BLOCK} 하나만 배정했다. 이 블록을 LAN 다섯 개와 직렬 링크 두 개에 나누어 쓴다. 라우터 인터페이스와 PC에는 아직 주소가 없다. 주소 계획은 직접 세운다. 정답이 하나로 정해져 있지 않고, 아래 조건을 모두 만족하면 된다.

[연결]
| 장비 | 인터페이스 | 연결 |
|---|---|---|
| R-MAIN | Gi0/0 | LAN-A (PC-A) |
| R-MAIN | Gi0/1 | LAN-B (PC-B) |
| R-MAIN | Se0/1/0 | WAN-1, R-EAST Se0/1/0 |
| R-MAIN | Se0/1/1 | WAN-2, R-WEST Se0/1/0 |
| R-EAST | Gi0/0 | LAN-C (PC-C) |
| R-EAST | Gi0/1 | LAN-D (PC-D) |
| R-WEST | Gi0/0 | LAN-E (PC-E) |

[필요한 주소 수] (라우터 인터페이스 주소 1개를 포함한 수)
| 구간 | 필요한 주소 수 |
|---|---|
| LAN-A | 210 |
| LAN-B | 100 |
| LAN-C | 62 |
| LAN-D | 27 |
| LAN-E | 14 |
| WAN-1, WAN-2 | 각 2 |

[조건]
1. 구간마다 필요한 주소 수를 담을 수 있는 가장 작은 서브넷(가장 긴 접두사)을 쓴다. 사용 가능한 주소 수는 2^(32-접두사) - 2 다. 직렬 링크에 /31은 쓰지 않는다.
2. 모든 서브넷은 ${BLOCK} 안에 있어야 하고 서로 겹치면 안 된다. 블록이 넉넉하지 않으므로 큰 서브넷부터 경계에 맞추어 배치한다.
3. 라우터 LAN 인터페이스와 R-MAIN의 직렬 인터페이스에는 각 서브넷의 첫 번째 사용 가능 주소를 준다. R-EAST, R-WEST의 직렬 인터페이스에는 같은 서브넷의 나머지 주소를 준다.
4. PC에는 자기 LAN 서브넷에서 라우터가 쓰지 않는 사용 가능 주소를 주고, 서브넷 마스크는 라우터와 같게, 기본 게이트웨이는 라우터 LAN 인터페이스 주소로 한다.
5. 세 라우터에 OSPF 프로세스 1을 켜고 모든 인터페이스를 영역 0에 넣는다. 네트워크 명령은 블록 전체를 한 줄로 써도 된다.
6. 인터페이스는 모두 no shutdown 한다.

[확인]
- 설계한 주소표(구간, 서브넷/접두사, 라우터 주소, PC 주소)를 적어 둔다.
- show ip interface brief, show ip route로 서브넷과 경로 확인
- 다섯 PC가 서로 ping 된다.`,
  build(L) {
    L.dev('router', 'R-MAIN', 480, 200);
    L.dev('router', 'R-EAST', 800, 330);
    L.dev('router', 'R-WEST', 160, 330);
    L.dev('pc', 'PC-A', 380, 60);
    L.dev('pc', 'PC-B', 600, 60);
    L.dev('pc', 'PC-C', 720, 520);
    L.dev('pc', 'PC-D', 900, 520);
    L.dev('pc', 'PC-E', 160, 520);
    L.link('R-MAIN', 'Se0/1/0', 'R-EAST', 'Se0/1/0', { dce: 'a' });
    L.link('R-MAIN', 'Se0/1/1', 'R-WEST', 'Se0/1/0', { dce: 'a' });
    L.link('R-MAIN', 'Gi0/0', 'PC-A', 'Fa0');
    L.link('R-MAIN', 'Gi0/1', 'PC-B', 'Fa0');
    L.link('R-EAST', 'Gi0/0', 'PC-C', 'Fa0');
    L.link('R-EAST', 'Gi0/1', 'PC-D', 'Fa0');
    L.link('R-WEST', 'Gi0/0', 'PC-E', 'Fa0');
    for (const r of ['R-MAIN', 'R-EAST', 'R-WEST']) L.cfg(r, `hostname ${r}`);
  },
  checks: [
    ...LANS.map((x) => ({ id: `sub-${x.id}`, title: `${x.lan}: ${x.hosts}개를 담는 가장 작은 서브넷, 블록 안, 라우터가 첫 주소`, points: 2, type: 'subnet', device: x.dev, port: x.port, hosts: x.hosts, block: BLOCK, first: true })),
    { id: 'wan1-main', title: 'WAN-1: R-MAIN Se0/1/0 /30, 첫 주소', points: 1, type: 'subnet', device: 'R-MAIN', port: 'Serial0/1/0', hosts: 2, block: BLOCK, first: true },
    { id: 'wan2-main', title: 'WAN-2: R-MAIN Se0/1/1 /30, 첫 주소', points: 1, type: 'subnet', device: 'R-MAIN', port: 'Serial0/1/1', hosts: 2, block: BLOCK, first: true },
    { id: 'wan1-east', title: 'WAN-1: R-EAST Se0/1/0 /30', points: 1, type: 'subnet', device: 'R-EAST', port: 'Serial0/1/0', hosts: 2, block: BLOCK },
    { id: 'wan2-west', title: 'WAN-2: R-WEST Se0/1/0 /30', points: 1, type: 'subnet', device: 'R-WEST', port: 'Serial0/1/0', hosts: 2, block: BLOCK },
    { id: 'overlap', title: '일곱 서브넷이 서로 겹치지 않음', points: 3, type: 'noOverlap', ifaces: [...LANS.map((x) => ({ device: x.dev, port: x.port })), { device: 'R-MAIN', port: 'Serial0/1/0' }, { device: 'R-MAIN', port: 'Serial0/1/1' }] },
    ...LANS.map((x) => ({ id: `pc-${x.id}`, title: `${x.pc}: ${x.lan} 의 주소·마스크·게이트웨이`, points: 1, type: 'hostIp', device: x.pc, gwIface: { device: x.dev, port: x.port } })),
    { id: 'ospf', title: 'R-MAIN OSPF 이웃 2개(직렬 양 끝이 같은 서브넷)', points: 2, type: 'ospfNeighbors', device: 'R-MAIN', count: 2 },
    { id: 'ping-a-e', title: 'PC-A → PC-E', points: 2, type: 'ping', from: 'PC-A', toHost: 'PC-E' },
    { id: 'ping-c-b', title: 'PC-C → PC-B', points: 2, type: 'ping', from: 'PC-C', toHost: 'PC-B' },
    { id: 'ping-d-e', title: 'PC-D → PC-E', points: 2, type: 'ping', from: 'PC-D', toHost: 'PC-E' },
    { id: 'ping-d-c', title: 'PC-D → PC-C', points: 1, type: 'ping', from: 'PC-D', toHost: 'PC-C' },
  ],
  // 모범 설계: 큰 서브넷부터 블록 앞에서 차례로
  // LAN-A 10.20.200.0/24, LAN-B 10.20.201.0/25, LAN-C 10.20.201.128/26, LAN-D 10.20.201.192/27,
  // LAN-E 10.20.201.224/28, WAN-1 10.20.201.240/30, WAN-2 10.20.201.244/30
  solution: {
    config: {
      'R-MAIN': `interface GigabitEthernet0/0
        ip address 10.20.200.1 255.255.255.0
        no shutdown
        interface GigabitEthernet0/1
        ip address 10.20.201.1 255.255.255.128
        no shutdown
        interface Serial0/1/0
        ip address 10.20.201.241 255.255.255.252
        no shutdown
        interface Serial0/1/1
        ip address 10.20.201.245 255.255.255.252
        no shutdown
        router ospf 1
        network 10.20.200.0 0.0.1.255 area 0`,
      'R-EAST': `interface GigabitEthernet0/0
        ip address 10.20.201.129 255.255.255.192
        no shutdown
        interface GigabitEthernet0/1
        ip address 10.20.201.193 255.255.255.224
        no shutdown
        interface Serial0/1/0
        ip address 10.20.201.242 255.255.255.252
        no shutdown
        router ospf 1
        network 10.20.200.0 0.0.1.255 area 0`,
      'R-WEST': `interface GigabitEthernet0/0
        ip address 10.20.201.225 255.255.255.240
        no shutdown
        interface Serial0/1/0
        ip address 10.20.201.246 255.255.255.252
        no shutdown
        router ospf 1
        network 10.20.200.0 0.0.1.255 area 0`,
    },
    hosts: {
      'PC-A': { ip: '10.20.200.254/24', gw: '10.20.200.1' },
      'PC-B': { ip: '10.20.201.126/25', gw: '10.20.201.1' },
      'PC-C': { ip: '10.20.201.190/26', gw: '10.20.201.129' },
      'PC-D': { ip: '10.20.201.222/27', gw: '10.20.201.193' },
      'PC-E': { ip: '10.20.201.238/28', gw: '10.20.201.225' },
    },
  },
};
