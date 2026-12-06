// NC 2-1: OSPF NSSA(ASBR 재분배, N2 → E2 변환)와 virtual-link
export default {
  id: 'nc-02a-ospf-nssa-vlink',
  title: 'NC 2-1 — OSPF NSSA와 virtual-link',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 50,
  topics: ['OSPF NSSA', 'Type-7 LSA', 'N2/E2', 'virtual-link', 'redistribute static'],
  task: `[상황] 누리마켓 사내 OSPF 망이다. 기본 OSPF(프로세스 1)와 주소는 이미 설정되어 있다.
- 부산 물류센터 영역 30에는 R3 뒤에 OSPF를 쓰지 않는 설비 라우터 R6이 있다. R3은 정적 경로로 R6의 설비망 대역을 알고 있어야 하고, 영역 30은 외부 경로를 들일 수 있지만 다른 외부 경로(Type-5)는 받지 않는 NSSA 여야 한다.
- 새로 연 대전 지사(R5)는 영역 60으로 들어왔는데, 영역 0에 직접 붙지 않고 데이터센터 영역 40(R1–R4) 뒤에 있어 지금은 본사와 통신이 안 된다.

[주소]
| 장비 | 인터페이스 | 주소 | 영역 |
|---|---|---|---|
| R1 | Gi0/0 (R2) | 10.255.0.1/30 | 0 |
| R1 | Gi0/1 (R4) | 10.255.0.5/30 | 40 |
| R1 | Gi0/2 (본사 서버 LAN) | 10.20.100.1/24 | 0 |
| R2 | Gi0/0 (R1) | 10.255.0.2/30 | 0 |
| R2 | Gi0/1 (R3) | 10.255.0.9/30 | 30 |
| R3 | Gi0/0 (R2) | 10.255.0.10/30 | 30 |
| R3 | Gi0/1 (R6) | 10.255.0.13/30 | OSPF 아님 |
| R4 | Gi0/0 (R1) | 10.255.0.6/30 | 40 |
| R4 | Gi0/1 (R5) | 10.255.0.17/30 | 60 |
| R5 | Gi0/0 (R4) | 10.255.0.18/30 | 60 |
| R5 | Gi0/1 (대전 영업 LAN) | 10.60.10.1/24 | 60 |
| R6 | Gi0/0 (R3) | 10.255.0.14/30, 기본 경로 → R3 | |
| R6 | Lo1 / Lo2 (설비망 대역) | 10.30.200.1/24, 10.30.201.1/24 | |
| SRV | 본사 서버 | 10.20.100.20/24, GW 10.20.100.1 | |
| PC5 | 대전 PC | 10.60.10.10/24, GW 10.60.10.1 | |

라우터 ID: R1 10.0.20.1, R2 10.0.20.2, R3 10.0.30.1, R4 10.0.40.1, R5 10.0.60.1

[과제]
1. R2와 R3에서 영역 30을 NSSA로 바꾼다.
2. R3에 설비망 대역 10.30.200.0/24, 10.30.201.0/24로 가는 정적 경로(다음 홉 10.255.0.14)를 넣고, OSPF로 재분배한다(subnets 포함).
3. 영역 30 안에서는 이 경로가 O N2로, ABR 변환 뒤 백본과 다른 영역에서는 O E2로 보이는지 확인한다.
4. R1과 R4 사이에 영역 40을 통과하는 virtual-link를 만들어 영역 60을 백본에 잇는다.
5. PC5에서 본사 서버와 설비망 대역(10.30.200.1)까지 ping이 되는지 확인한다.

[확인]
- show ip ospf virtual-links, show ip ospf database nssa-external
- show ip route ospf (R2, R1, R5)`,
  build(L) {
    L.dev('router', 'R1', 450, 260);
    L.dev('router', 'R2', 250, 260);
    L.dev('router', 'R3', 250, 430);
    L.dev('router', 'R6', 250, 610);
    L.dev('router', 'R4', 650, 260);
    L.dev('router', 'R5', 850, 260);
    L.dev('server', 'SRV', 450, 90);
    L.dev('pc', 'PC5', 850, 440);
    L.link('R1', 'Gi0/0', 'R2', 'Gi0/0');
    L.link('R1', 'Gi0/1', 'R4', 'Gi0/0');
    L.link('R1', 'Gi0/2', 'SRV', 'Fa0');
    L.link('R2', 'Gi0/1', 'R3', 'Gi0/0');
    L.link('R3', 'Gi0/1', 'R6', 'Gi0/0');
    L.link('R4', 'Gi0/1', 'R5', 'Gi0/0');
    L.link('R5', 'Gi0/1', 'PC5', 'Fa0');
    L.cfg('R1', `hostname R1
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
      network 10.255.0.0 0.0.0.3 area 0
      network 10.20.100.0 0.0.0.255 area 0
      network 10.255.0.4 0.0.0.3 area 40
      passive-interface g0/2`);
    L.cfg('R2', `hostname R2
      interface g0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.20.2
      network 10.255.0.0 0.0.0.3 area 0
      network 10.255.0.8 0.0.0.3 area 30`);
    L.cfg('R3', `hostname R3
      interface g0/0
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.13 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.30.1
      network 10.255.0.8 0.0.0.3 area 30`);
    L.cfg('R4', `hostname R4
      interface g0/0
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.17 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.40.1
      network 10.255.0.4 0.0.0.3 area 40
      network 10.255.0.16 0.0.0.3 area 60`);
    L.cfg('R5', `hostname R5
      interface g0/0
      ip address 10.255.0.18 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.60.10.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.0.60.1
      network 10.255.0.16 0.0.0.3 area 60
      network 10.60.10.0 0.0.0.255 area 60
      passive-interface g0/1`);
    L.cfg('R6', `hostname R6
      interface g0/0
      ip address 10.255.0.14 255.255.255.252
      no shutdown
      interface lo1
      ip address 10.30.200.1 255.255.255.0
      interface lo2
      ip address 10.30.201.1 255.255.255.0
      ip route 0.0.0.0 0.0.0.0 10.255.0.13`);
    L.host('SRV', { ip: '10.20.100.20/24', gw: '10.20.100.1' });
    L.host('PC5', { ip: '10.60.10.10/24', gw: '10.60.10.1' });
  },
  checks: [
    { id: 'nssa-r3', title: 'R3 영역 30 NSSA', points: 1, type: 'config', device: 'R3', match: String.raw`^ area 30 nssa` },
    { id: 'n2-r2', title: 'R2에 O N2 10.30.200.0/24', points: 3, type: 'route', device: 'R2', prefix: '10.30.200.0/24', code: 'O N2' },
    { id: 'n2-r2b', title: 'R2에 O N2 10.30.201.0/24', points: 1, type: 'route', device: 'R2', prefix: '10.30.201.0/24', code: 'O N2' },
    { id: 'type7', title: 'R2 LSDB의 Type-7 LSA(광고 라우터 R3)', points: 2, type: 'show', device: 'R2', command: 'show ip ospf database nssa-external', match: String.raw`Type-7 AS External Link States \(Area 30\)[\s\S]*10\.30\.200\.0\s+10\.0\.30\.1` },
    { id: 'e2-r1', title: 'R1에 변환된 O E2 10.30.200.0/24', points: 3, type: 'route', device: 'R1', prefix: '10.30.200.0/24', code: 'O E2' },
    { id: 'vl-r1', title: 'R1 virtual-link 10.0.40.1 up', points: 3, type: 'show', device: 'R1', command: 'show ip ospf virtual-links', match: String.raw`Virtual Link OSPF_VL\d+ to router 10\.0\.40\.1 is up` },
    { id: 'vl-r4', title: 'R4 virtual-link 10.0.20.1 up', points: 2, type: 'show', device: 'R4', command: 'show ip ospf virtual-links', match: String.raw`Virtual Link OSPF_VL\d+ to router 10\.0\.20\.1 is up` },
    { id: 'ia-r5', title: 'R5에 본사 서버 LAN(O IA 10.20.100.0/24)', points: 3, type: 'route', device: 'R5', prefix: '10.20.100.0/24', code: 'O IA' },
    { id: 'ia-r1', title: 'R1에 대전 LAN(O IA 10.60.10.0/24)', points: 2, type: 'route', device: 'R1', prefix: '10.60.10.0/24', code: 'O IA' },
    { id: 'e2-r5', title: 'R5에 O E2 10.30.201.0/24', points: 2, type: 'route', device: 'R5', prefix: '10.30.201.0/24', code: 'O E2' },
    { id: 'ping-srv', title: 'PC5 → 본사 서버', points: 2, type: 'ping', from: 'PC5', to: '10.20.100.20' },
    { id: 'ping-fac', title: 'PC5 → 설비망 대역 10.30.200.1', points: 3, type: 'ping', from: 'PC5', to: '10.30.200.1' },
    { id: 'ping-srv-fac', title: 'SRV → 설비망 대역 10.30.201.1', points: 2, type: 'ping', from: 'SRV', to: '10.30.201.1' },
  ],
  solution: {
    config: {
      R1: `router ospf 1
        area 40 virtual-link 10.0.40.1`,
      R2: `router ospf 1
        area 30 nssa`,
      R3: `ip route 10.30.200.0 255.255.255.0 10.255.0.14
        ip route 10.30.201.0 255.255.255.0 10.255.0.14
        router ospf 1
        area 30 nssa
        redistribute static subnets`,
      R4: `router ospf 1
        area 40 virtual-link 10.0.20.1`,
    },
  },
};
