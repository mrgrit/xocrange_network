// NC 5-2: 누리마켓 두 ISP 연결 — HQ-R1–ISP1, HQ-R2–ISP2 eBGP, 두 경계 라우터 사이 루프백 iBGP
// 정답 상태가 nc-05c(고장 진단), nc-06b(MED·중계 차단)의 시작 설정이 된다(6b → 7b로 이어짐).
export default {
  id: 'nc-05b-dual-isp',
  title: 'NC 5-2 — 누리마켓 두 ISP 연결',
  track: 'NC 엔터프라이즈 라우팅',
  level: 2,
  minutes: 50,
  topics: ['eBGP', 'iBGP', 'update-source', 'next-hop-self', 'network mask', '다중 ISP', 'show ip bgp'],
  task: `[상황] ISP2 회선이 개통되었다. 누리마켓(AS 64500)의 공인 대역 192.0.2.0/28(공개 서버 PUB이 있는 HQ-D1의 VLAN 100)을 두 ISP에 알리고, 두 경계 라우터가 서로 상대 ISP의 경로를 알게 한다. 본사 안은 OSPF 영역 0으로 루프백과 장비 사이 링크, 공인 대역을 이미 나르고 있다. HQ-R1·HQ-R2의 정적 기본 경로와 OSPF 기본 경로 광고는 그대로 둔다. ISP1·ISP2·INET은 사업자 장비라 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Lo0 | 10.0.20.1/32 | |
| HQ-R1 | Gi0/0 (ISP1) / Gi0/1 (HQ-D1) | 203.0.113.2/30, 10.255.0.1/30 | |
| HQ-R2 | Lo0 | 10.0.20.4/32 | |
| HQ-R2 | Gi0/0 (ISP2) / Gi0/1 (HQ-D1) | 198.51.100.10/30, 10.255.0.5/30 | |
| HQ-D1 | Lo0 / Vlan100 | 10.0.20.2/32, 192.0.2.1/28 | 공인 대역 |
| ISP1 (AS 64501) | Gi0/0 (HQ-R1) / Gi0/1 (INET LAN) | 203.0.113.1/30, 203.0.113.129/25 | 203.0.113.128/25 광고 |
| ISP2 (AS 64502) | Gi0/0 (HQ-R2) / Lo1 | 198.51.100.9/30, 198.51.100.129/25 | 198.51.100.128/25 광고 |
| PUB | 공개 서버 | 192.0.2.10/28, GW 192.0.2.1 | |
| INET | 인터넷 시험 호스트 | 203.0.113.200/25, GW 203.0.113.129 | |

[과제]
1. HQ-R1은 ISP1(203.0.113.1, AS 64501)과, HQ-R2는 ISP2(198.51.100.9, AS 64502)와 eBGP 이웃을 맺는다. 라우터 ID는 각자 Lo0 주소로 정한다.
2. HQ-R1과 HQ-R2는 서로의 Lo0 주소로 iBGP 이웃을 맺고, 두 라우터 모두 BGP 연결의 출발 주소를 Lo0으로 정한다. ISP 연결 링크는 OSPF에 넣지 않는다.
3. iBGP로 받은 ISP 경로를 상대 라우터가 바로 쓸 수 있게, 각 경계 라우터는 iBGP 이웃에게 광고하는 다음 홉을 자신으로 바꾼다.
4. 두 경계 라우터 모두 공인 대역 192.0.2.0/28을 BGP로 광고한다. BGP network 명령은 라우팅 표에 있는 경로만 광고한다는 점을 확인한다.
5. 두 ISP의 BGP 표에서 누리마켓 대역이 어떤 AS 경로로 보이는지 확인한다.

[확인]
- show ip bgp summary (HQ-R1, HQ-R2): 이웃 줄 끝이 숫자(받은 접두사 수)인지
- show ip bgp (HQ-R1, HQ-R2, ISP1, ISP2)
- PUB에서 INET(203.0.113.200)으로 ping`,
  build(L) {
    L.dev('router', 'ISP1', 200, 80);
    L.dev('server', 'INET', 40, 80);
    L.dev('router', 'ISP2', 700, 80);
    L.dev('router', 'HQ-R1', 200, 260);
    L.dev('router', 'HQ-R2', 700, 260);
    L.dev('l3switch', 'HQ-D1', 450, 420);
    L.dev('server', 'PUB', 450, 600);
    L.link('ISP1', 'Gi0/0', 'HQ-R1', 'Gi0/0');
    L.link('ISP1', 'Gi0/1', 'INET', 'Fa0');
    L.link('ISP2', 'Gi0/0', 'HQ-R2', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/1', 'HQ-D1', 'Gi0/1');
    L.link('HQ-R2', 'Gi0/1', 'HQ-D1', 'Gi0/2');
    L.link('HQ-D1', 'Fa0/1', 'PUB', 'Fa0');
    L.cfg('ISP1', `hostname ISP1
      interface g0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.129 255.255.255.128
      no shutdown
      router bgp 64501
      bgp router-id 203.0.113.129
      neighbor 203.0.113.2 remote-as 64500
      network 203.0.113.128 mask 255.255.255.128`);
    L.cfg('ISP2', `hostname ISP2
      interface g0/0
      ip address 198.51.100.9 255.255.255.252
      no shutdown
      interface lo1
      ip address 198.51.100.129 255.255.255.128
      router bgp 64502
      bgp router-id 198.51.100.129
      neighbor 198.51.100.10 remote-as 64500
      network 198.51.100.128 mask 255.255.255.128`);
    L.cfg('HQ-R1', `hostname HQ-R1
      interface lo0
      ip address 10.0.20.1 255.255.255.255
      interface g0/0
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      router ospf 1
      router-id 10.0.20.1
      network 10.0.20.1 0.0.0.0 area 0
      network 10.255.0.0 0.0.0.3 area 0
      default-information originate`);
    L.cfg('HQ-R2', `hostname HQ-R2
      interface lo0
      ip address 10.0.20.4 255.255.255.255
      interface g0/0
      ip address 198.51.100.10 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 198.51.100.9
      router ospf 1
      router-id 10.0.20.4
      network 10.0.20.4 0.0.0.0 area 0
      network 10.255.0.4 0.0.0.3 area 0
      default-information originate metric 50`);
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      vlan 100
      name PUBLIC
      interface fa0/1
      switchport mode access
      switchport access vlan 100
      interface vlan 100
      ip address 192.0.2.1 255.255.255.240
      no shutdown
      interface lo0
      ip address 10.0.20.2 255.255.255.255
      interface g0/1
      no switchport
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface g0/2
      no switchport
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.20.2
      passive-interface vlan 100
      network 10.0.20.2 0.0.0.0 area 0
      network 10.255.0.0 0.0.0.7 area 0
      network 192.0.2.0 0.0.0.15 area 0`);
    L.host('INET', { ip: '203.0.113.200/25', gw: '203.0.113.129' });
    L.host('PUB', { ip: '192.0.2.10/28', gw: '192.0.2.1' });
  },
  checks: [
    { id: 'r1-ebgp', title: 'HQ-R1–ISP1 eBGP 수립(받은 접두사 수 표시)', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip bgp summary', match: String.raw`^203\.0\.113\.1\s+4\s+64501\s.*\s\d+$` },
    { id: 'r2-ebgp', title: 'HQ-R2–ISP2 eBGP 수립', points: 2, type: 'show', device: 'HQ-R2', command: 'show ip bgp summary', match: String.raw`^198\.51\.100\.9\s+4\s+64502\s.*\s\d+$` },
    { id: 'ibgp', title: 'HQ-R1–HQ-R2 루프백 iBGP 수립', points: 3, type: 'show', device: 'HQ-R2', command: 'show ip bgp summary', match: String.raw`^10\.0\.20\.1\s+4\s+64500\s.*\s\d+$` },
    { id: 'upd-src', title: 'HQ-R1 iBGP update-source Loopback0', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip bgp neighbors 10.0.20.4', match: 'Update source is Loopback0' },
    { id: 'upd-src-r2', title: 'HQ-R2 iBGP update-source Loopback0', points: 1, type: 'show', device: 'HQ-R2', command: 'show ip bgp neighbors 10.0.20.1', match: 'Update source is Loopback0' },
    { id: 'nhs-r2', title: 'HQ-R2의 ISP1 경로 다음 홉이 HQ-R1 루프백', points: 3, type: 'show', device: 'HQ-R2', command: 'show ip bgp', match: String.raw`\*>i\s?203\.0\.113\.128/25\s*10\.0\.20\.1\s` },
    { id: 'nhs-r1', title: 'HQ-R1의 ISP2 경로 다음 홉이 HQ-R2 루프백', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip bgp', match: String.raw`\*>i\s?198\.51\.100\.128/25\s*10\.0\.20\.4\s` },
    { id: 'r1-b', title: 'HQ-R1 라우팅 표에 B 198.51.100.128/25', points: 1, type: 'route', device: 'HQ-R1', prefix: '198.51.100.128/25', code: 'B' },
    { id: 'isp1-pub', title: 'ISP1에 B 192.0.2.0/28(경로 64500 i)', points: 3, type: 'show', device: 'ISP1', command: 'show ip bgp', match: String.raw`\*>\s+192\.0\.2\.0/28\s+203\.0\.113\.2\s.*\s64500 i` },
    { id: 'isp2-pub', title: 'ISP2에 B 192.0.2.0/28(경로 64500 i)', points: 3, type: 'show', device: 'ISP2', command: 'show ip bgp', match: String.raw`\*>\s+192\.0\.2\.0/28\s+198\.51\.100\.10\s.*\s64500 i` },
    { id: 'no-link-ospf', title: 'ISP 링크는 OSPF에 넣지 않음(HQ-D1에 203.0.113.0/30 없음)', points: 1, type: 'route', device: 'HQ-D1', prefix: '203.0.113.0/30', expect: false },
    { id: 'ping-inet', title: 'PUB → INET', points: 3, type: 'ping', from: 'PUB', to: '203.0.113.200' },
  ],
  solution: {
    config: {
      'HQ-R1': `router bgp 64500
        bgp router-id 10.0.20.1
        neighbor 203.0.113.1 remote-as 64501
        neighbor 10.0.20.4 remote-as 64500
        neighbor 10.0.20.4 update-source Loopback0
        neighbor 10.0.20.4 next-hop-self
        network 192.0.2.0 mask 255.255.255.240`,
      'HQ-R2': `router bgp 64500
        bgp router-id 10.0.20.4
        neighbor 198.51.100.9 remote-as 64502
        neighbor 10.0.20.1 remote-as 64500
        neighbor 10.0.20.1 update-source Loopback0
        neighbor 10.0.20.1 next-hop-self
        network 192.0.2.0 mask 255.255.255.240`,
    },
  },
};
