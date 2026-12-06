// NB 2-1: RIPv2 — 불연속 네트워크와 no auto-summary, passive-interface, 기본 경로 전파
export default {
  id: 'nb-02a-ripv2',
  title: 'NB 2-1 — RIPv2와 불연속 네트워크',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 40,
  topics: ['RIPv2', 'classful network 명령', 'auto-summary와 불연속 네트워크', 'passive-interface', 'default-information originate', 'show ip protocols'],
  task: `[상황] 누리마켓이 인수한 소형 영업소 두 곳(A, B)의 라우터를 본사 라우터 두 대와 함께 RIPv2로 묶는다. 두 영업소 LAN은 예전 회사가 쓰던 같은 클래스 B 주소(172.16.0.0)를 나누어 쓰는데, 그 사이를 사내 링크 대역(10.255.0.0)의 직렬 링크가 가르고 있다(불연속 네트워크). 172.16.0.0은 누리마켓 주소 계획 밖의 예외로, 불연속 네트워크를 보이기 위해 그대로 둔다. 인터넷 연결은 R-EDGE가 맡고, INET은 인터넷을 흉내 낸 라우터다(수정하지 않는다. 사내 대역으로 가는 경로는 이미 있다). 인터페이스 주소는 모두 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| R-EDGE | Gi0/0 | 203.0.113.2/30 | INET 쪽 |
| R-EDGE | Gi0/1 | 10.255.0.1/30 | R-CORE 쪽 |
| R-CORE | Gi0/1 | 10.255.0.2/30 | R-EDGE 쪽 |
| R-CORE | Gi0/0 | 10.20.100.1/24 | 본사 서버 LAN (SRV 10.20.100.10) |
| R-CORE | Se0/1/0 | 10.255.0.5/30 | R-A 쪽 |
| R-CORE | Se0/1/1 | 10.255.0.9/30 | R-B 쪽 |
| R-A | Se0/1/0 | 10.255.0.6/30 | |
| R-A | Gi0/0 | 172.16.1.1/24 | A 영업소 LAN 1 (PC-A1 172.16.1.10) |
| R-A | Gi0/1 | 172.16.2.1/25 | A 영업소 LAN 2 (PC-A2 172.16.2.10) |
| R-B | Se0/1/0 | 10.255.0.10/30 | |
| R-B | Gi0/0 | 172.16.3.1/24 | B 영업소 LAN (PC-B 172.16.3.10) |
| INET | Gi0/0 | 203.0.113.1/30 | |
| INET | Lo0 | 198.51.100.1/32 | 인터넷 시험 주소 |

[과제]
1. R-EDGE, R-CORE, R-A, R-B에 RIP 버전 2를 켠다. network 명령은 각 라우터에 붙은 사내 클래스 단위 네트워크(10.0.0.0, 172.16.0.0)로 쓴다. 본사 서버 LAN도 10.0.0.0 안에 있다. R-EDGE의 INET 쪽 대역(203.0.113.0)은 RIP에 넣지 않는다.
2. 네 라우터 모두 자동 요약을 끈다. 자동 요약이 켜져 있으면 R-A와 R-B가 172.16.0.0/16 하나로 요약해 보내므로, R-CORE는 어느 영업소 LAN이 어디에 있는지 구분하지 못한다.
3. 라우터가 없는 LAN 인터페이스(R-CORE Gi0/0, R-A Gi0/0·Gi0/1, R-B Gi0/0)로는 RIP 업데이트를 보내지 않는다. 그 LAN의 네트워크는 계속 광고되어야 한다.
4. R-EDGE에 INET(203.0.113.1)으로 가는 정적 기본 경로를 넣고 RIP로 기본 경로를 광고한다.

[확인]
- R-CORE의 show ip route rip에 172.16.1.0/24, 172.16.2.0/25, 172.16.3.0/24가 각각 따로 보인다.
- R-A의 라우팅 테이블에 R* 0.0.0.0/0이 있다.
- show ip protocols에서 버전 2, 자동 요약 꺼짐, passive 인터페이스를 확인한다.
- PC-A1 ↔ PC-B, PC-A2 → SRV, PC-B → 198.51.100.1 ping 성공`,
  build(L) {
    L.dev('router', 'INET', 120, 90);
    L.dev('router', 'R-EDGE', 320, 90);
    L.dev('router', 'R-CORE', 540, 200);
    L.dev('server', 'SRV', 540, 30);
    L.dev('router', 'R-A', 330, 400);
    L.dev('router', 'R-B', 760, 400);
    L.dev('pc', 'PC-A1', 220, 580);
    L.dev('pc', 'PC-A2', 440, 580);
    L.dev('pc', 'PC-B', 760, 580);
    L.link('INET', 'Gi0/0', 'R-EDGE', 'Gi0/0');
    L.link('R-EDGE', 'Gi0/1', 'R-CORE', 'Gi0/1');
    L.link('R-CORE', 'Gi0/0', 'SRV', 'Fa0');
    L.link('R-CORE', 'Se0/1/0', 'R-A', 'Se0/1/0', { dce: 'a' });
    L.link('R-CORE', 'Se0/1/1', 'R-B', 'Se0/1/0', { dce: 'a' });
    L.link('R-A', 'Gi0/0', 'PC-A1', 'Fa0');
    L.link('R-A', 'Gi0/1', 'PC-A2', 'Fa0');
    L.link('R-B', 'Gi0/0', 'PC-B', 'Fa0');
    L.cfg('INET', `hostname INET
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 198.51.100.1 255.255.255.255
      ip route 10.255.0.0 255.255.0.0 203.0.113.2
      ip route 172.16.0.0 255.255.0.0 203.0.113.2
      ip route 10.20.100.0 255.255.255.0 203.0.113.2`);
    L.cfg('R-EDGE', `hostname R-EDGE
      interface GigabitEthernet0/0
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.1 255.255.255.252
      no shutdown`);
    L.cfg('R-CORE', `hostname R-CORE
      interface GigabitEthernet0/0
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface Serial0/1/0
      ip address 10.255.0.5 255.255.255.252
      clock rate 128000
      no shutdown
      interface Serial0/1/1
      ip address 10.255.0.9 255.255.255.252
      clock rate 128000
      no shutdown`);
    L.cfg('R-A', `hostname R-A
      interface Serial0/1/0
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface GigabitEthernet0/0
      ip address 172.16.1.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 172.16.2.1 255.255.255.128
      no shutdown`);
    L.cfg('R-B', `hostname R-B
      interface Serial0/1/0
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      interface GigabitEthernet0/0
      ip address 172.16.3.1 255.255.255.0
      no shutdown`);
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.host('PC-A1', { ip: '172.16.1.10/24', gw: '172.16.1.1' });
    L.host('PC-A2', { ip: '172.16.2.10/25', gw: '172.16.2.1' });
    L.host('PC-B', { ip: '172.16.3.10/24', gw: '172.16.3.1' });
  },
  checks: [
    { id: 'v2', title: 'R-A RIP 버전 2', points: 1, type: 'show', device: 'R-A', command: 'show ip protocols', match: 'send version 2, receive version 2' },
    { id: 'nosum-a', title: 'R-A 자동 요약 꺼짐', points: 1, type: 'show', device: 'R-A', command: 'show ip protocols', match: 'Automatic network summarization is not in effect' },
    { id: 'nosum-b', title: 'R-B 자동 요약 꺼짐', points: 1, type: 'show', device: 'R-B', command: 'show ip protocols', match: 'Automatic network summarization is not in effect' },
    { id: 'core-a1', title: 'R-CORE: 172.16.1.0/24 via R-A', points: 2, type: 'show', device: 'R-CORE', command: 'show ip route rip', match: '^R\\s+172\\.16\\.1\\.0/24 \\[120/1\\] via 10\\.255\\.0\\.6' },
    { id: 'core-a2', title: 'R-CORE: 172.16.2.0/25 via R-A', points: 1, type: 'show', device: 'R-CORE', command: 'show ip route rip', match: '^R\\s+172\\.16\\.2\\.0/25 \\[120/1\\] via 10\\.255\\.0\\.6' },
    { id: 'core-b', title: 'R-CORE: 172.16.3.0/24 via R-B', points: 2, type: 'show', device: 'R-CORE', command: 'show ip route rip', match: '^R\\s+172\\.16\\.3\\.0/24 \\[120/1\\] via 10\\.255\\.0\\.10' },
    { id: 'no-summary-route', title: 'R-CORE에 172.16.0.0/16 요약 경로 없음', points: 1, type: 'route', device: 'R-CORE', prefix: '172.16.0.0/16', expect: false },
    { id: 'passive-a', title: 'R-A LAN 인터페이스 두 개 passive', points: 1, type: 'show', device: 'R-A', command: 'show ip protocols', match: 'Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/0\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/1\\n|Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/1\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/0\\n' },
    { id: 'passive-core', title: 'R-CORE 서버 LAN passive', points: 1, type: 'show', device: 'R-CORE', command: 'show ip protocols', match: 'Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/0\\n' },
    { id: 'passive-b', title: 'R-B LAN passive', points: 1, type: 'show', device: 'R-B', command: 'show ip protocols', match: 'Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/0\\n' },
    { id: 'core-srv', title: 'R-A: 서버 LAN 10.20.100.0/24 (RIP, 홉 1)', points: 1, type: 'show', device: 'R-A', command: 'show ip route rip', match: '^R\\s+10\\.20\\.100\\.0/24 \\[120/1\\] via 10\\.255\\.0\\.5' },
    { id: 'no-public', title: 'INET 쪽 203.0.113.0/30은 광고하지 않음', points: 1, type: 'route', device: 'R-CORE', prefix: '203.0.113.0/30', expect: false },
    { id: 'edge-static', title: 'R-EDGE 정적 기본 경로', points: 1, type: 'route', device: 'R-EDGE', prefix: '0.0.0.0/0', code: 'S*' },
    { id: 'default-a', title: 'R-A 기본 경로 R*', points: 2, type: 'route', device: 'R-A', prefix: '0.0.0.0/0', code: 'R*' },
    { id: 'ping-a1-b', title: 'PC-A1 → PC-B', points: 2, type: 'ping', from: 'PC-A1', to: '172.16.3.10' },
    { id: 'ping-a2-srv', title: 'PC-A2 → SRV', points: 1, type: 'ping', from: 'PC-A2', to: '10.20.100.10' },
    { id: 'ping-inet', title: 'PC-B → 198.51.100.1', points: 2, type: 'ping', from: 'PC-B', to: '198.51.100.1' },
  ],
  solution: {
    config: {
      'R-EDGE': `ip route 0.0.0.0 0.0.0.0 203.0.113.1
        router rip
        version 2
        no auto-summary
        network 10.0.0.0
        default-information originate`,
      'R-CORE': `router rip
        version 2
        no auto-summary
        network 10.0.0.0
        passive-interface GigabitEthernet0/0`,
      'R-A': `router rip
        version 2
        no auto-summary
        network 10.0.0.0
        network 172.16.0.0
        passive-interface GigabitEthernet0/0
        passive-interface GigabitEthernet0/1`,
      'R-B': `router rip
        version 2
        no auto-summary
        network 10.0.0.0
        network 172.16.0.0
        passive-interface GigabitEthernet0/0`,
    },
  },
};
