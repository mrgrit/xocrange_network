// NH 6-3: 본사·부산 GRE 터널을 VTI(tunnel mode ipsec ipv4 + IPsec 프로파일)로 바꿔 암호화, 터널 위 OSPF 유지
const SIDES = {
  'HQ-R1': { lan: '10.20.10', wan: '203.0.113.2', isp: '203.0.113.1', peer: '198.51.100.2', tun: '10.255.0.1', lo: '10.0.20.1' },
  'BS-R1': { lan: '10.30.10', wan: '198.51.100.2', isp: '198.51.100.1', peer: '203.0.113.2', tun: '10.255.0.2', lo: '10.0.30.1' },
};
const P1 = 'priority \\d+\\n\\tencryption algorithm:\\tAES - Advanced Encryption Standard \\(256 bit keys\\)\\.\\n\\thash algorithm:\\t\\tSecure Hash Standard 2 \\(256 bit\\)\\n\\tauthentication method:\\tPre-Shared Key\\n\\tDiffie-Hellman group:\\t#14 ';

export default {
  id: 'nh-06c-vti',
  title: 'NH 6-3 — 본사·부산 VTI',
  track: 'NH 보안',
  level: 3,
  minutes: 40,
  topics: ['VTI', 'tunnel mode ipsec ipv4', 'crypto ipsec profile', 'tunnel protection', 'ISAKMP 정책', 'transform-set 터널 모드', '터널 위 OSPF', 'show crypto ipsec sa'],
  task: `[상황] 보안 감사 보고서의 지적 15번. 본사 HQ-R1과 부산 물류센터 BS-R1 사이의 GRE 터널 Tunnel0(NB 8장에서 만든 것)은 OSPF와 업무 트래픽을 평문으로 ISP 구간에 내보낸다. 터널을 IPsec 가상 터널 인터페이스(VTI)로 바꿔 암호화한다. 터널 주소와 터널 위 OSPF(프로세스 1, 영역 0)는 그대로 둔다. ISP 라우터와 PC는 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Gi0/0 | 10.20.10.1/24 | 본사 영업 LAN |
| HQ-R1 | Gi0/1 | 203.0.113.2/30 | ISP 쪽(터널 출발지) |
| HQ-R1 | Tunnel0 | 10.255.0.1/30 | 지금 GRE |
| HQ-R1 | Loopback0 | 10.0.20.1/32 | |
| BS-R1 | Gi0/0 | 10.30.10.1/24 | 부산 영업 LAN |
| BS-R1 | Gi0/1 | 198.51.100.2/30 | ISP 쪽(터널 출발지) |
| BS-R1 | Tunnel0 | 10.255.0.2/30 | 지금 GRE |
| BS-R1 | Loopback0 | 10.0.30.1/32 | |
| PC-HQ / PC-BS | | 10.20.10.10, 10.30.10.10 | |

[과제]
1. 바꾸기 전에 show running-config interface Tunnel0, show ip ospf neighbor로 지금 상태를 기록한다.
2. 1단계(ISAKMP) 정책: AES 256, SHA-256, 사전 공유 키, DH 그룹 14(정책 번호 자유). 사전 공유 키 Nuri#Vti26을 상대 라우터의 Gi0/1 주소에 대해 지정한다.
3. transform-set: esp-aes 256과 esp-sha256-hmac, 터널 모드(이름 자유).
4. IPsec 프로파일(이름 자유)에 3의 transform-set을 넣는다.
5. Tunnel0의 터널 모드를 IPsec(IPv4) VTI로 바꾸고 4의 프로파일로 보호한다.
   먼저 HQ-R1만 바꾸고 OSPF 이웃이 끊기는 것을 확인한 다음 BS-R1을 바꾼다.

[확인]
- show ip ospf neighbor (Tunnel0 너머 FULL), show ip route ospf
- PC-HQ → PC-BS(10.30.10.10) ping
- show crypto isakmp sa (QM_IDLE), show crypto ipsec sa (interface: Tunnel0, 프록시 0.0.0.0, Tunnel 모드, #pkts encaps/decaps)`,
  build(L) {
    L.dev('pc', 'PC-HQ', 100, 400);
    L.dev('router', 'HQ-R1', 220, 240);
    L.dev('router', 'ISP', 480, 120);
    L.dev('router', 'BS-R1', 740, 240);
    L.dev('pc', 'PC-BS', 860, 400);
    L.link('PC-HQ', 'Fa0', 'HQ-R1', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/1', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'BS-R1', 'Gi0/1');
    L.link('BS-R1', 'Gi0/0', 'PC-BS', 'Fa0');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.252
      no shutdown`);
    for (const [d, s] of Object.entries(SIDES)) {
      L.cfg(d, `hostname ${d}
        interface GigabitEthernet0/0
        ip address ${s.lan}.1 255.255.255.0
        no shutdown
        interface GigabitEthernet0/1
        ip address ${s.wan} 255.255.255.252
        no shutdown
        interface Loopback0
        ip address ${s.lo} 255.255.255.255
        interface Tunnel0
        ip address ${s.tun} 255.255.255.252
        tunnel source GigabitEthernet0/1
        tunnel destination ${s.peer}
        exit
        ip route 0.0.0.0 0.0.0.0 ${s.isp}
        router ospf 1
        router-id ${s.lo}
        network 10.255.0.0 0.0.0.3 area 0
        network ${s.lan}.0 0.0.0.255 area 0
        network ${s.lo} 0.0.0.0 area 0
        passive-interface GigabitEthernet0/0`);
    }
    L.host('PC-HQ', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-BS', { ip: '10.30.10.10/24', gw: '10.30.10.1' });
  },
  checks: [
    { id: 'ospf', title: 'HQ-R1 OSPF 이웃 FULL(Tunnel0)', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip ospf neighbor', match: '^10\\.0\\.30\\.1\\s+\\d+\\s+FULL/\\s*-\\s+\\S+\\s+10\\.255\\.0\\.2\\s+Tunnel0' },
    { id: 'route', title: 'HQ-R1에 10.30.10.0/24 (O)', points: 1, type: 'route', device: 'HQ-R1', prefix: '10.30.10.0/24', code: 'O' },
    { id: 'ping', title: 'PC-HQ → PC-BS', points: 2, type: 'ping', from: 'PC-HQ', to: '10.30.10.10' },
    { id: 'ping-back', title: 'PC-BS → PC-HQ', points: 1, type: 'ping', from: 'PC-BS', to: '10.20.10.10' },
    { id: 'sa-hq', title: 'HQ-R1 IPsec SA 암호화·복호화 패킷', points: 2, type: 'ipsecSa', device: 'HQ-R1', peer: '198.51.100.2', minEncaps: 1, minDecaps: 1 },
    { id: 'sa-bs', title: 'BS-R1 IPsec SA 암호화·복호화 패킷', points: 1, type: 'ipsecSa', device: 'BS-R1', peer: '203.0.113.2', minEncaps: 1, minDecaps: 1 },
    { id: 'vti-hq', title: 'HQ-R1 Tunnel0 tunnel mode ipsec ipv4', points: 1, type: 'config', device: 'HQ-R1', match: '^interface Tunnel0\\n(?: .*\\n)*? tunnel mode ipsec ipv4$' },
    { id: 'vti-bs', title: 'BS-R1 Tunnel0 tunnel mode ipsec ipv4', points: 1, type: 'config', device: 'BS-R1', match: '^interface Tunnel0\\n(?: .*\\n)*? tunnel mode ipsec ipv4$' },
    { id: 'prot-hq', title: 'HQ-R1 tunnel protection ipsec profile', points: 1, type: 'config', device: 'HQ-R1', match: '^interface Tunnel0\\n(?: .*\\n)*? tunnel protection ipsec profile \\S+$' },
    { id: 'prot-bs', title: 'BS-R1 tunnel protection ipsec profile', points: 1, type: 'config', device: 'BS-R1', match: '^interface Tunnel0\\n(?: .*\\n)*? tunnel protection ipsec profile \\S+$' },
    { id: 'ident', title: 'show crypto ipsec sa: Tunnel0, 프록시 0.0.0.0, Tunnel 모드', points: 1, type: 'show', device: 'HQ-R1', command: 'show crypto ipsec sa', match: '^interface: Tunnel0\\n(?:.*\\n)*?\\s+local  ident \\(addr/mask/prot/port\\): \\(0\\.0\\.0\\.0/0\\.0\\.0\\.0/0/0\\)(?:.*\\n)*?.*in use settings =\\{Tunnel, \\}' },
    { id: 'p2', title: '2단계 esp-aes 256 + esp-sha256-hmac', points: 1, type: 'show', device: 'HQ-R1', command: 'show crypto ipsec sa', match: 'transform: (esp-aes 256 esp-sha256-hmac|esp-sha256-hmac esp-aes 256) ,' },
    { id: 'p1-hq', title: 'HQ-R1 1단계 정책(AES 256, SHA-256, PSK, 그룹 14)', points: 1, type: 'show', device: 'HQ-R1', command: 'show crypto isakmp policy', match: P1 },
    { id: 'p1-bs', title: 'BS-R1 1단계 정책(AES 256, SHA-256, PSK, 그룹 14)', points: 1, type: 'show', device: 'BS-R1', command: 'show crypto isakmp policy', match: P1 },
  ],
  solution: {
    config: Object.fromEntries(Object.entries(SIDES).map(([d, s]) => [d, `crypto isakmp policy 10
      encryption aes 256
      hash sha256
      authentication pre-share
      group 14
      exit
      crypto isakmp key Nuri#Vti26 address ${s.peer}
      crypto ipsec transform-set VTI-TS esp-aes 256 esp-sha256-hmac
      mode tunnel
      exit
      crypto ipsec profile VTI-PROF
      set transform-set VTI-TS
      exit
      interface Tunnel0
      tunnel mode ipsec ipv4
      tunnel protection ipsec profile VTI-PROF`])),
  },
};
