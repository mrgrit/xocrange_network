// NE E-10: ISP 이중 연결과 BGP (4시간 종합 과제)
import { ifLine, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['nbr', '1. WAN 링크와 BGP 이웃'],
  ['adv', '2. 광고와 필터'],
  ['policy', '3. 경로 정책'],
  ['inside', '4. 내부 기본 경로와 PAT'],
  ['fail', '5. ISP1 장애 전환'],
  ['save', '6. 마감'],
];

// "show ip bgp summary" row of an established neighbour (State/PfxRcd is a number)
const up = (ip, as) => `^${ip.replace(/\./g, '\\.')}\\s+4\\s+${as}\\s+(?:\\d+\\s+){5}\\S+\\s+\\d+$`;
// "show ip bgp" row: the network column is blank on second paths, and row order is not fixed
const bgpRow = (best, net, nh, rest) => `${best}\\s+(?:${net.replace(/\./g, '\\.')}\\s+)?${nh.replace(/\./g, '\\.')}\\s+${rest}$`;
const CE1_DOWN =[{ device: 'CE1', config: 'interface GigabitEthernet0/1\n shutdown' }];

const checks = [
  // 1. WAN·이웃
  { id: 'wan-ce1', part: 'nbr', title: 'CE1 Gi0/1 203.0.113.2/30 up', points: 2, type: 'show', device: 'CE1', command: 'show ip interface brief', match: '^GigabitEthernet0/1\\s+203\\.0\\.113\\.2\\s+YES\\s+\\S+\\s+up\\s+up' },
  { id: 'wan-ce2', part: 'nbr', title: 'CE2 Gi0/1 198.51.100.2/30 up', points: 2, type: 'show', device: 'CE2', command: 'show ip interface brief', match: '^GigabitEthernet0/1\\s+198\\.51\\.100\\.2\\s+YES\\s+\\S+\\s+up\\s+up' },
  { id: 'ebgp-ce1', part: 'nbr', title: 'CE1–ISP1 eBGP 성립', points: 3, type: 'show', device: 'CE1', command: 'show ip bgp summary', match: up('203.0.113.1', 64601) },
  { id: 'ebgp-ce2', part: 'nbr', title: 'CE2–ISP2 eBGP 성립', points: 3, type: 'show', device: 'CE2', command: 'show ip bgp summary', match: up('198.51.100.1', 64602) },
  { id: 'ibgp-ce1', part: 'nbr', title: 'CE1–CE2 iBGP(루프백) 성립', points: 4, type: 'show', device: 'CE1', command: 'show ip bgp summary', match: up('10.10.0.2', 65010) },
  { id: 'rid-ce1', part: 'nbr', title: 'CE1 BGP router-id 10.10.0.1, AS 65010', points: 1, type: 'show', device: 'CE1', command: 'show ip bgp summary', match: 'BGP router identifier 10\\.10\\.0\\.1, local AS number 65010' },
  { id: 'rid-ce2', part: 'nbr', title: 'CE2 BGP router-id 10.10.0.2, AS 65010', points: 1, type: 'show', device: 'CE2', command: 'show ip bgp summary', match: 'BGP router identifier 10\\.10\\.0\\.2, local AS number 65010' },
  { id: 'upd-ce1', part: 'nbr', title: 'CE1 iBGP update-source Loopback0', points: 1, type: 'config', device: 'CE1', match: '^ neighbor 10\\.10\\.0\\.2 update-source Loopback0$' },
  { id: 'upd-ce2', part: 'nbr', title: 'CE2 iBGP update-source Loopback0', points: 1, type: 'config', device: 'CE2', match: '^ neighbor 10\\.10\\.0\\.1 update-source Loopback0$' },
  { id: 'no-wan-ospf', part: 'nbr', title: 'ISP 구간은 OSPF에 넣지 않음(MLS에 203.0.113.0/30 없음)', points: 1, type: 'route', device: 'MLS', prefix: '203.0.113.0/30', expect: false },
  // 2. 광고·필터
  { id: 'adv-isp1', part: 'adv', title: 'ISP1이 192.0.2.0/24를 CE1에서 받음(65010 i)', points: 4, type: 'show', device: 'ISP1', command: 'show ip bgp', match: bgpRow('\\*>', '192.0.2.0', '203.0.113.2', '0\\s+0 65010 i') },
  { id: 'adv-isp2', part: 'adv', title: 'ISP2가 192.0.2.0/24를 CE2에서 받음', points: 3, type: 'show', device: 'ISP2', command: 'show ip bgp', match: bgpRow('^\\s*\\*>?', '192.0.2.0', '198.51.100.2', '0\\s+0 65010 [\\d ]*i') },
  { id: 'no-transit', part: 'adv', title: 'ISP2에 ISP1 경로가 회사 AS를 거쳐 들어가지 않음(중계 금지)', points: 4, type: 'show', device: 'ISP2', command: 'show ip bgp', match: '65010 64601', absent: true },
  { id: 'no-private', part: 'adv', title: 'ISP1에 사설 대역 광고 없음', points: 2, type: 'show', device: 'ISP1', command: 'show ip bgp', match: '\\s10\\.\\d+\\.\\d+\\.\\d+/?\\d*\\s+203\\.0\\.113\\.2', absent: true },
  { id: 'pl-ce1', part: 'adv', title: 'CE1 → ISP1 prefix-list TO-ISP out', points: 2, type: 'config', device: 'CE1', match: '^ neighbor 203\\.0\\.113\\.1 prefix-list TO-ISP out$' },
  { id: 'pl-ce2', part: 'adv', title: 'CE2 → ISP2 prefix-list TO-ISP out', points: 2, type: 'config', device: 'CE2', match: '^ neighbor 198\\.51\\.100\\.1 prefix-list TO-ISP out$' },
  // 3. 정책
  { id: 'lp-ce1', part: 'policy', title: 'CE1: ISP1 경로 LocPrf 200, 최적', points: 4, type: 'show', device: 'CE1', command: 'show ip bgp', match: bgpRow('\\*>', '0.0.0.0/0', '203.0.113.1', '0\\s+200\\s+0 64601 i') },
  { id: 'lp-ce2', part: 'policy', title: 'CE2: iBGP로 받은 ISP1 경로가 최적(LocPrf 200, 다음 홉 CE1 루프백)', points: 4, type: 'show', device: 'CE2', command: 'show ip bgp', match: bgpRow('\\*>i', '0.0.0.0/0', '10.10.0.1', '0\\s+200\\s+0 64601 i') },
  { id: 'nhs-ce1', part: 'policy', title: 'CE1 iBGP next-hop-self', points: 1, type: 'config', device: 'CE1', match: '^ neighbor 10\\.10\\.0\\.2 next-hop-self$' },
  { id: 'nhs-ce2', part: 'policy', title: 'CE2 iBGP next-hop-self', points: 1, type: 'config', device: 'CE2', match: '^ neighbor 10\\.10\\.0\\.1 next-hop-self$' },
  { id: 'prepend', part: 'policy', title: 'ISP2가 받은 회사 대역 AS-path에 65010 네 번(prepend 3회)', points: 4, type: 'show', device: 'ISP2', command: 'show ip bgp', match: '198\\.51\\.100\\.2\\s+0\\s+0 65010 65010 65010 65010 i' },
  { id: 'in-isp1', part: 'policy', title: 'INET-R: 회사 대역 최적 경로가 ISP1 경유', points: 4, type: 'show', device: 'INET-R', command: 'show ip bgp', match: bgpRow('\\*>', '192.0.2.0', '203.0.113.5', '0 64601 65010 i') },
  // 4. 내부
  { id: 'mls-def', part: 'inside', title: 'MLS 기본 경로 O*E2', points: 3, type: 'route', device: 'MLS', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'mls-def-ce1', part: 'inside', title: 'MLS 기본 경로가 CE1 쪽(메트릭 10)', points: 3, type: 'show', device: 'MLS', command: 'show ip route', match: 'O\\*E2\\s+0\\.0\\.0\\.0/0 \\[110/10\\] via 10\\.10\\.255\\.1' },
  { id: 'dio-ce2', part: 'inside', title: 'CE2 기본 경로 전파(메트릭 50, always 없음)', points: 2, type: 'config', device: 'CE2', match: '^router ospf 1\\n(?: .*\\n)*? default-information originate metric 50(?: metric-type 2)?$' },
  { id: 'ping-pc1', part: 'inside', title: 'PC1 → INET', points: 4, type: 'ping', from: 'PC1', to: '203.0.113.200' },
  { id: 'ping-pc2', part: 'inside', title: 'PC2 → INET', points: 3, type: 'ping', from: 'PC2', to: '203.0.113.200' },
  { id: 'pat-ce1', part: 'inside', title: 'CE1 PAT 변환(192.0.2.1)', points: 3, type: 'show', device: 'CE1', command: 'show ip nat translations', match: '192\\.0\\.2\\.1:\\d+\\s+10\\.10\\.(10|20)\\.' },
  { id: 'trace-pc1', part: 'inside', title: 'PC1 → INET이 CE1 경유', points: 2, type: 'show', device: 'PC1', command: 'tracert 203.0.113.200', match: '^\\s*2\\s.*10\\.10\\.255\\.1\\s*$' },
  // 5. 장애 전환 (채점기가 망을 복사해 CE1 Gi0/1을 내린 뒤 시험)
  { id: 'fo-ce2', part: 'fail', title: 'CE1–ISP1 장애: CE2 기본 경로가 ISP2 eBGP', points: 4, type: 'failover', fault: CE1_DOWN, checks: [
    { id: 'ce2-def', type: 'show', device: 'CE2', command: 'show ip route 0.0.0.0', match: 'Known via "bgp 65010", distance 20[\\s\\S]*\\* 198\\.51\\.100\\.1' },
  ] },
  { id: 'fo-mls', part: 'fail', title: 'CE1–ISP1 장애: MLS 기본 경로가 CE2 쪽(메트릭 50)', points: 3, type: 'failover', fault: CE1_DOWN, checks: [
    { id: 'mls-def', type: 'show', device: 'MLS', command: 'show ip route', match: 'O\\*E2\\s+0\\.0\\.0\\.0/0 \\[110/50\\] via 10\\.10\\.255\\.5' },
  ] },
  { id: 'fo-ping', part: 'fail', title: 'CE1–ISP1 장애: PC1 → INET, CE2 PAT(192.0.2.2)', points: 5, type: 'failover', fault: CE1_DOWN, checks: [
    { id: 'ping', type: 'ping', from: 'PC1', to: '203.0.113.200' },
    { id: 'pat', type: 'show', device: 'CE2', command: 'show ip nat translations', match: '192\\.0\\.2\\.2:\\d+\\s+10\\.10\\.10\\.' },
  ] },
  { id: 'fo-in', part: 'fail', title: 'CE1–ISP1 장애: INET-R가 회사 대역을 ISP2로 받음', points: 3, type: 'failover', fault: CE1_DOWN, checks: [
    { id: 'in', type: 'show', device: 'INET-R', command: 'show ip bgp', match: bgpRow('\\*>', '192.0.2.0', '198.51.100.5', '0 64602 65010 65010 65010 65010 i') },
  ] },
  { id: 'fo-nhs', part: 'fail', title: 'CE1–ISP1 장애: CE1이 CE2 루프백을 다음 홉으로 기본 경로 받음', points: 2, type: 'failover', fault: CE1_DOWN, checks: [
    { id: 'nh', type: 'show', device: 'CE1', command: 'show ip bgp', match: bgpRow('\\*>i', '0.0.0.0/0', '10.10.0.2', '0\\s+100\\s+0 64602 i') },
  ] },
  // 6. 마감
  { id: 'null-ce1', part: 'save', title: 'CE1 회사 대역 Null0 경로', points: 1, type: 'config', device: 'CE1', match: '^ip route 192\\.0\\.2\\.0 255\\.255\\.255\\.0 Null0$' },
  { id: 'null-ce2', part: 'save', title: 'CE2 회사 대역 Null0 경로', points: 1, type: 'config', device: 'CE2', match: '^ip route 192\\.0\\.2\\.0 255\\.255\\.255\\.0 Null0$' },
  { id: 'nat-out-ce2', part: 'save', title: 'CE2 Gi0/1 NAT outside', points: 1, type: 'config', device: 'CE2', match: ifLine('GigabitEthernet0/1', 'ip nat outside') },
  { id: 'saved-ce1', part: 'save', title: 'CE1 설정 저장', points: 3, type: 'saved', device: 'CE1' },
  { id: 'saved-ce2', part: 'save', title: 'CE2 설정 저장', points: 3, type: 'saved', device: 'CE2' },
];

export default {
  id: 'ne-e10-bgp',
  title: 'NE E-10 — ISP 이중 연결과 BGP',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['eBGP', 'iBGP', 'update-source', 'next-hop-self', 'prefix-list', '중계 AS 방지', 'local-preference', 'AS-path prepend', 'default-information originate', 'NAT 풀 PAT', 'ISP 이중화'],
  task: `[과제 안내] 제한 시간 4시간. 회사(AS 65010)는 두 ISP와 연결된 경계 라우터 CE1·CE2를 운영한다. 회사 공인 대역은 192.0.2.0/24이다. 내부 주소, CE1·CE2·MLS의 내부 인터페이스, 루프백, 내부 OSPF(프로세스 1, 영역 0)는 구성되어 있다. ISP1·ISP2·INET-R·INET은 통신사 장비이므로 수정하지 않는다. ISP1과 ISP2는 회사 쪽 이웃에게 기본 경로(0.0.0.0/0)를 보내도록 이미 설정되어 있다. 배점은 맨 아래 표와 같다.

[주소]
| 장비 | 인터페이스 | 주소 | 연결 |
|---|---|---|---|
| CE1 | Lo0 | 10.10.0.1/32 | (설정됨) |
| CE1 | Gi0/0 | 10.10.255.1/30 | MLS Gi0/1 (설정됨) |
| CE1 | Gi0/1 | 203.0.113.2/30 | ISP1 Gi0/0 (203.0.113.1, AS 64601) |
| CE1 | Gi0/2 | 10.10.255.9/30 | CE2 Gi0/2 (설정됨) |
| CE2 | Lo0 | 10.10.0.2/32 | (설정됨) |
| CE2 | Gi0/0 | 10.10.255.5/30 | MLS Gi0/2 (설정됨) |
| CE2 | Gi0/1 | 198.51.100.2/30 | ISP2 Gi0/0 (198.51.100.1, AS 64602) |
| CE2 | Gi0/2 | 10.10.255.10/30 | CE1 Gi0/2 (설정됨) |
| MLS | VLAN 10 / VLAN 20 | 10.10.10.1/24 / 10.10.20.1/24 | PC1 / PC2 (설정됨) |
| INET-R | (AS 64700) | 203.0.113.128/25 광고 | INET 203.0.113.200 |

[요구사항]
1. WAN 링크: CE1 Gi0/1과 CE2 Gi0/1에 위 표의 주소를 넣고 켠다. ISP 구간은 OSPF에 넣지 않는다.
2. BGP 이웃 (AS 65010)
   - BGP router-id는 각 CE의 Loopback0 주소로 한다.
   - CE1은 ISP1과, CE2는 ISP2와 eBGP 이웃을 맺는다.
   - CE1과 CE2는 서로의 Loopback0 주소로 iBGP 이웃을 맺는다(출발지도 Loopback0).
   - iBGP로 넘기는 경로의 다음 홉은 상대 CE가 아는 주소가 되도록 각 CE가 자신을 다음 홉으로 알린다.
3. 광고와 필터
   - 두 CE 모두 회사 대역 192.0.2.0/24를 BGP network 문으로 광고한다. 이 대역이 라우팅 표에 있도록 Null0으로 가는 정적 경로를 둔다.
   - prefix-list 이름 TO-ISP로 192.0.2.0/24만 허용하고, 각 CE의 ISP 이웃 방향 나가는 광고에 적용한다. 회사망이 ISP1과 ISP2 사이의 중계 AS가 되어서는 안 된다.
4. 경로 정책
   - 나가는 트래픽: ISP1에서 받은 모든 경로의 local-preference를 CE1에서 200으로 올려 회사 전체가 ISP1을 우선하게 한다.
   - 들어오는 트래픽: CE2가 ISP2로 보내는 광고에 회사 AS 번호를 세 번 덧붙여 외부가 ISP1 경로를 우선하게 한다.
5. 내부 기본 경로: CE1과 CE2는 BGP로 받은 기본 경로를 OSPF로 전파한다. 기본 경로가 없을 때는 전파하지 않는다(always 금지). 메트릭은 CE1 10, CE2 50(유형 E2)으로 하여 평소에는 CE1이 주 출구가 되게 한다.
6. PAT: 내부 대역 10.10.0.0/16을 회사 공인 주소로 변환한다. CE1은 풀 CE1-PAT(192.0.2.1 한 개), CE2는 풀 CE2-PAT(192.0.2.2 한 개)를 쓰고 overload 한다. 내부는 Gi0/0, 외부는 Gi0/1이다.
7. 장애 대비: CE1–ISP1 회선이 끊기면 추가 설정 없이 나가는 트래픽과 들어오는 트래픽이 모두 CE2–ISP2로 넘어가야 한다. 채점기는 망을 복사해 CE1 Gi0/1을 shutdown한 상태에서 전환 항목을 시험한다(학습자 망은 바꾸지 않는다).
8. CE1과 CE2의 설정을 저장한다.

[확인]
- show ip bgp summary, show ip bgp, show ip route, show ip nat translations
- ISP1·ISP2·INET-R에서 show ip bgp로 회사 대역의 AS-path를 본다(조회만 한다).
- PC1에서 ping 203.0.113.200, tracert 203.0.113.200
- 직접 CE1 Gi0/1을 내려 전환을 확인했다면 다시 올리고 저장한다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 520, 40);
    L.dev('router', 'INET-R', 520, 140);
    L.dev('router', 'ISP1', 300, 240);
    L.dev('router', 'ISP2', 740, 240);
    L.dev('router', 'CE1', 300, 380);
    L.dev('router', 'CE2', 740, 380);
    L.dev('l3switch', 'MLS', 520, 500);
    L.dev('pc', 'PC1', 400, 640);
    L.dev('pc', 'PC2', 640, 640);
    L.link('INET-R', 'Gi0/2', 'INET', 'Fa0');
    L.link('ISP1', 'Gi0/1', 'INET-R', 'Gi0/0');
    L.link('ISP2', 'Gi0/1', 'INET-R', 'Gi0/1');
    L.link('CE1', 'Gi0/1', 'ISP1', 'Gi0/0');
    L.link('CE2', 'Gi0/1', 'ISP2', 'Gi0/0');
    L.link('CE1', 'Gi0/2', 'CE2', 'Gi0/2');
    L.link('CE1', 'Gi0/0', 'MLS', 'Gi0/1');
    L.link('CE2', 'Gi0/0', 'MLS', 'Gi0/2');
    L.link('PC1', 'Fa0', 'MLS', 'Fa0/1');
    L.link('PC2', 'Fa0', 'MLS', 'Fa0/11');
    L.cfg('ISP1', `hostname ISP1
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.5 255.255.255.252
      no shutdown
      router bgp 64601
      bgp router-id 203.0.113.5
      neighbor 203.0.113.2 remote-as 65010
      neighbor 203.0.113.2 default-originate
      neighbor 203.0.113.6 remote-as 64700`);
    L.cfg('ISP2', `hostname ISP2
      interface GigabitEthernet0/0
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.5 255.255.255.252
      no shutdown
      router bgp 64602
      bgp router-id 198.51.100.5
      neighbor 198.51.100.2 remote-as 65010
      neighbor 198.51.100.2 default-originate
      neighbor 198.51.100.6 remote-as 64700`);
    L.cfg('INET-R', `hostname INET-R
      interface GigabitEthernet0/0
      ip address 203.0.113.6 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.6 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 203.0.113.129 255.255.255.128
      no shutdown
      router bgp 64700
      bgp router-id 203.0.113.129
      neighbor 203.0.113.5 remote-as 64601
      neighbor 198.51.100.5 remote-as 64602
      network 203.0.113.128 mask 255.255.255.128`);
    L.host('INET', { ip: '203.0.113.200/25', gw: '203.0.113.129' });
    L.server('INET', { http: true });
    L.cfg('MLS', `hostname MLS
      ip routing
      vlan 10
      name STAFF
      vlan 20
      name OFFICE
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 10
      interface FastEthernet0/11
      switchport mode access
      switchport access vlan 20
      interface GigabitEthernet0/1
      no switchport
      ip address 10.10.255.2 255.255.255.252
      interface GigabitEthernet0/2
      no switchport
      ip address 10.10.255.6 255.255.255.252
      interface Vlan10
      ip address 10.10.10.1 255.255.255.0
      interface Vlan20
      ip address 10.10.20.1 255.255.255.0
      router ospf 1
      router-id 10.10.0.3
      network 10.10.0.0 0.0.255.255 area 0
      passive-interface Vlan10
      passive-interface Vlan20`);
    const ce = (name, lo, inside, ce2ce) => `hostname ${name}
      interface Loopback0
      ip address ${lo} 255.255.255.255
      interface GigabitEthernet0/0
      ip address ${inside} 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address ${ce2ce} 255.255.255.252
      no shutdown
      router ospf 1
      router-id ${lo}
      network 10.10.0.0 0.0.255.255 area 0`;
    L.cfg('CE1', ce('CE1', '10.10.0.1', '10.10.255.1', '10.10.255.9'));
    L.cfg('CE2', ce('CE2', '10.10.0.2', '10.10.255.5', '10.10.255.10'));
    L.host('PC1', { ip: '10.10.10.10/24', gw: '10.10.10.1' });
    L.host('PC2', { ip: '10.10.20.10/24', gw: '10.10.20.1' });
  },
  checks,
  solution: {
    config: {
      CE1: `interface GigabitEthernet0/1
        ip address 203.0.113.2 255.255.255.252
        ip nat outside
        no shutdown
        interface GigabitEthernet0/0
        ip nat inside
        ip route 192.0.2.0 255.255.255.0 Null0
        ip prefix-list TO-ISP seq 5 permit 192.0.2.0/24
        route-map FROM-ISP1 permit 10
        set local-preference 200
        router bgp 65010
        bgp router-id 10.10.0.1
        neighbor 203.0.113.1 remote-as 64601
        neighbor 203.0.113.1 prefix-list TO-ISP out
        neighbor 203.0.113.1 route-map FROM-ISP1 in
        neighbor 10.10.0.2 remote-as 65010
        neighbor 10.10.0.2 update-source Loopback0
        neighbor 10.10.0.2 next-hop-self
        network 192.0.2.0 mask 255.255.255.0
        router ospf 1
        default-information originate metric 10
        ip nat pool CE1-PAT 192.0.2.1 192.0.2.1 netmask 255.255.255.0
        access-list 1 permit 10.10.0.0 0.0.255.255
        ip nat inside source list 1 pool CE1-PAT overload
        do write memory`,
      CE2: `interface GigabitEthernet0/1
        ip address 198.51.100.2 255.255.255.252
        ip nat outside
        no shutdown
        interface GigabitEthernet0/0
        ip nat inside
        ip route 192.0.2.0 255.255.255.0 Null0
        ip prefix-list TO-ISP seq 5 permit 192.0.2.0/24
        route-map PREPEND-ISP2 permit 10
        set as-path prepend 65010 65010 65010
        router bgp 65010
        bgp router-id 10.10.0.2
        neighbor 198.51.100.1 remote-as 64602
        neighbor 198.51.100.1 prefix-list TO-ISP out
        neighbor 198.51.100.1 route-map PREPEND-ISP2 out
        neighbor 10.10.0.1 remote-as 65010
        neighbor 10.10.0.1 update-source Loopback0
        neighbor 10.10.0.1 next-hop-self
        network 192.0.2.0 mask 255.255.255.0
        router ospf 1
        default-information originate metric 50
        ip nat pool CE2-PAT 192.0.2.2 192.0.2.2 netmask 255.255.255.0
        access-list 1 permit 10.10.0.0 0.0.255.255
        ip nat inside source list 1 pool CE2-PAT overload
        do write memory`,
    },
  },
};
