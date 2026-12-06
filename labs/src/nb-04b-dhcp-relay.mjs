// NB 4-2: HQ-R1 중앙 DHCP 풀과 두 분배 스위치 SVI의 DHCP 릴레이(목적지 = HQ-R1 Loopback0)
// 사슬: 시작 = nb-03c-ospf-migration 정답 + PC-30·PC-40. 이 랩의 정답은 nb-05b-pat-portforward의 시작 상태다.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './nb-03c-ospf-migration.mjs';

const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
const VLANS = [10, 20, 30, 40];
const helperRe = (v) => `^interface Vlan${v}\\n(?: .*\\n)*? ip helper-address 10\\.0\\.20\\.1$`;
const pool = (v) => `ip dhcp excluded-address 10.20.${v}.1 10.20.${v}.10
        ip dhcp pool VLAN${v}
        network 10.20.${v}.0 255.255.255.0
        default-router 10.20.${v}.1
        dns-server 203.0.113.200`;

export default {
  id: 'nb-04b-dhcp-relay',
  title: 'NB 4-2 — 누리마켓 중앙 풀과 두 분배 스위치의 릴레이',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 35,
  topics: ['DHCP 풀', 'excluded-address', 'ip helper-address', 'DHCP 릴레이', 'giaddr', 'APIPA', 'show ip dhcp binding'],
  task: `[상황] 누리마켓 본사는 부서 PC 주소를 손으로 관리하다가 주소 충돌을 겪었다. 본사 PC를 모두 DHCP로 바꾼다. 주소는 경계 라우터 HQ-R1이 중앙에서 나눠 주고, 각 부서 VLAN의 게이트웨이인 분배 스위치가 요청을 HQ-R1로 전달한다. 한 분배 스위치가 멈춰도 릴레이가 끊기지 않도록 HQ-D1·HQ-D2 둘 다 릴레이를 맡는다.
[시작 상태] 실습 3-3의 정답 구성. 경영지원(VLAN 30)·손님(VLAN 40) PC가 추가되었다. PC는 모두 고정 주소다.

[주소]
| VLAN | 대역 | 게이트웨이 | 나눠 주지 않는 주소 |
|---|---|---|---|
| 10 영업 | 10.20.10.0/24 | 10.20.10.1 | .1 ~ .10 |
| 20 개발 | 10.20.20.0/24 | 10.20.20.1 | .1 ~ .10 |
| 30 경영지원 | 10.20.30.0/24 | 10.20.30.1 | .1 ~ .10 |
| 40 손님 | 10.20.40.0/24 | 10.20.40.1 | .1 ~ .10 |
| DNS 서버 | 203.0.113.200 | | |
| DHCP 서버 | HQ-R1 Loopback0 10.0.20.1 | | |

[과제]
1. HQ-R1에 VLAN 10·20·30·40용 제외 범위와 DHCP 풀 네 개를 만든다. 풀마다 기본 게이트웨이(위 표)와 DNS 서버를 준다.
2. HQ-D1과 HQ-D2의 SVI 10·20·30·40에서 DHCP 요청을 HQ-R1 Loopback0으로 전달한다.
3. PC-10·PC-20·PC-30·PC-40을 DHCP로 바꾼다.
4. (관찰) 한 VLAN의 릴레이를 두 분배 스위치에서 모두 빼고 그 VLAN PC의 주소를 갱신해 169.254 주소가 되는 것을 본 뒤, 원인을 설명하고 되돌린다. 채점은 되돌린 상태로 한다.

[확인]
- PC: ipconfig /all의 주소·게이트웨이·DNS 서버·DHCP 서버
- HQ-R1: show ip dhcp binding에서 대역마다 첫 주소가 .11인지
- PC-30 → 203.0.113.2 ping`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    L.dev('pc', 'PC-30', 460, 620);
    L.dev('pc', 'PC-40', 580, 620);
    L.link('PC-30', 'Fa0', 'HQ-A1', 'Fa0/3');
    L.link('PC-40', 'Fa0', 'HQ-A1', 'Fa0/4');
    L.host('PC-30', { ip: '10.20.30.21/24', gw: '10.20.30.1' });
    L.host('PC-40', { ip: '10.20.40.21/24', gw: '10.20.40.1' });
  },
  checks: [
    { id: 'pc10', title: 'PC-10 DHCP 주소(VLAN 10)', points: 2, type: 'hostIp', device: 'PC-10', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'pc20', title: 'PC-20 DHCP 주소(VLAN 20)', points: 2, type: 'hostIp', device: 'PC-20', dhcp: true, subnet: '10.20.20.0/24' },
    { id: 'pc30', title: 'PC-30 DHCP 주소(VLAN 30)', points: 2, type: 'hostIp', device: 'PC-30', dhcp: true, subnet: '10.20.30.0/24' },
    { id: 'pc40', title: 'PC-40 DHCP 주소(VLAN 40)', points: 2, type: 'hostIp', device: 'PC-40', dhcp: true, subnet: '10.20.40.0/24' },
    { id: 'binding', title: 'HQ-R1 바인딩: 대역마다 첫 주소 .11(제외 범위)', points: 3, type: 'show', device: 'HQ-R1', command: 'show ip dhcp binding', match: all(...VLANS.map((v) => `^10\\.20\\.${v}\\.11\\s`)) },
    { id: 'opts', title: 'PC-30 게이트웨이 10.20.30.1, DNS 203.0.113.200', points: 2, type: 'show', device: 'PC-30', command: 'ipconfig /all', match: all('Default Gateway[. ]*: 10\\.20\\.30\\.1$', '203\\.0\\.113\\.200$') },
    { id: 'helper-d1', title: 'HQ-D1 SVI 10·20·30·40 릴레이 → 10.0.20.1', points: 2, type: 'config', device: 'HQ-D1', match: all(...VLANS.map(helperRe)) },
    { id: 'helper-d2', title: 'HQ-D2 SVI 10·20·30·40 릴레이 → 10.0.20.1', points: 2, type: 'config', device: 'HQ-D2', match: all(...VLANS.map(helperRe)) },
    {
      id: 'relay-d2', title: 'HQ-D1 SVI 20이 멈춰도 PC-20이 HQ-D2 릴레이로 주소를 받음', points: 2, type: 'failover',
      fault: [{ device: 'HQ-D1', config: 'interface Vlan20\nshutdown' }, { device: 'PC-20', exec: ['ipconfig /release', 'ipconfig /renew'] }],
      checks: [{ id: 'pc20-renew', type: 'hostIp', device: 'PC-20', dhcp: true, subnet: '10.20.20.0/24' }],
    },
    { id: 'p30-out', title: 'PC-30 → 203.0.113.2', points: 2, type: 'ping', from: 'PC-30', to: '203.0.113.2' },
    { id: 'p40-p10', title: 'PC-40 → PC-10', points: 1, type: 'ping', from: 'PC-40', toHost: 'PC-10' },
  ],
  solution: {
    config: {
      'HQ-R1': VLANS.map(pool).join('\n'),
      'HQ-D1': VLANS.map((v) => `interface Vlan${v}\nip helper-address 10.0.20.1`).join('\n'),
      'HQ-D2': VLANS.map((v) => `interface Vlan${v}\nip helper-address 10.0.20.1`).join('\n'),
    },
    hosts: {
      'PC-10': { dhcp: true },
      'PC-20': { dhcp: true },
      'PC-30': { dhcp: true },
      'PC-40': { dhcp: true },
    },
  },
};
