// CCNP 11: MST — 리전, 인스턴스별 VLAN 매핑과 루트 분산
export default {
  id: 'ccnp-11-mst',
  title: 'CCNP 11 — MST 리전과 인스턴스별 루트 분산',
  track: 'CCNP',
  level: 2,
  minutes: 40,
  topics: ['MST', 'spanning-tree mst configuration', 'instance', 'root primary/secondary', 'Alternate 포트', 'IST'],
  task: `[상황] 물류 창고 "한빛창고"의 스위치 네 대는 PVST+ 로 돌고 있어 VLAN 이 늘어날수록 STP 인스턴스가 많아진다. MST 로 바꾸고 VLAN 을 두 묶음으로 나눠 업링크를 고르게 쓴다.
VLAN, 트렁크, PC 주소는 이미 설정되어 있다.

[토폴로지]
- DSW1 Gi0/1 ↔ DSW2 Gi0/1 (분배 스위치 간 링크)
- ASW1 Fa0/23 ↔ DSW1 Fa0/1, ASW1 Fa0/24 ↔ DSW2 Fa0/1
- ASW2 Fa0/23 ↔ DSW1 Fa0/2, ASW2 Fa0/24 ↔ DSW2 Fa0/2
- VLAN 10 사무, 20 회계, 30 입고, 40 출고

| PC | 스위치 포트 | VLAN | 주소 |
|---|---|---|---|
| PC-A10 | ASW1 Fa0/1 | 10 | 10.11.10.11/24 |
| PC-A30 | ASW1 Fa0/3 | 30 | 10.11.30.11/24 |
| PC-B10 | ASW2 Fa0/1 | 10 | 10.11.10.12/24 |
| PC-B30 | ASW2 Fa0/3 | 30 | 10.11.30.12/24 |

[과제]
1. 네 스위치 모두 spanning-tree mode mst 로 바꾼다.
2. 네 스위치에 같은 MST 리전을 설정한다. 이름 HANBIT, 리비전 2, 인스턴스 1 = VLAN 10,20, 인스턴스 2 = VLAN 30,40.
3. DSW1 은 인스턴스 0 과 1 의 루트(root primary), 인스턴스 2 의 보조 루트(root secondary)가 된다.
4. DSW2 는 인스턴스 2 의 루트(root primary), 인스턴스 1 의 보조 루트(root secondary)가 된다.
5. 그 결과 인스턴스 1 에서는 각 접근 스위치의 DSW2 쪽 포트(Fa0/24)가, 인스턴스 2 에서는 DSW1 쪽 포트(Fa0/23)가 Alternate(BLK) 가 되는지 확인한다.

[확인]
- show spanning-tree mst configuration, show spanning-tree mst 1, show spanning-tree mst 2
- 같은 VLAN 의 PC 끼리 ping`,
  build(L) {
    L.dev('switch', 'DSW1', 280, 120);
    L.dev('switch', 'DSW2', 620, 120);
    L.dev('switch', 'ASW1', 280, 380);
    L.dev('switch', 'ASW2', 620, 380);
    L.dev('pc', 'PC-A10', 160, 580);
    L.dev('pc', 'PC-A30', 360, 580);
    L.dev('pc', 'PC-B10', 540, 580);
    L.dev('pc', 'PC-B30', 740, 580);
    L.link('DSW1', 'Gi0/1', 'DSW2', 'Gi0/1');
    L.link('ASW1', 'Fa0/23', 'DSW1', 'Fa0/1');
    L.link('ASW1', 'Fa0/24', 'DSW2', 'Fa0/1');
    L.link('ASW2', 'Fa0/23', 'DSW1', 'Fa0/2');
    L.link('ASW2', 'Fa0/24', 'DSW2', 'Fa0/2');
    L.link('PC-A10', 'Fa0', 'ASW1', 'Fa0/1');
    L.link('PC-A30', 'Fa0', 'ASW1', 'Fa0/3');
    L.link('PC-B10', 'Fa0', 'ASW2', 'Fa0/1');
    L.link('PC-B30', 'Fa0', 'ASW2', 'Fa0/3');
    const vlans = `vlan 10
      name OFFICE
      vlan 20
      name ACCOUNT
      vlan 30
      name INBOUND
      vlan 40
      name OUTBOUND`;
    for (const d of ['DSW1', 'DSW2']) {
      L.cfg(d, `hostname ${d}
        ${vlans}
        interface range fa0/1 - 2
        switchport mode trunk
        interface g0/1
        switchport mode trunk`);
    }
    for (const a of ['ASW1', 'ASW2']) {
      L.cfg(a, `hostname ${a}
        ${vlans}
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
    }
    L.host('PC-A10', { ip: '10.11.10.11/24' });
    L.host('PC-B10', { ip: '10.11.10.12/24' });
    L.host('PC-A30', { ip: '10.11.30.11/24' });
    L.host('PC-B30', { ip: '10.11.30.12/24' });
  },
  checks: [
    { id: 'region', title: 'ASW2 MST 리전 이름·리비전', points: 1, type: 'show', device: 'ASW2', command: 'show spanning-tree mst configuration', match: String.raw`Name\s+\[HANBIT\]\nRevision\s+2` },
    { id: 'mapping', title: 'ASW1 인스턴스 매핑(1: 10,20 / 2: 30,40)', points: 2, type: 'show', device: 'ASW1', command: 'show spanning-tree mst configuration', match: String.raw`\n1\s+10,20\n2\s+30,40` },
    { id: 'mstp', title: 'ASW1 VLAN 30 이 MST 로 동작', points: 1, type: 'show', device: 'ASW1', command: 'show spanning-tree vlan 30', match: 'protocol mstp' },
    { id: 'root-10', title: 'DSW1 이 VLAN 10(MST1) 루트', points: 2, type: 'stpRoot', device: 'DSW1', vlan: 10 },
    { id: 'root-20', title: 'DSW1 이 VLAN 20(MST1) 루트', points: 1, type: 'stpRoot', device: 'DSW1', vlan: 20 },
    { id: 'root-30', title: 'DSW2 가 VLAN 30(MST2) 루트', points: 2, type: 'stpRoot', device: 'DSW2', vlan: 30 },
    { id: 'root-40', title: 'DSW2 가 VLAN 40(MST2) 루트', points: 1, type: 'stpRoot', device: 'DSW2', vlan: 40 },
    { id: 'cist', title: 'DSW1 이 CIST(MST0) 루트', points: 1, type: 'show', device: 'DSW1', command: 'show spanning-tree mst 0', match: String.raw`Root\s+this switch for the CIST` },
    { id: 'a1-mst1', title: 'ASW1 MST1: Fa0/23 Root, Fa0/24 Alternate 차단', points: 3, type: 'show', device: 'ASW1', command: 'show spanning-tree mst 1', match: String.raw`Fa0/23\s+Root FWD[\s\S]*Fa0/24\s+Altn BLK` },
    { id: 'a1-mst2', title: 'ASW1 MST2: Fa0/23 Alternate 차단, Fa0/24 Root', points: 3, type: 'show', device: 'ASW1', command: 'show spanning-tree mst 2', match: String.raw`Fa0/23\s+Altn BLK[\s\S]*Fa0/24\s+Root FWD` },
    { id: 'a2-mst1', title: 'ASW2 MST1: Fa0/24 Alternate 차단', points: 2, type: 'show', device: 'ASW2', command: 'show spanning-tree mst 1', match: String.raw`Fa0/24\s+Altn BLK` },
    { id: 'a2-mst2', title: 'ASW2 MST2: Fa0/23 Alternate 차단', points: 2, type: 'show', device: 'ASW2', command: 'show spanning-tree mst 2', match: String.raw`Fa0/23\s+Altn BLK` },
    { id: 'ping-10', title: 'PC-A10 → PC-B10', points: 1, type: 'ping', from: 'PC-A10', to: '10.11.10.12' },
    { id: 'ping-30', title: 'PC-A30 → PC-B30', points: 1, type: 'ping', from: 'PC-A30', to: '10.11.30.12' },
  ],
  solution: {
    config: Object.fromEntries(['DSW1', 'DSW2', 'ASW1', 'ASW2'].map((s) => [s, `spanning-tree mode mst
        spanning-tree mst configuration
        name HANBIT
        revision 2
        instance 1 vlan 10,20
        instance 2 vlan 30,40
        exit
        ${{
          DSW1: 'spanning-tree mst 0-1 root primary\nspanning-tree mst 2 root secondary',
          DSW2: 'spanning-tree mst 2 root primary\nspanning-tree mst 1 root secondary',
        }[s] || ''}`])),
  },
};
