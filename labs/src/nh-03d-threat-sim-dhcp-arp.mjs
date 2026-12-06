// NH 3-4: 시험 단말(src/host/threat-sim.js)로 위장 DHCP·ARP·IP를 재현하고 DHCP 스누핑·DAI·IP Source Guard로 막는다.
// 채점의 threatSim 검사는 네트워크 사본에서 시나리오를 돌린다(src/grader/index.js).
import { ifLine } from '../lib/util.mjs';

export default {
  id: 'nh-03d-threat-sim-dhcp-arp',
  title: 'NH 3-4 — 위장 DHCP·ARP를 막는 설정 확인',
  track: 'NH 보안',
  level: 3,
  minutes: 50,
  topics: ['시험 단말', '가짜 DHCP 서버', 'ARP 위장', 'IP 위장', 'DHCP snooping', '옵션 82', 'DAI', 'IP Source Guard', 'ip source binding', 'sim capture'],
  task: `[상황] 본사 영업층 접근 스위치 HQ-A1에는 아직 DHCP 스누핑·DAI·IP Source Guard가 없다. 감사 보고서는 "같은 VLAN의 단말 하나가 DHCP 서버나 게이트웨이 행세를 하면 막을 수단이 없다"고 지적했다. 교육용 시험 단말 TH1(HQ-A1 Fa0/24)로 세 가지 위장을 먼저 재현해 피해 단말에서 무엇이 보이는지 확인하고, 그다음 세 기능을 켜서 다시 시험한다. TH1의 sim 명령은 시뮬레이터 안의 표와 상태만 바꾸는 교육용 오동작이다(help). HQ-D1과 단말 설정은 바꾸지 않는다(4번의 HQ-D1 선택지는 예외).

[주소와 포트] (영업 VLAN 10, 10.20.10.0/24, 서버 VLAN 100, 10.20.100.0/24)
| 장비 | 연결 | 주소 |
|---|---|---|
| HQ-D1 Vlan10 · Vlan100 | HQ-A1 Gi0/1 (업링크) · Fa0/3 | 10.20.10.1 · 10.20.100.1, DHCP 풀 SALES(.100~) |
| SRV | HQ-D1 Fa0/3 (VLAN 100) | 10.20.100.10 |
| SALES-1, SALES-2 | HQ-A1 Fa0/1, Fa0/2 | DHCP |
| PRN-1 (프린터) | HQ-A1 Fa0/10 | 10.20.10.20 고정 |
| TH1 (시험 단말) | HQ-A1 Fa0/24 | DHCP |

[과제]
1. 재현(시험마다 피해 단말에서 확인한 뒤 끈다)
   - TH1: sim dhcp-server on → SALES-1: ipconfig /all, tracert 10.20.100.10 → TH1: sim capture → sim dhcp-server off
   - TH1: sim arp-claim 10.20.10.1 → SALES-1: ping 10.20.100.10, arp -a → TH1: sim capture → sim arp-claim off
   - TH1: sim ip-claim (SALES-2의 주소) → HQ-D1: show ip arp
2. HQ-A1에서 DHCP 스누핑을 켜고 VLAN 10에 적용한다. 업링크 Gi0/1만 신뢰 포트로 둔다.
3. 스위치가 넣는 옵션 82 때문에 HQ-D1이 요청을 버리지 않게 한다. HQ-A1에서 옵션 82를 넣지 않게 하거나, HQ-D1이 릴레이 정보를 신뢰하게 한다(둘 중 하나).
4. SALES-1, SALES-2, TH1에서 ipconfig /renew로 주소를 다시 받고 바인딩을 확인한다.
5. VLAN 10에 DAI를 켜고 업링크 Gi0/1을 DAI 신뢰 포트로 둔다.
6. 단말 포트 Fa0/1~Fa0/24에 IP Source Guard를 켠다(업링크 제외).
7. PRN-1은 고정 주소라 바인딩이 없다. 고정 바인딩 하나로 DAI와 IP Source Guard를 함께 통과시킨다(MAC은 PRN-1에서 ipconfig /all).
8. 1번을 다시 실행해 세 가지가 모두 막히는지, 스위치 로그에 무엇이 남는지 본다.

[확인]
- SALES-1·SALES-2 → SRV, PRN-1 → 10.20.10.1 ping 성공
- show ip dhcp snooping binding, show ip arp inspection vlan 10, show ip verify source, show logging
- 채점은 TH1의 세 가지 시험을 네트워크 사본에서 다시 돌려 모두 막히는지 본다.`,
  build(L) {
    L.dev('l3switch', 'HQ-D1', 460, 80);
    L.dev('switch', 'HQ-A1', 460, 260);
    L.dev('server', 'SRV', 800, 80);
    L.dev('pc', 'SALES-1', 160, 460);
    L.dev('pc', 'SALES-2', 340, 460);
    L.dev('server', 'PRN-1', 540, 460);
    L.dev('testhost', 'TH1', 760, 460);
    L.link('HQ-D1', 'Gi0/1', 'HQ-A1', 'Gi0/1');
    L.link('SRV', 'Fa0', 'HQ-D1', 'Fa0/3');
    L.link('SALES-1', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('SALES-2', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.link('PRN-1', 'Fa0', 'HQ-A1', 'Fa0/10');
    L.link('TH1', 'Fa0', 'HQ-A1', 'Fa0/24');
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      vlan 10
      name SALES
      vlan 100
      name SERVERS
      interface GigabitEthernet0/1
      switchport mode access
      switchport access vlan 10
      interface FastEthernet0/3
      switchport mode access
      switchport access vlan 100
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface vlan 100
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      exit
      ip dhcp excluded-address 10.20.10.1 10.20.10.99
      ip dhcp pool SALES
      network 10.20.10.0 255.255.255.0
      default-router 10.20.10.1`);
    L.cfg('HQ-A1', `hostname HQ-A1
      vlan 10
      name SALES
      interface range FastEthernet0/1 - 24
      switchport mode access
      switchport access vlan 10
      interface GigabitEthernet0/1
      switchport mode access
      switchport access vlan 10`);
    for (const h of ['SALES-1', 'SALES-2', 'TH1']) L.host(h, { dhcp: true });
    L.host('PRN-1', { ip: '10.20.10.20/24', gw: '10.20.10.1' });
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
  },
  // PRN-1의 MAC(000E.9C4F.1801)은 장비 이름에서 결정적으로 만들어진다(ipconfig /all로 확인).
  checks: [
    { id: 'ts-dhcp', title: '시험: 가짜 DHCP 서버가 막힘', points: 3, type: 'threatSim', from: 'TH1', scenario: 'dhcp-server' },
    { id: 'ts-arp', title: '시험: 게이트웨이 ARP 위장이 막힘', points: 3, type: 'threatSim', from: 'TH1', scenario: 'arp-claim', args: ['10.20.10.1'] },
    { id: 'ts-ip', title: '시험: SALES-2 주소 도용이 막힘', points: 3, type: 'threatSim', from: 'TH1', scenario: 'ip-claim', victim: 'SALES-2' },
    { id: 'snoop', title: 'DHCP 스누핑 VLAN 10, Gi0/1 신뢰', points: 1, type: 'show', device: 'HQ-A1', command: 'show ip dhcp snooping', match: 'DHCP snooping is configured on following VLANs:\\n10\\n[\\s\\S]*^GigabitEthernet0/1\\s+yes\\s' },
    { id: 'untrusted-th', title: 'TH1 포트는 비신뢰', points: 1, type: 'config', device: 'HQ-A1', match: ifLine('FastEthernet0/24', 'ip dhcp snooping trust'), absent: true },
    { id: 'dai-on', title: 'VLAN 10 DAI 활성', points: 1, type: 'show', device: 'HQ-A1', command: 'show ip arp inspection vlan 10', match: '^\\s*10\\s+Enabled\\s+Active' },
    { id: 'dai-trust', title: 'Gi0/1 DAI 신뢰', points: 1, type: 'config', device: 'HQ-A1', match: ifLine('GigabitEthernet0/1', 'ip arp inspection trust') },
    { id: 'ipsg', title: 'Fa0/1·Fa0/24 IP Source Guard', points: 1, type: 'config', device: 'HQ-A1', match: `${ifLine('FastEthernet0/1', 'ip verify source')}[\\s\\S]*${ifLine('FastEthernet0/24', 'ip verify source')}` },
    { id: 'ipsg-uplink', title: '업링크에는 IP Source Guard 없음', points: 1, type: 'config', device: 'HQ-A1', match: ifLine('GigabitEthernet0/1', 'ip verify source'), absent: true },
    { id: 'static-bind', title: 'PRN-1 고정 바인딩', points: 1, type: 'show', device: 'HQ-A1', command: 'show ip source binding', match: '10\\.20\\.10\\.20\\s+infinite\\s+static\\s+10\\s+FastEthernet0/10' },
    { id: 'ip-s1', title: 'SALES-1 정상 주소', points: 1, type: 'hostIp', device: 'SALES-1', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'p-s1', title: 'SALES-1 → SRV', points: 1, type: 'ping', from: 'SALES-1', to: '10.20.100.10' },
    { id: 'p-s2', title: 'SALES-2 → SRV', points: 1, type: 'ping', from: 'SALES-2', to: '10.20.100.10' },
    { id: 'p-prn', title: 'PRN-1 → 게이트웨이', points: 2, type: 'ping', from: 'PRN-1', to: '10.20.10.1' },
  ],
  solution: {
    config: {
      'HQ-A1': `ip dhcp snooping
        ip dhcp snooping vlan 10
        no ip dhcp snooping information option
        ip arp inspection vlan 10
        ip source binding 000e.9c4f.1801 vlan 10 10.20.10.20 interface FastEthernet0/10
        interface GigabitEthernet0/1
        ip dhcp snooping trust
        ip arp inspection trust
        interface range FastEthernet0/1 - 24
        ip verify source`,
    },
    // ipconfig /renew
    hosts: { 'SALES-1': { dhcp: true }, 'SALES-2': { dhcp: true }, TH1: { dhcp: true } },
  },
};
