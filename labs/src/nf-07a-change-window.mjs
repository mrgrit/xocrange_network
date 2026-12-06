// NF 7-1: 변경 작업 창 수행 — 작업 전 백업 → VLAN·서브인터페이스·DHCP 추가 → 확인 → 저장 → 작업 후 백업
// 시작 상태: 공통 축소망(nf-01a buildOps)에서 부산 LAN을 라우터 온 어 스틱으로 바꾼 것:
// BS-R1 Gi0/1.10(10.30.10.0/24)·Gi0/1.99(10.30.99.0/24), BS-SW1 트렁크(허용 10,99), BS-SW1 관리 주소 10.30.99.2.
// 포장 라인 단말 PK-PC1(BS-SW1 Fa0/10)은 DHCP로 설정되어 있고 아직 주소가 없다.
import { buildOps, NOC } from './nf-01a-backup-restore.mjs';
import { ifLine } from '../lib/util.mjs';

const T = 'OPS0701';
const f = (dev, when) => `${dev}-${T}-${when}.cfg`;
const NO201 = '(?<![\\s\\S])(?![\\s\\S]*(?:vlan 201|\\.201\\b))';

export default {
  id: 'nf-07a-change-window',
  title: 'NF 7-1 — 변경 작업 창 수행',
  track: 'NF 운영',
  level: 2,
  minutes: 40,
  topics: ['변경 관리', '작업 전후 백업', 'VLAN', 'switchport trunk allowed vlan add', '서브인터페이스', 'DHCP 풀', 'OSPF network', 'description', '저장'],
  task: `[상황] 티켓 OPS-0701 (요청: 부산 물류센터)
"포장 라인 단말용 VLAN 201(10.30.201.0/24, 부산 설비망)을 BS-SW1 Fa0/10-12에 만들고 BS-R1에서 게이트웨이와 DHCP를 제공하라. 작업 창 22:00-23:00, 작업 전후 설정을 NOC-SRV에 남겨라."
완료 조건: 포장 라인 단말이 DHCP로 주소를 받아 본사 NOC-SRV에 닿고, 기존 부산 사무 LAN은 그대로이며, 작업 전·후 백업 파일 네 개가 NOC-SRV에 있고 두 장비의 설정이 저장되어 있다.

[구성]
- 본사: HQ-R1 — HQ-D1 — NOC-SRV(${NOC}), 본사–부산 WAN HQ-R1 Gi0/1 ↔ BS-R1 Gi0/0 (OSPF 1 영역 0)
- 부산: BS-R1 Gi0/1 ↔ BS-SW1 Gi0/1(802.1Q 트렁크), BS-PC1(BS-SW1 Fa0/1, VLAN 10), PK-PC1(BS-SW1 Fa0/10, 포장 라인 단말, DHCP)

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| BS-R1 | Gi0/0 | 10.255.0.6/30 | 본사 쪽 |
| BS-R1 | Gi0/1.10 / Gi0/1.99 | 10.30.10.1/24 / 10.30.99.1/24 | VLAN 10 사무 / VLAN 99 관리 |
| BS-SW1 | Vlan99 | 10.30.99.2/24, GW 10.30.99.1 | |
| BS-PC1 | | 10.30.10.11/24, GW 10.30.10.1 | |
| 신규 | VLAN 201 PACK-LINE | 10.30.201.0/24, 게이트웨이 10.30.201.1(BS-R1) | DHCP는 .11부터, DNS ${NOC} |

[변경 절차 — 운영팀 표준]
1. 티켓 양식(목적, 영향 범위, 작업 단계, 확인 방법, 되돌리기 방법)을 먼저 채운다.
2. 작업 전 백업: 두 장비의 running-config를 NOC-SRV에 TFTP로 올린다. 이름은 <장비>-${T}-pre.cfg.
3. 변경은 한 장비씩, 바꾼 뒤마다 확인한다.
4. 확인이 끝나면 저장하고, 작업 후 백업을 <장비>-${T}-post.cfg로 올린다.
5. 바꾼 인터페이스에는 설명(용도와 티켓 번호)을 단다.

[과제]
1. BS-R1, BS-SW1의 작업 전 백업을 올린다.
2. BS-SW1에 VLAN 201(이름 PACK-LINE)을 만들고 Fa0/10-12를 이 VLAN의 접근 포트로 한다. BS-R1 쪽 트렁크에 VLAN 201이 지나가게 한다. 기존 허용 VLAN은 그대로 둔다.
3. BS-R1에 VLAN 201의 게이트웨이를 만들고(설명에 PACK-LINE과 티켓 번호), 본사가 이 대역을 알 수 있게 라우팅에 넣는다.
4. BS-R1에 DHCP 풀 PACK-LINE을 만든다. 10.30.201.1~10.30.201.10은 나눠 주지 않는다.
5. PK-PC1이 주소를 받고 NOC-SRV에 닿는지, BS-PC1이 그대로 되는지 확인한다.
6. 두 장비를 저장하고 작업 후 백업을 올린다.

[확인]
- BS-SW1 show vlan brief, show interfaces trunk / BS-R1 show ip interface brief, show ip dhcp binding
- PK-PC1 ipconfig /all, ping noc.nurimarket.example / HQ-R1 show ip route 10.30.201.0
- NOC-SRV TFTP 탭의 파일 네 개(작업 전 파일에는 VLAN 201이 없어야 한다)`,
  build(L) {
    buildOps(L, { save: false });
    L.dev('pc', 'PK-PC1', 1040, 620);
    L.link('PK-PC1', 'Fa0', 'BS-SW1', 'Fa0/10');
    L.cfg('BS-R1', `interface GigabitEthernet0/1
      no ip address
      interface GigabitEthernet0/1.10
      description OFFICE
      encapsulation dot1Q 10
      ip address 10.30.10.1 255.255.255.0
      interface GigabitEthernet0/1.99
      description MGMT
      encapsulation dot1Q 99
      ip address 10.30.99.1 255.255.255.0
      router ospf 1
      network 10.30.99.0 0.0.0.255 area 0`);
    L.cfg('BS-SW1', `vlan 10
      name OFFICE
      vlan 99
      name MGMT
      interface GigabitEthernet0/1
      switchport mode trunk
      switchport trunk allowed vlan 10,99
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 10
      interface Vlan1
      no ip address
      shutdown
      interface Vlan99
      ip address 10.30.99.2 255.255.255.0
      no shutdown
      ip default-gateway 10.30.99.1`);
    L.host('PK-PC1', { dhcp: true });
    for (const id of ['ISP1', 'HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1']) L.exec(id, ['copy running-config startup-config', '']);
  },
  checks: [
    { id: 'pre-r1', title: `작업 전 백업 ${f('BS-R1', 'pre')}(VLAN 201 없음)`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: f('BS-R1', 'pre'), match: `${NO201}[\\s\\S]*^hostname BS-R1$` },
    { id: 'pre-sw', title: `작업 전 백업 ${f('BS-SW1', 'pre')}(VLAN 201 없음)`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: f('BS-SW1', 'pre'), match: `${NO201}[\\s\\S]*^hostname BS-SW1$` },
    { id: 'vlan', title: 'BS-SW1 VLAN 201 PACK-LINE, Fa0/10-12', points: 2, type: 'vlan', device: 'BS-SW1', vlan: 201, name: 'PACK-LINE', ports: ['Fa0/10', 'Fa0/11', 'Fa0/12'] },
    { id: 'trunk', title: 'BS-SW1 트렁크 허용 VLAN 10,99,201', points: 1, type: 'show', device: 'BS-SW1', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\n(?:.*\\n)*?Gi0/1\\s+10,99,201$' },
    { id: 'desc', title: 'BS-R1 VLAN 201 게이트웨이 설명(PACK-LINE, 티켓 번호)', points: 1, type: 'config', device: 'BS-R1', match: ifLine('GigabitEthernet0/1.201', 'description .*(?=.*PACK-LINE)(?=.*OPS-?0701).*') },
    { id: 'excl', title: 'BS-R1 DHCP 제외 주소 10.30.201.1-10', points: 1, type: 'config', device: 'BS-R1', match: '^ip dhcp excluded-address 10\\.30\\.201\\.1 10\\.30\\.201\\.10$' },
    { id: 'pk-ip', title: 'PK-PC1 DHCP 주소(10.30.201.0/24)', points: 3, type: 'hostIp', device: 'PK-PC1', dhcp: true, subnet: '10.30.201.0/24' },
    { id: 'pk-dns', title: 'PK-PC1 → noc.nurimarket.example (DNS·경로)', points: 2, type: 'show', device: 'PK-PC1', command: 'ping noc.nurimarket.example', match: 'Reply from 10\\.20\\.100\\.20' },
    { id: 'hq-route', title: 'HQ-R1이 10.30.201.0/24를 OSPF로 배움', points: 1, type: 'route', device: 'HQ-R1', prefix: '10.30.201.0/24', code: 'O' },
    { id: 'keep', title: '기존 사무 LAN 유지(BS-PC1 → NOC-SRV)', points: 1, type: 'ping', from: 'BS-PC1', to: NOC },
    { id: 'saved-r1', title: 'BS-R1 설정 저장', points: 1, type: 'saved', device: 'BS-R1' },
    { id: 'saved-sw', title: 'BS-SW1 설정 저장', points: 1, type: 'saved', device: 'BS-SW1' },
    { id: 'post-r1', title: `작업 후 백업 ${f('BS-R1', 'post')}`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: f('BS-R1', 'post'), match: '(?<![\\s\\S])(?=[\\s\\S]*^interface GigabitEthernet0/1\\.201$)(?=[\\s\\S]*^ip dhcp pool PACK-LINE$)' },
    { id: 'post-sw', title: `작업 후 백업 ${f('BS-SW1', 'post')}`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: f('BS-SW1', 'post'), match: '^ switchport access vlan 201$' },
  ],
  solution: {
    steps: [
      { device: 'BS-R1', exec: ['copy running-config tftp:', NOC, f('BS-R1', 'pre')] },
      { device: 'BS-SW1', exec: ['copy running-config tftp:', NOC, f('BS-SW1', 'pre')] },
      { device: 'BS-SW1', config: `vlan 201
        name PACK-LINE
        interface range FastEthernet0/10 - 12
        description PACK-LINE OPS-0701
        switchport mode access
        switchport access vlan 201
        interface GigabitEthernet0/1
        switchport trunk allowed vlan add 201` },
      { device: 'BS-R1', config: `interface GigabitEthernet0/1.201
        description PACK-LINE OPS-0701
        encapsulation dot1Q 201
        ip address 10.30.201.1 255.255.255.0
        router ospf 1
        network 10.30.201.0 0.0.0.255 area 0
        ip dhcp excluded-address 10.30.201.1 10.30.201.10
        ip dhcp pool PACK-LINE
        network 10.30.201.0 255.255.255.0
        default-router 10.30.201.1
        dns-server ${NOC}` },
      { host: 'PK-PC1', dhcp: true },
      { device: 'BS-R1', exec: ['copy running-config startup-config', ''] },
      { device: 'BS-SW1', exec: ['copy running-config startup-config', ''] },
      { device: 'BS-R1', exec: ['copy running-config tftp:', NOC, f('BS-R1', 'post')] },
      { device: 'BS-SW1', exec: ['copy running-config tftp:', NOC, f('BS-SW1', 'post')] },
    ],
  },
};
