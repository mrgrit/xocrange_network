// NH 3-3: 두 층에 걸친 DHCP 스누핑·DAI와 릴레이(ip helper-address)의 옵션 82 처리
import { ifLine } from '../lib/util.mjs';

const ACC = ['HQ-A1', 'HQ-A2'];
const PCS = { 'SALES-11': ['HQ-A1', 10], 'DEV-11': ['HQ-A1', 20], 'SALES-21': ['HQ-A2', 10], 'DEV-21': ['HQ-A2', 20] };

const perSwitch = (d) => [
  { id: `snoop-${d}`, title: `${d} 스누핑 전역·VLAN 10,20`, points: 1, type: 'show', device: d, command: 'show ip dhcp snooping', match: 'Switch DHCP snooping is enabled[\\s\\S]*DHCP snooping is configured on following VLANs:\\n10,20\\n' },
  { id: `trust-${d}`, title: `${d} 업링크 Gi0/1 신뢰`, points: 1, type: 'show', device: d, command: 'show ip dhcp snooping', match: '^GigabitEthernet0/1\\s+yes\\s' },
  { id: `bind-${d}`, title: `${d} 바인딩 2개`, points: 2, type: 'show', device: d, command: 'show ip dhcp snooping binding', match: 'Total number of bindings: 2\\b' },
  { id: `dai10-${d}`, title: `${d} VLAN 10 DAI 활성`, points: 1, type: 'show', device: d, command: 'show ip arp inspection vlan 10', match: '^\\s*10\\s+Enabled\\s+Active' },
  { id: `dai20-${d}`, title: `${d} VLAN 20 DAI 활성`, points: 1, type: 'show', device: d, command: 'show ip arp inspection vlan 20', match: '^\\s*20\\s+Enabled\\s+Active' },
  { id: `daitrust-${d}`, title: `${d} 업링크 DAI 신뢰`, points: 1, type: 'config', device: d, match: ifLine('GigabitEthernet0/1', 'ip arp inspection trust') },
];

export default {
  id: 'nh-03c-snooping-relay',
  title: 'NH 3-3 — 두 층에 걸친 스누핑과 릴레이',
  track: 'NH 보안',
  level: 3,
  minutes: 45,
  topics: ['DHCP snooping', '업링크 신뢰', 'ip helper-address', '옵션 82', 'ip dhcp relay information trust-all', 'DAI', '여러 스위치'],
  task: `[상황] 본사 1층 접근 스위치 HQ-A1과 2층 접근 스위치 HQ-A2에 DHCP 스누핑과 DAI를 넓힌다(감사 지적 9번의 후속 조치). 두 층 모두 영업 VLAN 10과 개발 VLAN 20을 쓰고, DHCP 서버 SRV는 서버 대역(VLAN 100)에 있어서 분배 스위치 HQ-D1이 ip helper-address로 요청을 릴레이한다. 지금은 모든 단말이 주소를 잘 받고 있다. 스누핑을 켠 뒤에도 그래야 한다. SRV와 단말 설정은 수정하지 않는다.

[주소와 연결]
| 장비 | 인터페이스·포트 | 주소 | 비고 |
|---|---|---|---|
| HQ-D1 | Vlan10 / Vlan20 | 10.20.10.1/24, 10.20.20.1/24 | 릴레이(ip helper-address 10.20.100.10) |
| HQ-D1 | Vlan100 | 10.20.100.1/24 | 서버 대역 |
| HQ-D1 | Gi0/1, Gi0/2 | 트렁크 | HQ-A1 Gi0/1, HQ-A2 Gi0/1 |
| SRV | HQ-D1 Fa0/1 (VLAN 100) | 10.20.100.10/24 | DHCP 서버(풀 SALES, DEV) |
| SALES-11, DEV-11 | HQ-A1 Fa0/1 (VLAN 10), Fa0/2 (VLAN 20) | DHCP | 1층 |
| SALES-21, DEV-21 | HQ-A2 Fa0/1 (VLAN 10), Fa0/2 (VLAN 20) | DHCP | 2층 |

[과제]
1. HQ-A1·HQ-A2에서 DHCP 스누핑을 전역으로 켜고 VLAN 10과 20에 적용한다.
2. 두 접근 스위치의 업링크 트렁크 Gi0/1을 스누핑 신뢰 포트로 둔다.
3. 스누핑을 켜면 접근 스위치가 요청에 옵션 82를 넣는다. HQ-D1(IOS 릴레이)은 giaddr가 0인 옵션 82 요청을 신뢰하지 않으면 버린다. HQ-D1의 show logging으로 원인을 확인하고, 릴레이 쪽에서 옵션 82를 처리하도록 HQ-D1을 고친다. (접근 스위치에서 옵션 82를 넣지 않게 하는 방법도 정답으로 인정한다.)
4. 네 단말에서 ipconfig /renew로 주소를 다시 받고, 스위치마다 바인딩이 두 개씩 올라왔는지 확인한다.
5. 두 접근 스위치에서 VLAN 10과 20에 DAI를 켜고, 업링크 Gi0/1을 DAI 신뢰 포트로 둔다.

[확인]
- 스위치마다 show ip dhcp snooping, show ip dhcp snooping binding, show ip arp inspection vlan 10
- HQ-D1: show logging, show running-config | include relay
- SALES-11 → DEV-21(층과 VLAN을 건너는 통신), DEV-11 → SRV ping`,
  build(L) {
    L.dev('l3switch', 'HQ-D1', 460, 100);
    L.dev('server', 'SRV', 780, 100);
    L.dev('switch', 'HQ-A1', 260, 280);
    L.dev('switch', 'HQ-A2', 660, 280);
    L.dev('pc', 'SALES-11', 160, 470);
    L.dev('pc', 'DEV-11', 360, 470);
    L.dev('pc', 'SALES-21', 560, 470);
    L.dev('pc', 'DEV-21', 760, 470);
    L.link('HQ-D1', 'Gi0/1', 'HQ-A1', 'Gi0/1');
    L.link('HQ-D1', 'Gi0/2', 'HQ-A2', 'Gi0/1');
    L.link('SRV', 'Fa0', 'HQ-D1', 'Fa0/1');
    for (const [pc, [sw, v]] of Object.entries(PCS)) L.link(pc, 'Fa0', sw, v === 10 ? 'Fa0/1' : 'Fa0/2');
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      vlan 10
      name SALES
      vlan 20
      name DEV
      vlan 100
      name SERVER
      interface range GigabitEthernet0/1 - 2
      switchport trunk encapsulation dot1q
      switchport mode trunk
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 100
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      ip helper-address 10.20.100.10
      no shutdown
      interface vlan 20
      ip address 10.20.20.1 255.255.255.0
      ip helper-address 10.20.100.10
      no shutdown
      interface vlan 100
      ip address 10.20.100.1 255.255.255.0
      no shutdown`);
    for (const sw of ACC) {
      L.cfg(sw, `hostname ${sw}
        vlan 10
        name SALES
        vlan 20
        name DEV
        interface GigabitEthernet0/1
        switchport mode trunk
        interface FastEthernet0/1
        switchport mode access
        switchport access vlan 10
        interface FastEthernet0/2
        switchport mode access
        switchport access vlan 20`);
    }
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.server('SRV', { dhcp: [
      { name: 'SALES', gateway: '10.20.10.1', dns: '10.20.100.10', start: '10.20.10.100', mask: '255.255.255.0' },
      { name: 'DEV', gateway: '10.20.20.1', dns: '10.20.100.10', start: '10.20.20.100', mask: '255.255.255.0' },
    ] });
    for (const pc of Object.keys(PCS)) L.host(pc, { dhcp: true });
  },
  checks: [
    ...ACC.flatMap(perSwitch),
    ...Object.entries(PCS).map(([pc, [, v]]) => ({ id: `ip-${pc}`, title: `${pc} DHCP 주소(10.20.${v}.0/24)`, points: 1, type: 'hostIp', device: pc, dhcp: true, subnet: `10.20.${v}.0/24` })),
    { id: 'p-cross', title: 'SALES-11 → DEV-21(층·VLAN 건넘)', points: 2, type: 'ping', from: 'SALES-11', toHost: 'DEV-21' },
    { id: 'p-srv', title: 'DEV-11 → SRV', points: 1, type: 'ping', from: 'DEV-11', to: '10.20.100.10' },
    { id: 'p-gw', title: 'SALES-21 → 게이트웨이', points: 1, type: 'ping', from: 'SALES-21', to: '10.20.10.1' },
  ],
  solution: {
    config: {
      ...Object.fromEntries(ACC.map((sw) => [sw, `ip dhcp snooping
        ip dhcp snooping vlan 10,20
        ip arp inspection vlan 10,20
        interface GigabitEthernet0/1
        ip dhcp snooping trust
        ip arp inspection trust`])),
      'HQ-D1': 'ip dhcp relay information trust-all',
    },
    // ipconfig /renew (1층 먼저, 그다음 2층)
    hosts: { 'SALES-11': { dhcp: true }, 'DEV-11': { dhcp: true }, 'SALES-21': { dhcp: true }, 'DEV-21': { dhcp: true } },
  },
};
