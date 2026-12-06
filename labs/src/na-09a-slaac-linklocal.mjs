// NA 9-1: 누리마켓 본사 SVI에 IPv6 올리기 — 링크 로컬, SLAAC(EUI-64), 고정 주소, 이중 스택
// 시작 상태 = na-05c-hq-svi 정답 + 경영지원 VLAN 30 파일 서버 FS1(HQ-A2 Fa0/14, IPv4만).
// L3 스위치 SVI의 IPv6 라우팅을 쓰는 첫 랩이다(src/engine/l3v6.js).
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './na-05c-hq-svi.mjs';

const PCS = ['PC10-1', 'PC20-1', 'PC30-1', 'PC10-2', 'PC20-2', 'PC30-2'];
const v6if = (v) => `^Vlan${v}\\s+\\[up/up\\]\\n\\s+FE80::1\\n\\s+2001:DB8:20:${v}::1$`;
// SLAAC 주소: 접두사 + EUI-64 인터페이스 ID(가운데 FF:FE)
const slaac = (v) => `IPv6 Address[. ]*: 2001:DB8:20:${v}:[0-9A-F]{1,4}:[0-9A-F]{0,2}FF:FE[0-9A-F]{2}:[0-9A-F]{1,4}/64$`;

export default {
  id: 'na-09a-slaac-linklocal',
  title: 'NA 9-1 — 누리마켓 본사 SVI에 IPv6 올리기',
  track: 'NA 기초·스위칭',
  level: 2,
  minutes: 30,
  topics: ['IPv6 주소 표기', 'ipv6 unicast-routing', 'SVI IPv6', '링크 로컬 주소', 'SLAAC', 'EUI-64', 'NDP(NS·NA)', '이중 스택'],
  task: `[상황] 누리마켓 본사 부서 VLAN에 IPv6를 함께 올린다. 부서 PC는 주소를 스스로 만드는 SLAAC를 쓰고, 경영지원 VLAN의 파일 서버 FS1은 고정 주소를 쓴다. 게이트웨이는 5장에서 만든 HQ-D1 SVI가 IPv4와 함께 맡는다. 어느 VLAN이든 PC가 보는 IPv6 기본 게이트웨이를 fe80::1 하나로 통일한다.
IPv4는 모두 동작한다. IPv6 설정은 없고, PC의 IPv6는 꺼져 있다.

[주소]
| VLAN | IPv6 접두사 | HQ-D1 SVI 전역 주소 | HQ-D1 링크 로컬 |
|---|---|---|---|
| 10 SALES | 2001:db8:20:10::/64 | 2001:db8:20:10::1/64 | fe80::1 |
| 20 DEV | 2001:db8:20:20::/64 | 2001:db8:20:20::1/64 | fe80::1 |
| 30 ADMIN | 2001:db8:20:30::/64 | 2001:db8:20:30::1/64 | fe80::1 |

| 장비 | 포트 | IPv4 | IPv6 |
|---|---|---|---|
| PC10-1, PC20-1, PC30-1 | HQ-A1 Fa0/1, Fa0/7, Fa0/13 | 그대로 | SLAAC(자동) |
| PC10-2, PC20-2, PC30-2 | HQ-A2 Fa0/1, Fa0/7, Fa0/13 | 그대로 | SLAAC(자동) |
| FS1 | HQ-A2 Fa0/14 | 10.20.30.10/24 | 2001:db8:20:30::10/64, 게이트웨이 fe80::1 |

[과제]
1. HQ-D1이 IPv6 패킷을 라우팅하게 한다.
2. HQ-D1 Vlan10, Vlan20, Vlan30에 표의 전역 주소를 넣고 링크 로컬 주소를 fe80::1로 고정한다.
3. 여섯 PC의 IPv6 설정을 자동으로 바꾼다. ipv6config로 받은 접두사, 만들어진 주소의 인터페이스 ID, 게이트웨이를 확인한다. 인터페이스 ID와 ipconfig /all의 물리 주소를 비교해 EUI-64로 만든 것인지 설명한다.
4. FS1에 표의 IPv6 주소와 게이트웨이를 고정으로 넣는다.
5. 시뮬레이션 모드에서 PC10-1 → FS1 IPv6 ping을 재생하고, PC10-1이 게이트웨이의 MAC 주소를 찾는 NS·NA를 확인한다. HQ-D1 show ipv6 neighbors에 무엇이 생겼는지 본다.
6. VLAN 사이 IPv6 ping과 IPv4 ping이 함께 되는지 확인한다(이중 스택).

[확인]
- HQ-D1: show ipv6 interface brief, show ipv6 route, show ipv6 neighbors
- PC: ipv6config, ipconfig /all
- PC10-1 → 2001:db8:20:30::10, PC20-2 → 2001:db8:20:30::10, FS1 → 2001:db8:20:10::1 ping, PC10-1 → 10.20.30.10 ping`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    L.dev('server', 'FS1', 880, 380);
    L.link('FS1', 'Fa0', 'HQ-A2', 'Fa0/14');
    L.host('FS1', { ip: '10.20.30.10/24', gw: '10.20.30.1' });
  },
  checks: [
    { id: 'v6routing', title: 'HQ-D1 ipv6 unicast-routing', points: 1, type: 'config', device: 'HQ-D1', match: '^ipv6 unicast-routing$' },
    { id: 'svi10', title: 'HQ-D1 Vlan10 링크 로컬 FE80::1과 전역 주소', points: 1, type: 'show', device: 'HQ-D1', command: 'show ipv6 interface brief', match: v6if(10) },
    { id: 'svi20', title: 'HQ-D1 Vlan20 링크 로컬 FE80::1과 전역 주소', points: 1, type: 'show', device: 'HQ-D1', command: 'show ipv6 interface brief', match: v6if(20) },
    { id: 'svi30', title: 'HQ-D1 Vlan30 링크 로컬 FE80::1과 전역 주소', points: 1, type: 'show', device: 'HQ-D1', command: 'show ipv6 interface brief', match: v6if(30) },
    { id: 'slaac-10-1', title: 'PC10-1 SLAAC(EUI-64) 주소', points: 1, type: 'show', device: 'PC10-1', command: 'ipv6config', match: slaac(10) },
    { id: 'slaac-20-2', title: 'PC20-2 SLAAC(EUI-64) 주소', points: 1, type: 'show', device: 'PC20-2', command: 'ipv6config', match: slaac(20) },
    { id: 'slaac-30-1', title: 'PC30-1 SLAAC(EUI-64) 주소', points: 1, type: 'show', device: 'PC30-1', command: 'ipv6config', match: slaac(30) },
    { id: 'gw6-10-2', title: 'PC10-2 IPv6 게이트웨이 FE80::1', points: 1, type: 'show', device: 'PC10-2', command: 'ipv6config', match: 'Default Gateway[. ]*: FE80::1$' },
    { id: 'fs1-v6', title: 'FS1 고정 IPv6 주소와 게이트웨이', points: 2, type: 'show', device: 'FS1', command: 'ipv6config', match: 'IPv6 Address[. ]*: 2001:DB8:20:30::10/64\\n[\\s\\S]*Default Gateway[. ]*: FE80::1$' },
    { id: 'p6-10-fs1', title: 'PC10-1 → FS1 (IPv6, VLAN 10 → 30)', points: 2, type: 'ping', from: 'PC10-1', to: '2001:db8:20:30::10' },
    { id: 'p6-20-fs1', title: 'PC20-2 → FS1 (IPv6, VLAN 20 → 30)', points: 2, type: 'ping', from: 'PC20-2', to: '2001:db8:20:30::10' },
    { id: 'p6-fs1-gw10', title: 'FS1 → HQ-D1 Vlan10 (IPv6)', points: 1, type: 'ping', from: 'FS1', to: '2001:db8:20:10::1' },
    { id: 'p6-30-2', title: 'PC30-2 → FS1 (IPv6, 같은 VLAN)', points: 1, type: 'ping', from: 'PC30-2', to: '2001:db8:20:30::10' },
    { id: 'p4-10-fs1', title: 'PC10-1 → FS1 (IPv4 유지)', points: 1, type: 'ping', from: 'PC10-1', to: '10.20.30.10' },
    { id: 'nd-d1', title: 'HQ-D1 IPv6 이웃 표에 FS1', points: 1, type: 'show', device: 'HQ-D1', command: 'show ipv6 neighbors', match: '^2001:DB8:20:30::10\\s.*Vl(an)?30$' },
  ],
  solution: {
    config: {
      'HQ-D1': `ipv6 unicast-routing
        interface Vlan10
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:20:10::1/64
        interface Vlan20
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:20:20::1/64
        interface Vlan30
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:20:30::1/64`,
    },
    hosts: {
      ...Object.fromEntries(PCS.map((pc) => [pc, { ipv6: 'auto' }])),
      FS1: { ipv6: '2001:db8:20:30::10/64', gw6: 'fe80::1' },
    },
  },
};
