// NA 3-1: 블록 하나를 같은 크기의 서브넷으로 나누기
// 학습자가 서브넷을 고르므로 subnet·noOverlap·hostIp(gwIface)·ping(toHost) 검사로 설계 규칙만 본다.
const ZONES = [
  ['IN', 'Gi0/0', 'SW-IN', ['PC-IN1', 'PC-IN2']],
  ['OUT', 'Gi0/1', 'SW-OUT', ['PC-OUT1', 'PC-OUT2']],
  ['OFF', 'Gi0/2', 'SW-OFF', ['PC-OFF1', 'PC-OFF2']],
];
const BLOCK = '10.20.200.0/24';

export default {
  id: 'na-03a-subnet-split',
  title: 'NA 3-1 — 같은 크기로 나누기',
  track: 'NA 기초·스위칭',
  level: 1,
  minutes: 25,
  topics: ['서브넷 나누기', '접두사 길이', '네트워크·브로드캐스트 주소', '첫 사용 가능 주소', '기본 게이트웨이'],
  task: `[상황] 누리마켓이 물류 창고에 임시 사무실을 연다. 본사 실습용 임시 블록 ${BLOCK} 하나를 받았다. 창고는 입고·출고·사무 세 구역으로 나뉘고, 구역마다 PC와 단말이 최대 60대 붙는다. 구역마다 서브넷 하나를 쓰고, 세 서브넷은 같은 크기로 나눈다. 나중에 구역이 하나 더 생길 수 있으므로 블록 안에서 남는 주소는 그대로 둔다. 라우터 R1은 이 실습에만 쓰는 장비다.
R1 인터페이스와 PC에는 주소가 없다. 스위치는 설정할 필요가 없다.

[연결]
| 구역 | R1 포트 | 스위치 | PC |
|---|---|---|---|
| 입고(IN) | Gi0/0 | SW-IN | PC-IN1, PC-IN2 |
| 출고(OUT) | Gi0/1 | SW-OUT | PC-OUT1, PC-OUT2 |
| 사무(OFF) | Gi0/2 | SW-OFF | PC-OFF1, PC-OFF2 |

[과제]
1. ${BLOCK}을 같은 크기의 서브넷으로 나눈다. 구역마다 60대가 들어가는 가장 작은 크기를 고른다.
2. 주소표를 먼저 작성한다: 구역, 서브넷(네트워크 주소/접두사), 서브넷 마스크, 브로드캐스트 주소, R1 주소, PC 주소. 세 서브넷은 서로 겹치지 않아야 한다.
3. R1의 세 인터페이스에 자기 구역 서브넷의 첫 번째 사용 가능 주소를 넣고 켠다.
4. PC마다 자기 구역 서브넷의 주소, 마스크, 기본 게이트웨이(R1 주소)를 넣는다.
5. 구역 사이 ping으로 확인한다.

[확인]
- R1: show ip interface brief
- PC: ipconfig
- PC-IN1 → PC-OUT1, PC-OUT2 → PC-OFF1, PC-OFF2 → PC-IN2 ping`,
  build(L) {
    L.dev('router', 'R1', 480, 90);
    ZONES.forEach(([, port, sw, pcs], i) => {
      const x = 180 + i * 300;
      L.dev('switch', sw, x, 280);
      L.link('R1', port, sw, 'Gi0/1');
      pcs.forEach((pc, k) => {
        L.dev('pc', pc, x - 70 + k * 140, 470);
        L.link(pc, 'Fa0', sw, `Fa0/${k + 1}`);
      });
      L.cfg(sw, `hostname ${sw}`);
    });
    L.cfg('R1', 'hostname R1');
  },
  checks: [
    ...ZONES.map(([z, port]) => ({ id: `sub-${z.toLowerCase()}`, title: `${z} 구역: 60대용 최소 서브넷, 블록 안, R1이 첫 주소`, points: 2, type: 'subnet', device: 'R1', port, hosts: 60, block: BLOCK, first: true })),
    { id: 'no-overlap', title: '세 서브넷이 겹치지 않음', points: 2, type: 'noOverlap', ifaces: ZONES.map(([, port]) => ({ device: 'R1', port })) },
    ...ZONES.flatMap(([, port, , pcs]) => pcs.map((pc) => ({ id: `ip-${pc.toLowerCase()}`, title: `${pc} 주소·마스크·게이트웨이`, points: 1, type: 'hostIp', device: pc, gwIface: { device: 'R1', port } }))),
    { id: 'p-in-out', title: 'PC-IN1 → PC-OUT1', points: 1, type: 'ping', from: 'PC-IN1', toHost: 'PC-OUT1' },
    { id: 'p-out-off', title: 'PC-OUT2 → PC-OFF1', points: 1, type: 'ping', from: 'PC-OUT2', toHost: 'PC-OFF1' },
    { id: 'p-off-in', title: 'PC-OFF2 → PC-IN2', points: 1, type: 'ping', from: 'PC-OFF2', toHost: 'PC-IN2' },
  ],
  solution: {
    config: {
      R1: `interface GigabitEthernet0/0
        ip address 10.20.200.1 255.255.255.192
        no shutdown
        interface GigabitEthernet0/1
        ip address 10.20.200.65 255.255.255.192
        no shutdown
        interface GigabitEthernet0/2
        ip address 10.20.200.129 255.255.255.192
        no shutdown`,
    },
    hosts: {
      'PC-IN1': { ip: '10.20.200.10/26', gw: '10.20.200.1' },
      'PC-IN2': { ip: '10.20.200.11/26', gw: '10.20.200.1' },
      'PC-OUT1': { ip: '10.20.200.74/26', gw: '10.20.200.65' },
      'PC-OUT2': { ip: '10.20.200.75/26', gw: '10.20.200.65' },
      'PC-OFF1': { ip: '10.20.200.138/26', gw: '10.20.200.129' },
      'PC-OFF2': { ip: '10.20.200.139/26', gw: '10.20.200.129' },
    },
  },
};
