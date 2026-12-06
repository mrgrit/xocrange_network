// NB 5-2: 누리마켓 인터넷 연결 — 동적 NAT 풀 소진을 본 뒤 PAT로 바꾸고, 사내 웹 서버를 포트 포워딩으로 공개
// 사슬: 시작 = nb-04b-dhcp-relay 정답 + WEB-HQ + ISP1의 192.0.2.0/28 경로. 이 랩의 정답은 nb-06c-guest-acl의 시작 상태다.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './nb-04b-dhcp-relay.mjs';

const ifNat = (ifn, dir) => `^interface ${ifn}\\n(?: .*\\n)*? ip nat ${dir}$`;

export default {
  id: 'nb-05b-pat-portforward',
  title: 'NB 5-2 — 누리마켓 인터넷 연결: 풀 소진에서 PAT와 포트 포워딩까지',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 40,
  topics: ['NAT inside/outside', '동적 NAT 풀', '풀 소진', 'PAT(overload)', '포트 포워딩', 'show ip nat statistics', 'show ip nat translations'],
  task: `[상황] 누리마켓 본사 PC가 인터넷에 나가야 한다. ISP1은 사설 대역을 라우팅하지 않고, 회사 몫 공인 블록 192.0.2.0/28을 HQ-R1 쪽으로 라우팅해 준다. 처음에는 공인 주소 두 개짜리 풀로 동적 NAT를 걸어 보고, 풀이 모자라는 것을 확인한 뒤 HQ-R1 바깥 인터페이스 주소 하나를 함께 쓰는 PAT로 바꾼다. 경영지원 VLAN에 있는 사내 웹 서버 WEB-HQ는 공인 주소 192.0.2.10의 TCP 80으로 바깥에 공개한다. ISP1·INET은 수정하지 않는다.
[시작 상태] 실습 4-2의 정답 구성. 부서 PC는 DHCP 주소를 받아 쓰고 있다. WEB-HQ(10.20.30.5/24, GW 10.20.30.1, 웹 서비스 켜짐)가 추가되었다.

[주소]
| 항목 | 값 |
|---|---|
| HQ-R1 inside | Gi0/0 (HQ-D1 쪽), Gi0/1 (HQ-D2 쪽) |
| HQ-R1 outside | Gi0/2 203.0.113.2/30 (ISP1 쪽) |
| 변환할 사내 대역 | 10.20.0.0/16 (표준 ACL 1) |
| 처음 쓸 공인 풀 | 192.0.2.1 ~ 192.0.2.2 (/28) |
| 공개할 서버 | WEB-HQ 10.20.30.5 TCP 80 → 192.0.2.10 TCP 80 |
| 인터넷 시험 서버 | INET 203.0.113.200 |

[과제]
1. HQ-R1의 inside·outside 인터페이스를 지정한다.
2. 표준 ACL 1로 10.20.0.0/16을 지정하고, 공인 풀(192.0.2.1 ~ 192.0.2.2)로 동적 NAT를 건다. overload는 붙이지 않는다.
3. PC-10, PC-20, PC-30 순서로 INET에 ping 한다. 세 번째 PC가 실패하는 것을 show ip nat statistics와 show ip nat translations로 설명한다.
4. 같은 ACL 1을 Gi0/2 주소로 PAT(overload) 하는 규칙으로 바꾼다. 풀을 쓰는 규칙은 남기지 않는다(바꾼 뒤 clear ip nat translation *로 남은 변환을 지운다).
5. WEB-HQ의 TCP 80을 공인 주소 192.0.2.10의 TCP 80으로 포트 포워딩 한다.

[확인]
- PC 네 대 → INET(203.0.113.200) ping
- HQ-R1: show ip nat translations에 203.0.113.2:포트 형태의 항목과 192.0.2.10:80 정적 항목
- INET 명령 프롬프트에서 telnet 192.0.2.10 80이 Open 되는지`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    L.dev('server', 'WEB-HQ', 700, 620);
    L.link('WEB-HQ', 'Fa0', 'HQ-A1', 'Fa0/5');
    L.host('WEB-HQ', { ip: '10.20.30.5/24', gw: '10.20.30.1' });
    L.server('WEB-HQ', { http: true });
    L.cfg('ISP1', 'ip route 192.0.2.0 255.255.255.240 203.0.113.2');
  },
  checks: [
    { id: 'in-g0', title: 'HQ-R1 Gi0/0 NAT inside', points: 1, type: 'config', device: 'HQ-R1', match: ifNat('GigabitEthernet0/0', 'inside') },
    { id: 'in-g1', title: 'HQ-R1 Gi0/1 NAT inside', points: 1, type: 'config', device: 'HQ-R1', match: ifNat('GigabitEthernet0/1', 'inside') },
    { id: 'out-g2', title: 'HQ-R1 Gi0/2 NAT outside', points: 1, type: 'config', device: 'HQ-R1', match: ifNat('GigabitEthernet0/2', 'outside') },
    { id: 'acl1', title: 'ACL 1 = 10.20.0.0/16', points: 1, type: 'config', device: 'HQ-R1', match: '^access-list 1 permit 10\\.20\\.0\\.0 0\\.0\\.255\\.255$' },
    { id: 'pat', title: 'ACL 1을 Gi0/2 주소로 PAT', points: 2, type: 'config', device: 'HQ-R1', match: '^ip nat inside source list 1 interface GigabitEthernet0/2 overload$' },
    { id: 'no-pool-rule', title: '풀을 쓰는 규칙을 남기지 않음', points: 1, type: 'config', device: 'HQ-R1', match: '^ip nat inside source list \\S+ pool ', absent: true },
    { id: 'p10', title: 'PC-10 → INET', points: 2, type: 'ping', from: 'PC-10', to: '203.0.113.200' },
    { id: 'p20', title: 'PC-20 → INET', points: 2, type: 'ping', from: 'PC-20', to: '203.0.113.200' },
    { id: 'p30', title: 'PC-30 → INET', points: 2, type: 'ping', from: 'PC-30', to: '203.0.113.200' },
    { id: 'p40', title: 'PC-40 → INET', points: 2, type: 'ping', from: 'PC-40', to: '203.0.113.200' },
    { id: 'xlate', title: 'show ip nat translations에 203.0.113.2:포트 항목', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip nat translations', match: '^icmp\\s+203\\.0\\.113\\.2:\\d+\\s+10\\.20\\.\\d+\\.\\d+:\\d+' },
    { id: 'pf-entry', title: '정적 항목 192.0.2.10:80 ↔ 10.20.30.5:80', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip nat translations', match: '^tcp\\s+192\\.0\\.2\\.10:80\\s+10\\.20\\.30\\.5:80\\s' },
    { id: 'pf-http', title: 'INET → 192.0.2.10 TCP 80 연결', points: 3, type: 'tcp', from: 'INET', to: '192.0.2.10', port: 80 },
    { id: 'pf-only80', title: '192.0.2.10은 TCP 80만 공개(ping 응답 없음)', points: 1, type: 'ping', from: 'INET', to: '192.0.2.10', expect: false },
  ],
  solution: {
    config: {
      'HQ-R1': `interface GigabitEthernet0/0
        ip nat inside
        interface GigabitEthernet0/1
        ip nat inside
        interface GigabitEthernet0/2
        ip nat outside
        exit
        access-list 1 permit 10.20.0.0 0.0.255.255
        ip nat pool HQ-POOL 192.0.2.1 192.0.2.2 netmask 255.255.255.240
        ip nat inside source list 1 pool HQ-POOL
        no ip nat inside source list 1 pool HQ-POOL
        ip nat inside source list 1 interface GigabitEthernet0/2 overload
        ip nat inside source static tcp 10.20.30.5 80 192.0.2.10 80`,
    },
    steps: [{ device: 'HQ-R1', exec: ['clear ip nat translation *'] }],
  },
};
