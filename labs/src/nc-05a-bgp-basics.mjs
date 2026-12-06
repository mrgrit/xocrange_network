// NC 5-1: eBGP/iBGP 기초 — 루프백 iBGP, update-source, next-hop-self, network
export default {
  id: 'nc-05a-bgp-basics',
  title: 'NC 5-1 — BGP 기초: eBGP와 루프백 iBGP',
  track: 'NC 엔터프라이즈 라우팅',
  level: 2,
  minutes: 45,
  topics: ['eBGP', 'iBGP', 'update-source', 'next-hop-self', 'network mask', 'show ip bgp'],
  task: `[상황] 누리마켓(AS 64500)이 인터넷 사업자 ISP1(AS 64501)과 BGP로 연결한다.
사내 라우터 R1·R2·R3은 OSPF로 루프백과 내부 링크만 서로 알고 있다(이미 설정됨). 본사 LAN, 데이터센터 대역, 부산 지점 대역은 OSPF에 넣지 않았고 BGP 로만 알린다.
ISP 라우터는 이미 구성되어 있으니 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| ISP (AS 64501) | Gi0/0 (R1) | 203.0.113.1/30 |
| ISP | Gi0/1 (WEB) / Lo1 | 203.0.113.65/26, 198.51.100.1/24 |
| R1 | Gi0/0 (ISP) / Gi0/1 (R2) | 203.0.113.2/30, 10.255.0.1/30 |
| R1 | Gi0/2 (본사 영업 LAN) | 10.20.10.1/24 |
| R2 | Gi0/0 (R1) / Gi0/1 (R3) | 10.255.0.2/30, 10.255.0.5/30 |
| R2 | Lo10 (데이터센터 서버 대역) | 10.40.100.1/24 |
| R3 | Gi0/0 (R2) / Lo10 (부산 지점 대역) | 10.255.0.6/30, 10.30.10.1/24 |
| R1 / R2 / R3 | Lo0 | 10.0.20.1/32, 10.0.40.1/32, 10.0.30.1/32 |
| WEB | ISP 웹 서버 | 203.0.113.80/26, GW 203.0.113.65 |
| PC-HQ | 본사 PC | 10.20.10.10/24, GW 10.20.10.1 |

[과제]
1. R1에서 ISP(203.0.113.1, AS 64501)와 eBGP 이웃을 맺는다.
2. R1·R2·R3은 AS 64500으로 iBGP 풀 메시를 만든다. 이웃 주소는 상대 Lo0이고, update-source Loopback0을 쓴다.
3. R1은 iBGP 이웃에게 광고할 때 다음 홉을 자신으로 바꾼다(next-hop-self). ISP 연결 링크를 OSPF에 넣지 않는다.
4. R1은 10.20.10.0/24, R2는 10.40.100.0/24, R3은 10.30.10.0/24를 network 명령(mask 포함)으로 광고한다.
5. 본사 PC-HQ에서 ISP의 WEB(203.0.113.80)과 198.51.100.1까지 ping이 되어야 한다.

[확인]
- show ip bgp summary, show ip bgp
- R2·R3에서 203.0.113.64/26의 다음 홉이 10.0.20.1 인지
- ISP에서 사내 세 대역이 B 경로로, AS 경로 64500으로 보이는지`,
  build(L) {
    L.dev('router', 'ISP', 150, 150);
    L.dev('server', 'WEB', 150, 340);
    L.dev('router', 'R1', 380, 150);
    L.dev('router', 'R2', 600, 150);
    L.dev('router', 'R3', 820, 150);
    L.dev('pc', 'PC-HQ', 380, 340);
    L.link('ISP', 'Gi0/0', 'R1', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'WEB', 'Fa0');
    L.link('R1', 'Gi0/1', 'R2', 'Gi0/0');
    L.link('R2', 'Gi0/1', 'R3', 'Gi0/0');
    L.link('R1', 'Gi0/2', 'PC-HQ', 'Fa0');
    L.cfg('ISP', `hostname ISP
      interface g0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.65 255.255.255.192
      no shutdown
      interface lo1
      ip address 198.51.100.1 255.255.255.0
      router bgp 64501
      bgp router-id 203.0.113.65
      neighbor 203.0.113.2 remote-as 64500
      network 203.0.113.64 mask 255.255.255.192
      network 198.51.100.0 mask 255.255.255.0`);
    L.cfg('R1', `hostname R1
      interface lo0
      ip address 10.0.20.1 255.255.255.255
      interface g0/0
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.0.20.1
      network 10.0.20.1 0.0.0.0 area 0
      network 10.255.0.0 0.0.0.3 area 0`);
    L.cfg('R2', `hostname R2
      interface lo0
      ip address 10.0.40.1 255.255.255.255
      interface g0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface lo10
      ip address 10.40.100.1 255.255.255.0
      router ospf 1
      router-id 10.0.40.1
      network 10.0.40.1 0.0.0.0 area 0
      network 10.255.0.0 0.0.0.3 area 0
      network 10.255.0.4 0.0.0.3 area 0`);
    L.cfg('R3', `hostname R3
      interface lo0
      ip address 10.0.30.1 255.255.255.255
      interface g0/0
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface lo10
      ip address 10.30.10.1 255.255.255.0
      router ospf 1
      router-id 10.0.30.1
      network 10.0.30.1 0.0.0.0 area 0
      network 10.255.0.4 0.0.0.3 area 0`);
    L.host('WEB', { ip: '203.0.113.80/26', gw: '203.0.113.65' });
    L.host('PC-HQ', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
  },
  checks: [
    { id: 'ebgp', title: 'R1–ISP eBGP 수립(받은 경로 2개)', points: 2, type: 'show', device: 'R1', command: 'show ip bgp summary', match: String.raw`^203\.0\.113\.1\s+4\s+64501\s.*\s2$` },
    { id: 'ibgp-r3', title: 'R3 iBGP 이웃 2개 수립(루프백)', points: 3, type: 'show', device: 'R3', command: 'show ip bgp summary', match: String.raw`^10\.0\.20\.1\s+4\s+64500\s.*\s\d+$[\s\S]*^10\.0\.40\.1\s+4\s+64500\s.*\s\d+$` },
    { id: 'upd-src', title: 'R3 update-source Loopback0', points: 1, type: 'config', device: 'R3', match: String.raw`^ neighbor 10\.0\.20\.1 update-source Loopback0$` },
    { id: 'nhs', title: 'R2의 203.0.113.64/26 다음 홉이 R1 루프백(next-hop-self)', points: 3, type: 'show', device: 'R2', command: 'show ip bgp', match: String.raw`\*>i\s?203\.0\.113\.64(/26)?\s+10\.0\.20\.1\s` },
    { id: 'r3-web', title: 'R3에 B 203.0.113.64/26', points: 2, type: 'route', device: 'R3', prefix: '203.0.113.64/26', code: 'B' },
    { id: 'r3-lo', title: 'R3에 B 198.51.100.0/24', points: 1, type: 'route', device: 'R3', prefix: '198.51.100.0/24', code: 'B' },
    { id: 'r1-dc', title: 'R1에 iBGP로 받은 데이터센터 대역(B)', points: 2, type: 'route', device: 'R1', prefix: '10.40.100.0/24', code: 'B' },
    { id: 'isp-dc', title: 'ISP에 B 10.40.100.0/24', points: 2, type: 'route', device: 'ISP', prefix: '10.40.100.0/24', code: 'B' },
    { id: 'isp-br', title: 'ISP에 B 10.30.10.0/24', points: 2, type: 'route', device: 'ISP', prefix: '10.30.10.0/24', code: 'B' },
    { id: 'isp-path', title: 'ISP가 보는 AS 경로는 64500', points: 1, type: 'show', device: 'ISP', command: 'show ip bgp', match: String.raw`\*>\s+10\.30\.10\.0/24\s+203\.0\.113\.2\s.*\s64500 i` },
    { id: 'isp-hq', title: 'ISP에 B 10.20.10.0/24', points: 1, type: 'route', device: 'ISP', prefix: '10.20.10.0/24', code: 'B' },
    { id: 'ping-web', title: 'PC-HQ → WEB', points: 3, type: 'ping', from: 'PC-HQ', to: '203.0.113.80' },
    { id: 'ping-lo', title: 'PC-HQ → 198.51.100.1', points: 2, type: 'ping', from: 'PC-HQ', to: '198.51.100.1' },
  ],
  solution: {
    config: {
      R1: `router bgp 64500
        bgp router-id 10.0.20.1
        neighbor 203.0.113.1 remote-as 64501
        neighbor 10.0.40.1 remote-as 64500
        neighbor 10.0.40.1 update-source Loopback0
        neighbor 10.0.40.1 next-hop-self
        neighbor 10.0.30.1 remote-as 64500
        neighbor 10.0.30.1 update-source Loopback0
        neighbor 10.0.30.1 next-hop-self
        network 10.20.10.0 mask 255.255.255.0`,
      R2: `router bgp 64500
        bgp router-id 10.0.40.1
        neighbor 10.0.20.1 remote-as 64500
        neighbor 10.0.20.1 update-source Loopback0
        neighbor 10.0.30.1 remote-as 64500
        neighbor 10.0.30.1 update-source Loopback0
        network 10.40.100.0 mask 255.255.255.0`,
      R3: `router bgp 64500
        bgp router-id 10.0.30.1
        neighbor 10.0.20.1 remote-as 64500
        neighbor 10.0.20.1 update-source Loopback0
        neighbor 10.0.40.1 remote-as 64500
        neighbor 10.0.40.1 update-source Loopback0
        network 10.30.10.0 mask 255.255.255.0`,
    },
  },
};
