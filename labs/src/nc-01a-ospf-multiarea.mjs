// NC 1-1: OSPF 다중 영역, stub / totally stubby, ABR 요약, 비용 조정
export default {
  id: 'nc-01a-ospf-multiarea',
  title: 'NC 1-1 — OSPF 다중 영역과 stub 영역, ABR 요약',
  track: 'NC 엔터프라이즈 라우팅',
  level: 2,
  minutes: 50,
  topics: ['OSPF 다중 영역', 'stub', 'totally stubby', 'area range', 'ip ospf cost', 'redistribute static'],
  task: `[상황] 누리마켓은 본사 백본(영역 0)에 데이터센터와 대전 지사를 붙인다. 데이터센터(R4)는 stub 영역 40, 대전 지사(R5)는 totally stubby 영역 60이다. 모든 인터페이스 주소는 이미 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 영역 |
|---|---|---|---|
| R1 | Gi0/0 (R2) | 10.255.0.1/30 | 0 |
| R1 | Gi0/1 (R3) | 10.255.0.5/30 | 0 |
| R1 | Gi0/2 (R4) | 10.255.0.13/30 | 40 |
| R2 | Gi0/0 (R1) | 10.255.0.2/30 | 0 |
| R2 | Gi0/1 (R3) | 10.255.0.9/30 | 0 |
| R2 | Gi0/2 (R5) | 10.255.0.17/30 | 60 |
| R3 | Gi0/0 (R1) | 10.255.0.6/30 | 0 |
| R3 | Gi0/1 (R2) | 10.255.0.10/30 | 0 |
| R3 | Gi0/2 (본사 서버 LAN) | 10.20.100.1/24 | 0 |
| R4 | Gi0/0 (R1) | 10.255.0.14/30 | 40 |
| R4 | Gi0/1 (데이터센터 서버 LAN) | 10.40.100.1/24 | 40 |
| R4 | Lo1 / Lo2 | 10.40.101.1/24, 10.40.102.1/24 | 40 |
| R5 | Gi0/0 (R2) | 10.255.0.18/30 | 60 |
| R5 | Gi0/1 (대전 영업 LAN) | 10.60.10.1/24 | 60 |
| SRV | 본사 서버 | 10.20.100.10/24, GW 10.20.100.1 | |
| PC-N | 데이터센터 관리 PC | 10.40.100.10/24, GW 10.40.100.1 | |
| PC-S | 대전 PC | 10.60.10.10/24, GW 10.60.10.1 | |

라우터 ID: R1 10.0.20.1, R2 10.0.20.2, R3 10.0.20.3, R4 10.0.40.1, R5 10.0.60.1

[과제]
1. 모든 라우터에 OSPF 프로세스 1을 켜고 위 표의 영역대로 인터페이스를 넣는다. 라우터 ID를 직접 지정한다.
2. LAN 인터페이스(R3 Gi0/2, R4 Gi0/1, R5 Gi0/1)는 passive로 둔다.
3. R3은 아직 연결하지 않은 인수 회사 대역 10.50.0.0/16을 Null0 정적 경로로 만들고 OSPF로 재분배한다(ASBR).
4. 영역 40을 stub으로 만든다. R4는 외부 경로(E2) 대신 기본 경로(O*IA)를 받아야 한다.
5. 영역 60을 totally stubby로 만든다. R5의 OSPF 경로는 기본 경로 하나뿐이어야 한다.
6. R1에서 영역 40의 데이터센터 대역(10.40.100.0~10.40.102.0)을 사이트 대역 10.40.0.0/16 하나로 요약해 백본에 알린다.
7. R1–R3 직결 회선은 백업 회선이다. 양쪽 인터페이스의 OSPF 비용을 100으로 올려, 평소 R1과 R3 사이 트래픽이 R2를 거치게 한다.

[확인]
- show ip ospf neighbor, show ip route ospf
- R4·R5의 기본 경로, R3의 요약 경로(O IA 10.40.0.0/16)
- PC-N에서 SRV로 tracert 했을 때 R2(10.255.0.2)를 지나는지`,
  build(L) {
    L.dev('router', 'R3', 500, 90);
    L.dev('router', 'R1', 300, 260);
    L.dev('router', 'R2', 700, 260);
    L.dev('router', 'R4', 200, 450);
    L.dev('router', 'R5', 800, 450);
    L.dev('server', 'SRV', 760, 90);
    L.dev('pc', 'PC-N', 200, 620);
    L.dev('pc', 'PC-S', 800, 620);
    L.link('R1', 'Gi0/0', 'R2', 'Gi0/0');
    L.link('R1', 'Gi0/1', 'R3', 'Gi0/0');
    L.link('R2', 'Gi0/1', 'R3', 'Gi0/1');
    L.link('R1', 'Gi0/2', 'R4', 'Gi0/0');
    L.link('R2', 'Gi0/2', 'R5', 'Gi0/0');
    L.link('R3', 'Gi0/2', 'SRV', 'Fa0');
    L.link('R4', 'Gi0/1', 'PC-N', 'Fa0');
    L.link('R5', 'Gi0/1', 'PC-S', 'Fa0');
    L.cfg('R1', `hostname R1
      interface g0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.255.0.13 255.255.255.252
      no shutdown`);
    L.cfg('R2', `hostname R2
      interface g0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.255.0.17 255.255.255.252
      no shutdown`);
    L.cfg('R3', `hostname R3
      interface g0/0
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.20.100.1 255.255.255.0
      no shutdown`);
    L.cfg('R4', `hostname R4
      interface g0/0
      ip address 10.255.0.14 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.40.100.1 255.255.255.0
      no shutdown
      interface lo1
      ip address 10.40.101.1 255.255.255.0
      interface lo2
      ip address 10.40.102.1 255.255.255.0`);
    L.cfg('R5', `hostname R5
      interface g0/0
      ip address 10.255.0.18 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.60.10.1 255.255.255.0
      no shutdown`);
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.host('PC-N', { ip: '10.40.100.10/24', gw: '10.40.100.1' });
    L.host('PC-S', { ip: '10.60.10.10/24', gw: '10.60.10.1' });
  },
  checks: [
    { id: 'nbr-r1', title: 'R1 OSPF 이웃 3개', points: 2, type: 'ospfNeighbors', device: 'R1', count: 3 },
    { id: 'nbr-r2', title: 'R2 OSPF 이웃 3개', points: 2, type: 'ospfNeighbors', device: 'R2', count: 3 },
    { id: 'e2-r1', title: 'R1에 재분배 경로(O E2 10.50.0.0/16)', points: 2, type: 'route', device: 'R1', prefix: '10.50.0.0/16', code: 'O E2' },
    { id: 'stub-default', title: 'R4 stub 기본 경로(O*IA)', points: 3, type: 'route', device: 'R4', prefix: '0.0.0.0/0', code: 'O*IA' },
    { id: 'stub-ia', title: 'R4는 영역 간 경로(본사 서버 LAN)를 계속 받음', points: 2, type: 'route', device: 'R4', prefix: '10.20.100.0/24', code: 'O IA' },
    { id: 'stub-no-e2', title: 'R4는 외부 경로(E2) 없이 기본 경로 사용', points: 2, type: 'show', device: 'R4', command: 'show ip route ospf', match: String.raw`(?<!E2[\s\S]*)O\*IA\s+0\.0\.0\.0/0(?![\s\S]*E2)` },
    { id: 'tstub-default', title: 'R5 totally stubby 기본 경로(O*IA)', points: 3, type: 'route', device: 'R5', prefix: '0.0.0.0/0', code: 'O*IA' },
    { id: 'tstub-only', title: 'R5의 OSPF 경로는 기본 경로 하나뿐', points: 2, type: 'show', device: 'R5', command: 'show ip route ospf', match: String.raw`ospf\nO\*IA\s+0\.0\.0\.0/0[^\n]*\s*(?![\s\S])` },
    { id: 'summary', title: 'R3에 요약 경로 O IA 10.40.0.0/16', points: 3, type: 'route', device: 'R3', prefix: '10.40.0.0/16', code: 'O IA' },
    { id: 'no-specific', title: 'R3에는 영역 40 요약만 있고 상세 경로 없음', points: 2, type: 'show', device: 'R3', command: 'show ip route ospf', match: String.raw`(?<!10\.40\.\d+\.\d+/(24|30|32)[\s\S]*)O IA\s+10\.40\.0\.0/16(?![\s\S]*10\.40\.\d+\.\d+/(24|30|32))` },
    { id: 'cost-r1', title: 'R1 → 본사 서버 LAN 경로가 R2 경유', points: 3, type: 'show', device: 'R1', command: 'show ip route 10.20.100.0', match: String.raw`\* 10\.255\.0\.2, via GigabitEthernet0/0` },
    { id: 'cost-r3', title: 'R3 → 영역 40 요약 경로도 R2 경유(복귀 경로)', points: 2, type: 'show', device: 'R3', command: 'show ip route 10.40.0.0', match: String.raw`\* 10\.255\.0\.9, via GigabitEthernet0/1` },
    { id: 'trace', title: 'PC-N → SRV tracert가 R2 경유', points: 3, type: 'show', device: 'PC-N', command: 'tracert 10.20.100.10', match: '^\\s*3\\s.*10\\.255\\.0\\.2\\b' },
    { id: 'ping-s', title: 'PC-S → SRV ping', points: 2, type: 'ping', from: 'PC-S', to: '10.20.100.10' },
  ],
  solution: {
    config: {
      R1: `router ospf 1
        router-id 10.0.20.1
        network 10.255.0.0 0.0.0.3 area 0
        network 10.255.0.4 0.0.0.3 area 0
        network 10.255.0.12 0.0.0.3 area 40
        area 40 stub
        area 40 range 10.40.0.0 255.255.0.0
        interface g0/1
        ip ospf cost 100`,
      R2: `router ospf 1
        router-id 10.0.20.2
        network 10.255.0.0 0.0.0.3 area 0
        network 10.255.0.8 0.0.0.3 area 0
        network 10.255.0.16 0.0.0.3 area 60
        area 60 stub no-summary`,
      R3: `ip route 10.50.0.0 255.255.0.0 Null0
        router ospf 1
        router-id 10.0.20.3
        network 10.255.0.4 0.0.0.3 area 0
        network 10.255.0.8 0.0.0.3 area 0
        network 10.20.100.0 0.0.0.255 area 0
        passive-interface g0/2
        redistribute static subnets
        interface g0/0
        ip ospf cost 100`,
      R4: `router ospf 1
        router-id 10.0.40.1
        network 10.255.0.12 0.0.0.3 area 40
        network 10.40.0.0 0.0.255.255 area 40
        passive-interface g0/1
        area 40 stub`,
      R5: `router ospf 1
        router-id 10.0.60.1
        network 10.255.0.16 0.0.0.3 area 60
        network 10.60.10.0 0.0.0.255 area 60
        passive-interface g0/1
        area 60 stub`,
    },
  },
};
