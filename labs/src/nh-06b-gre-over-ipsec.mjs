// NH 6-2: GRE over IPsec (GRE 터널 위 OSPF, ipsec profile로 보호)
export default {
  id: 'nh-06b-gre-over-ipsec',
  title: 'NH 6-2 — GRE over IPsec: 터널 위 OSPF와 IPsec 프로파일',
  track: 'NH 보안',
  level: 3,
  minutes: 45,
  topics: ['GRE 터널', '터널 위 OSPF', '재귀 라우팅 방지', 'crypto ipsec profile', 'tunnel protection', 'transport 모드', 'show crypto ipsec sa'],
  task: `[상황] 누리마켓 본사(HQ)와 부산 물류센터(BRANCH)는 ISP를 거쳐서만 연결된다(본사는 ISP1, 부산은 ISP2 대역). ISP는 누리마켓의 사설 대역을 모르고, 라우팅 프로토콜도 주고받지 않는다. 두 라우터 사이에 GRE 터널을 만들고 그 위로 OSPF를 돌려 사설 대역을 서로 배우게 한 뒤, 터널 트래픽을 IPsec 프로파일로 보호한다. ISP 라우터와 PC는 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ | Gi0/0 | 10.20.10.1/24 | 본사 LAN |
| HQ | Gi0/1 | 203.0.113.2/30 | ISP 쪽(터널 출발지) |
| HQ | Tunnel0 | 10.255.0.1/30 | 만들어야 함 |
| BRANCH | Gi0/0 | 10.30.10.1/24 | 부산 LAN |
| BRANCH | Gi0/1 | 198.51.100.2/30 | ISP 쪽(터널 출발지) |
| BRANCH | Tunnel0 | 10.255.0.2/30 | 만들어야 함 |
| ISP | Gi0/0 | 203.0.113.1/30 | |
| ISP | Gi0/1 | 198.51.100.1/30 | |
| PC-HQ | | 10.20.10.10/24, GW .1 | |
| PC-BR | | 10.30.10.10/24, GW .1 | |

물리 인터페이스 주소와 ISP 쪽 기본 경로는 이미 설정되어 있다.

[과제]
1. HQ와 BRANCH에 Tunnel0을 만든다. 출발지는 각자의 Gi0/1, 목적지는 상대 라우터의 Gi0/1 주소, 터널 주소는 주소표를 따른다(GRE 모드).
2. 두 라우터에서 OSPF 프로세스 1, 영역 0으로 Tunnel0과 LAN(Gi0/0)을 광고한다. 물리 ISP 구간(203.0.113.0/30, 198.51.100.0/30)은 OSPF에 넣지 않는다(터널 목적지를 터널로 배우는 재귀 라우팅 방지).
3. 1단계(ISAKMP) 정책: AES 256, 해시 SHA(기본값), 사전 공유 키, DH 그룹 14. 정책 번호는 자유. 키는 Gre0verIpsec이고 상대 라우터의 Gi0/1 주소에 대해 지정한다.
4. transform-set: esp-aes 256과 esp-sha-hmac, transport 모드(GRE가 이미 바깥 헤더를 붙이므로). 이름은 자유.
5. IPsec 프로파일(이름 자유)에 4의 transform-set을 넣고 Tunnel0에 tunnel protection ipsec profile로 적용한다.

[확인]
- show ip ospf neighbor에서 Tunnel0 너머 이웃이 FULL 인지, show ip route ospf에 상대 LAN이 O로 보이는지 확인한다.
- PC-HQ에서 PC-BR(10.30.10.10)로 ping 한다.
- show crypto isakmp sa에서 QM_IDLE, show crypto ipsec sa에서 interface: Tunnel0, local ident가 GRE(프로토콜 47) 호스트 주소인지, in use settings가 Transport 인지 확인한다.`,
  build(L) {
    L.dev('pc', 'PC-HQ', 100, 400);
    L.dev('router', 'HQ', 220, 240);
    L.dev('router', 'ISP', 480, 120);
    L.dev('router', 'BRANCH', 740, 240);
    L.dev('pc', 'PC-BR', 860, 400);
    L.link('PC-HQ', 'Fa0', 'HQ', 'Gi0/0');
    L.link('HQ', 'Gi0/1', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'BRANCH', 'Gi0/1');
    L.link('BRANCH', 'Gi0/0', 'PC-BR', 'Fa0');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.252
      no shutdown`);
    L.cfg('HQ', `hostname HQ
      interface GigabitEthernet0/0
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1`);
    L.cfg('BRANCH', `hostname BRANCH
      interface GigabitEthernet0/0
      ip address 10.30.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.2 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 198.51.100.1`);
    L.host('PC-HQ', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-BR', { ip: '10.30.10.10/24', gw: '10.30.10.1' });
  },
  checks: [
    { id: 'ping', title: 'PC-HQ → PC-BR', points: 3, type: 'ping', from: 'PC-HQ', to: '10.30.10.10' },
    { id: 'ping-back', title: 'PC-BR → PC-HQ', points: 1, type: 'ping', from: 'PC-BR', to: '10.20.10.10' },
    { id: 'ospf-hq', title: 'HQ OSPF 이웃(Tunnel0)', points: 2, type: 'show', device: 'HQ', command: 'show ip ospf neighbor', match: '^\\d+\\.\\d+\\.\\d+\\.\\d+\\s+\\d+\\s+FULL/\\s*-\\s+\\S+\\s+10\\.255\\.0\\.2\\s+Tunnel0' },
    { id: 'route-hq', title: 'HQ에 10.30.10.0/24 (O)', points: 1, type: 'route', device: 'HQ', prefix: '10.30.10.0/24', code: 'O' },
    { id: 'route-br', title: 'BRANCH에 10.20.10.0/24 (O)', points: 1, type: 'route', device: 'BRANCH', prefix: '10.20.10.0/24', code: 'O' },
    { id: 'no-recursion', title: 'ISP 구간을 OSPF로 배우지 않음', points: 1, type: 'route', device: 'HQ', prefix: '198.51.100.0/30', code: 'O', expect: false },
    { id: 'ike', title: 'HQ ISAKMP SA QM_IDLE', points: 1, type: 'show', device: 'HQ', command: 'show crypto isakmp sa', match: '(198\\.51\\.100\\.2\\s+203\\.0\\.113\\.2|203\\.0\\.113\\.2\\s+198\\.51\\.100\\.2)\\s+QM_IDLE' },
    { id: 'gre-ident', title: 'Tunnel0 보호, GRE 호스트 간 프록시', points: 1, type: 'show', device: 'HQ', command: 'show crypto ipsec sa', match: '^interface: Tunnel0\\n(?:.*\\n)*?\\s+local  ident \\(addr/mask/prot/port\\): \\(203\\.0\\.113\\.2/255\\.255\\.255\\.255/47/0\\)' },
    { id: 'sa', title: 'HQ IPsec SA 암호화·복호화 패킷', points: 2, type: 'ipsecSa', device: 'HQ', peer: '198.51.100.2', minEncaps: 1, minDecaps: 1 },
    { id: 'p2', title: 'esp-aes 256 + esp-sha-hmac, transport', points: 1, type: 'show', device: 'HQ', command: 'show crypto ipsec sa', match: 'transform: (esp-aes 256 esp-sha-hmac|esp-sha-hmac esp-aes 256) ,\\n\\s+in use settings =\\{Transport, \\}' },
    { id: 'p1', title: 'HQ 1단계 정책(AES 256, SHA, PSK, 그룹 14)', points: 1, type: 'show', device: 'HQ', command: 'show crypto isakmp policy', match: 'priority \\d+\\n\\tencryption algorithm:\\tAES - Advanced Encryption Standard \\(256 bit keys\\)\\.\\n\\thash algorithm:\\t\\tSecure Hash Standard\\n\\tauthentication method:\\tPre-Shared Key\\n\\tDiffie-Hellman group:\\t#14 ' },
    { id: 'prot-hq', title: 'HQ Tunnel0 tunnel protection', points: 1, type: 'config', device: 'HQ', match: '^interface Tunnel0\\n(?: .*\\n)*? tunnel protection ipsec profile \\S+$' },
    { id: 'prot-br', title: 'BRANCH Tunnel0 tunnel protection', points: 1, type: 'config', device: 'BRANCH', match: '^interface Tunnel0\\n(?: .*\\n)*? tunnel protection ipsec profile \\S+$' },
  ],
  solution: {
    config: {
      HQ: `crypto isakmp policy 10
        encryption aes 256
        authentication pre-share
        group 14
        crypto isakmp key Gre0verIpsec address 198.51.100.2
        crypto ipsec transform-set GRE-TS esp-aes 256 esp-sha-hmac
        mode transport
        crypto ipsec profile GRE-PROF
        set transform-set GRE-TS
        interface Tunnel0
        ip address 10.255.0.1 255.255.255.252
        tunnel source GigabitEthernet0/1
        tunnel destination 198.51.100.2
        tunnel protection ipsec profile GRE-PROF
        router ospf 1
        network 10.255.0.0 0.0.0.3 area 0
        network 10.20.10.0 0.0.0.255 area 0`,
      BRANCH: `crypto isakmp policy 10
        encryption aes 256
        authentication pre-share
        group 14
        crypto isakmp key Gre0verIpsec address 203.0.113.2
        crypto ipsec transform-set GRE-TS esp-aes 256 esp-sha-hmac
        mode transport
        crypto ipsec profile GRE-PROF
        set transform-set GRE-TS
        interface Tunnel0
        ip address 10.255.0.2 255.255.255.252
        tunnel source GigabitEthernet0/1
        tunnel destination 203.0.113.2
        tunnel protection ipsec profile GRE-PROF
        router ospf 1
        network 10.255.0.0 0.0.0.3 area 0
        network 10.30.10.0 0.0.0.255 area 0`,
    },
  },
};
