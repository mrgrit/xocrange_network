// NH 2-3: 시험 단말(src/host/threat-sim.js)로 접근 계층 방어 확인 — MAC 표 채우기·DHCP 풀 비우기(포트 보안),
// 더 좋은 BPDU(BPDU Guard/root guard), 트렁크 요청(switchport mode access), 이중 태그(사용자 없는 native VLAN)
// 채점의 threatSim 검사는 네트워크 사본에서 시나리오를 돌린다(src/grader/index.js). 학습자 네트워크의 실행 결과는 채점과 상관없다.
import { ifLine } from '../lib/util.mjs';

const users = 'FastEthernet0/1';
// BPDU Guard(인터페이스 또는 portfast bpduguard default) 또는 root guard 가운데 하나
const stpProtect = `^spanning-tree portfast bpduguard default$|${ifLine(users, 'spanning-tree bpduguard enable')}|${ifLine(users, 'spanning-tree guard root')}`;

export default {
  id: 'nh-02c-threat-sim-access',
  title: 'NH 2-3 — 시험 단말로 확인하는 접근 계층 방어',
  track: 'NH 보안',
  level: 2,
  minutes: 45,
  topics: ['시험 단말', 'MAC 주소 표 채우기', 'DHCP 풀 고갈', 'port-security maximum', 'BPDU Guard', 'root guard', 'DTP', 'switchport mode access', 'nonegotiate', '이중 태그', 'native VLAN'],
  task: `[상황] 보안 감사 보고서의 접근 포트 지적을 고치기 전에, 지적이 실제로 무슨 일을 일으키는지 본사 접근 스위치 HQ-A1에서 직접 확인한다. 교육용 시험 단말 TH1이 HQ-A1 Fa0/24에 꽂혀 있다. TH1의 명령 프롬프트에는 일반 PC 명령 말고 sim 명령이 더 있다(help). sim 명령은 시뮬레이터 안의 표와 상태만 바꾸는 교육용 오동작이다.
지금 HQ-A1의 사용자 포트는 VLAN만 정해져 있고(dynamic auto), 포트 보안·BPDU Guard가 없다. 업링크 트렁크의 native VLAN은 영업 VLAN 10과 같다.

[주소와 포트] (영업 VLAN 10, 10.20.10.0/24, 개발 VLAN 20, 10.20.20.0/24. 게이트웨이와 DHCP 서버는 HQ-D1)
| 장비 | 연결 | 주소 |
|---|---|---|
| HQ-D1 Vlan10 · Vlan20 | HQ-A1 Gi0/1 ↔ HQ-D1 Gi0/1 (트렁크) | 10.20.10.1 · 10.20.20.1, DHCP 풀 SALES(.200~.254) |
| SALES-1, SALES-2 | HQ-A1 Fa0/1, Fa0/2 | DHCP |
| DEV-1 | HQ-D1 Fa0/2 (VLAN 20) | 10.20.20.10 |
| TH1 (시험 단말) | HQ-A1 Fa0/24 | DHCP |

[과제]
1. 재현: TH1에서 아래 명령을 하나씩 실행하고, 그때마다 HQ-A1·HQ-D1에서 결과를 확인한다. 끝나면 sim stop으로 켜 둔 동작을 끈다.
   - sim mac-table-fill → HQ-A1 show mac address-table. 이어서 SALES-1에서 10.20.10.1로 ping 하고 TH1에서 sim capture
   - sim dhcp-exhaust → HQ-D1 show ip dhcp binding
   - sim stp-priority 0 → HQ-A1 show spanning-tree vlan 10 (루트 브리지가 누구인지)
   - sim trunk-request → HQ-A1 show interfaces trunk
   - sim double-tag 10 20 → 어떤 VLAN 20 장비가 프레임을 받았는지
2. HQ-A1 사용자 포트 Fa0/1~Fa0/24
   - access 포트로 고정한다(트렁크 협상을 받지 않게).
   - 포트 보안을 켜고 학습할 MAC 주소는 최대 2개로 한다(위반 모드는 정하지 않는다).
   - PortFast를 켜고, 이 포트로 BPDU가 들어오면 막는다(BPDU Guard 권장. root guard여도 된다).
3. native VLAN: 사용자가 없는 VLAN 999(이름 NATIVE)를 HQ-A1과 HQ-D1에 만들고, 두 스위치의 트렁크 Gi0/1 native VLAN을 999로 바꾼다.
4. 1번의 sim 명령을 다시 실행해 이번에는 막히는지 본다. 막힌 포트가 err-disabled 되면 shutdown → no shutdown으로 살린다.

[확인]
- SALES-1 → 10.20.10.1, SALES-2 → DEV-1 ping 성공
- show port-security, show interfaces trunk, show spanning-tree vlan 10, show logging
- 채점은 TH1의 다섯 가지 시험을 네트워크 사본에서 다시 돌려 모두 막히는지 본다.`,
  build(L) {
    L.dev('l3switch', 'HQ-D1', 460, 80);
    L.dev('switch', 'HQ-A1', 460, 260);
    L.dev('pc', 'DEV-1', 800, 80);
    L.dev('pc', 'SALES-1', 200, 460);
    L.dev('pc', 'SALES-2', 400, 460);
    L.dev('testhost', 'TH1', 720, 460);
    L.link('HQ-D1', 'Gi0/1', 'HQ-A1', 'Gi0/1');
    L.link('DEV-1', 'Fa0', 'HQ-D1', 'Fa0/2');
    L.link('SALES-1', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('SALES-2', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.link('TH1', 'Fa0', 'HQ-A1', 'Fa0/24');
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      vlan 10
      name SALES
      vlan 20
      name DEV
      exit
      spanning-tree vlan 1,10,20 priority 4096
      interface GigabitEthernet0/1
      switchport trunk encapsulation dot1q
      switchport mode trunk
      switchport trunk native vlan 10
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 20
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface vlan 20
      ip address 10.20.20.1 255.255.255.0
      no shutdown
      exit
      ip dhcp excluded-address 10.20.10.1 10.20.10.199
      ip dhcp pool SALES
      network 10.20.10.0 255.255.255.0
      default-router 10.20.10.1`);
    L.cfg('HQ-A1', `hostname HQ-A1
      vlan 10
      name SALES
      vlan 20
      name DEV
      interface range FastEthernet0/1 - 24
      switchport access vlan 10
      interface GigabitEthernet0/1
      switchport mode trunk
      switchport trunk native vlan 10`);
    for (const h of ['SALES-1', 'SALES-2', 'TH1']) L.host(h, { dhcp: true });
    L.host('DEV-1', { ip: '10.20.20.10/24', gw: '10.20.20.1' });
  },
  checks: [
    { id: 'ts-mac', title: '시험: MAC 표 채우기가 막힘', points: 3, type: 'threatSim', from: 'TH1', scenario: 'mac-table-fill' },
    { id: 'ts-dhcp', title: '시험: DHCP 풀 비우기가 막힘', points: 3, type: 'threatSim', from: 'TH1', scenario: 'dhcp-exhaust' },
    { id: 'ts-stp', title: '시험: 더 좋은 BPDU로 루트 바꾸기가 막힘', points: 3, type: 'threatSim', from: 'TH1', scenario: 'stp-priority', args: [0] },
    { id: 'ts-trunk', title: '시험: 트렁크 요청이 막힘', points: 2, type: 'threatSim', from: 'TH1', scenario: 'trunk-request' },
    { id: 'ts-dtag', title: '시험: 이중 태그 10/20이 VLAN 20에 닿지 않음', points: 2, type: 'threatSim', from: 'TH1', scenario: 'double-tag', args: [10, 20] },
    { id: 'access-1', title: 'Fa0/1 access 고정', points: 1, type: 'config', device: 'HQ-A1', match: ifLine(users, 'switchport mode access') },
    { id: 'psec-1', title: 'Fa0/1 포트 보안 최대 2', points: 1, type: 'show', device: 'HQ-A1', command: 'show port-security interface fa0/1', match: 'Port Security\\s+: Enabled\\n(?:.*\\n)*?Maximum MAC Addresses\\s+: 2\\n' },
    { id: 'stp-1', title: 'Fa0/1 PortFast와 BPDU 차단', points: 1, type: 'config', device: 'HQ-A1', match: `^(?=[\\s\\S]*${ifLine(users, 'spanning-tree portfast')})[\\s\\S]*(?:${stpProtect})` },
    { id: 'native-a1', title: 'HQ-A1 트렁크 native 999', points: 1, type: 'show', device: 'HQ-A1', command: 'show interfaces trunk', match: '^Gi0/1\\s+\\S+\\s+\\S+\\s+trunking\\s+999$' },
    { id: 'native-d1', title: 'HQ-D1 트렁크 native 999', points: 1, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: '^Gi0/1\\s+\\S+\\s+\\S+\\s+trunking\\s+999$' },
    { id: 'vlan999', title: 'VLAN 999 NATIVE', points: 1, type: 'vlan', device: 'HQ-A1', vlan: 999, name: 'NATIVE' },
    { id: 'ip-s1', title: 'SALES-1 정상 주소', points: 1, type: 'hostIp', device: 'SALES-1', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'p-s1', title: 'SALES-1 → 게이트웨이', points: 1, type: 'ping', from: 'SALES-1', to: '10.20.10.1' },
    { id: 'p-s2-dev', title: 'SALES-2 → DEV-1', points: 1, type: 'ping', from: 'SALES-2', to: '10.20.20.10' },
  ],
  solution: {
    config: {
      'HQ-A1': `vlan 999
        name NATIVE
        exit
        interface range FastEthernet0/1 - 24
        switchport mode access
        switchport nonegotiate
        switchport port-security
        switchport port-security maximum 2
        spanning-tree portfast
        spanning-tree bpduguard enable
        interface GigabitEthernet0/1
        switchport trunk native vlan 999`,
      'HQ-D1': `vlan 999
        name NATIVE
        exit
        interface GigabitEthernet0/1
        switchport trunk native vlan 999`,
    },
  },
};
