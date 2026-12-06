// CCNP 14: IPsec 사이트 간 VPN (crypto map, NAT 예외, 바깥 ACL)
export default {
  id: 'ccnp-14-ipsec-site-to-site',
  title: 'CCNP 14 — IPsec 사이트 간 VPN(crypto map)과 NAT 예외',
  track: 'CCNP',
  level: 3,
  minutes: 50,
  topics: ['securityk9 라이선스', 'ISAKMP 정책·사전 공유 키', 'transform-set', 'crypto map', 'NAT 예외', '바깥 인터페이스 ACL', 'show crypto isakmp sa', 'show crypto ipsec sa'],
  task: `[상황] 본사(HQ)와 지사(BRANCH)는 각자 ISP 회선으로 인터넷에 연결되어 있고, 두 라우터 모두 사내 LAN을 바깥 인터페이스 주소로 PAT 하고 있다. 두 LAN 사이 통신을 ISP 구간에서 암호화하기 위해 IPsec 사이트 간 VPN을 구성한다. ISP는 사설 대역으로 가는 경로를 갖고 있지 않으므로 LAN 사이 패킷은 ESP로 감싸야만 전달된다. 인터넷 서버(WEB) 접속은 지금처럼 PAT로 계속 되어야 한다. ISP 라우터, PC, 서버는 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ | Gi0/0 | 192.168.10.1/24 | 본사 LAN, NAT inside |
| HQ | Gi0/1 | 203.0.113.2/30 | ISP 쪽, NAT outside |
| BRANCH | Gi0/0 | 192.168.20.1/24 | 지사 LAN, NAT inside |
| BRANCH | Gi0/1 | 198.51.100.2/30 | ISP 쪽, NAT outside, 들어오는 방향 ACL OUTSIDE-IN |
| ISP | Gi0/0 | 203.0.113.1/30 | |
| ISP | Gi0/1 | 198.51.100.1/30 | |
| ISP | Gi0/2 | 209.165.200.225/27 | 인터넷 서버 대역 |
| PC-HQ | | 192.168.10.10/24, GW .1 | |
| PC-BR | | 192.168.20.10/24, GW .1 | |
| WEB | | 209.165.200.230/27, GW .225 | 인터넷 서버 |

인터페이스 주소, 기본 경로, PAT(표준 ACL 1, Gi0/1 overload), BRANCH의 ACL OUTSIDE-IN은 이미 설정되어 있다.

[과제]
1. HQ와 BRANCH에서 securityk9 기술 패키지를 켠다(license boot module c2900 technology-package securityk9).
2. 1단계(ISAKMP) 정책: 암호화 AES 256, 해시 SHA-256, 인증 사전 공유 키, DH 그룹 14, 수명은 기본값. 정책 번호는 자유. 사전 공유 키는 XocVpn2026 이고, 상대 라우터의 바깥 주소에 대해 지정한다.
3. 2단계: transform-set 은 esp-aes 256 과 esp-sha256-hmac, 터널 모드. 이름은 자유.
4. 보호할 트래픽: 192.168.10.0/24 ↔ 192.168.20.0/24 (확장 ACL, 양쪽이 서로 대칭이 되게).
5. crypto map(이름·순번 자유)에 상대 피어, transform-set, 4의 ACL을 넣고 각 라우터의 Gi0/1 에 적용한다.
6. NAT 예외: 4의 트래픽은 주소 변환하지 않는다. 기존 표준 ACL 1 대신 확장 ACL을 써서 VPN 트래픽은 deny, 나머지 LAN 트래픽은 permit 하고, 그 ACL로 PAT 한다. 인터넷(WEB) 접속은 계속 되어야 한다.
7. BRANCH의 ACL OUTSIDE-IN 은 지우지 말고, HQ(203.0.113.2)에서 오는 ISAKMP(UDP 500)와 ESP를 허용하는 항목을 추가한다.

[확인]
- PC-HQ 에서 PC-BR(192.168.20.10)로 ping 한다. 첫 패킷은 협상 중 버려질 수 있다.
- show crypto isakmp sa 에서 QM_IDLE, show crypto ipsec sa 에서 #pkts encaps/decaps 증가를 확인한다.
- show ip nat translations 에 192.168.20.x 항목이 새로 생기지 않는지 확인한다(이전 시험으로 남은 항목은 clear ip nat translation * 로 지운다).
- PC-HQ, PC-BR 에서 WEB(209.165.200.230)로 ping 이 되는지 확인한다.`,
  build(L) {
    L.dev('pc', 'PC-HQ', 100, 420);
    L.dev('router', 'HQ', 220, 260);
    L.dev('router', 'ISP', 480, 120);
    L.dev('router', 'BRANCH', 740, 260);
    L.dev('pc', 'PC-BR', 860, 420);
    L.dev('server', 'WEB', 480, 340);
    L.link('PC-HQ', 'Fa0', 'HQ', 'Gi0/0');
    L.link('HQ', 'Gi0/1', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'BRANCH', 'Gi0/1');
    L.link('BRANCH', 'Gi0/0', 'PC-BR', 'Fa0');
    L.link('ISP', 'Gi0/2', 'WEB', 'Fa0');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 209.165.200.225 255.255.255.224
      no shutdown`);
    L.cfg('HQ', `hostname HQ
      interface GigabitEthernet0/0
      ip address 192.168.10.1 255.255.255.0
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      access-list 1 permit 192.168.10.0 0.0.0.255
      ip nat inside source list 1 interface GigabitEthernet0/1 overload`);
    L.cfg('BRANCH', `hostname BRANCH
      interface GigabitEthernet0/0
      ip address 192.168.20.1 255.255.255.0
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.2 255.255.255.252
      ip nat outside
      ip access-group OUTSIDE-IN in
      no shutdown
      ip route 0.0.0.0 0.0.0.0 198.51.100.1
      access-list 1 permit 192.168.20.0 0.0.0.255
      ip nat inside source list 1 interface GigabitEthernet0/1 overload
      ip access-list extended OUTSIDE-IN
      permit icmp any any echo-reply
      permit icmp any any unreachable
      permit icmp any any time-exceeded`);
    L.host('PC-HQ', { ip: '192.168.10.10/24', gw: '192.168.10.1' });
    L.host('PC-BR', { ip: '192.168.20.10/24', gw: '192.168.20.1' });
    L.host('WEB', { ip: '209.165.200.230/27', gw: '209.165.200.225' });
  },
  checks: [
    { id: 'vpn-hq-br', title: 'PC-HQ → PC-BR (VPN)', points: 3, type: 'ping', from: 'PC-HQ', to: '192.168.20.10' },
    { id: 'vpn-br-hq', title: 'PC-BR → PC-HQ (VPN)', points: 2, type: 'ping', from: 'PC-BR', to: '192.168.10.10' },
    { id: 'web-hq', title: 'PC-HQ → WEB (PAT 유지)', points: 1, type: 'ping', from: 'PC-HQ', to: '209.165.200.230' },
    { id: 'web-br', title: 'PC-BR → WEB (PAT 유지)', points: 1, type: 'ping', from: 'PC-BR', to: '209.165.200.230' },
    { id: 'sa-hq', title: 'HQ IPsec SA 암호화·복호화 패킷', points: 2, type: 'ipsecSa', device: 'HQ', peer: '198.51.100.2', minEncaps: 1, minDecaps: 1 },
    { id: 'sa-br', title: 'BRANCH IPsec SA 암호화·복호화 패킷', points: 1, type: 'ipsecSa', device: 'BRANCH', peer: '203.0.113.2', minEncaps: 1, minDecaps: 1 },
    { id: 'ike-hq', title: 'HQ ISAKMP SA QM_IDLE', points: 1, type: 'show', device: 'HQ', command: 'show crypto isakmp sa', match: '(198\\.51\\.100\\.2\\s+203\\.0\\.113\\.2|203\\.0\\.113\\.2\\s+198\\.51\\.100\\.2)\\s+QM_IDLE' },
    { id: 'p1-hq', title: 'HQ 1단계 정책(AES 256, SHA-256, PSK, 그룹 14)', points: 1, type: 'show', device: 'HQ', command: 'show crypto isakmp policy', match: 'priority \\d+\\n\\tencryption algorithm:\\tAES - Advanced Encryption Standard \\(256 bit keys\\)\\.\\n\\thash algorithm:\\t\\tSecure Hash Standard 2 \\(256 bit\\)\\n\\tauthentication method:\\tPre-Shared Key\\n\\tDiffie-Hellman group:\\t#14 ' },
    { id: 'p1-br', title: 'BRANCH 1단계 정책(AES 256, SHA-256, PSK, 그룹 14)', points: 1, type: 'show', device: 'BRANCH', command: 'show crypto isakmp policy', match: 'priority \\d+\\n\\tencryption algorithm:\\tAES - Advanced Encryption Standard \\(256 bit keys\\)\\.\\n\\thash algorithm:\\t\\tSecure Hash Standard 2 \\(256 bit\\)\\n\\tauthentication method:\\tPre-Shared Key\\n\\tDiffie-Hellman group:\\t#14 ' },
    { id: 'p2', title: '2단계 esp-aes 256 + esp-sha256-hmac, 터널 모드', points: 1, type: 'show', device: 'HQ', command: 'show crypto ipsec sa', match: 'transform: (esp-aes 256 esp-sha256-hmac|esp-sha256-hmac esp-aes 256) ,\\n\\s+in use settings =\\{Tunnel, \\}' },
    { id: 'map-hq', title: 'HQ Gi0/1 에 crypto map', points: 1, type: 'config', device: 'HQ', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? crypto map \\S+$' },
    { id: 'map-br', title: 'BRANCH Gi0/1 에 crypto map', points: 1, type: 'config', device: 'BRANCH', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? crypto map \\S+$' },
    { id: 'acl-kept', title: 'BRANCH OUTSIDE-IN 유지', points: 1, type: 'config', device: 'BRANCH', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip access-group OUTSIDE-IN in$' },
    { id: 'lic-hq', title: 'HQ securityk9', points: 1, type: 'show', device: 'HQ', command: 'show version', match: '^security\\s+securityk9' },
    { id: 'lic-br', title: 'BRANCH securityk9', points: 1, type: 'show', device: 'BRANCH', command: 'show version', match: '^security\\s+securityk9' },
  ],
  solution: {
    config: {
      HQ: `license boot module c2900 technology-package securityk9
        crypto isakmp policy 10
        encryption aes 256
        hash sha256
        authentication pre-share
        group 14
        crypto isakmp key XocVpn2026 address 198.51.100.2
        crypto ipsec transform-set HQ-TS esp-aes 256 esp-sha256-hmac
        mode tunnel
        access-list 110 permit ip 192.168.10.0 0.0.0.255 192.168.20.0 0.0.0.255
        crypto map HQ-MAP 10 ipsec-isakmp
        set peer 198.51.100.2
        set transform-set HQ-TS
        match address 110
        interface GigabitEthernet0/1
        crypto map HQ-MAP
        access-list 120 deny ip 192.168.10.0 0.0.0.255 192.168.20.0 0.0.0.255
        access-list 120 permit ip 192.168.10.0 0.0.0.255 any
        no ip nat inside source list 1 interface GigabitEthernet0/1 overload
        ip nat inside source list 120 interface GigabitEthernet0/1 overload`,
      BRANCH: `license boot module c2900 technology-package securityk9
        crypto isakmp policy 10
        encryption aes 256
        hash sha256
        authentication pre-share
        group 14
        crypto isakmp key XocVpn2026 address 203.0.113.2
        crypto ipsec transform-set BR-TS esp-aes 256 esp-sha256-hmac
        mode tunnel
        access-list 110 permit ip 192.168.20.0 0.0.0.255 192.168.10.0 0.0.0.255
        crypto map BR-MAP 10 ipsec-isakmp
        set peer 203.0.113.2
        set transform-set BR-TS
        match address 110
        interface GigabitEthernet0/1
        crypto map BR-MAP
        access-list 120 deny ip 192.168.20.0 0.0.0.255 192.168.10.0 0.0.0.255
        access-list 120 permit ip 192.168.20.0 0.0.0.255 any
        no ip nat inside source list 1 interface GigabitEthernet0/1 overload
        ip nat inside source list 120 interface GigabitEthernet0/1 overload
        ip access-list extended OUTSIDE-IN
        permit udp host 203.0.113.2 host 198.51.100.2 eq isakmp
        permit esp host 203.0.113.2 host 198.51.100.2`,
    },
  },
};
