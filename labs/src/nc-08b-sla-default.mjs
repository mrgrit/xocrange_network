// NC 8-2: ISP1 상단 장애와 사내 기본 경로 전환 — IP SLA로 ISP1 너머를 감시하고, 추적 기본 경로가 빠지면
// HQ-R1의 default-information originate가 멈춰 사내 O*E2 기본 경로가 HQ-R2로 넘어가게 한다.
// 장애 전환은 failover 검사(망 복사본의 ISP1 Gi0/1 shutdown)로 채점한다. BGP는 빼고 정적 기본 경로로 대신한다.
export default {
  id: 'nc-08b-sla-default',
  title: 'NC 8-2 — ISP1 상단 장애와 사내 기본 경로 전환',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 45,
  topics: ['IP SLA', 'track', '추적 정적 경로', 'default-information originate metric', '조건부 기본 경로 전파', 'show track', '장애 전환'],
  task: `[티켓] "어제 14시 ISP1 내부 장애로 30분간 본사 인터넷 불통. HQ-R1–ISP1 회선 링크는 계속 up이라 예비 회선(ISP2)으로 전환되지 않았음. 재발 방지 조치 요청."

[상황] 본사 경계 라우터 HQ-R1(ISP1)과 HQ-R2(ISP2)는 둘 다 정적 기본 경로를 가지고 OSPF로 기본 경로를 광고한다. 두 광고의 메트릭이 같아서 평소 출구가 어느 쪽인지 정해져 있지 않다. 사업자 장비(ISP1, ISP2, IX, INET)는 수정하지 않는다. ISP1 안쪽 장애는 ISP1의 IX 쪽 링크가 끊긴 것과 같다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| HQ-R1 | Gi0/0 (ISP1) / Gi0/1 (HQ-D1) | 203.0.113.2/30, 10.255.0.1/30 |
| HQ-R2 | Gi0/0 (ISP2) / Gi0/1 (HQ-D1) | 198.51.100.2/30, 10.255.0.5/30 |
| HQ-D1 | Gi0/1 / Gi0/2 / Vlan10 | 10.255.0.2/30, 10.255.0.6/30, 10.20.10.1/24 |
| ISP1 | Gi0/0 (HQ-R1) / Gi0/1 (IX) | 203.0.113.1/30, 203.0.113.5/30 |
| ISP2 | Gi0/0 (HQ-R2) / Gi0/1 (IX) | 198.51.100.1/30, 198.51.100.5/30 |
| IX | Gi0/2 (INET LAN) | 203.0.113.129/25 |
| INET | 인터넷 시험 호스트 | 203.0.113.200/25 |
| PC-HQ | 본사 영업 PC | 10.20.10.10/24, GW 10.20.10.1 |

[과제]
1. HQ-R1에 IP SLA 1을 만든다. Gi0/0을 출발지로 ISP1 너머의 INET(203.0.113.200)에 icmp-echo를 보내고, 지금 시작해 계속 돌게 스케줄한다.
2. 탐침이 장애 중에도 ISP2 쪽으로 돌아 나가지 않도록, HQ-R1에 INET 주소 하나로 가는 경로를 ISP1(203.0.113.1) 쪽으로 고정한다.
3. track 1이 IP SLA 1의 reachability를 따르게 하고, HQ-R1의 정적 기본 경로를 track 1에 묶는다.
4. 평소 사내 출구는 HQ-R1이 되도록 HQ-R1은 기본 경로를 메트릭 10, HQ-R2는 메트릭 50으로 광고한다.
5. (연습) ISP1에서 Gi0/1을 잠시 shutdown 해 HQ-D1의 기본 경로가 HQ-R2로 바뀌는 것, HQ-R1의 show logging에 track 상태 변화가 남는 것을 확인한 뒤 no shutdown으로 되돌린다. 채점은 되돌린 상태에서 하고, 장애 전환은 채점기가 망 복사본에서 따로 확인한다.

[확인]
- HQ-R1: show ip sla statistics, show track 1, show ip route static
- HQ-D1: show ip route 0.0.0.0, show ip route ospf
- PC-HQ: ping 203.0.113.200, tracert 203.0.113.200`,
  build(L) {
    L.dev('router', 'IX', 450, 60);
    L.dev('server', 'INET', 700, 60);
    L.dev('router', 'ISP1', 250, 180);
    L.dev('router', 'ISP2', 650, 180);
    L.dev('router', 'HQ-R1', 250, 330);
    L.dev('router', 'HQ-R2', 650, 330);
    L.dev('l3switch', 'HQ-D1', 450, 470);
    L.dev('pc', 'PC-HQ', 450, 630);
    L.link('IX', 'Gi0/0', 'ISP1', 'Gi0/1');
    L.link('IX', 'Gi0/1', 'ISP2', 'Gi0/1');
    L.link('IX', 'Gi0/2', 'INET', 'Fa0');
    L.link('ISP1', 'Gi0/0', 'HQ-R1', 'Gi0/0');
    L.link('ISP2', 'Gi0/0', 'HQ-R2', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/1', 'HQ-D1', 'Gi0/1');
    L.link('HQ-R2', 'Gi0/1', 'HQ-D1', 'Gi0/2');
    L.link('HQ-D1', 'Fa0/1', 'PC-HQ', 'Fa0');
    L.cfg('IX', `hostname IX
      interface g0/0
      ip address 203.0.113.6 255.255.255.252
      no shutdown
      interface g0/1
      ip address 198.51.100.6 255.255.255.252
      no shutdown
      interface g0/2
      ip address 203.0.113.129 255.255.255.128
      no shutdown
      router ospf 100
      router-id 203.0.113.129
      passive-interface g0/2
      network 203.0.113.4 0.0.0.3 area 0
      network 198.51.100.4 0.0.0.3 area 0
      network 203.0.113.128 0.0.0.127 area 0`);
    L.cfg('ISP1', `hostname ISP1
      interface g0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.5 255.255.255.252
      no shutdown
      ip route 10.20.0.0 255.255.0.0 203.0.113.2
      router ospf 100
      router-id 203.0.113.5
      passive-interface g0/0
      network 203.0.113.0 0.0.0.3 area 0
      network 203.0.113.4 0.0.0.3 area 0
      redistribute static subnets metric 20`);
    L.cfg('ISP2', `hostname ISP2
      interface g0/0
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 198.51.100.5 255.255.255.252
      no shutdown
      ip route 10.20.0.0 255.255.0.0 198.51.100.2
      router ospf 100
      router-id 198.51.100.5
      passive-interface g0/0
      network 198.51.100.0 0.0.0.3 area 0
      network 198.51.100.4 0.0.0.3 area 0
      redistribute static subnets metric 50`);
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
      ip address 198.51.100.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 198.51.100.1
      router ospf 1
      router-id 10.0.20.4
      network 10.0.20.4 0.0.0.0 area 0
      network 10.255.0.4 0.0.0.3 area 0
      default-information originate`);
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      vlan 10
      name SALES
      interface fa0/1
      switchport mode access
      switchport access vlan 10
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      no shutdown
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
      passive-interface vlan 10
      network 10.255.0.0 0.0.0.7 area 0
      network 10.20.10.0 0.0.0.255 area 0`);
    L.host('INET', { ip: '203.0.113.200/25', gw: '203.0.113.129' });
    L.host('PC-HQ', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
  },
  checks: [
    { id: 'sla', title: 'IP SLA 1: INET(203.0.113.200)에 icmp-echo, 출발 Gi0/0', points: 2, type: 'config', device: 'HQ-R1', match: String.raw`^ip sla 1\n icmp-echo 203\.0\.113\.200 source-interface GigabitEthernet0/0` },
    { id: 'sla-sched', title: 'IP SLA 1 스케줄(지금 시작, 계속)', points: 1, type: 'config', device: 'HQ-R1', match: String.raw`^ip sla schedule 1 life forever start-time now` },
    { id: 'pin', title: '탐침 대상 호스트 경로를 ISP1 쪽으로 고정', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip route 203.0.113.200', match: String.raw`Routing entry for 203\.0\.113\.200/32\n\s+Known via "static"[\s\S]*203\.0\.113\.1` },
    { id: 'track-up', title: 'track 1 Reachability Up', points: 2, type: 'show', device: 'HQ-R1', command: 'show track 1', match: String.raw`ip sla 1 reachability[\s\S]*Reachability is Up` },
    { id: 'track-route', title: 'HQ-R1 기본 경로에 track 1', points: 2, type: 'config', device: 'HQ-R1', match: String.raw`^ip route 0\.0\.0\.0 0\.0\.0\.0 (203\.0\.113\.1|GigabitEthernet0/0 203\.0\.113\.1) track 1$` },
    { id: 'normal-exit', title: '평소 HQ-D1 기본 경로는 HQ-R1(O*E2, 메트릭 10)', points: 3, type: 'show', device: 'HQ-D1', command: 'show ip route ospf', match: String.raw`O\*E2\s+0\.0\.0\.0/0 \[110/10\] via 10\.255\.0\.1,` },
    { id: 'r2-metric', title: 'HQ-R2 기본 경로 광고 메트릭 50', points: 1, type: 'config', device: 'HQ-R2', match: String.raw`^ default-information originate metric 50` },
    { id: 'ping', title: 'PC-HQ → INET', points: 2, type: 'ping', from: 'PC-HQ', to: '203.0.113.200' },
    {
      id: 'failover', title: 'ISP1 안쪽 장애(ISP1 Gi0/1 down) 때 사내 기본 경로가 HQ-R2로 넘어가고 인터넷이 됨', points: 6, type: 'failover',
      fault: [{ device: 'ISP1', config: 'interface GigabitEthernet0/1\n shutdown' }],
      checks: [
        { id: 'fo-track', type: 'show', device: 'HQ-R1', command: 'show track 1', match: 'Reachability is Down' },
        { id: 'fo-log', type: 'show', device: 'HQ-R1', command: 'show logging', match: String.raw`%TRACK-6-STATE: 1 ip sla 1 reachability Up -> Down` },
        { id: 'fo-exit', type: 'show', device: 'HQ-D1', command: 'show ip route ospf', match: String.raw`O\*E2\s+0\.0\.0\.0/0 \[110/50\] via 10\.255\.0\.5,` },
        { id: 'fo-ping', type: 'ping', from: 'PC-HQ', to: '203.0.113.200' },
      ],
    },
  ],
  solution: {
    config: {
      'HQ-R1': `ip sla 1
        icmp-echo 203.0.113.200 source-interface g0/0
        frequency 5
        exit
        ip sla schedule 1 life forever start-time now
        ip route 203.0.113.200 255.255.255.255 203.0.113.1
        track 1 ip sla 1 reachability
        no ip route 0.0.0.0 0.0.0.0 203.0.113.1
        ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 1
        router ospf 1
        default-information originate metric 10`,
      'HQ-R2': `router ospf 1
        default-information originate metric 50`,
    },
  },
};
