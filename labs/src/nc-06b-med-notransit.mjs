// NC 6-2: MED로 들어오는 입구 정하기와 두 ISP 사이 중계 막기
// 시작 상태 = nc-05b 정답 + 데이터센터 DC-R1(ISP1 두 번째 라우터 ISP1-B와 eBGP, 공인 192.0.2.16/28)
// + 세 경계 라우터 iBGP 풀 메시 + 앞 담당자가 HQ-R1·DC-R1에 걸어 둔 route-map ISP1-OUT(모든 광고 MED 0).
// 정답 상태가 nc-07b-rr-ts의 시작 설정이 된다.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './nc-05b-dual-isp.mjs';

export default {
  id: 'nc-06b-med-notransit',
  title: 'NC 6-2 — MED로 입구 정하기와 중계 막기',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 50,
  topics: ['MED', 'set metric', 'route-map out', 'prefix-list out', '중계 차단', 'BGP 경로 선택', 'show ip bgp <접두사>'],
  task: `[상황] 데이터센터에 ISP1 두 번째 회선이 들어왔다. DC-R1이 ISP1의 두 번째 라우터 ISP1-B와 eBGP를 맺고, HQ-R1·HQ-R2·DC-R1은 루프백으로 iBGP 풀 메시를 맺고 있다(이미 설정됨). 두 경계(HQ-R1, DC-R1)가 공인 대역 두 개를 모두 ISP1에 알리는데, 앞 담당자가 두 라우터에 모든 광고의 MED를 0으로 붙이는 route-map ISP1-OUT을 걸어 두어 데이터센터 대역으로 오는 트래픽도 본사 회선으로 들어온다. 또 보안 감사에서 "누리마켓이 두 ISP 사이를 중계하는 경로를 광고하고 있다"는 지적을 받았다. ISP1·ISP1-B·ISP2·INET은 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Lo0 / Gi0/0 (ISP1) | 10.0.20.1/32, 203.0.113.2/30 | |
| HQ-R2 | Lo0 / Gi0/0 (ISP2) | 10.0.20.4/32, 198.51.100.10/30 | |
| DC-R1 | Lo0 / Gi0/0 (HQ-D1) | 10.0.40.1/32, 10.255.0.10/30 | |
| DC-R1 | Gi0/1 (ISP1-B) / Gi0/2 (DC 공인 LAN) | 203.0.113.18/30, 192.0.2.17/28 | |
| ISP1 (AS 64501) | Gi0/0 (HQ-R1) / Gi0/2 (ISP1-B) | 203.0.113.1/30, 203.0.113.21/30 | |
| ISP1-B (AS 64501) | Gi0/0 (ISP1) / Gi0/1 (DC-R1) | 203.0.113.22/30, 203.0.113.17/30 | |
| ISP2 (AS 64502) | Gi0/0 (HQ-R2) | 198.51.100.9/30 | |
| 본사 공인 대역 | PUB 192.0.2.10 | 192.0.2.0/28 | |
| 데이터센터 공인 대역 | DC-WEB 192.0.2.20 | 192.0.2.16/28 | |
| INET | 인터넷 시험 호스트 | 203.0.113.200/25 | |

[과제]
1. ISP1과 ISP1-B에서 show ip bgp 192.0.2.16과 show ip bgp 192.0.2.0으로 지금 고른 경로(best)와 그 이유를 기록한다.
2. HQ-R1은 ISP1에 본사 대역을 MED 10, 데이터센터 대역을 MED 50으로 알린다. DC-R1은 그 반대(데이터센터 대역 10, 본사 대역 50)로 ISP1-B에 알린다. 기존 route-map ISP1-OUT을 고쳐서 쓴다.
3. 세 경계 라우터(HQ-R1, HQ-R2, DC-R1)는 ISP 쪽으로 회사 공인 대역 두 개(192.0.2.0/28, 192.0.2.16/28)만 내보낸다. 이름 있는 prefix-list로 만들어 각 ISP 이웃의 out 방향에 건다.
4. ISP1·ISP1-B·ISP2의 BGP 표를 다시 확인한다.

[확인]
- ISP1: show ip bgp 192.0.2.16 (best가 ISP1-B 쪽, metric 10), show ip bgp 192.0.2.0
- ISP2: show ip bgp 에 AS 경로 64500 64501 이 없는지
- INET에서 tracert 192.0.2.20(데이터센터 회선으로 들어오는지), tracert 192.0.2.10
- DC-WEB, PUB에서 INET으로 ping`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    L.dev('router', 'ISP1-B', 450, 80);
    L.dev('router', 'DC-R1', 450, 260);
    L.dev('server', 'DC-WEB', 620, 420);
    L.link('ISP1', 'Gi0/2', 'ISP1-B', 'Gi0/0');
    L.link('ISP1-B', 'Gi0/1', 'DC-R1', 'Gi0/1');
    L.link('DC-R1', 'Gi0/0', 'HQ-D1', 'Fa0/23');
    L.link('DC-R1', 'Gi0/2', 'DC-WEB', 'Fa0');
    L.cfg('ISP1', `interface g0/2
      ip address 203.0.113.21 255.255.255.252
      no shutdown
      router bgp 64501
      neighbor 203.0.113.22 remote-as 64501
      neighbor 203.0.113.22 next-hop-self`);
    L.cfg('ISP1-B', `hostname ISP1-B
      interface g0/0
      ip address 203.0.113.22 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.17 255.255.255.252
      no shutdown
      router bgp 64501
      bgp router-id 203.0.113.22
      neighbor 203.0.113.21 remote-as 64501
      neighbor 203.0.113.21 next-hop-self
      neighbor 203.0.113.18 remote-as 64500`);
    L.cfg('HQ-D1', `interface fa0/23
      no switchport
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      router ospf 1
      network 10.255.0.8 0.0.0.3 area 0`);
    L.cfg('DC-R1', `hostname DC-R1
      interface lo0
      ip address 10.0.40.1 255.255.255.255
      interface g0/0
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.18 255.255.255.252
      no shutdown
      interface g0/2
      ip address 192.0.2.17 255.255.255.240
      no shutdown
      router ospf 1
      router-id 10.0.40.1
      passive-interface g0/2
      network 10.0.40.1 0.0.0.0 area 0
      network 10.255.0.8 0.0.0.3 area 0
      network 192.0.2.16 0.0.0.15 area 0
      route-map ISP1-OUT permit 10
      set metric 0
      router bgp 64500
      bgp router-id 10.0.40.1
      neighbor 203.0.113.17 remote-as 64501
      neighbor 203.0.113.17 route-map ISP1-OUT out
      neighbor 10.0.20.1 remote-as 64500
      neighbor 10.0.20.1 update-source Loopback0
      neighbor 10.0.20.1 next-hop-self
      neighbor 10.0.20.4 remote-as 64500
      neighbor 10.0.20.4 update-source Loopback0
      neighbor 10.0.20.4 next-hop-self
      network 192.0.2.0 mask 255.255.255.240
      network 192.0.2.16 mask 255.255.255.240`);
    L.cfg('HQ-R1', `route-map ISP1-OUT permit 10
      set metric 0
      router bgp 64500
      neighbor 203.0.113.1 route-map ISP1-OUT out
      neighbor 10.0.40.1 remote-as 64500
      neighbor 10.0.40.1 update-source Loopback0
      neighbor 10.0.40.1 next-hop-self
      network 192.0.2.16 mask 255.255.255.240`);
    L.cfg('HQ-R2', `router bgp 64500
      neighbor 10.0.40.1 remote-as 64500
      neighbor 10.0.40.1 update-source Loopback0
      neighbor 10.0.40.1 next-hop-self
      network 192.0.2.16 mask 255.255.255.240`);
    L.host('DC-WEB', { ip: '192.0.2.20/28', gw: '192.0.2.17' });
  },
  checks: [
    { id: 'isp1-dc', title: 'ISP1의 192.0.2.16/28 best가 ISP1-B 쪽(MED 10)', points: 3, type: 'show', device: 'ISP1', command: 'show ip bgp 192.0.2.16', match: String.raw`203\.0\.113\.22 from[^\n]*\n\s+Origin IGP, metric 10,[^\n]*best` },
    { id: 'isp1-hq', title: 'ISP1의 192.0.2.0/28 best가 HQ-R1 쪽(MED 10)', points: 2, type: 'show', device: 'ISP1', command: 'show ip bgp 192.0.2.0', match: String.raw`203\.0\.113\.2 from[^\n]*\n\s+Origin IGP, metric 10,[^\n]*best` },
    { id: 'isp1b-hq', title: 'ISP1-B도 본사 대역은 ISP1 쪽(MED 10)을 고름', points: 2, type: 'show', device: 'ISP1-B', command: 'show ip bgp 192.0.2.0', match: String.raw`203\.0\.113\.21 from[^\n]*\n\s+Origin IGP, metric 10,[^\n]*best` },
    { id: 'trace-dc', title: 'INET → DC-WEB가 데이터센터 회선(ISP1-B) 경유', points: 3, type: 'show', device: 'INET', command: 'tracert 192.0.2.20', match: String.raw`^\s*2\s.*203\.0\.113\.22\s*$[\s\S]*192\.0\.2\.20\s*\n\s*\nTrace complete` },
    { id: 'trace-hq', title: 'INET → PUB가 본사 회선 경유', points: 1, type: 'show', device: 'INET', command: 'tracert 192.0.2.10', match: String.raw`^\s*2\s.*203\.0\.113\.2\s*$` },
    { id: 'isp2-no-transit', title: 'ISP2에 64500 64501 경로 없음', points: 3, type: 'show', device: 'ISP2', command: 'show ip bgp', match: String.raw`64500 64501`, absent: true },
    { id: 'isp1-no-transit', title: 'ISP1-B에 64500 64502 경로 없음', points: 2, type: 'show', device: 'ISP1-B', command: 'show ip bgp', match: String.raw`64500 64502`, absent: true },
    { id: 'isp1-no-transit2', title: 'ISP1에 64500 64502 경로 없음', points: 1, type: 'show', device: 'ISP1', command: 'show ip bgp', match: String.raw`64500 64502`, absent: true },
    { id: 'pl-r2', title: 'HQ-R2 ISP2 이웃 out 방향 prefix-list', points: 1, type: 'config', device: 'HQ-R2', match: String.raw`^ neighbor 198\.51\.100\.9 prefix-list \S+ out` },
    { id: 'isp2-hq', title: 'ISP2에 본사 공인 대역 유지', points: 1, type: 'route', device: 'ISP2', prefix: '192.0.2.0/28', code: 'B' },
    { id: 'isp2-dc', title: 'ISP2에 데이터센터 공인 대역 유지', points: 1, type: 'route', device: 'ISP2', prefix: '192.0.2.16/28', code: 'B' },
    { id: 'ping-dc', title: 'DC-WEB → INET', points: 1, type: 'ping', from: 'DC-WEB', to: '203.0.113.200' },
    { id: 'ping-pub', title: 'PUB → INET', points: 1, type: 'ping', from: 'PUB', to: '203.0.113.200' },
  ],
  solution: {
    config: {
      'HQ-R1': `ip prefix-list NURI-PUBLIC seq 5 permit 192.0.2.0/28
        ip prefix-list NURI-PUBLIC seq 10 permit 192.0.2.16/28
        ip prefix-list HQ-BLOCK seq 5 permit 192.0.2.0/28
        ip prefix-list DC-BLOCK seq 5 permit 192.0.2.16/28
        no route-map ISP1-OUT
        route-map ISP1-OUT permit 10
        match ip address prefix-list HQ-BLOCK
        set metric 10
        route-map ISP1-OUT permit 20
        match ip address prefix-list DC-BLOCK
        set metric 50
        router bgp 64500
        neighbor 203.0.113.1 prefix-list NURI-PUBLIC out`,
      'DC-R1': `ip prefix-list NURI-PUBLIC seq 5 permit 192.0.2.0/28
        ip prefix-list NURI-PUBLIC seq 10 permit 192.0.2.16/28
        ip prefix-list HQ-BLOCK seq 5 permit 192.0.2.0/28
        ip prefix-list DC-BLOCK seq 5 permit 192.0.2.16/28
        no route-map ISP1-OUT
        route-map ISP1-OUT permit 10
        match ip address prefix-list DC-BLOCK
        set metric 10
        route-map ISP1-OUT permit 20
        match ip address prefix-list HQ-BLOCK
        set metric 50
        router bgp 64500
        neighbor 203.0.113.17 prefix-list NURI-PUBLIC out`,
      'HQ-R2': `ip prefix-list NURI-PUBLIC seq 5 permit 192.0.2.0/28
        ip prefix-list NURI-PUBLIC seq 10 permit 192.0.2.16/28
        router bgp 64500
        neighbor 198.51.100.9 prefix-list NURI-PUBLIC out`,
    },
  },
};
