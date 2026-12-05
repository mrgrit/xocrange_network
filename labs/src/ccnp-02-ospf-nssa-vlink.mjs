// CCNP 02: OSPF NSSA(ASBR 재분배, N2 → E2 변환)와 virtual-link
export default {
  id: 'ccnp-02-ospf-nssa-vlink',
  title: 'CCNP 02 — OSPF NSSA와 virtual-link',
  track: 'CCNP',
  level: 3,
  minutes: 50,
  topics: ['OSPF NSSA', 'Type-7 LSA', 'N2/E2', 'virtual-link', 'redistribute static'],
  task: `[상황] 식품 제조사 "늘봄식품"의 OSPF 망이다. 기본 OSPF(프로세스 1)와 주소는 이미 설정되어 있다.
- 공장 영역 1 에는 R3 뒤에 OSPF 를 쓰지 않는 설비 라우터 R6 이 있다. R3 은 정적 경로로 R6 의 설비 대역을 알고 있어야 하고, 영역 1 은 외부 경로를 들일 수 있지만 다른 외부 경로(Type-5)는 받지 않는 NSSA 여야 한다.
- 새로 인수한 물류 센터(R5)는 영역 4 로 들어왔는데, 영역 0 에 직접 붙지 않고 영역 3(R1–R4) 뒤에 있어 지금은 본사와 통신이 안 된다.

[주소]
| 장비 | 인터페이스 | 주소 | 영역 |
|---|---|---|---|
| R1 | Gi0/0 (R2) | 10.50.12.1/30 | 0 |
| R1 | Gi0/1 (R4) | 10.53.14.1/30 | 3 |
| R1 | Gi0/2 (본사 LAN) | 10.50.0.1/24 | 0 |
| R2 | Gi0/0 (R1) | 10.50.12.2/30 | 0 |
| R2 | Gi0/1 (R3) | 10.51.23.1/30 | 1 |
| R3 | Gi0/0 (R2) | 10.51.23.2/30 | 1 |
| R3 | Gi0/1 (R6) | 10.51.36.1/30 | OSPF 아님 |
| R4 | Gi0/0 (R1) | 10.53.14.2/30 | 3 |
| R4 | Gi0/1 (R5) | 10.54.45.1/30 | 4 |
| R5 | Gi0/0 (R4) | 10.54.45.2/30 | 4 |
| R5 | Gi0/1 (물류 LAN) | 10.54.5.1/24 | 4 |
| R6 | Gi0/0 (R3) | 10.51.36.2/30, 기본 경로 → R3 | |
| R6 | Lo1 / Lo2 (설비 대역) | 172.20.8.1/24, 172.20.9.1/24 | |
| SRV | 본사 서버 | 10.50.0.20/24, GW 10.50.0.1 | |
| PC5 | 물류 PC | 10.54.5.10/24, GW 10.54.5.1 | |

라우터 ID: R1 1.1.1.1, R2 2.2.2.2, R3 3.3.3.3, R4 4.4.4.4, R5 5.5.5.5

[과제]
1. R2 와 R3 에서 영역 1 을 NSSA 로 바꾼다.
2. R3 에 설비 대역 172.20.8.0/24, 172.20.9.0/24 로 가는 정적 경로(다음 홉 10.51.36.2)를 넣고, OSPF 로 재분배한다(subnets 포함).
3. 영역 1 안에서는 이 경로가 O N2 로, ABR 변환 뒤 백본과 다른 영역에서는 O E2 로 보이는지 확인한다.
4. R1 과 R4 사이에 영역 3 을 통과하는 virtual-link 를 만들어 영역 4 를 백본에 잇는다.
5. PC5 에서 본사 서버와 설비 대역(172.20.8.1)까지 ping 이 되는지 확인한다.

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
      ip address 10.50.12.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.53.14.1 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.50.0.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 1.1.1.1
      network 10.50.12.0 0.0.0.3 area 0
      network 10.50.0.0 0.0.0.255 area 0
      network 10.53.14.0 0.0.0.3 area 3
      passive-interface g0/2`);
    L.cfg('R2', `hostname R2
      interface g0/0
      ip address 10.50.12.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.51.23.1 255.255.255.252
      no shutdown
      router ospf 1
      router-id 2.2.2.2
      network 10.50.12.0 0.0.0.3 area 0
      network 10.51.23.0 0.0.0.3 area 1`);
    L.cfg('R3', `hostname R3
      interface g0/0
      ip address 10.51.23.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.51.36.1 255.255.255.252
      no shutdown
      router ospf 1
      router-id 3.3.3.3
      network 10.51.23.0 0.0.0.3 area 1`);
    L.cfg('R4', `hostname R4
      interface g0/0
      ip address 10.53.14.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.54.45.1 255.255.255.252
      no shutdown
      router ospf 1
      router-id 4.4.4.4
      network 10.53.14.0 0.0.0.3 area 3
      network 10.54.45.0 0.0.0.3 area 4`);
    L.cfg('R5', `hostname R5
      interface g0/0
      ip address 10.54.45.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.54.5.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 5.5.5.5
      network 10.54.45.0 0.0.0.3 area 4
      network 10.54.5.0 0.0.0.255 area 4
      passive-interface g0/1`);
    L.cfg('R6', `hostname R6
      interface g0/0
      ip address 10.51.36.2 255.255.255.252
      no shutdown
      interface lo1
      ip address 172.20.8.1 255.255.255.0
      interface lo2
      ip address 172.20.9.1 255.255.255.0
      ip route 0.0.0.0 0.0.0.0 10.51.36.1`);
    L.host('SRV', { ip: '10.50.0.20/24', gw: '10.50.0.1' });
    L.host('PC5', { ip: '10.54.5.10/24', gw: '10.54.5.1' });
  },
  checks: [
    { id: 'nssa-r3', title: 'R3 영역 1 NSSA', points: 1, type: 'config', device: 'R3', match: String.raw`^ area 1 nssa` },
    { id: 'n2-r2', title: 'R2 에 O N2 172.20.8.0/24', points: 3, type: 'route', device: 'R2', prefix: '172.20.8.0/24', code: 'O N2' },
    { id: 'n2-r2b', title: 'R2 에 O N2 172.20.9.0/24', points: 1, type: 'route', device: 'R2', prefix: '172.20.9.0/24', code: 'O N2' },
    { id: 'type7', title: 'R2 LSDB 의 Type-7 LSA(광고 라우터 R3)', points: 2, type: 'show', device: 'R2', command: 'show ip ospf database nssa-external', match: String.raw`Type-7 AS External Link States \(Area 1\)[\s\S]*172\.20\.8\.0\s+3\.3\.3\.3` },
    { id: 'e2-r1', title: 'R1 에 변환된 O E2 172.20.8.0/24', points: 3, type: 'route', device: 'R1', prefix: '172.20.8.0/24', code: 'O E2' },
    { id: 'vl-r1', title: 'R1 virtual-link 4.4.4.4 up', points: 3, type: 'show', device: 'R1', command: 'show ip ospf virtual-links', match: String.raw`Virtual Link OSPF_VL\d+ to router 4\.4\.4\.4 is up` },
    { id: 'vl-r4', title: 'R4 virtual-link 1.1.1.1 up', points: 2, type: 'show', device: 'R4', command: 'show ip ospf virtual-links', match: String.raw`Virtual Link OSPF_VL\d+ to router 1\.1\.1\.1 is up` },
    { id: 'ia-r5', title: 'R5 에 본사 LAN(O IA 10.50.0.0/24)', points: 3, type: 'route', device: 'R5', prefix: '10.50.0.0/24', code: 'O IA' },
    { id: 'ia-r1', title: 'R1 에 물류 LAN(O IA 10.54.5.0/24)', points: 2, type: 'route', device: 'R1', prefix: '10.54.5.0/24', code: 'O IA' },
    { id: 'e2-r5', title: 'R5 에 O E2 172.20.9.0/24', points: 2, type: 'route', device: 'R5', prefix: '172.20.9.0/24', code: 'O E2' },
    { id: 'ping-srv', title: 'PC5 → 본사 서버', points: 2, type: 'ping', from: 'PC5', to: '10.50.0.20' },
    { id: 'ping-fac', title: 'PC5 → 설비 대역 172.20.8.1', points: 3, type: 'ping', from: 'PC5', to: '172.20.8.1' },
    { id: 'ping-srv-fac', title: 'SRV → 설비 대역 172.20.9.1', points: 2, type: 'ping', from: 'SRV', to: '172.20.9.1' },
  ],
  solution: {
    config: {
      R1: `router ospf 1
        area 3 virtual-link 4.4.4.4`,
      R2: `router ospf 1
        area 1 nssa`,
      R3: `ip route 172.20.8.0 255.255.255.0 10.51.36.2
        ip route 172.20.9.0 255.255.255.0 10.51.36.2
        router ospf 1
        area 1 nssa
        redistribute static subnets`,
      R4: `router ospf 1
        area 3 virtual-link 1.1.1.1`,
    },
  },
};
