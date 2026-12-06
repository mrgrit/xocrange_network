// NG 3-1: 라우팅 장애 처리(증상만 주어짐)
export default {
  id: 'ng-03a-routing-troubleshoot',
  title: 'NG 3-1 — 라우팅 네트워크 장애 처리',
  track: 'NG 장애 처리',
  level: 3,
  minutes: 50,
  topics: ['장애 처리', 'show ip interface brief', 'show ip route', 'OSPF 이웃', '서브넷 마스크', '정적 경로', 'ACL 적용 위치', 'access-class'],
  task: `[상황] 누리마켓에서 지난밤 작업자가 본사·지사 라우터 설정을 바꾼 뒤 여러 곳에서 장애 신고가 들어왔다. 아래 설계와 증상을 보고 원인을 찾아 고친다. 설계 자체(주소 계획, OSPF 영역 0, 경로 구조)는 바꾸지 않는다. PC와 SRV-D의 설정은 올바르다.

[설계]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| ALPHA | Gi0/0 | 10.20.10.1/24 | 본사 LAN (PC-A 10.20.10.10) |
| ALPHA | Gi0/1 | 10.255.0.1/30 | BRAVO 쪽 |
| ALPHA | Gi0/2 | 10.255.0.9/30 | DELTA(데이터센터 경계) 쪽 |
| BRAVO | Gi0/0 | 10.255.0.2/30 | ALPHA 쪽 |
| BRAVO | Gi0/1 | 10.255.0.5/30 | CHARLIE 쪽 |
| BRAVO | Gi0/2 | 10.30.10.1/24 | 부산 LAN (PC-B 10.30.10.10) |
| CHARLIE | Gi0/0 | 10.255.0.6/30 | BRAVO 쪽 |
| CHARLIE | Gi0/1 | 10.60.10.1/24 | 대전 LAN (PC-C 10.60.10.150) |
| DELTA | Gi0/0 | 10.255.0.10/30 | ALPHA 쪽 |
| DELTA | Gi0/1 | 10.40.100.1/24 | 데이터센터 서버 대역 (SRV-D 10.40.100.10) |

- ALPHA·BRAVO·CHARLIE는 OSPF 프로세스 1, 모든 내부 링크와 LAN이 영역 0.
- ALPHA는 DELTA로 정적 기본 경로를 두고 OSPF로 기본 경로를 광고한다.
- DELTA는 OSPF를 쓰지 않으며, 사내 대역 10.0.0.0/8 전체로 돌아가는 정적 경로가 있어야 한다.
- BRAVO의 원격 접속(텔넷)은 본사 LAN(10.20.10.0/24)에서만 허용하는 것이 정책이다. 이를 위한 ACL 5는 이미 만들어져 있다.

[증상]
1. 어느 PC에서도 SRV-D(10.40.100.10)에 닿지 않는다. CHARLIE는 기본 경로가 없다.
2. 본사·부산 라우터의 라우팅 테이블에 대전 LAN(10.60.10.0/24)이 없다. CHARLIE에서 show ip ospf neighbor를 하면 아무것도 없다.
3. PC-C는 자기 게이트웨이(10.60.10.1)에도 ping이 되지 않는다. PC-C의 주소 설정은 설계와 같다.
4. PC-B는 어디로도 ping이 되지 않는다. 그런데 보안 점검에서는 BRAVO 텔넷이 모든 대역에 열려 있다고 지적되었다.
5. 위 문제가 풀린 뒤에도, 서버 대역은 본사 LAN 하고만 통신된다는 신고가 있었다.

[완료 조건]
- 모든 PC가 서로, 그리고 SRV-D와 통신된다.
- 대전 LAN이 OSPF로 다른 라우터에 정확한 /24로 알려진다.
- BRAVO 텔넷은 본사 LAN 에서만 열린다.`,
  build(L) {
    L.dev('router', 'DELTA', 160, 120);
    L.dev('server', 'SRV-D', 160, 300);
    L.dev('router', 'ALPHA', 420, 120);
    L.dev('router', 'BRAVO', 680, 120);
    L.dev('router', 'CHARLIE', 680, 380);
    L.dev('pc', 'PC-A', 420, 320);
    L.dev('pc', 'PC-B', 880, 120);
    L.dev('pc', 'PC-C', 680, 580);
    L.link('DELTA', 'Gi0/0', 'ALPHA', 'Gi0/2');
    L.link('DELTA', 'Gi0/1', 'SRV-D', 'Fa0');
    L.link('ALPHA', 'Gi0/1', 'BRAVO', 'Gi0/0');
    L.link('ALPHA', 'Gi0/0', 'PC-A', 'Fa0');
    L.link('BRAVO', 'Gi0/1', 'CHARLIE', 'Gi0/0');
    L.link('BRAVO', 'Gi0/2', 'PC-B', 'Fa0');
    L.link('CHARLIE', 'Gi0/1', 'PC-C', 'Fa0');
    L.cfg('DELTA', `hostname DELTA
      interface GigabitEthernet0/0
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.40.100.1 255.255.255.0
      no shutdown
      ip route 10.20.10.0 255.255.255.0 10.255.0.9`);
    L.cfg('ALPHA', `hostname ALPHA
      interface GigabitEthernet0/0
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.255.0.9 255.255.255.252
      shutdown
      ip route 0.0.0.0 0.0.0.0 10.255.0.10
      router ospf 1
      router-id 10.0.20.1
      network 10.20.10.0 0.0.0.255 area 0
      network 10.255.0.0 0.0.0.3 area 0
      passive-interface GigabitEthernet0/0
      default-information originate`);
    L.cfg('BRAVO', `hostname BRAVO
      access-list 5 permit 10.20.10.0 0.0.0.255
      interface GigabitEthernet0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.30.10.1 255.255.255.0
      ip access-group 5 in
      no shutdown
      router ospf 1
      router-id 10.0.30.1
      network 10.255.0.0 0.0.0.3 area 0
      network 10.255.0.4 0.0.0.3 area 0
      network 10.30.10.0 0.0.0.255 area 0
      passive-interface GigabitEthernet0/2
      line vty 0 4
      password Tr0uble
      login
      transport input telnet`);
    L.cfg('CHARLIE', `hostname CHARLIE
      interface GigabitEthernet0/0
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.60.10.1 255.255.255.128
      no shutdown
      router ospf 1
      router-id 10.0.60.1
      network 10.255.0.4 0.0.0.3 area 1
      network 10.60.10.0 0.0.0.255 area 0
      passive-interface GigabitEthernet0/1`);
    L.host('SRV-D', { ip: '10.40.100.10/24', gw: '10.40.100.1' });
    L.host('PC-A', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-B', { ip: '10.30.10.10/24', gw: '10.30.10.1' });
    L.host('PC-C', { ip: '10.60.10.150/24', gw: '10.60.10.1' });
  },
  checks: [
    { id: 'alpha-up', title: 'ALPHA Gi0/2(DELTA 쪽) up/up', points: 1, type: 'iface', device: 'ALPHA', port: 'GigabitEthernet0/2', status: 'up' },
    { id: 'charlie-nbr', title: 'CHARLIE OSPF 이웃 성립', points: 2, type: 'ospfNeighbors', device: 'CHARLIE', count: 1 },
    { id: 'lan3-route', title: 'ALPHA에 대전 LAN 10.60.10.0/24 (OSPF)', points: 2, type: 'route', device: 'ALPHA', prefix: '10.60.10.0/24', code: 'O' },
    { id: 'charlie-default', title: 'CHARLIE 기본 경로 O*E2', points: 1, type: 'route', device: 'CHARLIE', prefix: '0.0.0.0/0', code: 'O*E2' },
    { id: 'pc-c-a', title: 'PC-C → PC-A', points: 2, type: 'ping', from: 'PC-C', to: '10.20.10.10' },
    { id: 'pc-b-a', title: 'PC-B → PC-A', points: 2, type: 'ping', from: 'PC-B', to: '10.20.10.10' },
    { id: 'pc-b-c', title: 'PC-B → PC-C', points: 1, type: 'ping', from: 'PC-B', to: '10.60.10.150' },
    { id: 'pc-a-srv', title: 'PC-A → SRV-D', points: 1, type: 'ping', from: 'PC-A', to: '10.40.100.10' },
    { id: 'pc-b-srv', title: 'PC-B → SRV-D', points: 2, type: 'ping', from: 'PC-B', to: '10.40.100.10' },
    { id: 'pc-c-srv', title: 'PC-C → SRV-D', points: 2, type: 'ping', from: 'PC-C', to: '10.40.100.10' },
    { id: 'vty-acl', title: 'BRAVO vty에 access-class 5', points: 1, type: 'config', device: 'BRAVO', match: '^line vty 0 4\\n(?: .*\\n)*? access-class 5 in' },
    { id: 'vty-hq', title: 'PC-A → BRAVO 텔넷 허용', points: 1, type: 'show', device: 'PC-A', command: 'telnet 10.255.0.2', match: 'Open\\s+User Access Verification' },
    { id: 'vty-b', title: 'PC-B → BRAVO 텔넷 거부', points: 1, type: 'remote', from: 'PC-B', to: '10.30.10.1', proto: 'telnet', expect: false },
  ],
  solution: {
    config: {
      ALPHA: `interface GigabitEthernet0/2
        no shutdown`,
      BRAVO: `interface GigabitEthernet0/2
        no ip access-group 5 in
        line vty 0 4
        access-class 5 in`,
      CHARLIE: `interface GigabitEthernet0/1
        ip address 10.60.10.1 255.255.255.0
        router ospf 1
        no network 10.255.0.4 0.0.0.3 area 1
        network 10.255.0.4 0.0.0.3 area 0`,
      DELTA: `ip route 10.0.0.0 255.0.0.0 10.255.0.9`,
    },
  },
};
