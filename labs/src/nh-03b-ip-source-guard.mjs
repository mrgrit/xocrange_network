// NH 3-2: IP Source Guard — 스누핑 바인딩으로 출발지 검사(ip verify source), 고정 주소 장비의 ip source binding
// 엔진 메모: 시뮬레이터 단말은 출발지를 위장하지 않으므로, IP Source Guard는 보호 포트로 들어오는 단말 자신의
// IP(·MAC)를 바인딩과 대조하는 것으로 근사한다(src/engine/l2sec.js arpInspect). "주소를 고정으로 바꾼 PC"가 차단 대상이다.
import { ifLine } from '../lib/util.mjs';

export default {
  id: 'nh-03b-ip-source-guard',
  title: 'NH 3-2 — IP Source Guard',
  track: 'NH 보안',
  level: 2,
  minutes: 30,
  topics: ['IP Source Guard', 'ip verify source', 'DHCP snooping binding', 'ip source binding', 'show ip verify source', '고정 주소 장비'],
  task: `[상황] 보안 감사 보고서의 지적 9번. 영업 VLAN에서 누군가 PC 주소를 DHCP에서 고정 주소로 바꿔 쓰고 있다(SALES-3). 주소를 마음대로 정해 쓰면 다른 사람 주소를 가로채도 막을 방법이 없다. 본사 접근 스위치 HQ-A1은 이미 DHCP 스누핑을 하고 있으니, 그 바인딩 표로 포트마다 출발지 주소를 검사한다. 영업 프린터 PRN-1은 원래 고정 주소를 쓰는 장비이므로 계속 통신되어야 한다. HQ-D1과 단말은 수정하지 않는다.

[주소와 포트] (영업 VLAN 10, 10.20.10.0/24)
| 장비 | 연결 | 주소 |
|---|---|---|
| HQ-D1 Vlan10 | HQ-A1 Gi0/1 (업링크, 스누핑 신뢰) | 10.20.10.1/24, DHCP 서버(풀 SALES) |
| SALES-1, SALES-2 | HQ-A1 Fa0/1, Fa0/2 | DHCP |
| SALES-3 | HQ-A1 Fa0/3 | 10.20.10.150 고정(허가하지 않음) |
| PRN-1 (프린터) | HQ-A1 Fa0/10 | 10.20.10.20 고정(허가함) |

[과제]
1. HQ-A1에서 show ip dhcp snooping과 show ip dhcp snooping binding으로 스누핑이 VLAN 10에서 동작하는지, 바인딩에 누가 올라와 있는지 확인한다.
2. 단말 포트 Fa0/1~Fa0/24에 IP Source Guard(출발지 IP 검사)를 켠다. 업링크 Gi0/1에는 켜지 않는다.
3. show ip verify source로 포트마다 허용된 주소를 보고, SALES-3 포트가 어떻게 표시되는지 확인한다.
4. PRN-1이 Fa0/10에서 10.20.10.20을 쓸 수 있도록 고정 바인딩을 넣는다. 프린터의 MAC 주소는 PRN-1에서 ipconfig /all로 확인한다.
5. 다시 시험한다.

[확인]
- SALES-1·SALES-2 → 10.20.10.1 ping 성공, SALES-3 → 10.20.10.1 ping 실패, PRN-1 → 10.20.10.1 ping 성공
- show ip verify source, show ip source binding`,
  build(L) {
    L.dev('l3switch', 'HQ-D1', 460, 80);
    L.dev('switch', 'HQ-A1', 460, 260);
    L.dev('pc', 'SALES-1', 160, 460);
    L.dev('pc', 'SALES-2', 360, 460);
    L.dev('pc', 'SALES-3', 560, 460);
    L.dev('server', 'PRN-1', 760, 460);
    L.link('HQ-D1', 'Gi0/1', 'HQ-A1', 'Gi0/1');
    L.link('SALES-1', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('SALES-2', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.link('SALES-3', 'Fa0', 'HQ-A1', 'Fa0/3');
    L.link('PRN-1', 'Fa0', 'HQ-A1', 'Fa0/10');
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      vlan 10
      name SALES
      interface GigabitEthernet0/1
      switchport mode access
      switchport access vlan 10
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      no shutdown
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
      switchport access vlan 10
      ip dhcp snooping trust
      exit
      ip dhcp snooping
      ip dhcp snooping vlan 10
      no ip dhcp snooping information option`);
    L.host('SALES-1', { dhcp: true });
    L.host('SALES-2', { dhcp: true });
    L.host('SALES-3', { ip: '10.20.10.150/24', gw: '10.20.10.1' });
    L.host('PRN-1', { ip: '10.20.10.20/24', gw: '10.20.10.1' });
  },
  checks: [
    { id: 'vs-cfg3', title: 'Fa0/3에 ip verify source', points: 1, type: 'config', device: 'HQ-A1', match: ifLine('FastEthernet0/3', 'ip verify source') },
    { id: 'vs-cfg24', title: 'Fa0/24까지 ip verify source', points: 1, type: 'config', device: 'HQ-A1', match: ifLine('FastEthernet0/24', 'ip verify source') },
    { id: 'vs-uplink', title: '업링크 Gi0/1에는 걸지 않음', points: 1, type: 'config', device: 'HQ-A1', match: ifLine('GigabitEthernet0/1', 'ip verify source'), absent: true },
    { id: 'vs-show3', title: 'show ip verify source: Fa0/3 deny-all', points: 2, type: 'show', device: 'HQ-A1', command: 'show ip verify source', match: '^Fa0/3\\s+ip\\s+active\\s+deny-all' },
    { id: 'vs-show1', title: 'show ip verify source: Fa0/1에 바인딩 주소', points: 1, type: 'show', device: 'HQ-A1', command: 'show ip verify source', match: '^Fa0/1\\s+ip\\s+active\\s+10\\.20\\.10\\.\\d+' },
    { id: 'static-bind', title: 'PRN-1 고정 바인딩', points: 2, type: 'show', device: 'HQ-A1', command: 'show ip source binding', match: '10\\.20\\.10\\.20\\s+infinite\\s+static\\s+10\\s+FastEthernet0/10' },
    { id: 'p-sales1', title: 'SALES-1 → 게이트웨이(통과)', points: 1, type: 'ping', from: 'SALES-1', to: '10.20.10.1' },
    { id: 'p-sales2', title: 'SALES-2 → 게이트웨이(통과)', points: 1, type: 'ping', from: 'SALES-2', to: '10.20.10.1' },
    { id: 'p-sales3', title: 'SALES-3(고정 주소) → 게이트웨이(차단)', points: 3, type: 'ping', from: 'SALES-3', to: '10.20.10.1', expect: false },
    { id: 'p-prn', title: 'PRN-1 → 게이트웨이(통과)', points: 2, type: 'ping', from: 'PRN-1', to: '10.20.10.1' },
    { id: 'p-sales-prn', title: 'SALES-1 → PRN-1(통과)', points: 1, type: 'ping', from: 'SALES-1', to: '10.20.10.20' },
  ],
  // PRN-1의 MAC(000E.9C4F.1801)은 장비 이름에서 결정적으로 만들어진다(ipconfig /all로 확인).
  solution: {
    config: {
      'HQ-A1': `interface range FastEthernet0/1 - 24
        ip verify source
        exit
        ip source binding 000e.9c4f.1801 vlan 10 10.20.10.20 interface FastEthernet0/10`,
    },
  },
};
