// NA 10-3: 누리마켓 본사 2계층 구축(종합 평가 1) — 4~7장 범위를 요구사항 문서 하나로 처음부터
// 이어지는 랩: na-10d-hq-l3-complete가 이 랩의 정답 상태에서 시작한다(정답을 바꾸면 10d도 확인).
// 층 스위치 포트 배정(4~10장 새 랩 공통): Fa0/1-6 VLAN 10, Fa0/7-12 VLAN 20, Fa0/13-18 VLAN 30,
// Fa0/24 VLAN 99(관리 장비), Fa0/19-23 미사용.
const VNAMES = [[10, 'SALES'], [20, 'DEV'], [30, 'ADMIN'], [40, 'GUEST'], [99, 'MGMT'], [999, 'NATIVE']];
const VLANS = VNAMES.map(([v, n]) => `vlan ${v}\n        name ${n}`).join('\n        ');
const TRUNK = `switchport mode trunk
        switchport nonegotiate
        switchport trunk native vlan 999
        switchport trunk allowed vlan 10,20,30,40,99`;
const FLOORS = [[1, 'HQ-A1', 240, 'NMS1'], [2, 'HQ-A2', 720, null]];
const PCS = [[10, 'Fa0/1'], [20, 'Fa0/7'], [30, 'Fa0/13']];
const SAVE = ['copy running-config startup-config', ''];
const tr = (port) => `^${port}\\s+on\\s+802\\.1q\\s+trunking\\s+999$`;
const prio = (v, p) => `Bridge ID\\s+Priority\\s+${p + v}\\s+\\(priority ${p} sys-id-ext ${v}\\)`;
const floorCfg = (ip) => `spanning-tree mode rapid-pvst
        ${VLANS}
        interface range FastEthernet0/1 - 6
        switchport mode access
        switchport access vlan 10
        interface range FastEthernet0/7 - 12
        switchport mode access
        switchport access vlan 20
        interface range FastEthernet0/13 - 18
        switchport mode access
        switchport access vlan 30
        interface FastEthernet0/24
        switchport mode access
        switchport access vlan 99
        interface range FastEthernet0/1 - 18 , FastEthernet0/24
        spanning-tree portfast
        spanning-tree bpduguard enable
        interface range FastEthernet0/19 - 23
        shutdown
        interface range GigabitEthernet0/1 - 2
        ${TRUNK}
        interface Vlan99
        ip address ${ip} 255.255.255.0
        no shutdown
        exit
        ip default-gateway 10.20.99.1`;
const distCfg = (primary, secondary, ip, gw) => `spanning-tree mode rapid-pvst
        spanning-tree vlan ${primary} root primary
        spanning-tree vlan ${secondary} root secondary
        ${VLANS}
        interface range GigabitEthernet0/1 - 2
        switchport trunk encapsulation dot1q
        ${TRUNK}
        interface range FastEthernet0/23 - 24
        channel-group 1 mode active
        interface Port-channel1
        switchport trunk encapsulation dot1q
        ${TRUNK}
        spanning-tree cost 4
        interface Vlan99
        ip address ${ip} 255.255.255.0
        no shutdown${gw ? '\n        exit\n        ip default-gateway 10.20.99.1' : ''}`;

export default {
  id: 'na-10c-hq-l2-build',
  title: 'NA 10-3 — 누리마켓 본사 2계층 구축(종합 평가 1)',
  track: 'NA 기초·스위칭',
  level: 3,
  minutes: 60,
  topics: ['VLAN', '액세스·미사용 포트', '802.1Q 트렁크', 'native VLAN', 'LACP EtherChannel', 'Rapid-PVST 루트 배치', 'Port-channel 비용', 'PortFast·BPDU Guard', '관리 SVI', '설정 저장'],
  task: `[상황] 누리마켓 본사 2개 층 장비가 케이블만 연결된 채 도착했다. 아래 요구사항 문서의 2계층 부분을 구축한다. 부서 사이 라우팅, 무선, IPv6는 다음 평가(10-4)에서 한다. 먼저 설계 표(VLAN, 포트 배정, 트렁크, STP 루트, 관리 주소)를 작성하고, 그 표대로 설정한 뒤 확인한다.
네 스위치에는 호스트 이름만 있다. PC와 관리 PC에는 IPv4 주소와 게이트웨이가 들어 있다.

[연결]
| 링크 | 비고 |
|---|---|
| HQ-D1 Gi0/1 ↔ HQ-A1 Gi0/1, HQ-D1 Gi0/2 ↔ HQ-A2 Gi0/1 | 층 스위치 첫 업링크 |
| HQ-D2 Gi0/1 ↔ HQ-A1 Gi0/2, HQ-D2 Gi0/2 ↔ HQ-A2 Gi0/2 | 층 스위치 둘째 업링크 |
| HQ-D1 Fa0/23 ↔ HQ-D2 Fa0/23, HQ-D1 Fa0/24 ↔ HQ-D2 Fa0/24 | 분배 스위치 사이 두 가닥 |

[요구사항 1 — VLAN] 네 스위치 모두 같은 번호와 이름으로 만든다.
| VLAN | 이름 | 서브넷 |
|---|---|---|
| 10 | SALES | 10.20.10.0/24 |
| 20 | DEV | 10.20.20.0/24 |
| 30 | ADMIN | 10.20.30.0/24 |
| 40 | GUEST | 10.20.40.0/24 |
| 99 | MGMT | 10.20.99.0/24 |
| 999 | NATIVE | 사용자 없음, native 전용 |

[요구사항 2 — 층 스위치 포트] HQ-A1, HQ-A2 같게
| 포트 | 용도 |
|---|---|
| Fa0/1 - 6 | VLAN 10 액세스 |
| Fa0/7 - 12 | VLAN 20 액세스 |
| Fa0/13 - 18 | VLAN 30 액세스 |
| Fa0/24 | VLAN 99 액세스(관리 장비) |
| Fa0/19 - 23 | 미사용: 꺼 둔다 |
사용자 포트(Fa0/1 - 18, Fa0/24)는 연결 즉시 전달 상태가 되고, 스위치를 꽂으면 포트가 차단되게 한다.

[요구사항 3 — 트렁크와 묶음]
- 업링크 네 개(양 끝 모두)와 분배 스위치 사이 묶음은 트렁크로 고정하고 협상하지 않는다. native VLAN 999, 허용 VLAN 10, 20, 30, 40, 99.
- 분배 스위치 사이 두 가닥은 LACP로 Port-channel 1에 묶는다.

[요구사항 4 — STP]
- 네 스위치 Rapid-PVST.
- VLAN 10, 20, 99: 루트 HQ-D1, 백업 루트 HQ-D2. VLAN 30, 40: 루트 HQ-D2, 백업 루트 HQ-D1(root primary / secondary 매크로).
- 모든 VLAN에서 분배 스위치 사이 묶음이 전달 상태여야 한다. 층 스위치에서는 백업 루트 쪽 업링크가 막힌다.

[요구사항 5 — 관리 주소]
| 장비 | Vlan99 주소 | 기본 게이트웨이 |
|---|---|---|
| HQ-D1 | 10.20.99.1/24 | (10-4에서 게이트웨이가 된다) |
| HQ-D2 | 10.20.99.3/24 | 10.20.99.1 |
| HQ-A1 | 10.20.99.11/24 | 10.20.99.1 |
| HQ-A2 | 10.20.99.12/24 | 10.20.99.1 |

[요구사항 6] 네 스위치의 설정을 저장한다.

[단말] (주소 설정됨)
| 장비 | 포트 | 주소 |
|---|---|---|
| PC10-1, PC20-1, PC30-1 | HQ-A1 Fa0/1, Fa0/7, Fa0/13 | 10.20.10.21, 10.20.20.21, 10.20.30.21 |
| PC10-2, PC20-2, PC30-2 | HQ-A2 Fa0/1, Fa0/7, Fa0/13 | 10.20.10.22, 10.20.20.22, 10.20.30.22 |
| NMS1 | HQ-A1 Fa0/24 | 10.20.99.100 |

[확인]
- show vlan brief, show interfaces status, show interfaces trunk, show etherchannel summary, show spanning-tree vlan 10 / vlan 30
- 같은 VLAN 층 사이 ping(PC10-1 → PC10-2 등), NMS1 → 네 스위치 관리 주소 ping
- 서로 다른 VLAN 사이는 아직 통신되지 않는 것이 정상이다.`,
  build(L) {
    L.dev('l3switch', 'HQ-D1', 300, 90);
    L.dev('l3switch', 'HQ-D2', 660, 90);
    L.link('HQ-D1', 'Fa0/23', 'HQ-D2', 'Fa0/23');
    L.link('HQ-D1', 'Fa0/24', 'HQ-D2', 'Fa0/24');
    L.cfg('HQ-D1', 'hostname HQ-D1');
    L.cfg('HQ-D2', 'hostname HQ-D2');
    for (const [f, sw, x, nms] of FLOORS) {
      L.dev('switch', sw, x, 280);
      L.link('HQ-D1', `Gi0/${f}`, sw, 'Gi0/1');
      L.link('HQ-D2', `Gi0/${f}`, sw, 'Gi0/2');
      L.cfg(sw, `hostname ${sw}`);
      PCS.forEach(([v, port], k) => {
        const pc = `PC${v}-${f}`;
        L.dev('pc', pc, x - 140 + k * 140, 470);
        L.link(pc, 'Fa0', sw, port);
        L.host(pc, { ip: `10.20.${v}.2${f}/24`, gw: `10.20.${v}.1` });
      });
      if (nms) {
        L.dev('pc', nms, x - 200, 330);
        L.link(nms, 'Fa0', sw, 'Fa0/24');
        L.host(nms, { ip: '10.20.99.100/24', gw: '10.20.99.1' });
      }
    }
  },
  checks: [
    // 요구사항 1·2 VLAN과 포트
    { id: 'vlan-d1', title: 'HQ-D1 VLAN 999 NATIVE', points: 1, type: 'vlan', device: 'HQ-D1', vlan: 999, name: 'NATIVE' },
    { id: 'vlan-d2', title: 'HQ-D2 VLAN 40 GUEST', points: 1, type: 'vlan', device: 'HQ-D2', vlan: 40, name: 'GUEST' },
    { id: 'acc-a1', title: 'HQ-A1 VLAN 10 SALES Fa0/1-6, VLAN 30 ADMIN Fa0/13-18', points: 2, type: 'show', device: 'HQ-A1', command: 'show vlan brief', match: '^10\\s+SALES\\s+active\\s+Fa0/1, Fa0/2, Fa0/3, Fa0/4,\\n\\s+Fa0/5, Fa0/6\\n[\\s\\S]*^30\\s+ADMIN\\s+active\\s+Fa0/13, Fa0/14, Fa0/15, Fa0/16,\\n\\s+Fa0/17, Fa0/18\\n' },
    { id: 'acc-a2', title: 'HQ-A2 VLAN 20 DEV Fa0/7-12, VLAN 99 MGMT Fa0/24', points: 2, type: 'show', device: 'HQ-A2', command: 'show vlan brief', match: '^20\\s+DEV\\s+active\\s+Fa0/7, Fa0/8, Fa0/9, Fa0/10,\\n\\s+Fa0/11, Fa0/12\\n[\\s\\S]*^99\\s+MGMT\\s+active\\s+Fa0/24\\n' },
    { id: 'unused-a1', title: 'HQ-A1 미사용 포트 Fa0/19-23 꺼짐', points: 1, type: 'show', device: 'HQ-A1', command: 'show interfaces status', match: '^Fa0/19\\s+disabled[\\s\\S]*^Fa0/20\\s+disabled[\\s\\S]*^Fa0/21\\s+disabled[\\s\\S]*^Fa0/22\\s+disabled[\\s\\S]*^Fa0/23\\s+disabled' },
    { id: 'unused-a2', title: 'HQ-A2 미사용 포트 Fa0/19-23 꺼짐', points: 1, type: 'show', device: 'HQ-A2', command: 'show interfaces status', match: '^Fa0/19\\s+disabled[\\s\\S]*^Fa0/20\\s+disabled[\\s\\S]*^Fa0/21\\s+disabled[\\s\\S]*^Fa0/22\\s+disabled[\\s\\S]*^Fa0/23\\s+disabled' },
    // 요구사항 3 트렁크와 묶음
    { id: 'tr-a1', title: 'HQ-A1 업링크 두 개 트렁크, native 999', points: 1, type: 'show', device: 'HQ-A1', command: 'show interfaces trunk', match: `${tr('Gi0/1')}\\n${tr('Gi0/2').slice(1)}` },
    { id: 'tr-a2', title: 'HQ-A2 업링크 두 개 트렁크, native 999', points: 1, type: 'show', device: 'HQ-A2', command: 'show interfaces trunk', match: `${tr('Gi0/1')}\\n${tr('Gi0/2').slice(1)}` },
    { id: 'tr-d1', title: 'HQ-D1 Gi0/1·Gi0/2·Po1 트렁크, native 999', points: 1, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: `${tr('Gi0/1')}\\n${tr('Gi0/2').slice(1)}\\n${tr('Po1').slice(1)}` },
    { id: 'tr-d2', title: 'HQ-D2 Gi0/1·Gi0/2·Po1 트렁크, native 999', points: 1, type: 'show', device: 'HQ-D2', command: 'show interfaces trunk', match: `${tr('Gi0/1')}\\n${tr('Gi0/2').slice(1)}\\n${tr('Po1').slice(1)}` },
    { id: 'allowed-d1', title: 'HQ-D1 허용 VLAN 10,20,30,40,99', points: 1, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\nGi0/1\\s+10,20,30,40,99\\nGi0/2\\s+10,20,30,40,99\\nPo1\\s+10,20,30,40,99$' },
    { id: 'allowed-a2', title: 'HQ-A2 허용 VLAN 10,20,30,40,99', points: 1, type: 'show', device: 'HQ-A2', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\nGi0/1\\s+10,20,30,40,99\\nGi0/2\\s+10,20,30,40,99$' },
    { id: 'nonego-a1', title: 'HQ-A1 Gi0/2 협상 끔', points: 1, type: 'show', device: 'HQ-A1', command: 'show interfaces gi0/2 switchport', match: '^Negotiation of Trunking: Off$' },
    { id: 'nonego-d2', title: 'HQ-D2 Gi0/1 협상 끔', points: 1, type: 'show', device: 'HQ-D2', command: 'show interfaces gi0/1 switchport', match: '^Negotiation of Trunking: Off$' },
    { id: 'nonego-po', title: 'HQ-D1 Po1 협상 끔', points: 1, type: 'config', device: 'HQ-D1', match: '^interface Port-channel1\\n(?: .*\\n)*? switchport nonegotiate$' },
    { id: 'ec-d1', title: 'HQ-D1 Po1 SU, LACP, 멤버 P', points: 2, type: 'show', device: 'HQ-D1', command: 'show etherchannel summary', match: '^1\\s+Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)$' },
    { id: 'ec-d2', title: 'HQ-D2 Po1 SU, LACP, 멤버 P', points: 1, type: 'show', device: 'HQ-D2', command: 'show etherchannel summary', match: '^1\\s+Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)$' },
    // 요구사항 4 STP
    { id: 'rstp-d1', title: 'HQ-D1 Rapid-PVST', points: 1, type: 'show', device: 'HQ-D1', command: 'show spanning-tree vlan 30', match: 'Spanning tree enabled protocol rstp' },
    { id: 'rstp-a2', title: 'HQ-A2 Rapid-PVST', points: 1, type: 'show', device: 'HQ-A2', command: 'show spanning-tree vlan 10', match: 'Spanning tree enabled protocol rstp' },
    { id: 'root10', title: 'VLAN 10 루트 = HQ-D1', points: 1, type: 'stpRoot', device: 'HQ-D1', vlan: 10 },
    { id: 'root20', title: 'VLAN 20 루트 = HQ-D1', points: 1, type: 'stpRoot', device: 'HQ-D1', vlan: 20 },
    { id: 'root99', title: 'VLAN 99 루트 = HQ-D1', points: 1, type: 'stpRoot', device: 'HQ-D1', vlan: 99 },
    { id: 'root30', title: 'VLAN 30 루트 = HQ-D2', points: 1, type: 'stpRoot', device: 'HQ-D2', vlan: 30 },
    { id: 'root40', title: 'VLAN 40 루트 = HQ-D2', points: 1, type: 'stpRoot', device: 'HQ-D2', vlan: 40 },
    { id: 'sec10', title: 'VLAN 10 백업 루트 HQ-D2(28672)', points: 1, type: 'show', device: 'HQ-D2', command: 'show spanning-tree vlan 10', match: prio(10, 28672) },
    { id: 'sec30', title: 'VLAN 30 백업 루트 HQ-D1(28672)', points: 1, type: 'show', device: 'HQ-D1', command: 'show spanning-tree vlan 30', match: prio(30, 28672) },
    { id: 'po-rp10', title: 'VLAN 10: HQ-D2 루트 포트 = Po1', points: 2, type: 'show', device: 'HQ-D2', command: 'show spanning-tree vlan 10', match: '^Po1\\s+Root FWD' },
    { id: 'po-rp30', title: 'VLAN 30: HQ-D1 루트 포트 = Po1', points: 2, type: 'show', device: 'HQ-D1', command: 'show spanning-tree vlan 30', match: '^Po1\\s+Root FWD' },
    { id: 'alt-a1', title: 'VLAN 10: HQ-A1 Gi0/2 Altn BLK', points: 1, type: 'show', device: 'HQ-A1', command: 'show spanning-tree vlan 10', match: '^Gi0/1\\s+Root FWD[^\\n]*\\nGi0/2\\s+Altn BLK' },
    { id: 'alt-a2', title: 'VLAN 30: HQ-A2 Gi0/1 Altn BLK', points: 1, type: 'show', device: 'HQ-A2', command: 'show spanning-tree vlan 30', match: '^Gi0/1\\s+Altn BLK[^\\n]*\\nGi0/2\\s+Root FWD' },
    { id: 'edge-a1', title: 'HQ-A1 Fa0/1 PortFast(Edge)', points: 1, type: 'show', device: 'HQ-A1', command: 'show spanning-tree vlan 10', match: '^Fa0/1\\s+Desg FWD.*Edge' },
    { id: 'edge-mgmt', title: 'HQ-A1 Fa0/24 PortFast(Edge)', points: 1, type: 'show', device: 'HQ-A1', command: 'show spanning-tree vlan 99', match: '^Fa0/24\\s+Desg FWD.*Edge' },
    { id: 'bpdug-a2', title: 'HQ-A2 사용자 포트 BPDU Guard', points: 1, type: 'config', device: 'HQ-A2', match: '^spanning-tree portfast bpduguard default$|^interface FastEthernet0/7\\n(?: .*\\n)*? spanning-tree bpduguard enable\\n[\\s\\S]*^interface FastEthernet0/24\\n(?: .*\\n)*? spanning-tree bpduguard enable$' },
    // 요구사항 5 관리 주소
    { id: 'mgmt-d1', title: 'HQ-D1 Vlan99 10.20.99.1', points: 1, type: 'show', device: 'HQ-D1', command: 'show ip interface brief', match: '^Vlan99\\s+10\\.20\\.99\\.1\\s+YES\\s+\\S+\\s+up\\s+up' },
    { id: 'gw-d2', title: 'HQ-D2 관리 주소와 기본 게이트웨이', points: 1, type: 'config', device: 'HQ-D2', match: '^interface Vlan99\\n ip address 10\\.20\\.99\\.3 255\\.255\\.255\\.0\\n[\\s\\S]*^ip default-gateway 10\\.20\\.99\\.1$' },
    { id: 'gw-a1', title: 'HQ-A1 관리 주소와 기본 게이트웨이', points: 1, type: 'config', device: 'HQ-A1', match: '^interface Vlan99\\n ip address 10\\.20\\.99\\.11 255\\.255\\.255\\.0\\n[\\s\\S]*^ip default-gateway 10\\.20\\.99\\.1$' },
    { id: 'gw-a2', title: 'HQ-A2 관리 주소와 기본 게이트웨이', points: 1, type: 'config', device: 'HQ-A2', match: '^interface Vlan99\\n ip address 10\\.20\\.99\\.12 255\\.255\\.255\\.0\\n[\\s\\S]*^ip default-gateway 10\\.20\\.99\\.1$' },
    // 확인
    { id: 'p-10', title: 'PC10-1 → PC10-2', points: 1, type: 'ping', from: 'PC10-1', to: '10.20.10.22' },
    { id: 'p-20', title: 'PC20-2 → PC20-1', points: 1, type: 'ping', from: 'PC20-2', to: '10.20.20.21' },
    { id: 'p-30', title: 'PC30-1 → PC30-2', points: 1, type: 'ping', from: 'PC30-1', to: '10.20.30.22' },
    { id: 'p-nms-d1', title: 'NMS1 → HQ-D1', points: 1, type: 'ping', from: 'NMS1', to: '10.20.99.1' },
    { id: 'p-nms-d2', title: 'NMS1 → HQ-D2', points: 1, type: 'ping', from: 'NMS1', to: '10.20.99.3' },
    { id: 'p-nms-a2', title: 'NMS1 → HQ-A2', points: 1, type: 'ping', from: 'NMS1', to: '10.20.99.12' },
    { id: 'p-nms-a1', title: 'NMS1 → HQ-A1', points: 1, type: 'ping', from: 'NMS1', to: '10.20.99.11' },
    // 요구사항 6 저장
    ...['HQ-D1', 'HQ-D2', 'HQ-A1', 'HQ-A2'].map((d) => ({ id: `saved-${d.slice(3).toLowerCase()}`, title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
  ],
  solution: {
    config: {
      'HQ-D1': distCfg('10,20,99', '30,40', '10.20.99.1', false),
      'HQ-D2': distCfg('30,40', '10,20,99', '10.20.99.3', true),
      'HQ-A1': floorCfg('10.20.99.11'),
      'HQ-A2': floorCfg('10.20.99.12'),
    },
    steps: ['HQ-D1', 'HQ-D2', 'HQ-A1', 'HQ-A2'].map((device) => ({ device, exec: SAVE })),
  },
};
