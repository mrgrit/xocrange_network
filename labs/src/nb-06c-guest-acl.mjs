// NB 6-3: 누리마켓 손님 VLAN 격리(이름 확장 ACL, SVI in)와 관리 VLAN만 받는 VTY 접속 제한(access-class)
// 사슬: 시작 = nb-05b-pat-portforward 정답 + PC-99(관리 VLAN) + 세 장비의 SSH. 이 랩의 정답은 nb-07b-hsrp-svi의 시작 상태다.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './nb-05b-pat-portforward.mjs';

const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
const DEVS = ['HQ-R1', 'HQ-D1', 'HQ-D2'];
const vtyAcl = '^line vty 0 4\\n(?: .*\\n)*? access-class MGMT-ONLY in$';
// GUEST-IN entries in this order: DHCP, DNS, deny 10/8, permit any
const guestOrder = '(?<![\\s\\S])[\\s\\S]*Extended IP access list GUEST-IN\\n\\s+\\d+ permit udp any any eq (?:bootps|67)\\b[^\\n]*\\n\\s+\\d+ permit udp any any eq (?:domain|53)\\b[^\\n]*\\n\\s+\\d+ deny ip any 10\\.0\\.0\\.0 0\\.255\\.255\\.255\\b[^\\n]*\\n\\s+\\d+ permit ip any any';
const GUEST_ACL = `ip access-list extended GUEST-IN
        permit udp any any eq bootps
        permit udp any any eq domain
        deny ip any 10.0.0.0 0.255.255.255
        permit ip any any
        exit
        interface Vlan40
        ip access-group GUEST-IN in
        exit`;
const MGMT_ACL = `ip access-list standard MGMT-ONLY
        permit 10.20.99.0 0.0.0.255
        exit
        line vty 0 4
        access-class MGMT-ONLY in`;

export default {
  id: 'nb-06c-guest-acl',
  title: 'NB 6-3 — 누리마켓 손님 VLAN 격리와 관리 접속 제한',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 35,
  topics: ['이름 확장 ACL', 'ACL 방향과 위치', 'SVI ACL', '암묵적 deny', 'VTY access-class', 'SSH'],
  task: `[상황] 보안 점검에서 손님 VLAN(40)의 사용자가 사내 서버에 접속을 시도한 기록이 나왔다. 손님 VLAN은 주소를 받고 이름을 찾고 인터넷을 쓰는 것만 허용하고, 사내 대역(10.0.0.0/8)으로는 아무것도 보내지 못하게 한다. 또 HQ-R1·HQ-D1·HQ-D2의 원격 접속(SSH)은 관리 VLAN(99)에서만 받는다.
[시작 상태] 실습 5-2의 정답 구성. 관리 PC PC-99(10.20.99.21/24, GW 10.20.99.1)가 추가되었다. 세 장비에는 SSH가 설정되어 있다(사용자 netadmin, 암호 NuriOps2026, VTY는 SSH만 받음). PC-40은 손님 PC다.

[정책]
| 이름 | 종류 | 거는 곳 | 내용(순서대로) |
|---|---|---|---|
| GUEST-IN | 이름 확장 ACL | HQ-D1·HQ-D2 Vlan40, 들어오는 방향 | DHCP 요청(UDP 67) 허용 → DNS(UDP 53) 허용 → 목적지 10.0.0.0/8 거부 → 나머지 허용 |
| MGMT-ONLY | 이름 표준 ACL | HQ-R1·HQ-D1·HQ-D2 VTY 0 4 | 출발지 10.20.99.0/24만 허용 |

[과제]
1. HQ-D1과 HQ-D2에 GUEST-IN을 만들어 각자의 SVI 40에 건다. 지금은 HQ-D1이 VLAN 40의 게이트웨이지만, 7장에서 HQ-D2가 VLAN 40을 맡게 되므로 두 장비에 같이 건다.
2. 세 장비에 MGMT-ONLY를 만들어 VTY 접속에 적용한다.
3. 손님 PC·직원 PC·관리 PC에서 통과와 차단을 시험한다.

[확인]
- PC-40 → INET(203.0.113.200) 성공, PC-40 → PC-10 실패, PC-40 → WEB-HQ(10.20.30.5) 실패
- PC-99에서 ssh -l netadmin 10.0.20.1 접속 성공, PC-10에서 같은 명령은 거부
- show access-lists GUEST-IN의 항목 순서와 적중 수`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    L.dev('pc', 'PC-99', 820, 520);
    L.link('PC-99', 'Fa0', 'HQ-A1', 'Fa0/6');
    L.host('PC-99', { ip: '10.20.99.21/24', gw: '10.20.99.1' });
    for (const d of DEVS) {
      L.cfg(d, `ip domain-name hq.nurimarket.example
        username netadmin secret NuriOps2026
        crypto key generate rsa modulus 1024
        ip ssh version 2
        line vty 0 4
        login local
        transport input ssh`);
    }
  },
  checks: [
    { id: 'guest-inet', title: 'PC-40(손님) → INET 허용', points: 3, type: 'ping', from: 'PC-40', to: '203.0.113.200' },
    { id: 'guest-staff', title: 'PC-40 → PC-10 차단', points: 3, type: 'ping', from: 'PC-40', toHost: 'PC-10', expect: false },
    { id: 'guest-web', title: 'PC-40 → WEB-HQ 차단', points: 2, type: 'ping', from: 'PC-40', to: '10.20.30.5', expect: false },
    { id: 'guest-r1', title: 'PC-40 → HQ-R1 Loopback0 차단', points: 1, type: 'ping', from: 'PC-40', to: '10.0.20.1', expect: false },
    { id: 'guest-dhcp', title: 'PC-40은 계속 DHCP 주소를 가짐', points: 1, type: 'hostIp', device: 'PC-40', dhcp: true, subnet: '10.20.40.0/24' },
    { id: 'staff-web', title: 'PC-10 → WEB-HQ 허용(직원은 영향 없음)', points: 1, type: 'ping', from: 'PC-10', to: '10.20.30.5' },
    { id: 'staff-inet', title: 'PC-20 → INET 허용', points: 1, type: 'ping', from: 'PC-20', to: '203.0.113.200' },
    { id: 'acl-d1', title: 'HQ-D1 Vlan40 in에 GUEST-IN', points: 2, type: 'config', device: 'HQ-D1', match: '^interface Vlan40\\n(?: .*\\n)*? ip access-group GUEST-IN in$' },
    { id: 'acl-d2', title: 'HQ-D2 Vlan40 in에 GUEST-IN', points: 2, type: 'config', device: 'HQ-D2', match: '^interface Vlan40\\n(?: .*\\n)*? ip access-group GUEST-IN in$' },
    { id: 'order-d1', title: 'HQ-D1 GUEST-IN 항목 순서(DHCP → DNS → 10/8 거부 → 허용)', points: 2, type: 'show', device: 'HQ-D1', command: 'show access-lists GUEST-IN', match: guestOrder },
    { id: 'order-d2', title: 'HQ-D2 GUEST-IN 항목 순서', points: 1, type: 'show', device: 'HQ-D2', command: 'show access-lists GUEST-IN', match: guestOrder },
    { id: 'ssh-mgmt-r1', title: 'PC-99 → HQ-R1 SSH 허용', points: 2, type: 'remote', from: 'PC-99', to: '10.0.20.1', proto: 'ssh' },
    { id: 'ssh-staff-r1', title: 'PC-10 → HQ-R1 SSH 거부', points: 2, type: 'remote', from: 'PC-10', to: '10.0.20.1', proto: 'ssh', expect: false },
    { id: 'ssh-mgmt-d1', title: 'PC-99 → HQ-D1 SSH 허용', points: 1, type: 'remote', from: 'PC-99', to: '10.0.20.2', proto: 'ssh' },
    { id: 'ssh-staff-d2', title: 'PC-20 → HQ-D2 SSH 거부', points: 1, type: 'remote', from: 'PC-20', to: '10.0.20.3', proto: 'ssh', expect: false },
    { id: 'vty-r1', title: 'HQ-R1 VTY access-class MGMT-ONLY', points: 1, type: 'config', device: 'HQ-R1', match: vtyAcl },
    { id: 'vty-d1', title: 'HQ-D1 VTY access-class MGMT-ONLY', points: 1, type: 'config', device: 'HQ-D1', match: vtyAcl },
    { id: 'vty-d2', title: 'HQ-D2 VTY access-class MGMT-ONLY', points: 1, type: 'config', device: 'HQ-D2', match: vtyAcl },
  ],
  solution: {
    config: {
      'HQ-R1': MGMT_ACL,
      'HQ-D1': `${GUEST_ACL}\n${MGMT_ACL}`,
      'HQ-D2': `${GUEST_ACL}\n${MGMT_ACL}`,
    },
  },
};
