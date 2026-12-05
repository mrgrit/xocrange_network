// CCNA 5: Rapid-PVST 루트 배치와 VLAN별 부하 분산, PortFast·BPDU Guard
export default {
  id: 'ccna-05-stp-tuning',
  title: 'CCNA 05 — Rapid-PVST 루트 조정과 엣지 포트 보호',
  track: 'CCNA',
  level: 2,
  minutes: 45,
  topics: ['Rapid-PVST+', 'root primary/secondary', 'VLAN별 부하 분산', '포트 역할·상태', 'PortFast', 'BPDU Guard'],
  task: `[상황] 식품 공장 "해오름푸드"의 생산동 스위치 세 대가 삼각형으로 연결되어 있다. VLAN과 트렁크는 이미 구성되어 있지만 STP는 기본값이라 MAC 주소가 가장 낮은 라인 스위치 LINE-1이 모든 VLAN의 루트가 되어 있고, 두 VLAN 모두 분배 스위치 사이 링크를 막고 있다. 루트를 의도대로 배치해 VLAN마다 다른 링크를 쓰게 하고, 작업자 PC 포트를 보호한다.

[구성] (이미 되어 있음)
| 링크 | 용도 |
|---|---|
| DIST-N Gi0/1 ↔ DIST-S Gi0/1 | 트렁크 |
| DIST-N Gi0/2 ↔ LINE-1 Gi0/1 | 트렁크 |
| DIST-S Gi0/2 ↔ LINE-1 Gi0/2 | 트렁크 |

| VLAN | 이름 | 서브넷 | 장비 |
|---|---|---|---|
| 60 | MES | 10.60.0.0/24 | HMI-1(LINE-1 Fa0/1) 10.60.0.21, MES-SRV(DIST-S Fa0/1) 10.60.0.10 |
| 70 | QC | 10.70.0.0/24 | QC-PC(LINE-1 Fa0/2) 10.70.0.21, QC-SRV(DIST-N Fa0/1) 10.70.0.10 |

[과제]
1. 세 스위치의 STP 모드를 Rapid-PVST로 바꾼다.
2. VLAN 60은 DIST-N이 루트, DIST-S가 백업 루트가 되게 한다(root primary / root secondary 매크로 사용).
3. VLAN 70은 반대로 DIST-S가 루트, DIST-N이 백업 루트가 되게 한다.
4. 결과적으로 VLAN 60에서는 LINE-1의 Gi0/2가, VLAN 70에서는 LINE-1의 Gi0/1이 대체(Alternate) 포트로 막혀야 한다. 다른 장비의 포트 비용·우선순위는 건드리지 않는다.
5. LINE-1의 작업자 포트 Fa0/1, Fa0/2에 PortFast와 BPDU Guard를 켠다. (스위치를 꽂으면 err-disabled 되어야 한다)

[확인]
- show spanning-tree vlan 60 / vlan 70 에서 루트와 포트 역할(Root, Desg, Altn)·상태(FWD, BLK)
- Fa0/1, Fa0/2 가 Edge 포트로 표시되는지
- HMI-1 → MES-SRV, QC-PC → QC-SRV ping 이 계속 되는지`,
  build(L) {
    L.dev('switch', 'DIST-N', 300, 140);
    L.dev('switch', 'DIST-S', 700, 140);
    L.dev('switch', 'LINE-1', 500, 380);
    L.dev('server', 'QC-SRV', 140, 300);
    L.dev('server', 'MES-SRV', 860, 300);
    L.dev('pc', 'HMI-1', 380, 580);
    L.dev('pc', 'QC-PC', 620, 580);
    L.link('DIST-N', 'Gi0/1', 'DIST-S', 'Gi0/1');
    L.link('DIST-N', 'Gi0/2', 'LINE-1', 'Gi0/1');
    L.link('DIST-S', 'Gi0/2', 'LINE-1', 'Gi0/2');
    L.link('QC-SRV', 'Fa0', 'DIST-N', 'Fa0/1');
    L.link('MES-SRV', 'Fa0', 'DIST-S', 'Fa0/1');
    L.link('HMI-1', 'Fa0', 'LINE-1', 'Fa0/1');
    L.link('QC-PC', 'Fa0', 'LINE-1', 'Fa0/2');
    const base = (name) => `hostname ${name}
      vlan 60
      name MES
      vlan 70
      name QC
      interface range g0/1 - 2
      switchport mode trunk
      switchport trunk allowed vlan 1,60,70`;
    L.cfg('DIST-N', `${base('DIST-N')}
      interface fa0/1
      switchport mode access
      switchport access vlan 70`);
    L.cfg('DIST-S', `${base('DIST-S')}
      interface fa0/1
      switchport mode access
      switchport access vlan 60`);
    L.cfg('LINE-1', `${base('LINE-1')}
      interface fa0/1
      switchport mode access
      switchport access vlan 60
      interface fa0/2
      switchport mode access
      switchport access vlan 70`);
    L.host('QC-SRV', { ip: '10.70.0.10/24' });
    L.host('MES-SRV', { ip: '10.60.0.10/24' });
    L.host('HMI-1', { ip: '10.60.0.21/24' });
    L.host('QC-PC', { ip: '10.70.0.21/24' });
  },
  checks: [
    { id: 'mode', title: 'LINE-1 Rapid-PVST', points: 1, type: 'show', device: 'LINE-1', command: 'show spanning-tree vlan 60', match: 'Spanning tree enabled protocol rstp' },
    { id: 'mode-all', title: 'DIST-N·DIST-S Rapid-PVST', points: 1, type: 'config', device: 'DIST-S', match: '^spanning-tree mode rapid-pvst$' },
    { id: 'root60', title: 'VLAN 60 루트 = DIST-N', points: 2, type: 'stpRoot', device: 'DIST-N', vlan: 60 },
    { id: 'root70', title: 'VLAN 70 루트 = DIST-S', points: 2, type: 'stpRoot', device: 'DIST-S', vlan: 70 },
    { id: 'sec60', title: 'VLAN 60 백업 루트 우선순위(DIST-S 28672)', points: 1, type: 'show', device: 'DIST-S', command: 'show spanning-tree vlan 60', match: 'Bridge ID\\s+Priority\\s+28732\\s+\\(priority 28672 sys-id-ext 60\\)' },
    { id: 'sec70', title: 'VLAN 70 백업 루트 우선순위(DIST-N 28672)', points: 1, type: 'show', device: 'DIST-N', command: 'show spanning-tree vlan 70', match: 'Bridge ID\\s+Priority\\s+28742\\s+\\(priority 28672 sys-id-ext 70\\)' },
    { id: 'blk60', title: 'VLAN 60: LINE-1 Gi0/2 Altn BLK', points: 2, type: 'show', device: 'LINE-1', command: 'show spanning-tree vlan 60', match: '^Gi0/1\\s+Root FWD[^\\n]*\\nGi0/2\\s+Altn BLK' },
    { id: 'blk70', title: 'VLAN 70: LINE-1 Gi0/1 Altn BLK', points: 2, type: 'show', device: 'LINE-1', command: 'show spanning-tree vlan 70', match: '^Gi0/1\\s+Altn BLK[^\\n]*\\nGi0/2\\s+Root FWD' },
    { id: 'core-link', title: 'DIST-N↔DIST-S 링크는 두 VLAN 모두 전달', points: 1, type: 'show', device: 'DIST-S', command: 'show spanning-tree vlan 60', match: '^Gi0/1\\s+Root FWD' },
    { id: 'edge', title: 'LINE-1 Fa0/1 PortFast(Edge)', points: 2, type: 'show', device: 'LINE-1', command: 'show spanning-tree vlan 60', match: '^Fa0/1\\s+Desg FWD.*P2p Edge' },
    { id: 'bpdug', title: 'LINE-1 Fa0/1-2 BPDU Guard', points: 2, type: 'config', device: 'LINE-1', match: 'interface FastEthernet0/1\\n(?: .*\\n)*? spanning-tree bpduguard enable\\n[\\s\\S]*interface FastEthernet0/2\\n(?: .*\\n)*? spanning-tree portfast\\n(?: .*\\n)*? spanning-tree bpduguard enable\\n' },
    { id: 'p60', title: 'HMI-1 → MES-SRV', points: 1, type: 'ping', from: 'HMI-1', to: '10.60.0.10' },
    { id: 'p70', title: 'QC-PC → QC-SRV', points: 1, type: 'ping', from: 'QC-PC', to: '10.70.0.10' },
  ],
  solution: {
    config: {
      'DIST-N': `spanning-tree mode rapid-pvst
        spanning-tree vlan 60 root primary
        spanning-tree vlan 70 root secondary`,
      'DIST-S': `spanning-tree mode rapid-pvst
        spanning-tree vlan 70 root primary
        spanning-tree vlan 60 root secondary`,
      'LINE-1': `spanning-tree mode rapid-pvst
        interface range fa0/1 - 2
        spanning-tree portfast
        spanning-tree bpduguard enable`,
    },
  },
};
