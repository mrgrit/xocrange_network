// NC 8-1: 이중 ISP — IP SLA·track 기반 기본 경로 전환과 PBR
export default {
  id: 'nc-08a-pbr-ipsla',
  title: 'NC 8-1 — IP SLA 추적 기본 경로와 정책 기반 라우팅',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 45,
  topics: ['IP SLA icmp-echo', 'track', '플로팅 정적 경로', 'PBR', 'ip policy route-map', 'set ip next-hop'],
  task: `[상황] 누리마켓 본사의 경계 라우터 R1은 두 인터넷 회선을 쓴다. ISP1이 주 회선, ISP2가 예비 회선이다.
영업망(VLAN 10)은 주 회선을 쓰고, 손님 무선망(VLAN 40)은 회선 부담을 나누기 위해 항상 ISP2로 내보낸다.
R1의 서브인터페이스, 스위치 VLAN, 사업자 쪽 라우터(ISP1, ISP2, INET)는 이미 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| R1 | Gi0/0 (ISP1) | 203.0.113.2/30 |
| R1 | Gi0/1 (ISP2) | 198.51.100.2/30 |
| R1 | Gi0/2.10 (영업망, VLAN 10) | 10.20.10.1/24 |
| R1 | Gi0/2.40 (손님 무선망, VLAN 40) | 10.20.40.1/24 |
| ISP1 | Gi0/0 (R1) / Gi0/1 (INET) | 203.0.113.1/30, 203.0.113.5/30 |
| ISP2 | Gi0/0 (R1) / Gi0/1 (INET) | 198.51.100.1/30, 198.51.100.5/30 |
| INET | Gi0/2 (WEB) | 203.0.113.129/25 |
| PC-STAFF | 영업 PC | 10.20.10.10/24, GW 10.20.10.1 |
| PC-GUEST | 손님 단말 | 10.20.40.10/24, GW 10.20.40.1 |
| WEB | 외부 웹 서버 | 203.0.113.200/25 |

[과제]
1. IP SLA 1 : R1 Gi0/0을 출발지로 ISP1(203.0.113.1)에 icmp-echo를 5초마다 보낸다. 지금 바로 시작해 계속 돌게 스케줄한다.
2. track 1은 IP SLA 1의 reachability를 추적한다.
3. 기본 경로: ISP1(203.0.113.1) 쪽은 track 1에 묶고, ISP2(198.51.100.1) 쪽은 관리 거리 10의 플로팅 경로로 둔다.
4. PBR : 확장 ACL 120으로 손님 무선망(10.20.40.0/24)에서 나가는 모든 IP 트래픽을 고르고, route-map GUEST-ISP2로 다음 홉을 198.51.100.1로 지정해 Gi0/2.40에 적용한다.
5. 마지막 상태는 주 회선이 살아 있는 상태여야 한다. (연습: ISP1 Gi0/0을 잠시 shutdown 해 track이 Down 되고 기본 경로가 ISP2로 바뀌는지 본 뒤 원래대로 돌려 놓는다.)

[확인]
- show ip sla statistics, show track 1, show ip route static
- PC-STAFF와 PC-GUEST에서 WEB(203.0.113.200)으로 tracert 했을 때 두 번째 홉이 각각 ISP1, ISP2 인지
- show route-map GUEST-ISP2의 Policy routing matches`,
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
      ip address 203.0.113.6 255.255.255.252
      no shutdown
      interface g0/1
      ip address 198.51.100.6 255.255.255.252
      no shutdown
      interface g0/2
      ip address 203.0.113.129 255.255.255.128
      no shutdown
      router ospf 1
      network 203.0.113.4 0.0.0.3 area 0
      network 198.51.100.4 0.0.0.3 area 0
      default-information originate always`);
    L.cfg('ISP1', `hostname ISP1
      interface g0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.5 255.255.255.252
      no shutdown
      ip route 10.20.0.0 255.255.0.0 GigabitEthernet0/0 203.0.113.2
      router ospf 1
      network 203.0.113.4 0.0.0.3 area 0
      redistribute static subnets metric 20`);
    L.cfg('ISP2', `hostname ISP2
      interface g0/0
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 198.51.100.5 255.255.255.252
      no shutdown
      ip route 10.20.0.0 255.255.0.0 GigabitEthernet0/0 198.51.100.2
      router ospf 1
      network 198.51.100.4 0.0.0.3 area 0
      redistribute static subnets metric 50`);
    L.cfg('SW1', `hostname SW1
      vlan 10
      name SALES
      vlan 40
      name GUEST
      interface fa0/1
      switchport mode access
      switchport access vlan 10
      interface fa0/2
      switchport mode access
      switchport access vlan 40
      interface g0/1
      switchport mode trunk`);
    L.cfg('R1', `hostname R1
      interface g0/0
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 198.51.100.2 255.255.255.252
      no shutdown
      interface g0/2
      no shutdown
      interface g0/2.10
      encapsulation dot1Q 10
      ip address 10.20.10.1 255.255.255.0
      interface g0/2.40
      encapsulation dot1Q 40
      ip address 10.20.40.1 255.255.255.0`);
    L.host('WEB', { ip: '203.0.113.200/25', gw: '203.0.113.129' });
    L.host('PC-STAFF', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-GUEST', { ip: '10.20.40.10/24', gw: '10.20.40.1' });
  },
  checks: [
    { id: 'sla', title: 'IP SLA 1 icmp-echo(출발 Gi0/0)', points: 1, type: 'config', device: 'R1', match: String.raw`^ip sla 1\n icmp-echo 203\.0\.113\.1 source-interface GigabitEthernet0/0` },
    { id: 'sla-sched', title: 'IP SLA 1 스케줄', points: 1, type: 'config', device: 'R1', match: String.raw`^ip sla schedule 1 life forever start-time now` },
    { id: 'track-up', title: 'track 1 Reachability Up', points: 2, type: 'show', device: 'R1', command: 'show track 1', match: String.raw`ip sla 1 reachability[\s\S]*Reachability is Up` },
    { id: 'tracked-route', title: '추적 기본 경로가 ISP1으로 설치됨', points: 3, type: 'show', device: 'R1', command: 'show ip route static', match: String.raw`S\*\s+0\.0\.0\.0/0 \[1/0\] via 203\.0\.113\.1\b` },
    { id: 'track-cfg', title: '기본 경로에 track 1', points: 1, type: 'config', device: 'R1', match: String.raw`^ip route 0\.0\.0\.0 0\.0\.0\.0 203\.0\.113\.1 track 1$` },
    { id: 'floating', title: '플로팅 기본 경로(AD 10, ISP2)', points: 2, type: 'config', device: 'R1', match: String.raw`^ip route 0\.0\.0\.0 0\.0\.0\.0 198\.51\.100\.1 10$` },
    { id: 'pbr-if', title: 'Gi0/2.40에 ip policy', points: 1, type: 'config', device: 'R1', match: String.raw`^interface GigabitEthernet0/2\.40\n(?: .*\n)*? ip policy route-map GUEST-ISP2` },
    { id: 'trace-staff', title: 'PC-STAFF → WEB가 ISP1 경유', points: 3, type: 'show', device: 'PC-STAFF', command: 'tracert 203.0.113.200', match: String.raw`^\s*2\s.*203\.0\.113\.1\s*$[\s\S]*203\.0\.113\.200\s*\n\s*\nTrace complete` },
    { id: 'trace-guest', title: 'PC-GUEST → WEB가 ISP2 경유(PBR)', points: 3, type: 'show', device: 'PC-GUEST', command: 'tracert 203.0.113.200', match: String.raw`^\s*2\s.*198\.51\.100\.1\s*$[\s\S]*203\.0\.113\.200\s*\n\s*\nTrace complete` },
    { id: 'pbr-hits', title: 'route-map GUEST-ISP2 적중', points: 2, type: 'show', device: 'R1', command: 'show route-map GUEST-ISP2', match: String.raw`Policy routing matches: [1-9]` },
    { id: 'ping-staff', title: 'PC-STAFF → WEB', points: 1, type: 'ping', from: 'PC-STAFF', to: '203.0.113.200' },
    { id: 'ping-guest', title: 'PC-GUEST → WEB', points: 1, type: 'ping', from: 'PC-GUEST', to: '203.0.113.200' },
  ],
  solution: {
    config: {
      R1: `ip sla 1
        icmp-echo 203.0.113.1 source-interface g0/0
        frequency 5
        exit
        ip sla schedule 1 life forever start-time now
        track 1 ip sla 1 reachability
        ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 1
        ip route 0.0.0.0 0.0.0.0 198.51.100.1 10
        access-list 120 permit ip 10.20.40.0 0.0.0.255 any
        route-map GUEST-ISP2 permit 10
        match ip address 120
        set ip next-hop 198.51.100.1
        interface g0/2.40
        ip policy route-map GUEST-ISP2`,
    },
  },
};
