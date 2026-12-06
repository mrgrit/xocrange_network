// NB 7-1: HSRP 버전 2, 우선순위, 선점, 인터페이스 추적
export default {
  id: 'nb-07a-hsrp',
  title: 'NB 7-1 — HSRP로 기본 게이트웨이 이중화',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 35,
  topics: ['FHRP', 'HSRP v2', '가상 IP', 'priority', 'preempt', 'interface tracking', 'show standby'],
  task: `[상황] 누리마켓 본사 영업 LAN(VLAN 10)의 기본 게이트웨이가 라우터 한 대뿐이라, 그 라우터가 멈추면 영업팀 전체가 고립된다. 라우터 GW-A와 GW-B를 HSRP로 묶어 가상 게이트웨이를 만든다. 평소에는 GW-A가 트래픽을 맡고, GW-A의 상위 회선이 끊기면 GW-B가 넘겨받아야 한다. 인터페이스 주소와 상위 경로는 이미 설정되어 있고, UP 라우터는 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| GW-A | Gi0/0 | 10.20.10.2/24 | 영업 LAN |
| GW-A | Gi0/1 | 10.255.0.2/30 | UP 쪽 상위 회선 |
| GW-B | Gi0/0 | 10.20.10.3/24 | 영업 LAN |
| GW-B | Gi0/1 | 10.255.0.6/30 | UP 쪽 상위 회선 |
| 가상 게이트웨이 | | 10.20.10.1 | HSRP 그룹 10 |
| UP | Gi0/2 | 10.20.100.1/24 | 서버 대역 |
| SRV | | 10.20.100.10/24 | 시험용 서버 |
| PC1, PC2 | | 10.20.10.11, .12 /24 | |

[과제]
1. GW-A·GW-B의 Gi0/0에 HSRP 버전 2, 그룹 10(VLAN 번호와 같게), 가상 IP 10.20.10.1을 설정한다. 게이트웨이 .1은 가상 주소이고, 실제 주소는 .2·.3이다.
2. GW-A의 우선순위를 150, GW-B를 120으로 두고 둘 다 preempt를 켠다.
3. GW-A는 상위 회선 Gi0/1을 추적해서, 이 인터페이스가 내려가면 우선순위를 60 낮춘다.
4. PC1·PC2의 기본 게이트웨이를 가상 IP로 바꾼다(지금은 PC1이 GW-A 실주소를 쓰고 있고, PC2는 비어 있다).

[확인]
- show standby brief로 GW-A가 Active, GW-B가 Standby 인지 본다.
- show standby에서 버전 2의 가상 MAC(0000.0c9f.f00a)을 확인한다.
- PC1·PC2에서 SRV(10.20.100.10)로 ping 한다.
- (선택) GW-A Gi0/1을 shutdown 하면 GW-A 우선순위가 90이 되어 GW-B가 Active가 되는지, ping이 계속 되는지 본다. 확인 뒤 no shutdown으로 되돌린다. 채점은 되돌린 상태로 한다.`,
  build(L) {
    L.dev('router', 'UP', 500, 80);
    L.dev('server', 'SRV', 780, 80);
    L.dev('router', 'GW-A', 300, 250);
    L.dev('router', 'GW-B', 700, 250);
    L.dev('switch', 'SW-LAN', 500, 420);
    L.dev('pc', 'PC1', 360, 600);
    L.dev('pc', 'PC2', 640, 600);
    L.link('UP', 'Gi0/0', 'GW-A', 'Gi0/1');
    L.link('UP', 'Gi0/1', 'GW-B', 'Gi0/1');
    L.link('UP', 'Gi0/2', 'SRV', 'Fa0');
    L.link('GW-A', 'Gi0/0', 'SW-LAN', 'Gi0/1');
    L.link('GW-B', 'Gi0/0', 'SW-LAN', 'Gi0/2');
    L.link('PC1', 'Fa0', 'SW-LAN', 'Fa0/1');
    L.link('PC2', 'Fa0', 'SW-LAN', 'Fa0/2');
    L.cfg('UP', `hostname UP
      interface GigabitEthernet0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      ip route 10.20.10.0 255.255.255.0 10.255.0.2
      ip route 10.20.10.0 255.255.255.0 10.255.0.6 10`);
    L.cfg('GW-A', `hostname GW-A
      interface GigabitEthernet0/0
      ip address 10.20.10.2 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.255.0.1`);
    L.cfg('GW-B', `hostname GW-B
      interface GigabitEthernet0/0
      ip address 10.20.10.3 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.255.0.5`);
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.host('PC1', { ip: '10.20.10.11/24', gw: '10.20.10.2' });
    L.host('PC2', { ip: '10.20.10.12/24' });
  },
  checks: [
    { id: 'a-active', title: 'GW-A Active(우선순위 150, 선점)', points: 3, type: 'show', device: 'GW-A', command: 'show standby brief', match: 'Gi0/0\\s+10\\s+150 P Active\\s+local\\s+10\\.20\\.10\\.3\\s+10\\.20\\.10\\.1' },
    { id: 'b-standby', title: 'GW-B Standby(우선순위 120, 선점)', points: 3, type: 'show', device: 'GW-B', command: 'show standby brief', match: 'Gi0/0\\s+10\\s+120 P Standby\\s+10\\.20\\.10\\.2\\s+local\\s+10\\.20\\.10\\.1' },
    { id: 'v2-a', title: 'GW-A HSRP 버전 2', points: 1, type: 'config', device: 'GW-A', match: '^interface GigabitEthernet0/0\\n(?: .*\\n)*? standby version 2$' },
    { id: 'v2-b', title: 'GW-B HSRP 버전 2', points: 1, type: 'config', device: 'GW-B', match: '^interface GigabitEthernet0/0\\n(?: .*\\n)*? standby version 2$' },
    { id: 'vmac', title: '버전 2 가상 MAC 0000.0c9f.f00a', points: 1, type: 'show', device: 'GW-A', command: 'show standby', match: 'Active virtual MAC address is 0000\\.0c9f\\.f00a' },
    { id: 'track', title: 'GW-A가 Gi0/1을 추적(감소 60)', points: 2, type: 'config', device: 'GW-A', match: '^ standby 10 track GigabitEthernet0/1 60$' },
    { id: 'gw-pc1', title: 'PC1 게이트웨이 = 가상 IP', points: 1, type: 'show', device: 'PC1', command: 'ipconfig', match: 'Default Gateway[. ]*:[^\\n]*\\n?\\s*10\\.20\\.10\\.1' },
    { id: 'gw-pc2', title: 'PC2 게이트웨이 = 가상 IP', points: 1, type: 'show', device: 'PC2', command: 'ipconfig', match: 'Default Gateway[. ]*:[^\\n]*\\n?\\s*10\\.20\\.10\\.1' },
    { id: 'vip-ping', title: 'PC2 → 가상 IP ping', points: 1, type: 'ping', from: 'PC2', to: '10.20.10.1' },
    { id: 'ping-pc1', title: 'PC1 → SRV', points: 2, type: 'ping', from: 'PC1', to: '10.20.100.10' },
    { id: 'ping-pc2', title: 'PC2 → SRV', points: 2, type: 'ping', from: 'PC2', to: '10.20.100.10' },
  ],
  solution: {
    config: {
      'GW-A': `interface GigabitEthernet0/0
        standby version 2
        standby 10 ip 10.20.10.1
        standby 10 priority 150
        standby 10 preempt
        standby 10 track GigabitEthernet0/1 60`,
      'GW-B': `interface GigabitEthernet0/0
        standby version 2
        standby 10 ip 10.20.10.1
        standby 10 priority 120
        standby 10 preempt`,
    },
    hosts: {
      PC1: { ip: '10.20.10.11/24', gw: '10.20.10.1' },
      PC2: { ip: '10.20.10.12/24', gw: '10.20.10.1' },
    },
  },
};
