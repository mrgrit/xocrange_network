// NC 7-2: RR 클라이언트 지정 누락 진단과 ISP2 쪽 /27 집약(고장 진단 + 설정)
// 시작 상태 = nc-06b 정답 + DC-R2(route reflector) + iBGP를 모두 DC-R2와의 루프백 세션으로 바꿈(풀 메시 삭제)
// + 주입한 고장(지문에는 쓰지 않음): DC-R2에서 DC-R1만 route-reflector-client, HQ-R1·HQ-R2는 비클라이언트.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './nc-06b-med-notransit.mjs';

const toRR = `no neighbor 10.0.20.1
      no neighbor 10.0.20.4
      no neighbor 10.0.40.1
      neighbor 10.0.40.2 remote-as 64500
      neighbor 10.0.40.2 update-source Loopback0
      neighbor 10.0.40.2 next-hop-self`;

export default {
  id: 'nc-07b-rr-ts',
  title: 'NC 7-2 — RR 클라이언트 지정 누락 진단과 ISP2 집약',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 45,
  topics: ['route reflector', 'route-reflector-client', '비클라이언트 규칙', 'aggregate-address summary-only', 'prefix-list', '장애 기록'],
  task: `[티켓] "데이터센터 BGP를 route reflector 구조로 바꾼 뒤 본사 라우터 HQ-R1의 BGP 표에서 ISP2 경로(198.51.100.128/25)가, HQ-R2의 BGP 표에서 ISP1 경로(203.0.113.128/25)가 사라짐. 인터넷 접속은 됨."

[상황] 실습 6-2의 망에 데이터센터 라우터 DC-R2(Lo0 10.0.40.2, HQ-D1 Fa0/24와 10.255.0.13/30로 연결)를 더해 route reflector로 쓰기로 했다. 경계 라우터 세 대(HQ-R1, HQ-R2, DC-R1)는 iBGP를 DC-R2하고만 루프백으로 맺고, 기존 풀 메시 세션은 지웠다. 설계서에는 "경계 라우터 세 대는 모두 DC-R2의 클라이언트"라고 적혀 있다. 이어서 ISP2 쪽에는 회사 공인 대역 두 개(192.0.2.0/28, 192.0.2.16/28)를 192.0.2.0/27 한 줄로 알려 달라는 ISP2의 요청이 있다. ISP 장비는 수정하지 않는다.

[주소]
| 장비 | 루프백 | 역할 |
|---|---|---|
| HQ-R1 | 10.0.20.1 | ISP1 경계(203.0.113.2) |
| HQ-R2 | 10.0.20.4 | ISP2 경계(198.51.100.10) |
| DC-R1 | 10.0.40.1 | ISP1-B 경계(203.0.113.18) |
| DC-R2 | 10.0.40.2 | route reflector(Gi0/0 10.255.0.14/30) |

[과제]
1. HQ-R1·HQ-R2·DC-R1의 show ip bgp에서 어떤 경로가 빠져 있는지 기록한다.
2. DC-R2에서 이웃마다 클라이언트 표시를 확인하고, 반사 규칙(클라이언트·비클라이언트·eBGP 출처에 따라 누구에게 넘기는가)으로 빠진 경로를 설명해 원인을 정한다.
3. 설계서대로 고친 뒤 네 라우터의 BGP 표를 다시 확인한다.
4. HQ-R2는 ISP2에 공인 대역을 192.0.2.0/27 한 줄로만 알린다(두 /28은 ISP2에 보내지 않는다). 실습 6-2에서 ISP2 방향에 건 prefix-list도 이에 맞게 고친다. ISP1 쪽 광고(두 /28과 MED)는 바꾸지 않는다.
5. 장애 기록(증상, 확인 결과, 원인, 조치)을 작성한다.

[확인]
- DC-R2: show ip bgp neighbors 10.0.20.1, show ip bgp summary
- HQ-R1: show ip bgp 에 198.51.100.128/25
- ISP2: show ip bgp 에 192.0.2.0/27 한 줄, /28 없음 / ISP1: show ip bgp 192.0.2.16`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    L.dev('router', 'DC-R2', 700, 420);
    L.link('DC-R2', 'Gi0/0', 'HQ-D1', 'Fa0/24');
    L.cfg('HQ-D1', `interface fa0/24
      no switchport
      ip address 10.255.0.13 255.255.255.252
      no shutdown
      router ospf 1
      network 10.255.0.12 0.0.0.3 area 0`);
    L.cfg('DC-R2', `hostname DC-R2
      interface lo0
      ip address 10.0.40.2 255.255.255.255
      interface g0/0
      ip address 10.255.0.14 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.40.2
      network 10.0.40.2 0.0.0.0 area 0
      network 10.255.0.12 0.0.0.3 area 0
      router bgp 64500
      bgp router-id 10.0.40.2
      neighbor 10.0.20.1 remote-as 64500
      neighbor 10.0.20.1 update-source Loopback0
      neighbor 10.0.20.4 remote-as 64500
      neighbor 10.0.20.4 update-source Loopback0
      neighbor 10.0.40.1 remote-as 64500
      neighbor 10.0.40.1 update-source Loopback0
      neighbor 10.0.40.1 route-reflector-client`);
    for (const r of ['HQ-R1', 'HQ-R2', 'DC-R1']) L.cfg(r, `router bgp 64500\n${toRR}`);
  },
  checks: [
    { id: 'rr-hq1', title: 'DC-R2: HQ-R1이 Route-Reflector Client', points: 2, type: 'show', device: 'DC-R2', command: 'show ip bgp neighbors 10.0.20.1', match: 'Route-Reflector Client' },
    { id: 'rr-hq2', title: 'DC-R2: HQ-R2가 Route-Reflector Client', points: 2, type: 'show', device: 'DC-R2', command: 'show ip bgp neighbors 10.0.20.4', match: 'Route-Reflector Client' },
    { id: 'rr-sessions', title: 'HQ-R1의 iBGP 이웃은 DC-R2 하나', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip bgp summary', match: String.raw`^10\.0\.(20\.4|40\.1)\s`, absent: true },
    { id: 'hq1-isp2', title: 'HQ-R1에 ISP2 경로 B 198.51.100.128/25', points: 3, type: 'route', device: 'HQ-R1', prefix: '198.51.100.128/25', code: 'B' },
    { id: 'dc1-isp2', title: 'DC-R1에 ISP2 경로 B 198.51.100.128/25', points: 1, type: 'route', device: 'DC-R1', prefix: '198.51.100.128/25', code: 'B' },
    { id: 'hq2-isp1', title: 'HQ-R2에 ISP1 경로 B 203.0.113.128/25', points: 1, type: 'route', device: 'HQ-R2', prefix: '203.0.113.128/25', code: 'B' },
    { id: 'isp2-agg', title: 'ISP2에 192.0.2.0/27(경로 64500)', points: 3, type: 'show', device: 'ISP2', command: 'show ip bgp', match: String.raw`\*>\s+192\.0\.2\.0/27\s+198\.51\.100\.10\s.*\s64500 i` },
    { id: 'isp2-no28', title: 'ISP2에 /28 두 줄 없음', points: 2, type: 'show', device: 'ISP2', command: 'show ip bgp', match: String.raw`192\.0\.2\.(0|16)/28`, absent: true },
    { id: 'isp2-no-transit', title: 'ISP2에 여전히 중계 경로(64500 64501) 없음', points: 1, type: 'show', device: 'ISP2', command: 'show ip bgp', match: String.raw`64500 64501`, absent: true },
    { id: 'isp1-28', title: 'ISP1은 두 /28을 그대로 받음(데이터센터 대역 MED 10은 ISP1-B 쪽)', points: 2, type: 'show', device: 'ISP1', command: 'show ip bgp 192.0.2.16', match: String.raw`203\.0\.113\.22 from[^\n]*\n\s+Origin IGP, metric 10,[^\n]*best` },
    { id: 'isp1-no27', title: 'ISP1에는 /27을 보내지 않음', points: 1, type: 'route', device: 'ISP1', prefix: '192.0.2.0/27', expect: false },
    { id: 'ping-dc', title: 'DC-WEB → INET', points: 1, type: 'ping', from: 'DC-WEB', to: '203.0.113.200' },
    { id: 'ping-pub', title: 'PUB → INET', points: 1, type: 'ping', from: 'PUB', to: '203.0.113.200' },
  ],
  solution: {
    config: {
      'DC-R2': `router bgp 64500
        neighbor 10.0.20.1 route-reflector-client
        neighbor 10.0.20.4 route-reflector-client`,
      'HQ-R2': `ip prefix-list NURI-PUBLIC seq 15 permit 192.0.2.0/27
        router bgp 64500
        aggregate-address 192.0.2.0 255.255.255.224 summary-only`,
    },
  },
};
