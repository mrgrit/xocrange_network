// NC 2-2: 부산 설비망 — totally stubby 영역 30을 NSSA no-summary로 바꾸고 ASBR(BS-R2)에서 /23 요약
// 시작 상태: 1장(nc-01b)과 같은 원칙으로 지사 영역 30이 totally stubby. FAC은 OSPF를 쓰지 않는 설비 라우터(고정).
// 엔진 주의: stub 영역 안 ASBR의 재분배 경로가 영역 0에 E2로 새는 엔진 빈 곳(src/engine/l3.js)이 있어,
// "영역 0에 E2가 보인다"만으로는 NSSA를 증명하지 못한다. 그래서 ABR(BS-R1)의 N2 코드와 영역 종류 설정을 함께 채점한다.
export default {
  id: 'nc-02b-busan-nssa',
  title: 'NC 2-2 — 부산 설비망 NSSA와 ASBR 요약',
  track: 'NC 엔터프라이즈 라우팅',
  level: 2,
  minutes: 45,
  topics: ['NSSA', 'nssa no-summary', 'Type 7 LSA', 'O N2', 'O E2', 'summary-address', 'redistribute static'],
  task: `[상황] 부산 물류센터에 분류기 설비 컨트롤러 FAC이 들어왔다. FAC은 OSPF를 쓰지 못하고, 설비 대역 두 개(10.30.200.0/24, 10.30.201.0/24)를 가지고 있다. 본사 관제 서버 MON이 이 두 대역에 접속해야 한다. 부산 영역 30은 지금 totally stubby 영역이고, 지사 라우터의 경로를 작게 유지하는 원칙은 그대로 지켜야 한다. FAC은 이미 설정되어 있고(BS-R2 쪽 기본 경로만 있음) 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 영역 |
|---|---|---|---|
| HQ-R1 | Gi0/1 (BS-R1) | 10.255.0.13/30 | 0 |
| HQ-R1 | Gi0/2 (본사 서버 LAN) | 10.20.100.1/24 | 0 |
| BS-R1 | Gi0/0 (HQ-R1) | 10.255.0.14/30 | 0 |
| BS-R1 | Gi0/1 (BS-R2) | 10.255.0.17/30 | 30 |
| BS-R2 | Gi0/0 (BS-R1) | 10.255.0.18/30 | 30 |
| BS-R2 | Gi0/2 (부산 영업 LAN) | 10.30.10.1/24 | 30 |
| BS-R2 | Gi0/1 (FAC) | 10.255.0.21/30 | OSPF 밖 |
| FAC | Gi0/0 (BS-R2) | 10.255.0.22/30 | 설비 라우터 |
| FAC | Lo1 / Lo2 | 10.30.200.1/24, 10.30.201.1/24 | 설비 대역 |
| MON | 본사 관제 서버 | 10.20.100.20/24, GW 10.20.100.1 | |
| PC-BS | 부산 PC | 10.30.10.10/24, GW 10.30.10.1 | |

라우터 ID: HQ-R1 10.0.20.1, BS-R1 10.0.30.1, BS-R2 10.0.30.2

[과제]
1. 바꾸기 전에 HQ-R1, BS-R1, BS-R2의 show ip route ospf를 기록한다.
2. 영역 30을 NSSA로 바꾼다. 영역 간 경로를 막던 totally stubby의 성질은 유지해서, BS-R2는 영역 밖 경로를 기본 경로 하나로만 받아야 한다.
3. BS-R2에서 FAC 뒤 설비 대역 두 개로 가는 정적 경로를 만들고 OSPF로 재분배한다.
4. BS-R2는 설비 대역 두 개를 10.30.200.0/23 한 줄로 요약해 알린다.
5. 1번 기록과 비교해 세 라우터에서 설비 대역이 어떤 코드로, 몇 줄로 보이는지 정리한다.

[확인]
- show ip ospf neighbor, show ip route ospf (세 라우터)
- show ip ospf database nssa-external (BS-R1)
- MON에서 10.30.200.1, 10.30.201.1로 ping`,
  build(L) {
    L.dev('router', 'HQ-R1', 200, 150);
    L.dev('server', 'MON', 200, 330);
    L.dev('router', 'BS-R1', 450, 150);
    L.dev('router', 'BS-R2', 700, 150);
    L.dev('pc', 'PC-BS', 700, 330);
    L.dev('router', 'FAC', 920, 150);
    L.link('HQ-R1', 'Gi0/1', 'BS-R1', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/2', 'MON', 'Fa0');
    L.link('BS-R1', 'Gi0/1', 'BS-R2', 'Gi0/0');
    L.link('BS-R2', 'Gi0/1', 'FAC', 'Gi0/0');
    L.link('BS-R2', 'Gi0/2', 'PC-BS', 'Fa0');
    L.cfg('HQ-R1', `hostname HQ-R1
      interface g0/1
      ip address 10.255.0.13 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.0.20.1
      passive-interface g0/2
      network 10.255.0.12 0.0.0.3 area 0
      network 10.20.100.0 0.0.0.255 area 0`);
    L.cfg('BS-R1', `hostname BS-R1
      interface g0/0
      ip address 10.255.0.14 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.17 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.30.1
      network 10.255.0.12 0.0.0.3 area 0
      network 10.255.0.16 0.0.0.3 area 30
      area 30 stub no-summary`);
    L.cfg('BS-R2', `hostname BS-R2
      interface g0/0
      ip address 10.255.0.18 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.21 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.30.10.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.0.30.2
      passive-interface g0/2
      network 10.255.0.16 0.0.0.3 area 30
      network 10.30.10.0 0.0.0.255 area 30
      area 30 stub`);
    L.cfg('FAC', `hostname FAC
      interface g0/0
      ip address 10.255.0.22 255.255.255.252
      no shutdown
      interface lo1
      ip address 10.30.200.1 255.255.255.0
      interface lo2
      ip address 10.30.201.1 255.255.255.0
      ip route 0.0.0.0 0.0.0.0 10.255.0.21`);
    L.host('MON', { ip: '10.20.100.20/24', gw: '10.20.100.1' });
    L.host('PC-BS', { ip: '10.30.10.10/24', gw: '10.30.10.1' });
  },
  checks: [
    { id: 'nbr', title: 'BS-R1 OSPF 이웃 2개(영역 30 종류 일치)', points: 2, type: 'ospfNeighbors', device: 'BS-R1', count: 2 },
    { id: 'nssa-cfg', title: 'BS-R1 영역 30은 NSSA no-summary', points: 2, type: 'config', device: 'BS-R1', match: String.raw`^ area 30 nssa no-summary` },
    { id: 'static', title: 'BS-R2에 설비 대역 정적 경로 두 개', points: 1, type: 'show', device: 'BS-R2', command: 'show ip route static', match: String.raw`S\s+10\.30\.200\.0/24[\s\S]*S\s+10\.30\.201\.0/24` },
    { id: 'n2', title: 'BS-R1에 O N2 10.30.200.0/23', points: 3, type: 'route', device: 'BS-R1', prefix: '10.30.200.0/23', code: 'O N2' },
    { id: 'e2', title: 'HQ-R1에 O E2 10.30.200.0/23', points: 3, type: 'route', device: 'HQ-R1', prefix: '10.30.200.0/23', code: 'O E2' },
    { id: 'no-24', title: '영역 0(HQ-R1)에 설비 /24 두 줄 없음', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip route ospf', match: String.raw`10\.30\.20[01]\.0/24`, absent: true },
    { id: 'bs1-no-24', title: 'BS-R1에도 설비 /24 없음(ASBR에서 요약)', points: 1, type: 'show', device: 'BS-R1', command: 'show ip route ospf', match: String.raw`10\.30\.20[01]\.0/24`, absent: true },
    { id: 'bs2-default', title: 'BS-R2 기본 경로 O*IA', points: 1, type: 'route', device: 'BS-R2', prefix: '0.0.0.0/0', code: 'O*IA' },
    { id: 'bs2-only', title: 'BS-R2에 영역 간·외부 경로(O IA, E, N) 없음', points: 2, type: 'show', device: 'BS-R2', command: 'show ip route ospf', match: String.raw`^O\s(IA|E1|E2|N1|N2)\s`, absent: true },
    { id: 'hq-bs', title: 'HQ-R1은 부산 영업 LAN을 O IA로 받음', points: 1, type: 'route', device: 'HQ-R1', prefix: '10.30.10.0/24', code: 'O IA' },
    { id: 'ping-200', title: 'MON → 10.30.200.1', points: 2, type: 'ping', from: 'MON', to: '10.30.200.1' },
    { id: 'ping-201', title: 'MON → 10.30.201.1', points: 1, type: 'ping', from: 'MON', to: '10.30.201.1' },
    { id: 'ping-bs', title: 'PC-BS → MON', points: 1, type: 'ping', from: 'PC-BS', to: '10.20.100.20' },
  ],
  solution: {
    config: {
      'BS-R1': `router ospf 1
        no area 30 stub
        area 30 nssa no-summary`,
      'BS-R2': `ip route 10.30.200.0 255.255.255.0 10.255.0.22
        ip route 10.30.201.0 255.255.255.0 10.255.0.22
        router ospf 1
        no area 30 stub
        area 30 nssa
        redistribute static subnets
        summary-address 10.30.200.0 255.255.254.0`,
    },
  },
};
