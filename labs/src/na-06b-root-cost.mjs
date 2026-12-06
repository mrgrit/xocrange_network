// NA 6-2: 누리마켓 본사 루트 배치와 링크 비용, PortFast·BPDU Guard
// 시작 상태 = na-05c-hq-svi 정답 + HQ-D2와 새 트렁크 세 개 + 회의실 스위치 MEET-SW.
// 이어지는 랩: na-07b-channel-mismatch가 이 랩의 정답 상태에서 시작한다.
// 비용: 분배 스위치 사이 Fa0/23(100 Mbps)은 19, 층 스위치를 거치는 길은 Gi 4 + Gi 4 = 8이라
// 루트가 아닌 분배 스위치의 루트 포트가 층 스위치 쪽(Gi)으로 잡힌다. Fa0/23 비용을 8보다 작게 하면 바로잡힌다.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './na-05c-hq-svi.mjs';

const VLANS = `vlan 10
      name SALES
      vlan 20
      name DEV
      vlan 30
      name ADMIN
      vlan 40
      name GUEST
      vlan 99
      name MGMT
      vlan 999
      name NATIVE`;
const TRUNK = `switchport mode trunk
      switchport nonegotiate
      switchport trunk native vlan 999
      switchport trunk allowed vlan 10,20,30,40,99`;
const prio = (v, p) => `Bridge ID\\s+Priority\\s+${p + v}\\s+\\(priority ${p} sys-id-ext ${v}\\)`;

export default {
  id: 'na-06b-root-cost',
  title: 'NA 6-2 — 누리마켓 본사 루트 배치와 링크 비용',
  track: 'NA 기초·스위칭',
  level: 2,
  minutes: 40,
  topics: ['Rapid-PVST+', '루트 브리지 배치', 'root primary/secondary', '경로 비용 계산', 'spanning-tree cost', 'PortFast', 'BPDU Guard', 'err-disabled'],
  task: `[상황] 누리마켓 본사에 두 번째 분배 스위치 HQ-D2(L3 스위치)가 들어와 층 스위치마다 업링크가 둘이 됐다. 새 링크는 모두 트렁크로 설정되어 있고 STP는 기본값(PVST)이다. 운영팀의 지적은 두 가지다.
- 루트 브리지가 의도와 다르게 잡혀 있고, 분배 스위치 사이 링크가 막혀 HQ-D1과 HQ-D2 사이 트래픽이 층 스위치를 거쳐 돈다.
- 1층 회의실 포트(HQ-A1 Fa0/6)에 누군가 작은 스위치 MEET-SW를 꽂아 두었다.
5장에서 만든 VLAN, SVI 게이트웨이(HQ-D1), 관리 주소는 그대로 있다. HQ-D2의 관리 주소는 10.20.99.3/24로 들어 있다.

[연결] (이미 되어 있음)
| 링크 | 비고 |
|---|---|
| HQ-D1 Gi0/1 ↔ HQ-A1 Gi0/1, HQ-D1 Gi0/2 ↔ HQ-A2 Gi0/1 | 5장 업링크 |
| HQ-D2 Gi0/1 ↔ HQ-A1 Gi0/2, HQ-D2 Gi0/2 ↔ HQ-A2 Gi0/2 | 새 업링크 |
| HQ-D1 Fa0/23 ↔ HQ-D2 Fa0/23 | 분배 스위치 사이(100 Mbps) |
| HQ-A1 Fa0/6 ↔ MEET-SW Gi0/1 | 회의실 포트, MEET-SW 아래 MEET-PC(10.20.10.31) |

[STP 계획]
| VLAN | 루트 | 백업 루트 |
|---|---|---|
| 10, 20, 99 | HQ-D1 | HQ-D2 |
| 30, 40 | HQ-D2 | HQ-D1 |

[과제]
1. 바꾸기 전에 네 스위치에서 show spanning-tree vlan 10을 보고 루트 브리지와 막힌(BLK) 포트를 기록한다.
2. 네 스위치의 STP 모드를 Rapid-PVST로 바꾼다.
3. STP 계획대로 루트와 백업 루트를 정한다(root primary / root secondary 매크로).
4. 다시 show spanning-tree vlan 10을 본다. 루트가 아닌 분배 스위치의 루트 포트가 어디로 잡혔는지, 분배 스위치 사이 링크와 층 스위치를 거치는 길의 루트 경로 비용을 각각 계산해 그 이유를 설명한다.
5. 분배 스위치 사이 링크가 층 스위치를 거치는 길보다 비용이 작아지도록 Fa0/23 양 끝의 STP 비용을 정한다. 결과적으로 모든 VLAN에서 분배 스위치 사이 링크는 전달 상태이고, 층 스위치에서는 백업 루트 쪽 업링크가 대체(Altn) 포트로 막혀야 한다.
6. 층 스위치의 PC 포트 Fa0/1~Fa0/18에 PortFast와 BPDU Guard를 켠다. HQ-A1 Fa0/6이 err-disabled 되는 것을 확인한다. 회의실 스위치는 철거를 요청할 예정이므로 포트를 되살리지 않는다.

[확인]
- 네 스위치: show spanning-tree vlan 10, show spanning-tree vlan 30
- HQ-A1: show interfaces status, show logging
- PC10-1 → PC10-2, PC30-2 → PC20-1, PC20-2 → 10.20.99.3 ping`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    const D1 = L.net.devices.get('HQ-D1');
    Object.assign(D1, { x: 300, y: 90 });
    L.dev('l3switch', 'HQ-D2', 660, 90);
    L.dev('switch', 'MEET-SW', 120, 300);
    L.dev('pc', 'MEET-PC', 60, 460);
    L.link('HQ-D1', 'Fa0/23', 'HQ-D2', 'Fa0/23');
    L.link('HQ-D2', 'Gi0/1', 'HQ-A1', 'Gi0/2');
    L.link('HQ-D2', 'Gi0/2', 'HQ-A2', 'Gi0/2');
    L.link('HQ-A1', 'Fa0/6', 'MEET-SW', 'Gi0/1');
    L.link('MEET-PC', 'Fa0', 'MEET-SW', 'Fa0/1');
    L.cfg('HQ-D2', `hostname HQ-D2
      ${VLANS}
      interface range GigabitEthernet0/1 - 2 , FastEthernet0/23
      switchport trunk encapsulation dot1q
      ${TRUNK}
      interface Vlan99
      ip address 10.20.99.3 255.255.255.0
      no shutdown
      exit
      ip default-gateway 10.20.99.1`);
    L.cfg('HQ-D1', `interface FastEthernet0/23
      switchport trunk encapsulation dot1q
      ${TRUNK}`);
    for (const sw of ['HQ-A1', 'HQ-A2']) L.cfg(sw, `interface GigabitEthernet0/2
      ${TRUNK}`);
    L.cfg('MEET-SW', 'hostname MEET-SW');
    L.host('MEET-PC', { ip: '10.20.10.31/24', gw: '10.20.10.1' });
  },
  checks: [
    { id: 'mode-a1', title: 'HQ-A1 Rapid-PVST', points: 1, type: 'show', device: 'HQ-A1', command: 'show spanning-tree vlan 10', match: 'Spanning tree enabled protocol rstp' },
    { id: 'mode-all', title: 'HQ-D1·HQ-D2·HQ-A2 Rapid-PVST', points: 1, type: 'show', device: 'HQ-A2', command: 'show spanning-tree vlan 30', match: 'Spanning tree enabled protocol rstp' },
    { id: 'root10', title: 'VLAN 10 루트 = HQ-D1', points: 1, type: 'stpRoot', device: 'HQ-D1', vlan: 10 },
    { id: 'root20', title: 'VLAN 20 루트 = HQ-D1', points: 1, type: 'stpRoot', device: 'HQ-D1', vlan: 20 },
    { id: 'root99', title: 'VLAN 99 루트 = HQ-D1', points: 1, type: 'stpRoot', device: 'HQ-D1', vlan: 99 },
    { id: 'root30', title: 'VLAN 30 루트 = HQ-D2', points: 1, type: 'stpRoot', device: 'HQ-D2', vlan: 30 },
    { id: 'root40', title: 'VLAN 40 루트 = HQ-D2', points: 1, type: 'stpRoot', device: 'HQ-D2', vlan: 40 },
    { id: 'sec10', title: 'VLAN 10 백업 루트 HQ-D2(28672)', points: 1, type: 'show', device: 'HQ-D2', command: 'show spanning-tree vlan 10', match: prio(10, 28672) },
    { id: 'sec30', title: 'VLAN 30 백업 루트 HQ-D1(28672)', points: 1, type: 'show', device: 'HQ-D1', command: 'show spanning-tree vlan 30', match: prio(30, 28672) },
    { id: 'd2-rp10', title: 'VLAN 10: HQ-D2 루트 포트 = Fa0/23', points: 2, type: 'show', device: 'HQ-D2', command: 'show spanning-tree vlan 10', match: '^Fa0/23\\s+Root FWD' },
    { id: 'd1-rp30', title: 'VLAN 30: HQ-D1 루트 포트 = Fa0/23', points: 2, type: 'show', device: 'HQ-D1', command: 'show spanning-tree vlan 30', match: '^Fa0/23\\s+Root FWD' },
    { id: 'a1-alt10', title: 'VLAN 10: HQ-A1 Gi0/2 Altn BLK', points: 1, type: 'show', device: 'HQ-A1', command: 'show spanning-tree vlan 10', match: '^Gi0/1\\s+Root FWD[^\\n]*\\nGi0/2\\s+Altn BLK' },
    { id: 'a2-alt30', title: 'VLAN 30: HQ-A2 Gi0/1 Altn BLK', points: 1, type: 'show', device: 'HQ-A2', command: 'show spanning-tree vlan 30', match: '^Gi0/1\\s+Altn BLK[^\\n]*\\nGi0/2\\s+Root FWD' },
    { id: 'edge-a1', title: 'HQ-A1 Fa0/1 PortFast(Edge)', points: 1, type: 'show', device: 'HQ-A1', command: 'show spanning-tree vlan 10', match: '^Fa0/1\\s+Desg FWD.*Edge' },
    { id: 'edge-a2', title: 'HQ-A2 Fa0/13 PortFast(Edge)', points: 1, type: 'show', device: 'HQ-A2', command: 'show spanning-tree vlan 30', match: '^Fa0/13\\s+Desg FWD.*Edge' },
    { id: 'bpdug-a2', title: 'HQ-A2 PC 포트 BPDU Guard', points: 1, type: 'config', device: 'HQ-A2', match: '^spanning-tree portfast bpduguard default$|^interface FastEthernet0/18\\n(?: .*\\n)*? spanning-tree bpduguard enable$' },
    { id: 'errdis', title: 'HQ-A1 Fa0/6(회의실 스위치) err-disabled', points: 2, type: 'show', device: 'HQ-A1', command: 'show interfaces status', match: '^Fa0/6\\s.*err-disabled' },
    { id: 'p-10', title: 'PC10-1 → PC10-2', points: 1, type: 'ping', from: 'PC10-1', to: '10.20.10.22' },
    { id: 'p-30-20', title: 'PC30-2 → PC20-1', points: 1, type: 'ping', from: 'PC30-2', to: '10.20.20.21' },
    { id: 'p-d2', title: 'PC20-2 → HQ-D2 관리 주소', points: 1, type: 'ping', from: 'PC20-2', to: '10.20.99.3' },
  ],
  solution: {
    config: {
      'HQ-D1': `spanning-tree mode rapid-pvst
        spanning-tree vlan 10,20,99 root primary
        spanning-tree vlan 30,40 root secondary
        interface FastEthernet0/23
        spanning-tree cost 4`,
      'HQ-D2': `spanning-tree mode rapid-pvst
        spanning-tree vlan 30,40 root primary
        spanning-tree vlan 10,20,99 root secondary
        interface FastEthernet0/23
        spanning-tree cost 4`,
      'HQ-A1': `spanning-tree mode rapid-pvst
        interface range FastEthernet0/1 - 18
        spanning-tree portfast
        spanning-tree bpduguard enable`,
      'HQ-A2': `spanning-tree mode rapid-pvst
        interface range FastEthernet0/1 - 18
        spanning-tree portfast
        spanning-tree bpduguard enable`,
    },
  },
};
