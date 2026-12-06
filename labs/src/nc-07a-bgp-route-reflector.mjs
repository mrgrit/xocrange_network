// NC 7-1: iBGP route reflector와 aggregate-address summary-only
export default {
  id: 'nc-07a-bgp-route-reflector',
  title: 'NC 7-1 — BGP route reflector와 경로 집약',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 50,
  topics: ['iBGP 스플릿 호라이즌', 'route reflector', 'route-reflector-client', 'aggregate-address', 'summary-only', 'next-hop-self'],
  task: `[상황] 누리마켓(AS 64500) 데이터센터는 코어 스위치(SW-CORE)에 라우터 네 대를 붙여 쓰고 있다. iBGP 풀 메시 대신 R1을 route reflector로 두려 한다.
R2는 인터넷 사업자 ISP1(ISP, AS 64501)과 연결되는 경계 라우터다. 인터페이스 주소와 ISP 라우터는 이미 설정되어 있다(ISP는 수정 금지).

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| R1 (RR) | Gi0/0 (코어) / Lo1 (관리 대역) | 10.255.0.1/29, 10.40.99.1/24 |
| R2 (경계) | Gi0/0 (코어) / Gi0/1 (ISP) | 10.255.0.2/29, 203.0.113.2/30 |
| R3 | Gi0/0 (코어) / Gi0/1 (웹 서버 LAN) | 10.255.0.3/29, 10.40.100.1/24 |
| R4 | Gi0/0 (코어) / Gi0/1 (주문 서버 LAN) | 10.255.0.4/29, 10.40.101.1/24 |
| ISP (AS 64501) | Gi0/0 (R2) / Gi0/1 (WEB) | 203.0.113.1/30, 203.0.113.65/26 |
| PC3 / PC4 | 웹 서버 LAN·주문 서버 LAN PC | 10.40.100.10/24, 10.40.101.10/24 (GW 각 LAN의 .1) |
| WEB | ISP 웹 서버 | 203.0.113.80/26, GW 203.0.113.65 |

라우터 ID: R1 10.0.40.1, R2 10.0.40.2, R3 10.0.40.3, R4 10.0.40.4

[과제]
1. AS 64500의 iBGP는 R1과 R2·R3·R4 사이에만 맺는다(코어 주소 사용, 클라이언트끼리는 맺지 않음).
2. R1을 route reflector로 만들고 R2·R3·R4를 클라이언트로 지정한다.
3. R1은 10.40.99.0/24, R3은 10.40.100.0/24, R4는 10.40.101.0/24를 network로 광고한다.
4. R2는 ISP(203.0.113.1)와 eBGP를 맺고, iBGP 이웃(R1)에게 next-hop-self를 적용한다.
5. R2는 데이터센터 대역을 사이트 대역 10.40.0.0/16 하나로 집약해 ISP에 광고하고, 개별 /24는 광고하지 않는다(summary-only).

[확인]
- R1: show ip bgp neighbors에서 Route-Reflector Client 표시
- R3: R4의 대역이 반사되어 들어오는지(show ip bgp)
- R2: 개별 /24 앞에 s(suppressed) 표시, ISP: 10.40.0.0/16 하나만 보이는지
- PC3 → WEB, PC3 → PC4 ping`,
  build(L) {
    L.dev('switch', 'SW-CORE', 450, 300);
    L.dev('router', 'R1', 450, 120);
    L.dev('router', 'R2', 200, 300);
    L.dev('router', 'R3', 330, 480);
    L.dev('router', 'R4', 600, 480);
    L.dev('router', 'ISP', 200, 100);
    L.dev('server', 'WEB', 100, 230);
    L.dev('pc', 'PC3', 330, 640);
    L.dev('pc', 'PC4', 600, 640);
    L.link('R1', 'Gi0/0', 'SW-CORE', 'Fa0/1');
    L.link('R2', 'Gi0/0', 'SW-CORE', 'Fa0/2');
    L.link('R3', 'Gi0/0', 'SW-CORE', 'Fa0/3');
    L.link('R4', 'Gi0/0', 'SW-CORE', 'Fa0/4');
    L.link('R2', 'Gi0/1', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'WEB', 'Fa0');
    L.link('R3', 'Gi0/1', 'PC3', 'Fa0');
    L.link('R4', 'Gi0/1', 'PC4', 'Fa0');
    L.cfg('SW-CORE', 'hostname SW-CORE');
    L.cfg('ISP', `hostname ISP
      interface g0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.65 255.255.255.192
      no shutdown
      router bgp 64501
      bgp router-id 203.0.113.65
      neighbor 203.0.113.2 remote-as 64500
      network 203.0.113.64 mask 255.255.255.192`);
    L.cfg('R1', `hostname R1
      interface g0/0
      ip address 10.255.0.1 255.255.255.248
      no shutdown
      interface lo1
      ip address 10.40.99.1 255.255.255.0`);
    L.cfg('R2', `hostname R2
      interface g0/0
      ip address 10.255.0.2 255.255.255.248
      no shutdown
      interface g0/1
      ip address 203.0.113.2 255.255.255.252
      no shutdown`);
    L.cfg('R3', `hostname R3
      interface g0/0
      ip address 10.255.0.3 255.255.255.248
      no shutdown
      interface g0/1
      ip address 10.40.100.1 255.255.255.0
      no shutdown`);
    L.cfg('R4', `hostname R4
      interface g0/0
      ip address 10.255.0.4 255.255.255.248
      no shutdown
      interface g0/1
      ip address 10.40.101.1 255.255.255.0
      no shutdown`);
    L.host('WEB', { ip: '203.0.113.80/26', gw: '203.0.113.65' });
    L.host('PC3', { ip: '10.40.100.10/24', gw: '10.40.100.1' });
    L.host('PC4', { ip: '10.40.101.10/24', gw: '10.40.101.1' });
  },
  checks: [
    { id: 'rr-client', title: 'R1에서 R3가 Route-Reflector Client', points: 2, type: 'show', device: 'R1', command: 'show ip bgp neighbors 10.255.0.3', match: 'Route-Reflector Client' },
    { id: 'rr-sum', title: 'R1 iBGP 이웃 3개 수립', points: 2, type: 'show', device: 'R1', command: 'show ip bgp summary', match: String.raw`^10\.255\.0\.2\s+4\s+64500\s.*\s\d+$[\s\S]*^10\.255\.0\.3\s+4\s+64500\s.*\s\d+$[\s\S]*^10\.255\.0\.4\s+4\s+64500\s.*\s\d+$` },
    { id: 'no-mesh', title: 'R3는 R1 하고만 iBGP(풀 메시 아님)', points: 1, type: 'show', device: 'R3', command: 'show ip bgp summary', match: String.raw`^10\.255\.0\.(2|4)\s`, absent: true },
    { id: 'reflect-r3', title: 'R3에 반사된 R4 대역(B 10.40.101.0/24)', points: 3, type: 'route', device: 'R3', prefix: '10.40.101.0/24', code: 'B' },
    { id: 'reflect-r4', title: 'R4에 반사된 R3 대역(B 10.40.100.0/24)', points: 2, type: 'route', device: 'R4', prefix: '10.40.100.0/24', code: 'B' },
    { id: 'web-r3', title: 'R3에 ISP 대역(다음 홉 R2)', points: 2, type: 'show', device: 'R3', command: 'show ip bgp', match: String.raw`\*>i\s?203\.0\.113\.64(/26)?\s+10\.255\.0\.2\s` },
    { id: 'suppressed', title: 'R2에서 개별 /24가 suppressed(s)', points: 2, type: 'show', device: 'R2', command: 'show ip bgp', match: String.raw`^s\*>i\s?10\.40\.100\.0/24\s+10\.255\.0\.3\s` },
    { id: 'agg-isp', title: 'ISP에 B 10.40.0.0/16', points: 3, type: 'route', device: 'ISP', prefix: '10.40.0.0/16', code: 'B' },
    { id: 'agg-only', title: 'ISP에 데이터센터 /24 없음', points: 2, type: 'show', device: 'ISP', command: 'show ip bgp', match: String.raw`(?<!10\.40\.\d+\.0/24[\s\S]*)\*>\s+10\.40\.0\.0(/16)?\s+203\.0\.113\.2(?![\s\S]*10\.40\.\d+\.0/24)` },
    { id: 'ping-web', title: 'PC3 → WEB', points: 3, type: 'ping', from: 'PC3', to: '203.0.113.80' },
    { id: 'ping-pc4', title: 'PC3 → PC4', points: 2, type: 'ping', from: 'PC3', to: '10.40.101.10' },
  ],
  solution: {
    config: {
      R1: `router bgp 64500
        bgp router-id 10.0.40.1
        neighbor 10.255.0.2 remote-as 64500
        neighbor 10.255.0.2 route-reflector-client
        neighbor 10.255.0.3 remote-as 64500
        neighbor 10.255.0.3 route-reflector-client
        neighbor 10.255.0.4 remote-as 64500
        neighbor 10.255.0.4 route-reflector-client
        network 10.40.99.0 mask 255.255.255.0`,
      R2: `router bgp 64500
        bgp router-id 10.0.40.2
        neighbor 10.255.0.1 remote-as 64500
        neighbor 10.255.0.1 next-hop-self
        neighbor 203.0.113.1 remote-as 64501
        aggregate-address 10.40.0.0 255.255.0.0 summary-only`,
      R3: `router bgp 64500
        bgp router-id 10.0.40.3
        neighbor 10.255.0.1 remote-as 64500
        network 10.40.100.0 mask 255.255.255.0`,
      R4: `router bgp 64500
        bgp router-id 10.0.40.4
        neighbor 10.255.0.1 remote-as 64500
        network 10.40.101.0 mask 255.255.255.0`,
    },
  },
};
