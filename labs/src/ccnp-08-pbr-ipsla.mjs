// CCNP 08: 이중 ISP — IP SLA·track 기반 기본 경로 전환과 PBR
export default {
  id: 'ccnp-08-pbr-ipsla',
  title: 'CCNP 08 — IP SLA 추적 기본 경로와 정책 기반 라우팅',
  track: 'CCNP',
  level: 3,
  minutes: 45,
  topics: ['IP SLA icmp-echo', 'track', '플로팅 정적 경로', 'PBR', 'ip policy route-map', 'set ip next-hop'],
  task: `[상황] 공유 오피스 "모아스페이스"의 경계 라우터 R1 은 두 인터넷 회선을 쓴다. ISP1 이 주 회선, ISP2 가 예비 회선이다.
입주사 직원망(VLAN 10)은 주 회선을 쓰고, 방문객망(VLAN 20)은 회선 부담을 나누기 위해 항상 ISP2 로 내보낸다.
R1 의 서브인터페이스, 스위치 VLAN, 사업자 쪽 라우터(ISP1, ISP2, INET)는 이미 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| R1 | Gi0/0 (ISP1) | 100.64.1.2/30 |
| R1 | Gi0/1 (ISP2) | 100.64.2.2/30 |
| R1 | Gi0/2.10 (직원망, VLAN 10) | 10.80.10.1/24 |
| R1 | Gi0/2.20 (방문객망, VLAN 20) | 10.80.20.1/24 |
| ISP1 | Gi0/0 (R1) / Gi0/1 (INET) | 100.64.1.1/30, 100.65.1.1/30 |
| ISP2 | Gi0/0 (R1) / Gi0/1 (INET) | 100.64.2.1/30, 100.65.2.1/30 |
| INET | Gi0/2 (WEB) | 203.0.113.1/24 |
| PC-STAFF | 직원 PC | 10.80.10.10/24, GW 10.80.10.1 |
| PC-GUEST | 방문객 PC | 10.80.20.10/24, GW 10.80.20.1 |
| WEB | 외부 웹 서버 | 203.0.113.100/24 |

[과제]
1. IP SLA 1 : R1 Gi0/0 을 출발지로 ISP1(100.64.1.1)에 icmp-echo 를 5초마다 보낸다. 지금 바로 시작해 계속 돌게 스케줄한다.
2. track 1 은 IP SLA 1 의 reachability 를 추적한다.
3. 기본 경로: ISP1(100.64.1.1) 쪽은 track 1 에 묶고, ISP2(100.64.2.1) 쪽은 관리 거리 10 의 플로팅 경로로 둔다.
4. PBR : 확장 ACL 120 으로 방문객망(10.80.20.0/24)에서 나가는 모든 IP 트래픽을 고르고, route-map GUEST-ISP2 로 다음 홉을 100.64.2.1 로 지정해 Gi0/2.20 에 적용한다.
5. 마지막 상태는 주 회선이 살아 있는 상태여야 한다. (연습: ISP1 Gi0/0 을 잠시 shutdown 해 track 이 Down 되고 기본 경로가 ISP2 로 바뀌는지 본 뒤 원래대로 돌려 놓는다.)

[확인]
- show ip sla statistics, show track 1, show ip route static
- PC-STAFF 와 PC-GUEST 에서 WEB(203.0.113.100)으로 tracert 했을 때 두 번째 홉이 각각 ISP1, ISP2 인지
- show route-map GUEST-ISP2 의 Policy routing matches`,
  build(L) {
    L.dev('router', 'INET', 450, 70);
    L.dev('server', 'WEB', 720, 70);
    L.dev('router', 'ISP1', 250, 200);
    L.dev('router', 'ISP2', 650, 200);
    L.dev('router', 'R1', 450, 340);
    L.dev('switch', 'SW1', 450, 480);
    L.dev('pc', 'PC-STAFF', 300, 620);
    L.dev('pc', 'PC-GUEST', 600, 620);
    L.link('R1', 'Gi0/0', 'ISP1', 'Gi0/0');
    L.link('R1', 'Gi0/1', 'ISP2', 'Gi0/0');
    L.link('ISP1', 'Gi0/1', 'INET', 'Gi0/0');
    L.link('ISP2', 'Gi0/1', 'INET', 'Gi0/1');
    L.link('INET', 'Gi0/2', 'WEB', 'Fa0');
    L.link('R1', 'Gi0/2', 'SW1', 'Gi0/1');
    L.link('PC-STAFF', 'Fa0', 'SW1', 'Fa0/1');
    L.link('PC-GUEST', 'Fa0', 'SW1', 'Fa0/2');
    L.cfg('INET', `hostname INET
      interface g0/0
      ip address 100.65.1.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 100.65.2.2 255.255.255.252
      no shutdown
      interface g0/2
      ip address 203.0.113.1 255.255.255.0
      no shutdown
      router ospf 1
      network 100.65.0.0 0.0.255.255 area 0
      default-information originate always`);
    L.cfg('ISP1', `hostname ISP1
      interface g0/0
      ip address 100.64.1.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 100.65.1.1 255.255.255.252
      no shutdown
      ip route 10.80.0.0 255.255.0.0 GigabitEthernet0/0 100.64.1.2
      router ospf 1
      network 100.65.1.0 0.0.0.3 area 0
      redistribute static subnets metric 20`);
    L.cfg('ISP2', `hostname ISP2
      interface g0/0
      ip address 100.64.2.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 100.65.2.1 255.255.255.252
      no shutdown
      ip route 10.80.0.0 255.255.0.0 GigabitEthernet0/0 100.64.2.2
      router ospf 1
      network 100.65.2.0 0.0.0.3 area 0
      redistribute static subnets metric 50`);
    L.cfg('SW1', `hostname SW1
      vlan 10
      name STAFF
      vlan 20
      name GUEST
      interface fa0/1
      switchport mode access
      switchport access vlan 10
      interface fa0/2
      switchport mode access
      switchport access vlan 20
      interface g0/1
      switchport mode trunk`);
    L.cfg('R1', `hostname R1
      interface g0/0
      ip address 100.64.1.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 100.64.2.2 255.255.255.252
      no shutdown
      interface g0/2
      no shutdown
      interface g0/2.10
      encapsulation dot1Q 10
      ip address 10.80.10.1 255.255.255.0
      interface g0/2.20
      encapsulation dot1Q 20
      ip address 10.80.20.1 255.255.255.0`);
    L.host('WEB', { ip: '203.0.113.100/24', gw: '203.0.113.1' });
    L.host('PC-STAFF', { ip: '10.80.10.10/24', gw: '10.80.10.1' });
    L.host('PC-GUEST', { ip: '10.80.20.10/24', gw: '10.80.20.1' });
  },
  checks: [
    { id: 'sla', title: 'IP SLA 1 icmp-echo(출발 Gi0/0)', points: 1, type: 'config', device: 'R1', match: String.raw`^ip sla 1\n icmp-echo 100\.64\.1\.1 source-interface GigabitEthernet0/0` },
    { id: 'sla-sched', title: 'IP SLA 1 스케줄', points: 1, type: 'config', device: 'R1', match: String.raw`^ip sla schedule 1 life forever start-time now` },
    { id: 'track-up', title: 'track 1 Reachability Up', points: 2, type: 'show', device: 'R1', command: 'show track 1', match: String.raw`ip sla 1 reachability[\s\S]*Reachability is Up` },
    { id: 'tracked-route', title: '추적 기본 경로가 ISP1 으로 설치됨', points: 3, type: 'show', device: 'R1', command: 'show ip route static', match: String.raw`S\*\s+0\.0\.0\.0/0 \[1/0\] via 100\.64\.1\.1` },
    { id: 'track-cfg', title: '기본 경로에 track 1', points: 1, type: 'config', device: 'R1', match: String.raw`^ip route 0\.0\.0\.0 0\.0\.0\.0 100\.64\.1\.1 track 1$` },
    { id: 'floating', title: '플로팅 기본 경로(AD 10, ISP2)', points: 2, type: 'config', device: 'R1', match: String.raw`^ip route 0\.0\.0\.0 0\.0\.0\.0 100\.64\.2\.1 10$` },
    { id: 'pbr-if', title: 'Gi0/2.20 에 ip policy', points: 1, type: 'config', device: 'R1', match: String.raw`^interface GigabitEthernet0/2\.20\n(?: .*\n)*? ip policy route-map GUEST-ISP2` },
    { id: 'trace-staff', title: 'PC-STAFF → WEB 가 ISP1 경유', points: 3, type: 'show', device: 'PC-STAFF', command: 'tracert 203.0.113.100', match: String.raw`^\s*2\s.*100\.64\.1\.1\s*$[\s\S]*203\.0\.113\.100\s*\n\s*\nTrace complete` },
    { id: 'trace-guest', title: 'PC-GUEST → WEB 가 ISP2 경유(PBR)', points: 3, type: 'show', device: 'PC-GUEST', command: 'tracert 203.0.113.100', match: String.raw`^\s*2\s.*100\.64\.2\.1\s*$[\s\S]*203\.0\.113\.100\s*\n\s*\nTrace complete` },
    { id: 'pbr-hits', title: 'route-map GUEST-ISP2 적중', points: 2, type: 'show', device: 'R1', command: 'show route-map GUEST-ISP2', match: String.raw`Policy routing matches: [1-9]` },
    { id: 'ping-staff', title: 'PC-STAFF → WEB', points: 1, type: 'ping', from: 'PC-STAFF', to: '203.0.113.100' },
    { id: 'ping-guest', title: 'PC-GUEST → WEB', points: 1, type: 'ping', from: 'PC-GUEST', to: '203.0.113.100' },
  ],
  solution: {
    config: {
      R1: `ip sla 1
        icmp-echo 100.64.1.1 source-interface g0/0
        frequency 5
        exit
        ip sla schedule 1 life forever start-time now
        track 1 ip sla 1 reachability
        ip route 0.0.0.0 0.0.0.0 100.64.1.1 track 1
        ip route 0.0.0.0 0.0.0.0 100.64.2.1 10
        access-list 120 permit ip 10.80.20.0 0.0.0.255 any
        route-map GUEST-ISP2 permit 10
        match ip address 120
        set ip next-hop 100.64.2.1
        interface g0/2.20
        ip policy route-map GUEST-ISP2`,
    },
  },
};
