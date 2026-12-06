// NC 3-1: EIGRP named mode, 인터페이스 요약, stub, variance, MD5 인증
export default {
  id: 'nc-03a-eigrp-named',
  title: 'NC 3-1 — EIGRP named mode: 요약·stub·variance·인증',
  track: 'NC 엔터프라이즈 라우팅',
  level: 2,
  minutes: 50,
  topics: ['EIGRP named mode', 'af-interface', 'summary-address', 'eigrp stub', 'variance', 'feasible successor', 'key chain', 'MD5 인증'],
  task: `[상황] 누리마켓이 인수한 회사의 망(10.50.0.0/16)은 EIGRP를 쓴다. 통합에 앞서 이 망의 EIGRP를 named mode로 새로 구성한다. 모든 인터페이스 주소는 이미 설정되어 있다.
R1–R3 회선은 속도가 느린 임대 회선이라 R1 Gi0/1에 delay 30이 이미 걸려 있다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| R1 | Gi0/0 (R2) | 10.255.0.1/30 |
| R1 | Gi0/1 (R3, delay 30) | 10.255.0.5/30 |
| R1 | Gi0/2 (본사 서버 LAN) | 10.50.100.1/24 |
| R2 | Gi0/0 (R1) / Gi0/1 (R4) | 10.255.0.2/30, 10.255.0.10/30 |
| R3 | Gi0/0 (R1) / Gi0/1 (R4) | 10.255.0.6/30, 10.255.0.14/30 |
| R4 | Gi0/0 (R2) / Gi0/1 (R3) | 10.255.0.9/30, 10.255.0.13/30 |
| R4 | Gi0/2 (R5) | 10.255.0.17/30 |
| R4 | Lo0 (물류 거점) | 10.50.10.1/24 |
| R5 | Gi0/0 (R4) | 10.255.0.18/30 |
| R5 | Gi0/1 (지점 LAN) | 10.50.21.1/24 |
| R5 | Lo1 / Lo2 | 10.50.22.1/24, 10.50.23.1/24 |
| SRV | 본사 서버 | 10.50.100.10/24, GW 10.50.100.1 |
| PC-B | 지점 PC | 10.50.21.10/24, GW 10.50.21.1 |

[과제]
1. 모든 라우터에 EIGRP named mode를 구성한다. 이름 AQ, 주소 계열 IPv4, AS 50. 링크 대역 10.255.0.0/16과 회사 대역 10.50.0.0/16을 network로 넣는다(와일드카드 마스크 사용 권장).
2. LAN 인터페이스(R1 Gi0/2, R5 Gi0/1)는 af-interface에서 passive로 둔다.
3. R5는 지점 라우터다. eigrp stub으로 설정한다(연결·요약 경로만 광고).
4. R5의 지점 대역 세 개를 R4 쪽 인터페이스(Gi0/0)에서 10.50.20.0/22로 요약해 광고한다.
5. R4–R5 회선에 MD5 인증을 건다. key chain 이름 BRANCH, key 1, key-string Nuri#50.
6. R1은 R4 쪽 대역(10.50.10.0/24 등)으로 가는 경로를 R2와 R3 두 경로에 부등비용으로 나눠 쓰도록 topology base에서 variance를 설정한다. 필요한 최소 값을 show ip eigrp topology로 계산해서 넣는다.

[확인]
- show ip eigrp neighbors, show ip eigrp topology
- R1의 show ip route eigrp에서 지점 대역이 10.50.20.0/22 하나만 보이는지, 10.50.10.0/24가 두 다음 홉을 가지는지
- PC-B에서 SRV로 ping`,
  build(L) {
    L.dev('router', 'R1', 450, 120);
    L.dev('router', 'R2', 270, 280);
    L.dev('router', 'R3', 630, 280);
    L.dev('router', 'R4', 450, 430);
    L.dev('router', 'R5', 450, 580);
    L.dev('server', 'SRV', 700, 90);
    L.dev('pc', 'PC-B', 700, 620);
    L.link('R1', 'Gi0/0', 'R2', 'Gi0/0');
    L.link('R1', 'Gi0/1', 'R3', 'Gi0/0');
    L.link('R1', 'Gi0/2', 'SRV', 'Fa0');
    L.link('R2', 'Gi0/1', 'R4', 'Gi0/0');
    L.link('R3', 'Gi0/1', 'R4', 'Gi0/1');
    L.link('R4', 'Gi0/2', 'R5', 'Gi0/0');
    L.link('R5', 'Gi0/1', 'PC-B', 'Fa0');
    L.cfg('R1', `hostname R1
      interface g0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      delay 30
      no shutdown
      interface g0/2
      ip address 10.50.100.1 255.255.255.0
      no shutdown`);
    L.cfg('R2', `hostname R2
      interface g0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.10 255.255.255.252
      no shutdown`);
    L.cfg('R3', `hostname R3
      interface g0/0
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.14 255.255.255.252
      no shutdown`);
    L.cfg('R4', `hostname R4
      interface g0/0
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.13 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.255.0.17 255.255.255.252
      no shutdown
      interface lo0
      ip address 10.50.10.1 255.255.255.0`);
    L.cfg('R5', `hostname R5
      interface g0/0
      ip address 10.255.0.18 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.50.21.1 255.255.255.0
      no shutdown
      interface lo1
      ip address 10.50.22.1 255.255.255.0
      interface lo2
      ip address 10.50.23.1 255.255.255.0`);
    L.host('SRV', { ip: '10.50.100.10/24', gw: '10.50.100.1' });
    L.host('PC-B', { ip: '10.50.21.10/24', gw: '10.50.21.1' });
  },
  checks: [
    { id: 'named', title: 'R1 EIGRP named mode(AQ, AS 50)', points: 1, type: 'config', device: 'R1', match: String.raw`^router eigrp AQ\n(?: .*\n)*? address-family ipv4 unicast autonomous-system 50$` },
    { id: 'nbr-r1', title: 'R1 EIGRP 이웃 2개', points: 2, type: 'eigrpNeighbors', device: 'R1', count: 2 },
    { id: 'nbr-r4', title: 'R4 EIGRP 이웃 3개(R5 인증 포함)', points: 3, type: 'eigrpNeighbors', device: 'R4', count: 3 },
    { id: 'auth-r4', title: 'R4 Gi0/2 MD5 인증(key chain BRANCH)', points: 2, type: 'config', device: 'R4', match: String.raw`af-interface GigabitEthernet0/2\n(?:   .*\n)*?   authentication mode md5\n(?:   .*\n)*?   authentication key-chain BRANCH` },
    { id: 'auth-r5', title: 'R5 Gi0/0 MD5 인증(key chain BRANCH)', points: 2, type: 'config', device: 'R5', match: String.raw`af-interface GigabitEthernet0/0\n(?:   .*\n)*?   authentication mode md5\n(?:   .*\n)*?   authentication key-chain BRANCH` },
    { id: 'summary-r1', title: 'R1에 요약 경로 D 10.50.20.0/22', points: 3, type: 'route', device: 'R1', prefix: '10.50.20.0/22', code: 'D' },
    { id: 'summary-only', title: 'R1에 지점 상세 경로 없음', points: 2, type: 'show', device: 'R1', command: 'show ip route eigrp', match: String.raw`(?<!10\.50\.2[0-3]\.0/24[\s\S]*)D\s+10\.50\.20\.0/22(?![\s\S]*10\.50\.2[0-3]\.0/24)` },
    { id: 'null0', title: 'R5 요약용 Null0 경로', points: 1, type: 'show', device: 'R5', command: 'show ip route 10.50.20.0', match: String.raw`Routing entry for 10\.50\.20\.0/22[\s\S]*via Null0` },
    { id: 'stub', title: 'R5 eigrp stub', points: 2, type: 'config', device: 'R5', match: String.raw`^  eigrp stub$` },
    { id: 'fs', title: 'R1 토폴로지 표에 두 경로(successor+FS)', points: 2, type: 'show', device: 'R1', command: 'show ip eigrp topology', match: String.raw`P 10\.50\.10\.0/24, 1 successors, FD is \d+\s+via 10\.255\.0\.2 \(\d+/\d+\), GigabitEthernet0/0\s+via 10\.255\.0\.6` },
    { id: 'variance', title: 'R1 10.50.10.0/24 부등비용 분산(다음 홉 2개)', points: 3, type: 'show', device: 'R1', command: 'show ip route eigrp', match: String.raw`D\s+10\.50\.10\.0/24 \[90/\d+\] via 10\.255\.0\.2[^\n]*\n\s+\[90/\d+\] via 10\.255\.0\.6` },
    { id: 'ping', title: 'PC-B → SRV ping', points: 2, type: 'ping', from: 'PC-B', to: '10.50.100.10' },
  ],
  solution: {
    config: {
      R1: `router eigrp AQ
        address-family ipv4 unicast autonomous-system 50
        network 10.255.0.0 0.0.255.255
        network 10.50.0.0 0.0.255.255
        af-interface g0/2
        passive-interface
        exit-af-interface
        topology base
        variance 2
        exit-af-topology
        exit-address-family`,
      R2: `router eigrp AQ
        address-family ipv4 unicast autonomous-system 50
        network 10.255.0.0 0.0.255.255
        network 10.50.0.0 0.0.255.255
        exit-address-family`,
      R3: `router eigrp AQ
        address-family ipv4 unicast autonomous-system 50
        network 10.255.0.0 0.0.255.255
        network 10.50.0.0 0.0.255.255
        exit-address-family`,
      R4: `key chain BRANCH
        key 1
        key-string Nuri#50
        exit
        exit
        router eigrp AQ
        address-family ipv4 unicast autonomous-system 50
        network 10.255.0.0 0.0.255.255
        network 10.50.0.0 0.0.255.255
        af-interface g0/2
        authentication mode md5
        authentication key-chain BRANCH
        exit-af-interface
        exit-address-family`,
      R5: `key chain BRANCH
        key 1
        key-string Nuri#50
        exit
        exit
        router eigrp AQ
        address-family ipv4 unicast autonomous-system 50
        network 10.255.0.16 0.0.0.3
        network 10.50.20.0 0.0.3.255
        eigrp stub
        af-interface g0/1
        passive-interface
        exit-af-interface
        af-interface g0/0
        summary-address 10.50.20.0 255.255.252.0
        authentication mode md5
        authentication key-chain BRANCH
        exit-af-interface
        exit-address-family`,
    },
  },
};
