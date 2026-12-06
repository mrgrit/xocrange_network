// NA 7-2: 분배 스위치 사이 EtherChannel 모드 불일치 진단과 Port-channel 비용
// 시작 상태 = na-06b-root-cost 정답 + HQ-D1 Fa0/24 ↔ HQ-D2 Fa0/24 + 협력업체가 넣은 묶음 설정
// (HQ-D1 mode on, HQ-D2 mode passive → HQ-D1 멤버 s, HQ-D2 멤버 I).
// 묶음이 되면 Po1의 기본 비용은 Fa 두 가닥 = 12로, 층 스위치를 거치는 길(Gi 4 + 4 = 8)보다 커서
// 루트가 아닌 분배 스위치의 루트 포트가 다시 층 스위치 쪽으로 간다. Po1에 비용을 주어야 한다.
// Po1은 channel-group이 만들 때 첫 멤버(Fa0/23)의 switchport 설정(trunk, nonegotiate, native, 허용 목록)을 물려받는다.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './na-06b-root-cost.mjs';

const TRUNK = `switchport trunk encapsulation dot1q
      switchport mode trunk
      switchport nonegotiate
      switchport trunk native vlan 999
      switchport trunk allowed vlan 10,20,30,40,99`;
const EC = (dev) => ({ device: dev, command: 'show etherchannel summary', match: '^1\\s+Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)$' });

export default {
  id: 'na-07b-channel-mismatch',
  title: 'NA 7-2 — 분배 스위치 사이 묶음 고치기',
  track: 'NA 기초·스위칭',
  level: 2,
  minutes: 30,
  topics: ['EtherChannel', 'LACP active/passive', 'mode on', '멤버 상태 플래그(P·s·I)', 'Port-channel 트렁크', 'Port-channel STP 비용'],
  task: `[상황] 협력업체가 HQ-D1과 HQ-D2 사이에 Fa0/24 링크를 하나 더 깔고 두 링크(Fa0/23, Fa0/24)를 Port-channel 1로 묶는 설정을 넣고 갔다. 다음 날 티켓이 들어왔다.
"show etherchannel summary가 양쪽에서 다르게 나오고, 분배 스위치 사이 링크를 늘렸는데 트래픽은 여전히 층 스위치를 거칩니다."
6장에서 정한 STP 설정(Rapid-PVST, VLAN 10·20·99 루트 HQ-D1, VLAN 30·40 루트 HQ-D2, Fa0/23 비용, PC 포트 PortFast·BPDU Guard)은 그대로 있다. 묶음은 LACP로 협상하는 것이 회사 기준이다. 협력업체가 HQ-D2에 넣은 설정은 기준에 맞으므로 HQ-D2의 멤버 포트 설정은 바꾸지 않는다.

[연결]
| 링크 | 비고 |
|---|---|
| HQ-D1 Fa0/23 ↔ HQ-D2 Fa0/23 | 6장부터 있던 링크 |
| HQ-D1 Fa0/24 ↔ HQ-D2 Fa0/24 | 새 링크 |

[과제]
1. 두 분배 스위치에서 show etherchannel summary를 보고 멤버 포트의 플래그(P, s, I)가 각각 무슨 뜻인지 정리한다. show running-config로 양쪽 channel-group 모드를 확인하고, 이 조합에서 묶음이 되지 않는 이유를 모드 조합 표로 설명한다.
2. HQ-D1 쪽 모드를 고쳐 LACP로 묶음이 되게 한다. 양쪽 Po1이 SU, 멤버가 P가 되어야 한다.
3. Port-channel 1이 회사 트렁크 기준(trunk 고정, 협상 끔, native VLAN 999, 허용 VLAN 10, 20, 30, 40, 99)을 따르는지 양쪽에서 확인한다. channel-group이 Port-channel을 만들 때 첫 멤버 포트의 설정을 물려받는다는 점을 show running-config interface port-channel 1로 확인하고, 빠진 것이 있으면 Port-channel 1 인터페이스에 넣는다.
4. HQ-D2에서 show spanning-tree vlan 10을 다시 본다. 루트 포트가 어디로 잡혔는지 보고 Po1의 비용과 층 스위치를 거치는 길의 비용을 비교한다. Fa0/23에 6장에서 준 비용이 묶음 뒤에도 쓰이는지 확인한다.
5. 분배 스위치 사이 묶음이 모든 VLAN에서 전달 상태가 되도록 양쪽 Port-channel 1의 STP 비용을 정한다.
6. 멤버 링크 하나가 끊겨도 Po1이 루트 포트로 남는지 생각해 보고, 통신이 유지되는지 확인한다.

[확인]
- 양쪽: show etherchannel summary, show interfaces trunk, show interfaces port-channel 1 switchport
- HQ-D2: show spanning-tree vlan 10 / HQ-D1: show spanning-tree vlan 30
- PC10-1 → PC10-2, PC30-1 → PC20-2, PC10-2 → 10.20.99.3 ping`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    L.link('HQ-D1', 'Fa0/24', 'HQ-D2', 'Fa0/24');
    L.cfg('HQ-D1', `interface FastEthernet0/24
      ${TRUNK}
      interface range FastEthernet0/23 - 24
      channel-group 1 mode on`);
    L.cfg('HQ-D2', `interface FastEthernet0/24
      ${TRUNK}
      interface range FastEthernet0/23 - 24
      channel-group 1 mode passive`);
  },
  checks: [
    { id: 'ec-d1', title: 'HQ-D1 Po1 SU, LACP, 멤버 Fa0/23·Fa0/24 P', points: 2, type: 'show', ...EC('HQ-D1') },
    { id: 'ec-d2', title: 'HQ-D2 Po1 SU, LACP, 멤버 Fa0/23·Fa0/24 P', points: 2, type: 'show', ...EC('HQ-D2') },
    { id: 'trunk-po', title: 'Po1 트렁크 동작, native 999', points: 1, type: 'show', device: 'HQ-D2', command: 'show interfaces trunk', match: '^Po1\\s+on\\s+802\\.1q\\s+trunking\\s+999$' },
    { id: 'allowed-po', title: 'Po1 허용 VLAN 10,20,30,40,99', points: 1, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\n(?:\\S+\\s+\\S+\\n)*Po1\\s+10,20,30,40,99$' },
    { id: 'nonego-d1', title: 'HQ-D1 Po1 협상 끔', points: 1, type: 'config', device: 'HQ-D1', match: '^interface Port-channel1\\n(?: .*\\n)*? switchport nonegotiate$' },
    { id: 'nonego-d2', title: 'HQ-D2 Po1 협상 끔', points: 1, type: 'config', device: 'HQ-D2', match: '^interface Port-channel1\\n(?: .*\\n)*? switchport nonegotiate$' },
    { id: 'd2-rp10', title: 'VLAN 10: HQ-D2 루트 포트 = Po1', points: 2, type: 'show', device: 'HQ-D2', command: 'show spanning-tree vlan 10', match: '^Po1\\s+Root FWD' },
    { id: 'd1-rp30', title: 'VLAN 30: HQ-D1 루트 포트 = Po1', points: 2, type: 'show', device: 'HQ-D1', command: 'show spanning-tree vlan 30', match: '^Po1\\s+Root FWD' },
    { id: 'a1-alt10', title: 'VLAN 10: HQ-A1 Gi0/2 Altn BLK', points: 1, type: 'show', device: 'HQ-A1', command: 'show spanning-tree vlan 10', match: '^Gi0/1\\s+Root FWD[^\\n]*\\nGi0/2\\s+Altn BLK' },
    { id: 'p-10', title: 'PC10-1 → PC10-2', points: 1, type: 'ping', from: 'PC10-1', to: '10.20.10.22' },
    { id: 'p-30-20', title: 'PC30-1 → PC20-2', points: 1, type: 'ping', from: 'PC30-1', to: '10.20.20.22' },
    { id: 'p-d2', title: 'PC10-2 → HQ-D2 관리 주소', points: 1, type: 'ping', from: 'PC10-2', to: '10.20.99.3' },
    {
      id: 'member-down', title: '멤버 Fa0/23이 끊겨도 Po1이 VLAN 10 루트 포트로 남고 통신 유지', points: 2, type: 'failover',
      fault: [{ device: 'HQ-D1', config: 'interface FastEthernet0/23\nshutdown' }],
      checks: [
        { id: 'f-rp10', type: 'show', device: 'HQ-D2', command: 'show spanning-tree vlan 10', match: '^Po1\\s+Root FWD' },
        { id: 'f-ping', type: 'ping', from: 'PC10-1', to: '10.20.10.22' },
      ],
    },
  ],
  solution: {
    config: {
      'HQ-D1': `interface range FastEthernet0/23 - 24
        channel-group 1 mode active
        interface Port-channel1
        spanning-tree cost 4`,
      'HQ-D2': `interface Port-channel1
        spanning-tree cost 4`,
    },
  },
};
