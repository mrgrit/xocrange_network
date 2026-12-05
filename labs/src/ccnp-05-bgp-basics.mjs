// CCNP 05: eBGP/iBGP 기초 — 루프백 iBGP, update-source, next-hop-self, network
export default {
  id: 'ccnp-05-bgp-basics',
  title: 'CCNP 05 — BGP 기초: eBGP와 루프백 iBGP',
  track: 'CCNP',
  level: 2,
  minutes: 45,
  topics: ['eBGP', 'iBGP', 'update-source', 'next-hop-self', 'network mask', 'show ip bgp'],
  task: `[상황] 물류 스타트업 "한결네트웍스"(AS 65010)가 인터넷 사업자 AS 64600 과 BGP 로 연결한다.
사내 라우터 R1·R2·R3 은 OSPF 로 루프백과 내부 링크만 서로 알고 있다(이미 설정됨). 본사 LAN, 데이터센터 대역, 지점 대역은 OSPF 에 넣지 않았고 BGP 로만 알린다.
ISP 라우터는 이미 구성되어 있으니 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| ISP (AS 64600) | Gi0/0 (R1) | 100.64.10.1/30 |
| ISP | Gi0/1 (WEB) / Lo1 | 203.0.113.1/24, 198.51.100.1/24 |
| R1 | Gi0/0 (ISP) / Gi0/1 (R2) | 100.64.10.2/30, 10.65.12.1/30 |
| R1 | Gi0/2 (본사 LAN) | 172.21.10.1/24 |
| R2 | Gi0/0 (R1) / Gi0/1 (R3) | 10.65.12.2/30, 10.65.23.1/30 |
| R2 | Lo10 (데이터센터 대역) | 172.21.20.1/24 |
| R3 | Gi0/0 (R2) / Lo10 (지점 대역) | 10.65.23.2/30, 172.21.30.1/24 |
| R1 / R2 / R3 | Lo0 | 10.255.0.1/32, 10.255.0.2/32, 10.255.0.3/32 |
| WEB | ISP 웹 서버 | 203.0.113.80/24, GW 203.0.113.1 |
| PC-HQ | 본사 PC | 172.21.10.10/24, GW 172.21.10.1 |

[과제]
1. R1 에서 ISP(100.64.10.1, AS 64600)와 eBGP 이웃을 맺는다.
2. R1·R2·R3 은 AS 65010 으로 iBGP 풀 메시를 만든다. 이웃 주소는 상대 Lo0 이고, update-source Loopback0 을 쓴다.
3. R1 은 iBGP 이웃에게 광고할 때 다음 홉을 자신으로 바꾼다(next-hop-self). ISP 연결 링크를 OSPF 에 넣지 않는다.
4. R1 은 172.21.10.0/24, R2 는 172.21.20.0/24, R3 은 172.21.30.0/24 를 network 명령(mask 포함)으로 광고한다.
5. 본사 PC-HQ 에서 ISP 의 WEB(203.0.113.80)과 198.51.100.1 까지 ping 이 되어야 한다.

[확인]
- show ip bgp summary, show ip bgp
- R2·R3 에서 203.0.113.0/24 의 다음 홉이 10.255.0.1 인지
- ISP 에서 사내 세 대역이 B 경로로, AS 경로 65010 으로 보이는지`,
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
      ip address 100.64.10.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.1 255.255.255.0
      no shutdown
      interface lo1
      ip address 198.51.100.1 255.255.255.0
      router bgp 64600
      bgp router-id 6.6.6.6
      neighbor 100.64.10.2 remote-as 65010
      network 203.0.113.0 mask 255.255.255.0
      network 198.51.100.0 mask 255.255.255.0`);
    L.cfg('R1', `hostname R1
      interface lo0
      ip address 10.255.0.1 255.255.255.255
      interface g0/0
      ip address 100.64.10.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.65.12.1 255.255.255.252
      no shutdown
      interface g0/2
      ip address 172.21.10.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.255.0.1
      network 10.255.0.1 0.0.0.0 area 0
      network 10.65.12.0 0.0.0.3 area 0`);
    L.cfg('R2', `hostname R2
      interface lo0
      ip address 10.255.0.2 255.255.255.255
      interface g0/0
      ip address 10.65.12.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.65.23.1 255.255.255.252
      no shutdown
      interface lo10
      ip address 172.21.20.1 255.255.255.0
      router ospf 1
      router-id 10.255.0.2
      network 10.255.0.2 0.0.0.0 area 0
      network 10.65.12.0 0.0.0.3 area 0
      network 10.65.23.0 0.0.0.3 area 0`);
    L.cfg('R3', `hostname R3
      interface lo0
      ip address 10.255.0.3 255.255.255.255
      interface g0/0
      ip address 10.65.23.2 255.255.255.252
      no shutdown
      interface lo10
      ip address 172.21.30.1 255.255.255.0
      router ospf 1
      router-id 10.255.0.3
      network 10.255.0.3 0.0.0.0 area 0
      network 10.65.23.0 0.0.0.3 area 0`);
    L.host('WEB', { ip: '203.0.113.80/24', gw: '203.0.113.1' });
    L.host('PC-HQ', { ip: '172.21.10.10/24', gw: '172.21.10.1' });
  },
  checks: [
    { id: 'ebgp', title: 'R1–ISP eBGP 수립(받은 경로 2개)', points: 2, type: 'show', device: 'R1', command: 'show ip bgp summary', match: String.raw`^100\.64\.10\.1\s+4\s+64600\s.*\s2$` },
    { id: 'ibgp-r3', title: 'R3 iBGP 이웃 2개 수립(루프백)', points: 3, type: 'show', device: 'R3', command: 'show ip bgp summary', match: String.raw`^10\.255\.0\.1\s+4\s+65010\s.*\s\d+$[\s\S]*^10\.255\.0\.2\s+4\s+65010\s.*\s\d+$` },
    { id: 'upd-src', title: 'R3 update-source Loopback0', points: 1, type: 'config', device: 'R3', match: String.raw`^ neighbor 10\.255\.0\.1 update-source Loopback0$` },
    { id: 'nhs', title: 'R2 의 203.0.113.0/24 다음 홉이 R1 루프백(next-hop-self)', points: 3, type: 'show', device: 'R2', command: 'show ip bgp', match: String.raw`\*>i\s?203\.0\.113\.0(/24)?\s+10\.255\.0\.1\s` },
    { id: 'r3-web', title: 'R3 에 B 203.0.113.0/24', points: 2, type: 'route', device: 'R3', prefix: '203.0.113.0/24', code: 'B' },
    { id: 'r3-lo', title: 'R3 에 B 198.51.100.0/24', points: 1, type: 'route', device: 'R3', prefix: '198.51.100.0/24', code: 'B' },
    { id: 'r1-dc', title: 'R1 에 iBGP 로 받은 데이터센터 LAN(B)', points: 2, type: 'route', device: 'R1', prefix: '172.21.20.0/24', code: 'B' },
    { id: 'isp-dc', title: 'ISP 에 B 172.21.20.0/24', points: 2, type: 'route', device: 'ISP', prefix: '172.21.20.0/24', code: 'B' },
    { id: 'isp-br', title: 'ISP 에 B 172.21.30.0/24', points: 2, type: 'route', device: 'ISP', prefix: '172.21.30.0/24', code: 'B' },
    { id: 'isp-path', title: 'ISP 가 보는 AS 경로는 65010', points: 1, type: 'show', device: 'ISP', command: 'show ip bgp', match: String.raw`\*>\s+172\.21\.30\.0/24\s+100\.64\.10\.2\s.*\s65010 i` },
    { id: 'isp-hq', title: 'ISP 에 B 172.21.10.0/24', points: 1, type: 'route', device: 'ISP', prefix: '172.21.10.0/24', code: 'B' },
    { id: 'ping-web', title: 'PC-HQ → WEB', points: 3, type: 'ping', from: 'PC-HQ', to: '203.0.113.80' },
    { id: 'ping-lo', title: 'PC-HQ → 198.51.100.1', points: 2, type: 'ping', from: 'PC-HQ', to: '198.51.100.1' },
  ],
  solution: {
    config: {
      R1: `router bgp 65010
        bgp router-id 10.255.0.1
        neighbor 100.64.10.1 remote-as 64600
        neighbor 10.255.0.2 remote-as 65010
        neighbor 10.255.0.2 update-source Loopback0
        neighbor 10.255.0.2 next-hop-self
        neighbor 10.255.0.3 remote-as 65010
        neighbor 10.255.0.3 update-source Loopback0
        neighbor 10.255.0.3 next-hop-self
        network 172.21.10.0 mask 255.255.255.0`,
      R2: `router bgp 65010
        bgp router-id 10.255.0.2
        neighbor 10.255.0.1 remote-as 65010
        neighbor 10.255.0.1 update-source Loopback0
        neighbor 10.255.0.3 remote-as 65010
        neighbor 10.255.0.3 update-source Loopback0
        network 172.21.20.0 mask 255.255.255.0`,
      R3: `router bgp 65010
        bgp router-id 10.255.0.3
        neighbor 10.255.0.1 remote-as 65010
        neighbor 10.255.0.1 update-source Loopback0
        neighbor 10.255.0.2 remote-as 65010
        neighbor 10.255.0.2 update-source Loopback0
        network 172.21.30.0 mask 255.255.255.0`,
    },
  },
};
