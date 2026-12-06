// NC 10-3: 새 접근 스위치 뒤 부하 분산 장애(고장 진단 랩) — MST 리전 경계와 HSRP·루트 정렬
// 주입한 고장(지문에는 쓰지 않음): HQ-A2만 MST 리비전 2(나머지 3) → 리전 경계(Bound), HQ-A2가 MST2 루트를 자신으로 봄.
// VLAN 30·40의 HSRP Active가 HQ-D1(우선순위 110)이라 MST2 루트(HQ-D2)와 어긋남.
const VLANS = `vlan 10
  name SALES
  vlan 20
  name DEV
  vlan 30
  name OFFICE
  vlan 40
  name GUEST
  vlan 100
  name SERVER`;
const mst = (rev) => `spanning-tree mode mst
  spanning-tree mst configuration
  name NURI
  revision ${rev}
  instance 1 vlan 10,20
  instance 2 vlan 30,40
  exit`;
const svi = (n, v, prio) => `interface vlan ${v}
  ip address 10.20.${v}.${n} 255.255.255.0
  standby ${v} ip 10.20.${v}.1
  ${prio ? `standby ${v} priority ${prio}` : ''}
  standby ${v} preempt
  no shutdown`;

export default {
  id: 'nc-10c-mst-region-ts',
  title: 'NC 10-3 — 새 접근 스위치 뒤 부하 분산 장애',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 40,
  topics: ['MST 리전', '리전 경계(Bound)', 'MST 리비전', 'HSRP 우선순위', '루트·게이트웨이 정렬', 'show spanning-tree mst', '장애 기록'],
  task: `[티켓] "새로 단 접근 스위치 HQ-A2 아래 VLAN 30 사용자 트래픽이 모두 HQ-D1 쪽으로만 나감. HQ-D1 업링크 사용률이 한쪽으로 쏠림. 통신 자체는 됨."

[상황] 본사 분배 스위치 HQ-D1·HQ-D2(L3 스위치)와 접근 스위치 HQ-A1·HQ-A2는 MST를 쓴다. 설계 기준은 다음과 같다.
- MST 리전 이름 NURI, 리비전 3, 인스턴스 1 = VLAN 10·20, 인스턴스 2 = VLAN 30·40 (VLAN 100은 인스턴스 0)
- 인스턴스 0·1의 루트는 HQ-D1, 인스턴스 2의 루트는 HQ-D2
- 각 VLAN의 HSRP Active는 그 VLAN이 속한 인스턴스의 루트 스위치(게이트웨이 .1은 가상 주소, HQ-D1 .2, HQ-D2 .3, 그룹 번호 = VLAN 번호)
HQ-A2는 설치 기사가 설정 파일을 넣어 달았다. 트렁크와 VLAN, SVI 주소는 맞게 되어 있다.

[주소]
| 장비 | 연결 | 비고 |
|---|---|---|
| HQ-D1–HQ-D2 | Gi0/1–Gi0/1 | 트렁크 |
| HQ-A1 | Fa0/23 → HQ-D1 Fa0/1, Fa0/24 → HQ-D2 Fa0/1 | 트렁크 |
| HQ-A2 | Fa0/23 → HQ-D1 Fa0/2, Fa0/24 → HQ-D2 Fa0/2 | 트렁크 |
| PC20 / PC40 / SRV | HQ-A1 Fa0/1, Fa0/2, Fa0/10 | 10.20.20.10, 10.20.40.10, 10.20.100.10 /24 |
| PC10 / PC30 | HQ-A2 Fa0/1, Fa0/3 | 10.20.10.10, 10.20.30.10 /24 |

[과제]
1. PC30에서 SRV(10.20.100.10)로 tracert 해서 첫 홉이 어느 분배 스위치인지 기록한다.
2. HQ-A2에서 show spanning-tree mst 2와 show spanning-tree mst configuration을 보고 다른 스위치와 비교해 원인을 찾는다.
3. HQ-D1·HQ-D2에서 show standby brief로 VLAN별 Active를 설계 기준과 비교한다.
4. 설계 기준에 맞게 고치고, 장애 기록(증상, 확인 결과, 원인, 조치)을 작성한다.

[확인]
- HQ-A2: show spanning-tree mst 2 (HQ-D2 쪽 포트가 Root FWD, Bound 표시 없음)
- HQ-D1, HQ-D2: show standby brief
- PC30, PC10: tracert 10.20.100.10, ping 10.20.100.10`,
  build(L) {
    L.dev('l3switch', 'HQ-D1', 280, 120);
    L.dev('l3switch', 'HQ-D2', 620, 120);
    L.dev('switch', 'HQ-A1', 280, 380);
    L.dev('switch', 'HQ-A2', 620, 380);
    L.dev('pc', 'PC20', 120, 580);
    L.dev('pc', 'PC40', 260, 580);
    L.dev('server', 'SRV', 400, 580);
    L.dev('pc', 'PC10', 560, 580);
    L.dev('pc', 'PC30', 720, 580);
    L.link('HQ-D1', 'Gi0/1', 'HQ-D2', 'Gi0/1');
    L.link('HQ-A1', 'Fa0/23', 'HQ-D1', 'Fa0/1');
    L.link('HQ-A1', 'Fa0/24', 'HQ-D2', 'Fa0/1');
    L.link('HQ-A2', 'Fa0/23', 'HQ-D1', 'Fa0/2');
    L.link('HQ-A2', 'Fa0/24', 'HQ-D2', 'Fa0/2');
    L.link('PC20', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('PC40', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.link('SRV', 'Fa0', 'HQ-A1', 'Fa0/10');
    L.link('PC10', 'Fa0', 'HQ-A2', 'Fa0/1');
    L.link('PC30', 'Fa0', 'HQ-A2', 'Fa0/3');
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      ${VLANS}
      ${mst(3)}
      spanning-tree mst 0-1 root primary
      spanning-tree mst 2 root secondary
      interface range fa0/1 - 2
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface g0/1
      switchport trunk encapsulation dot1q
      switchport mode trunk
      ${svi(2, 10, 110)}
      ${svi(2, 20, 110)}
      ${svi(2, 30, 110)}
      ${svi(2, 40, 110)}
      ${svi(2, 100, 110)}`);
    L.cfg('HQ-D2', `hostname HQ-D2
      ip routing
      ${VLANS}
      ${mst(3)}
      spanning-tree mst 2 root primary
      spanning-tree mst 0-1 root secondary
      interface range fa0/1 - 2
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface g0/1
      switchport trunk encapsulation dot1q
      switchport mode trunk
      ${svi(3, 10)}
      ${svi(3, 20)}
      ${svi(3, 30)}
      ${svi(3, 40)}
      ${svi(3, 100)}`);
    L.cfg('HQ-A1', `hostname HQ-A1
      ${VLANS}
      ${mst(3)}
      interface range fa0/23 - 24
      switchport mode trunk
      interface fa0/1
      switchport mode access
      switchport access vlan 20
      spanning-tree portfast
      interface fa0/2
      switchport mode access
      switchport access vlan 40
      spanning-tree portfast
      interface fa0/10
      switchport mode access
      switchport access vlan 100
      spanning-tree portfast`);
    L.cfg('HQ-A2', `hostname HQ-A2
      ${VLANS}
      ${mst(2)}
      interface range fa0/23 - 24
      switchport mode trunk
      interface fa0/1
      switchport mode access
      switchport access vlan 10
      spanning-tree portfast
      interface fa0/3
      switchport mode access
      switchport access vlan 30
      spanning-tree portfast`);
    L.host('PC10', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC20', { ip: '10.20.20.10/24', gw: '10.20.20.1' });
    L.host('PC30', { ip: '10.20.30.10/24', gw: '10.20.30.1' });
    L.host('PC40', { ip: '10.20.40.10/24', gw: '10.20.40.1' });
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
  },
  checks: [
    { id: 'region', title: 'HQ-A2 MST 리전 설정이 설계 기준과 같음(NURI, 리비전 3)', points: 2, type: 'show', device: 'HQ-A2', command: 'show spanning-tree mst configuration', match: String.raw`Name\s+\[NURI\]\nRevision\s+3` },
    { id: 'no-bound', title: 'HQ-A2 MST2에 리전 경계(Bound) 없음', points: 2, type: 'show', device: 'HQ-A2', command: 'show spanning-tree mst 2', match: 'Bound', absent: true },
    { id: 'a2-not-root', title: 'HQ-A2가 MST2 루트를 자신으로 보지 않음', points: 2, type: 'show', device: 'HQ-A2', command: 'show spanning-tree mst 2', match: String.raw`Root\s+this switch`, absent: true },
    { id: 'a2-mst2', title: 'HQ-A2 MST2: HQ-D2 쪽 Fa0/24 Root FWD, Fa0/23 Altn BLK', points: 3, type: 'show', device: 'HQ-A2', command: 'show spanning-tree mst 2', match: String.raw`Fa0/23\s+Altn BLK[\s\S]*Fa0/24\s+Root FWD` },
    { id: 'a2-mst1', title: 'HQ-A2 MST1: HQ-D1 쪽 Fa0/23 Root FWD', points: 1, type: 'show', device: 'HQ-A2', command: 'show spanning-tree mst 1', match: String.raw`Fa0/23\s+Root FWD` },
    { id: 'root-30', title: 'HQ-D2가 VLAN 30 루트', points: 1, type: 'stpRoot', device: 'HQ-D2', vlan: 30 },
    { id: 'root-10', title: 'HQ-D1이 VLAN 10 루트', points: 1, type: 'stpRoot', device: 'HQ-D1', vlan: 10 },
    { id: 'hsrp-30', title: 'VLAN 30 HSRP Active = HQ-D2', points: 2, type: 'show', device: 'HQ-D2', command: 'show standby brief', match: String.raw`Vl30\s+30\s+\d+\s+P\s+Active` },
    { id: 'hsrp-40', title: 'VLAN 40 HSRP Active = HQ-D2', points: 2, type: 'show', device: 'HQ-D2', command: 'show standby brief', match: String.raw`Vl40\s+40\s+\d+\s+P\s+Active` },
    { id: 'hsrp-10', title: 'VLAN 10 HSRP Active = HQ-D1(유지)', points: 1, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: String.raw`Vl10\s+10\s+\d+\s+P\s+Active` },
    { id: 'trace-30', title: 'PC30 → SRV 첫 홉이 HQ-D2(10.20.30.3)', points: 2, type: 'show', device: 'PC30', command: 'tracert 10.20.100.10', match: String.raw`^\s*1\s.*10\.20\.30\.3\s*$` },
    { id: 'ping-30', title: 'PC30 → SRV', points: 1, type: 'ping', from: 'PC30', to: '10.20.100.10' },
    { id: 'ping-10', title: 'PC10 → SRV', points: 1, type: 'ping', from: 'PC10', to: '10.20.100.10' },
    { id: 'ping-40', title: 'PC40 → PC30', points: 1, type: 'ping', from: 'PC40', to: '10.20.30.10' },
  ],
  solution: {
    config: {
      'HQ-A2': `spanning-tree mst configuration
        revision 3`,
      'HQ-D2': `interface vlan 30
        standby 30 priority 120
        interface vlan 40
        standby 40 priority 120`,
    },
  },
};
