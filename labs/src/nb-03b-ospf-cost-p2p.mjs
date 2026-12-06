// NB 3-2: 인터페이스 모드 OSPF, 루프백에서 정해지는 라우터 ID, 점대점 네트워크 유형, 비용으로 경로 고르기
const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
const ifLine = (ifn, line) => `^interface ${ifn}\\n(?: .*\\n)*? ${line}$`;
// every neighbour line is FULL/  - (point-to-point, no DR/BDR), two of them
const nbr = (rid) => `^${rid.replace(/\./g, '\\.')}\\s+\\d+\\s+FULL/\\s+-\\s`;
const p2pNbrs = (a, b) => `(?<![\\s\\S])(?![\\s\\S]*FULL/(?:DR|BDR|DROTHER))${all(nbr(a), nbr(b)).slice(1)}`;

function router(links) {
  return `interface Loopback0
    ip ospf 1 area 0
    interface GigabitEthernet0/0
    ip ospf 1 area 0
    ${links.map((l) => `interface ${l}\nip ospf network point-to-point\nip ospf 1 area 0`).join('\n')}
    router ospf 1
    passive-interface GigabitEthernet0/0`;
}

export default {
  id: 'nb-03b-ospf-cost-p2p',
  title: 'NB 3-2 — 점대점 링크와 OSPF 비용 조정',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 30,
  topics: ['ip ospf <pid> area', '라우터 ID 선택', '루프백', 'ip ospf network point-to-point', 'ip ospf cost', 'SPF 경로 선택'],
  task: `[상황] 누리마켓 본사 사옥 세 동(R1·R2·R3)을 기가비트 이더넷으로 삼각형으로 잇는다. R1–R3 링크는 다른 회사 건물을 지나는 임대 회선이라 평소에는 쓰지 않고, R1–R2나 R2–R3이 끊겼을 때만 쓰고 싶다. 링크마다 라우터가 두 대뿐이므로 DR/BDR 선출도 필요 없다.
[시작 상태] 인터페이스 주소만 설정되어 있다. OSPF는 아직 없다.

[주소]
| 장비 | Gi0/0 (LAN) | Gi0/1 | Gi0/2 | Loopback0 |
|---|---|---|---|---|
| R1 | 10.20.10.1/24 | 10.255.0.1/30 (R2 쪽) | 10.255.0.9/30 (R3 쪽, 임대 회선) | 10.0.20.1/32 |
| R2 | 10.20.20.1/24 | 10.255.0.2/30 (R1 쪽) | 10.255.0.5/30 (R3 쪽) | 10.0.20.2/32 |
| R3 | 10.20.30.1/24 | 10.255.0.6/30 (R2 쪽) | 10.255.0.10/30 (R1 쪽, 임대 회선) | 10.0.20.3/32 |
| PC-1 / PC-2 / PC-3 | 10.20.10.10 / 10.20.20.10 / 10.20.30.10 (/24, GW .1) | | | |

[과제]
1. 세 라우터에서 network 명령을 쓰지 않고, 인터페이스마다 OSPF 프로세스 1, 영역 0을 켠다. 대상은 LAN, 두 링크, Loopback0이다. LAN에서는 이웃을 맺지 않는다.
2. router-id 명령을 쓰지 않는다. 라우터 ID가 어느 주소로 정해졌는지 확인하고 이유를 설명한다.
3. 세 링크를 점대점 네트워크 유형으로 바꿔 DR/BDR 선출을 없앤다.
4. 임대 회선 양쪽(R1 Gi0/2, R3 Gi0/2)의 OSPF 비용을 100으로 올린다.
5. R1에서 R3 LAN(10.20.30.0/24)으로 가는 경로가 임대 회선에서 R2 경유로 바뀌는 것을 확인한다.

[확인]
- show ip ospf neighbor가 FULL/  - (DR/BDR 없음)
- show ip protocols의 Router ID가 Loopback0 주소
- R1: show ip route ospf에서 10.20.30.0/24의 다음 홉과 비용
- R1–R2 링크가 끊기면 임대 회선으로 넘어가는지(채점기가 망을 복사해 따로 시험한다)`,
  build(L) {
    L.dev('router', 'R1', 200, 320);
    L.dev('router', 'R2', 460, 100);
    L.dev('router', 'R3', 720, 320);
    L.dev('pc', 'PC-1', 120, 500);
    L.dev('pc', 'PC-2', 460, -40);
    L.dev('pc', 'PC-3', 800, 500);
    L.link('R1', 'Gi0/0', 'PC-1', 'Fa0');
    L.link('R2', 'Gi0/0', 'PC-2', 'Fa0');
    L.link('R3', 'Gi0/0', 'PC-3', 'Fa0');
    L.link('R1', 'Gi0/1', 'R2', 'Gi0/1');
    L.link('R2', 'Gi0/2', 'R3', 'Gi0/1');
    L.link('R1', 'Gi0/2', 'R3', 'Gi0/2');
    const addr = { R1: ['10.20.10.1', '10.255.0.1', '10.255.0.9', 1], R2: ['10.20.20.1', '10.255.0.2', '10.255.0.5', 2], R3: ['10.20.30.1', '10.255.0.6', '10.255.0.10', 3] };
    for (const [r, [lan, g1, g2, n]] of Object.entries(addr)) {
      L.cfg(r, `hostname ${r}
        interface GigabitEthernet0/0
        ip address ${lan} 255.255.255.0
        no shutdown
        interface GigabitEthernet0/1
        ip address ${g1} 255.255.255.252
        no shutdown
        interface GigabitEthernet0/2
        ip address ${g2} 255.255.255.252
        no shutdown
        interface Loopback0
        ip address 10.0.20.${n} 255.255.255.255`);
    }
    L.host('PC-1', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-2', { ip: '10.20.20.10/24', gw: '10.20.20.1' });
    L.host('PC-3', { ip: '10.20.30.10/24', gw: '10.20.30.1' });
  },
  checks: [
    { id: 'if-mode', title: '세 라우터가 인터페이스 모드로 OSPF를 켬(network 명령 없음)', points: 2, type: 'config', device: 'R2', match: all(ifLine('GigabitEthernet0/1', 'ip ospf 1 area 0'), ifLine('Loopback0', 'ip ospf 1 area 0')) },
    { id: 'no-network', title: 'R1에 network 명령 없음', points: 1, type: 'show', device: 'R1', command: 'show running-config', match: '^ network ', absent: true },
    { id: 'no-network-r3', title: 'R3에 network 명령 없음', points: 1, type: 'show', device: 'R3', command: 'show running-config', match: '^ network ', absent: true },
    { id: 'rid-r1', title: 'R1 라우터 ID = Loopback0(10.0.20.1)', points: 1, type: 'show', device: 'R1', command: 'show ip protocols', match: 'Router ID 10\\.0\\.20\\.1$' },
    { id: 'rid-r3', title: 'R3 라우터 ID = Loopback0(10.0.20.3)', points: 1, type: 'show', device: 'R3', command: 'show ip protocols', match: 'Router ID 10\\.0\\.20\\.3$' },
    { id: 'no-rid-cmd', title: 'router-id 명령을 쓰지 않음', points: 1, type: 'show', device: 'R2', command: 'show running-config', match: '^ router-id ', absent: true },
    { id: 'p2p-r2', title: 'R2 이웃 2개 FULL/  - (점대점)', points: 2, type: 'show', device: 'R2', command: 'show ip ospf neighbor', match: p2pNbrs('10.0.20.1', '10.0.20.3') },
    { id: 'p2p-r1', title: 'R1 이웃 2개 FULL/  - (점대점)', points: 2, type: 'show', device: 'R1', command: 'show ip ospf neighbor', match: p2pNbrs('10.0.20.2', '10.0.20.3') },
    { id: 'p2p-type', title: 'R3 임대 회선 POINT_TO_POINT, 비용 100', points: 2, type: 'show', device: 'R3', command: 'show ip ospf interface GigabitEthernet0/2', match: 'Network Type POINT_TO_POINT, Cost: 100\\b' },
    { id: 'cost-r1', title: 'R1 임대 회선 비용 100', points: 1, type: 'show', device: 'R1', command: 'show ip ospf interface GigabitEthernet0/2', match: 'Cost: 100\\b' },
    { id: 'lan-passive', title: 'R1 LAN(Gi0/0)은 passive', points: 1, type: 'show', device: 'R1', command: 'show ip protocols', match: '^\\s+Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/0$' },
    { id: 'r1-path', title: 'R1 → 10.20.30.0/24가 R2(10.255.0.2) 경유, 비용 3', points: 3, type: 'show', device: 'R1', command: 'show ip route ospf', match: '^O\\s+10\\.20\\.30\\.0/24 \\[110/3\\] via 10\\.255\\.0\\.2,' },
    { id: 'r3-path', title: 'R3 → 10.20.10.0/24가 R2(10.255.0.5) 경유', points: 2, type: 'show', device: 'R3', command: 'show ip route 10.20.10.0', match: all('Known via "ospf 1"', '10\\.255\\.0\\.5, via GigabitEthernet0/1') },
    {
      id: 'fo-lease', title: 'R1–R2 링크 장애 때 임대 회선으로 넘어감', points: 3, type: 'failover',
      fault: [{ device: 'R1', config: 'interface GigabitEthernet0/1\nshutdown' }],
      checks: [
        { id: 'via-lease', type: 'show', device: 'R1', command: 'show ip route 10.20.30.0', match: '10\\.255\\.0\\.10, via GigabitEthernet0/2' },
        { id: 'ping13', type: 'ping', from: 'PC-1', to: '10.20.30.10' },
      ],
    },
    { id: 'ping13', title: 'PC-1 → PC-3', points: 1, type: 'ping', from: 'PC-1', to: '10.20.30.10' },
    { id: 'ping-lo', title: 'PC-1 → R3 Loopback0', points: 1, type: 'ping', from: 'PC-1', to: '10.0.20.3' },
  ],
  solution: {
    config: {
      R1: `${router(['GigabitEthernet0/1', 'GigabitEthernet0/2'])}
        interface GigabitEthernet0/2
        ip ospf cost 100`,
      R2: router(['GigabitEthernet0/1', 'GigabitEthernet0/2']),
      R3: `${router(['GigabitEthernet0/1', 'GigabitEthernet0/2'])}
        interface GigabitEthernet0/2
        ip ospf cost 100`,
    },
  },
};
