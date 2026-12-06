// NC 1-2: 누리마켓 단일 영역 OSPF를 영역 0·40·60으로 나누기 — ABR 요약, totally stubby, area default-cost
// 시작 상태: 모든 인터페이스가 영역 0(NB 정답 수준). 정답 상태는 nc-02b-busan-nssa가 참고하는 영역 설계다.
export default {
  id: 'nc-01b-areas',
  title: 'NC 1-2 — 누리마켓 데이터센터와 지사 영역 설계',
  track: 'NC 엔터프라이즈 라우팅',
  level: 2,
  minutes: 50,
  topics: ['OSPF 다중 영역', 'ABR', 'area range', 'totally stubby', 'area default-cost', 'show ip route ospf'],
  task: `[상황] 데이터센터(DC-R1)와 대전 지사(DJ-R1)가 개통되었다. 지금은 모든 라우터가 OSPF 영역 0 하나에 들어 있어서, 대전 지사 라우터까지 데이터센터 서버 대역과 루프백이 한 줄씩 다 실린다. 운영팀 지적에 따라 영역을 나눈다. 인터페이스 주소와 단일 영역 OSPF는 이미 설정되어 있고, 지금도 모든 PC와 서버 사이 ping은 된다.

[주소]
| 장비 | 인터페이스 | 주소 | 바꾼 뒤 영역 |
|---|---|---|---|
| HQ-R1 | Lo0 | 10.0.20.1/32 | 0 |
| HQ-R1 | Gi0/0 (HQ-D1) | 10.255.0.1/30 | 0 |
| HQ-R1 | Gi0/1 (DJ-R1) | 10.255.0.5/30 | 60 |
| HQ-R1 | Gi0/2 (본사 서버 LAN) | 10.20.100.1/24 | 0 |
| HQ-D1 | Lo0 | 10.0.20.2/32 | 0 |
| HQ-D1 | Gi0/1 (HQ-R1) | 10.255.0.2/30 | 0 |
| HQ-D1 | Gi0/2 (DC-R1) | 10.255.0.9/30 | 40 |
| HQ-D1 | Vlan10 (본사 영업 LAN) | 10.20.10.1/24 | 0 |
| DC-R1 | Gi0/0 (HQ-D1) | 10.255.0.10/30 | 40 |
| DC-R1 | Gi0/1 (데이터센터 서버 LAN) | 10.40.100.1/24 | 40 |
| DC-R1 | Lo0 / Lo1 / Lo2 | 10.0.40.1/32, 10.40.101.1/24, 10.40.102.1/24 | 40 |
| DJ-R1 | Gi0/0 (HQ-R1) | 10.255.0.6/30 | 60 |
| DJ-R1 | Gi0/1 (대전 영업 LAN) | 10.60.10.1/24 | 60 |
| DJ-R1 | Lo0 | 10.0.60.1/32 | 60 |
| SRV / DC-SRV | 서버 | 10.20.100.10/24, 10.40.100.10/24 | |
| PC-HQ / PC-DJ | PC | 10.20.10.10/24, 10.60.10.10/24 | |

[과제]
1. 바꾸기 전에 DJ-R1의 show ip route ospf 줄 수를 기록한다.
2. HQ-D1과 DC-R1 사이 링크와 DC-R1의 모든 인터페이스를 영역 40으로 옮긴다. HQ-D1은 영역 0과 40의 ABR이 된다.
3. HQ-D1은 영역 40의 데이터센터 대역(10.40.100.0~10.40.102.0)을 사이트 대역 10.40.0.0/16 하나로 요약해 영역 0에 알린다.
4. HQ-R1과 DJ-R1 사이 링크와 DJ-R1의 모든 인터페이스를 영역 60으로 옮긴다. HQ-R1은 영역 0과 60의 ABR이 된다.
5. 영역 60을 totally stubby 영역으로 만든다. DJ-R1은 OSPF 경로로 기본 경로 하나만 받아야 한다.
6. ABR이 영역 60에 내려보내는 기본 경로의 비용을 50으로 정한다.
7. 바꾼 뒤 DJ-R1의 show ip route ospf 줄 수를 다시 세어 1번 기록과 비교한다.

[확인]
- show ip ospf neighbor, show ip route ospf (HQ-R1, HQ-D1, DJ-R1)
- HQ-R1에 데이터센터 대역이 O IA 10.40.0.0/16 한 줄로만 보이는지
- DJ-R1의 기본 경로 비용(대괄호 안 두 번째 숫자)
- PC-DJ, PC-HQ에서 DC-SRV(10.40.100.10)로 ping`,
  build(L) {
    L.dev('router', 'HQ-R1', 400, 120);
    L.dev('server', 'SRV', 650, 120);
    L.dev('l3switch', 'HQ-D1', 250, 300);
    L.dev('pc', 'PC-HQ', 80, 300);
    L.dev('router', 'DC-R1', 250, 480);
    L.dev('server', 'DC-SRV', 250, 640);
    L.dev('router', 'DJ-R1', 600, 300);
    L.dev('pc', 'PC-DJ', 600, 480);
    L.link('HQ-R1', 'Gi0/0', 'HQ-D1', 'Gi0/1');
    L.link('HQ-R1', 'Gi0/1', 'DJ-R1', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/2', 'SRV', 'Fa0');
    L.link('HQ-D1', 'Gi0/2', 'DC-R1', 'Gi0/0');
    L.link('HQ-D1', 'Fa0/1', 'PC-HQ', 'Fa0');
    L.link('DC-R1', 'Gi0/1', 'DC-SRV', 'Fa0');
    L.link('DJ-R1', 'Gi0/1', 'PC-DJ', 'Fa0');
    L.cfg('HQ-R1', `hostname HQ-R1
      interface lo0
      ip address 10.0.20.1 255.255.255.255
      interface g0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.0.20.1
      passive-interface g0/2
      network 10.0.20.1 0.0.0.0 area 0
      network 10.255.0.0 0.0.0.3 area 0
      network 10.255.0.4 0.0.0.3 area 0
      network 10.20.100.0 0.0.0.255 area 0`);
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      vlan 10
      name SALES
      interface fa0/1
      switchport mode access
      switchport access vlan 10
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface lo0
      ip address 10.0.20.2 255.255.255.255
      interface g0/1
      no switchport
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface g0/2
      no switchport
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.20.2
      passive-interface vlan 10
      network 10.0.20.2 0.0.0.0 area 0
      network 10.255.0.0 0.0.0.3 area 0
      network 10.255.0.8 0.0.0.3 area 0
      network 10.20.10.0 0.0.0.255 area 0`);
    L.cfg('DC-R1', `hostname DC-R1
      interface lo0
      ip address 10.0.40.1 255.255.255.255
      interface lo1
      ip address 10.40.101.1 255.255.255.0
      interface lo2
      ip address 10.40.102.1 255.255.255.0
      interface g0/0
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.40.100.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.0.40.1
      passive-interface g0/1
      network 10.0.40.1 0.0.0.0 area 0
      network 10.255.0.8 0.0.0.3 area 0
      network 10.40.0.0 0.0.255.255 area 0`);
    L.cfg('DJ-R1', `hostname DJ-R1
      interface lo0
      ip address 10.0.60.1 255.255.255.255
      interface g0/0
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.60.10.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.0.60.1
      passive-interface g0/1
      network 10.0.60.1 0.0.0.0 area 0
      network 10.255.0.4 0.0.0.3 area 0
      network 10.60.10.0 0.0.0.255 area 0`);
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.host('DC-SRV', { ip: '10.40.100.10/24', gw: '10.40.100.1' });
    L.host('PC-HQ', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-DJ', { ip: '10.60.10.10/24', gw: '10.60.10.1' });
  },
  checks: [
    { id: 'nbr-d1', title: 'HQ-D1 OSPF 이웃 2개(영역 0, 40)', points: 2, type: 'ospfNeighbors', device: 'HQ-D1', count: 2 },
    { id: 'nbr-dj', title: 'DJ-R1 OSPF 이웃 1개(영역 60 종류 일치)', points: 2, type: 'ospfNeighbors', device: 'DJ-R1', count: 1 },
    { id: 'area40', title: 'HQ-D1에서 데이터센터 서버 LAN이 영역 내부 경로(O)', points: 2, type: 'show', device: 'HQ-D1', command: 'show ip route ospf', match: String.raw`^O\s+10\.40\.100\.0/24` },
    { id: 'summary', title: 'HQ-R1에 요약 경로 O IA 10.40.0.0/16', points: 3, type: 'route', device: 'HQ-R1', prefix: '10.40.0.0/16', code: 'O IA' },
    { id: 'no-specific', title: 'HQ-R1에 10.40 대역 상세 경로(/24, /32) 없음', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip route ospf', match: String.raw`10\.40\.\d+\.\d+/(24|32)`, absent: true },
    { id: 'dc-ia', title: 'DC-R1은 본사 영업 LAN을 영역 간 경로(O IA)로 받음', points: 1, type: 'route', device: 'DC-R1', prefix: '10.20.10.0/24', code: 'O IA' },
    { id: 'dj-default', title: 'DJ-R1 기본 경로 O*IA', points: 2, type: 'route', device: 'DJ-R1', prefix: '0.0.0.0/0', code: 'O*IA' },
    { id: 'dj-only', title: 'DJ-R1의 OSPF 경로는 기본 경로 한 줄뿐', points: 3, type: 'show', device: 'DJ-R1', command: 'show ip route ospf', match: String.raw`ospf\nO\*IA\s+0\.0\.0\.0/0[^\n]*\s*(?![\s\S])` },
    { id: 'dj-cost', title: 'DJ-R1 기본 경로 비용 51(default-cost 50 + 링크 1)', points: 2, type: 'show', device: 'DJ-R1', command: 'show ip route ospf', match: String.raw`O\*IA\s+0\.0\.0\.0/0 \[110/51\]` },
    { id: 'ping-dj', title: 'PC-DJ → DC-SRV', points: 2, type: 'ping', from: 'PC-DJ', to: '10.40.100.10' },
    { id: 'ping-hq', title: 'PC-HQ → DC-SRV', points: 1, type: 'ping', from: 'PC-HQ', to: '10.40.100.10' },
    { id: 'ping-srv', title: 'PC-DJ → 본사 SRV', points: 1, type: 'ping', from: 'PC-DJ', to: '10.20.100.10' },
  ],
  solution: {
    config: {
      'HQ-D1': `router ospf 1
        no network 10.255.0.8 0.0.0.3 area 0
        network 10.255.0.8 0.0.0.3 area 40
        area 40 range 10.40.0.0 255.255.0.0`,
      'DC-R1': `router ospf 1
        no network 10.0.40.1 0.0.0.0 area 0
        no network 10.255.0.8 0.0.0.3 area 0
        no network 10.40.0.0 0.0.255.255 area 0
        network 10.0.40.1 0.0.0.0 area 40
        network 10.255.0.8 0.0.0.3 area 40
        network 10.40.0.0 0.0.255.255 area 40`,
      'HQ-R1': `router ospf 1
        no network 10.255.0.4 0.0.0.3 area 0
        network 10.255.0.4 0.0.0.3 area 60
        area 60 stub no-summary
        area 60 default-cost 50`,
      'DJ-R1': `router ospf 1
        no network 10.0.60.1 0.0.0.0 area 0
        no network 10.255.0.4 0.0.0.3 area 0
        no network 10.60.10.0 0.0.0.255 area 0
        network 10.0.60.1 0.0.0.0 area 60
        network 10.255.0.4 0.0.0.3 area 60
        network 10.60.10.0 0.0.0.255 area 60
        area 60 stub`,
    },
  },
};
