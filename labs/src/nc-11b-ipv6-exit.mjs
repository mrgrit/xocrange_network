// NC 11-2: 누리마켓 IPv6 이중 출구 — OSPFv3 기본 경로 광고 metric으로 평소 출구를 정하고,
// 다음 홉만 쓴 IPv6 정적 기본 경로(다른 출구의 OE2 기본 경로로 재귀 해석되어 남음)를 인터페이스+다음 홉 형태로 고친다.
// ISP 링크 2001:db8:e1::/64·e2::/64와 ISP 너머 대역은 SERIES에 ISP IPv6 대역이 없어 문서용 대역으로 만든 제안 값이다.
// 장애 전환은 failover 검사(망 복사본의 HQ-R1 Gi0/0 shutdown)로 채점한다.
export default {
  id: 'nc-11b-ipv6-exit',
  title: 'NC 11-2 — 누리마켓 IPv6 이중 출구',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 40,
  topics: ['OSPFv3', 'default-information originate metric', 'OE2 기본 경로', 'IPv6 정적 경로 다음 홉 형태', '재귀 해석', '장애 전환'],
  task: `[티켓] "본사 IPv6 개통. 평소 ISP1, ISP1 장애 시 ISP2로 나가야 함. 시험 중 HQ-R1의 ISP1 회선을 뽑았더니 IPv4는 넘어갔는데 IPv6만 안 나감."

[상황] 본사 HQ-R1(ISP1)·HQ-R2(ISP2)·HQ-D1은 OSPFv3 프로세스 1, 영역 0으로 구성되어 있고, 두 경계 라우터가 정적 기본 경로를 가지고 default-information originate로 사내에 기본 경로를 광고한다. 사업자 장비(ISP1, ISP2, IX)와 SRV6은 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | IPv6 주소 |
|---|---|---|
| HQ-R1 | Gi0/0 (ISP1) / Gi0/1 (HQ-D1) | 2001:db8:e1::2/64, 2001:db8:ff:1::1/64 |
| HQ-R2 | Gi0/0 (ISP2) / Gi0/1 (HQ-D1) | 2001:db8:e2::2/64, 2001:db8:ff:2::1/64 |
| HQ-D1 | Gi0/1 / Gi0/2 / Gi0/0 (영업 LAN) | 2001:db8:ff:1::2/64, 2001:db8:ff:2::2/64, 2001:db8:20:10::1/64 |
| ISP1 / ISP2 | Gi0/0 | 2001:db8:e1::1/64, 2001:db8:e2::1/64 |
| SRV6 | ISP 너머 IPv6 서버 | 2001:db8:e5::100/64 |
| PC-HQ | 본사 영업 PC | 2001:db8:20:10::10/64, GW 2001:db8:20:10::1 |

[과제]
1. HQ-D1의 show ipv6 route ospf에서 기본 경로(::/0)가 어떻게 들어와 있는지 기록한다.
2. 평소 출구가 HQ-R1이 되도록 HQ-R1은 기본 경로를 metric 10, HQ-R2는 metric 50으로 광고한다.
3. (연습) HQ-R1의 Gi0/0을 shutdown 하고 HQ-R1의 show ipv6 route static과 HQ-D1의 기본 경로를 본다. 기본 경로가 왜 남아 있는지 설명한다.
4. HQ-R1의 정적 기본 경로를 ISP1 회선이 끊기면 라우팅 표에서 빠지는 형태로 고친다. 다시 장애를 만들어 HQ-D1이 HQ-R2로 바뀌는지 보고 no shutdown으로 되돌린다. 채점은 되돌린 상태에서 하고, 장애 전환은 채점기가 망 복사본에서 따로 확인한다.

[확인]
- HQ-D1: show ipv6 route ospf (OE2 ::/0 [110/10])
- HQ-R1: show ipv6 route static
- PC-HQ: ping 2001:db8:e5::100`,
  build(L) {
    L.dev('router', 'IX', 450, 60);
    L.dev('server', 'SRV6', 700, 60);
    L.dev('router', 'ISP1', 250, 180);
    L.dev('router', 'ISP2', 650, 180);
    L.dev('router', 'HQ-R1', 250, 330);
    L.dev('router', 'HQ-R2', 650, 330);
    L.dev('router', 'HQ-D1', 450, 470);
    L.dev('pc', 'PC-HQ', 450, 630);
    L.link('IX', 'Gi0/0', 'ISP1', 'Gi0/1');
    L.link('IX', 'Gi0/1', 'ISP2', 'Gi0/1');
    L.link('IX', 'Gi0/2', 'SRV6', 'Fa0');
    L.link('ISP1', 'Gi0/0', 'HQ-R1', 'Gi0/0');
    L.link('ISP2', 'Gi0/0', 'HQ-R2', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/1', 'HQ-D1', 'Gi0/1');
    L.link('HQ-R2', 'Gi0/1', 'HQ-D1', 'Gi0/2');
    L.link('HQ-D1', 'Gi0/0', 'PC-HQ', 'Fa0');
    L.cfg('IX', `hostname IX
      ipv6 unicast-routing
      interface g0/0
      ipv6 address 2001:db8:e3::2/64
      ipv6 ospf 100 area 0
      no shutdown
      interface g0/1
      ipv6 address 2001:db8:e4::2/64
      ipv6 ospf 100 area 0
      no shutdown
      interface g0/2
      ipv6 address 2001:db8:e5::1/64
      ipv6 ospf 100 area 0
      no shutdown
      ipv6 router ospf 100
      router-id 203.0.113.129
      passive-interface g0/2`);
    L.cfg('ISP1', `hostname ISP1
      ipv6 unicast-routing
      interface g0/0
      ipv6 address 2001:db8:e1::1/64
      no shutdown
      interface g0/1
      ipv6 address 2001:db8:e3::1/64
      ipv6 ospf 100 area 0
      no shutdown
      ipv6 route 2001:db8:20::/48 2001:db8:e1::2
      ipv6 router ospf 100
      router-id 203.0.113.1
      redistribute static metric 20`);
    L.cfg('ISP2', `hostname ISP2
      ipv6 unicast-routing
      interface g0/0
      ipv6 address 2001:db8:e2::1/64
      no shutdown
      interface g0/1
      ipv6 address 2001:db8:e4::1/64
      ipv6 ospf 100 area 0
      no shutdown
      ipv6 route 2001:db8:20::/48 2001:db8:e2::2
      ipv6 router ospf 100
      router-id 198.51.100.1
      redistribute static metric 50`);
    L.cfg('HQ-R1', `hostname HQ-R1
      ipv6 unicast-routing
      interface g0/0
      ipv6 address 2001:db8:e1::2/64
      no shutdown
      interface g0/1
      ipv6 address 2001:db8:ff:1::1/64
      ipv6 ospf 1 area 0
      no shutdown
      ipv6 route ::/0 2001:db8:e1::1
      ipv6 router ospf 1
      router-id 10.0.20.1
      default-information originate`);
    L.cfg('HQ-R2', `hostname HQ-R2
      ipv6 unicast-routing
      interface g0/0
      ipv6 address 2001:db8:e2::2/64
      no shutdown
      interface g0/1
      ipv6 address 2001:db8:ff:2::1/64
      ipv6 ospf 1 area 0
      no shutdown
      ipv6 route ::/0 GigabitEthernet0/0 2001:db8:e2::1
      ipv6 router ospf 1
      router-id 10.0.20.4
      default-information originate`);
    L.cfg('HQ-D1', `hostname HQ-D1
      ipv6 unicast-routing
      interface g0/0
      ipv6 address 2001:db8:20:10::1/64
      ipv6 ospf 1 area 0
      no shutdown
      interface g0/1
      ipv6 address 2001:db8:ff:1::2/64
      ipv6 ospf 1 area 0
      no shutdown
      interface g0/2
      ipv6 address 2001:db8:ff:2::2/64
      ipv6 ospf 1 area 0
      no shutdown
      ipv6 router ospf 1
      router-id 10.0.20.2
      passive-interface g0/0`);
    L.host('SRV6', { ipv6: '2001:db8:e5::100/64', gw6: '2001:db8:e5::1' });
    L.host('PC-HQ', { ipv6: '2001:db8:20:10::10/64', gw6: '2001:db8:20:10::1' });
  },
  checks: [
    { id: 'normal-exit', title: '평소 HQ-D1 기본 경로 OE2 ::/0 [110/10](HQ-R1 쪽)', points: 3, type: 'show', device: 'HQ-D1', command: 'show ipv6 route ospf', match: String.raw`OE2 ::/0 \[110/10\]\n\s+via [^\n]*GigabitEthernet0/1` },
    { id: 'r2-metric', title: 'HQ-R2 기본 경로 광고 metric 50', points: 1, type: 'config', device: 'HQ-R2', match: String.raw`^ default-information originate metric 50` },
    { id: 'static-form', title: 'HQ-R1 기본 경로는 ISP1 회선 인터페이스에 묶인 형태', points: 2, type: 'config', device: 'HQ-R1', match: String.raw`^ipv6 route ::/0 GigabitEthernet0/0( 2001:DB8:E1::1)?\s*$` },
    { id: 'no-nh-only', title: 'HQ-R1에 다음 홉만 쓴 기본 경로가 남아 있지 않음', points: 1, type: 'config', device: 'HQ-R1', match: String.raw`^ipv6 route ::/0 2001:DB8:E1::1`, absent: true },
    { id: 'ping6', title: 'PC-HQ → SRV6 (IPv6)', points: 2, type: 'ping', from: 'PC-HQ', to: '2001:db8:e5::100' },
    {
      id: 'failover', title: 'HQ-R1 ISP1 회선 장애 때 HQ-D1 기본 경로가 HQ-R2([110/50])로 바뀌고 IPv6 통신이 됨', points: 6, type: 'failover',
      fault: [{ device: 'HQ-R1', config: 'interface GigabitEthernet0/0\n shutdown' }],
      checks: [
        { id: 'fo-exit', type: 'show', device: 'HQ-D1', command: 'show ipv6 route ospf', match: String.raw`OE2 ::/0 \[110/50\]\n\s+via [^\n]*GigabitEthernet0/2` },
        { id: 'fo-ping', type: 'ping', from: 'PC-HQ', to: '2001:db8:e5::100' },
      ],
    },
  ],
  solution: {
    config: {
      'HQ-R1': `no ipv6 route ::/0 2001:db8:e1::1
        ipv6 route ::/0 GigabitEthernet0/0 2001:db8:e1::1
        ipv6 router ospf 1
        default-information originate metric 10`,
      'HQ-R2': `ipv6 router ospf 1
        default-information originate metric 50`,
    },
  },
};
