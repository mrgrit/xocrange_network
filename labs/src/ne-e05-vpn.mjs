// NE E-05: VPN으로 지사 연결 (4시간 종합 과제)
// 인터넷 회선뿐인 지사 셋을 세 가지 IPsec 방식으로 본사에 잇는다:
// BR1 crypto map(NAT 제외·외부 ACL), BR2 GRE over IPsec 위 OSPF, BR3 VTI와 정적 경로. 지사 PAT, 저장.
import { ifLine, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['br1', '1. 지사 1 crypto map'],
  ['br2', '2. 지사 2 GRE over IPsec'],
  ['br3', '3. 지사 3 VTI'],
  ['inet', '4. 인터넷·PAT·라이선스'],
  ['save', '5. 마감'],
];

const brief = (ifn, ip) => `^${ifn}\\s+${ip.replace(/\./g, '\\.')}\\s+YES \\S+ up\\s+up`;
const p1 = 'priority 10\\n\\tencryption algorithm:\\tAES - Advanced Encryption Standard \\(256 bit keys\\)\\.\\n\\thash algorithm:\\t\\tSecure Hash Standard 2 \\(256 bit\\)\\n\\tauthentication method:\\tPre-Shared Key\\n\\tDiffie-Hellman group:\\t#14 ';
const ts = (mode) => `transform: (esp-aes 256 esp-sha256-hmac|esp-sha256-hmac esp-aes 256) ,\\n\\s+in use settings =\\{${mode}, \\}`;
const qm = (a, b) => `(${a.replace(/\./g, '\\.')}\\s+${b.replace(/\./g, '\\.')}|${b.replace(/\./g, '\\.')}\\s+${a.replace(/\./g, '\\.')})\\s+QM_IDLE`;

const checks = [
  // 1. 지사 1 crypto map
  { id: 'br1-ping', part: 'br1', title: 'BR1-PC → SRV (crypto map)', points: 5, type: 'ping', from: 'BR1-PC', to: '10.10.10.100' },
  { id: 'br1-back', part: 'br1', title: 'HQ-PC → BR1-PC', points: 3, type: 'ping', from: 'HQ-PC', to: '10.11.1.10' },
  { id: 'br1-sa-hq', part: 'br1', title: 'HQ-R ↔ BR1 IPsec SA 암호화·복호화', points: 3, type: 'ipsecSa', device: 'HQ-R', peer: '198.51.100.1', minEncaps: 1, minDecaps: 1 },
  { id: 'br1-sa-br', part: 'br1', title: 'BR1-R ↔ HQ IPsec SA 암호화·복호화', points: 2, type: 'ipsecSa', device: 'BR1-R', peer: '203.0.113.1', minEncaps: 1, minDecaps: 1 },
  { id: 'br1-ike', part: 'br1', title: 'BR1-R ISAKMP SA QM_IDLE', points: 2, type: 'show', device: 'BR1-R', command: 'show crypto isakmp sa', match: qm('203.0.113.1', '198.51.100.1') },
  { id: 'br1-p1', part: 'br1', title: 'BR1-R 1단계 정책 10 (AES 256, SHA-256, PSK, 그룹 14)', points: 2, type: 'show', device: 'BR1-R', command: 'show crypto isakmp policy', match: p1 },
  { id: 'hq-p1', part: 'br1', title: 'HQ-R 1단계 정책 10', points: 1, type: 'show', device: 'HQ-R', command: 'show crypto isakmp policy', match: p1 },
  { id: 'br1-p2', part: 'br1', title: 'BR1-R 2단계 esp-aes 256 + esp-sha256-hmac, 터널 모드', points: 2, type: 'show', device: 'BR1-R', command: 'show crypto ipsec sa', match: ts('Tunnel') },
  { id: 'br1-map-hq', part: 'br1', title: 'HQ-R Gi0/1에 crypto map', points: 1, type: 'config', device: 'HQ-R', match: ifLine('GigabitEthernet0/1', 'crypto map \\S+') },
  { id: 'br1-map-br', part: 'br1', title: 'BR1-R Gi0/1에 crypto map', points: 1, type: 'config', device: 'BR1-R', match: ifLine('GigabitEthernet0/1', 'crypto map \\S+') },
  { id: 'br1-nonat-hq', part: 'br1', title: 'HQ-R: 본사 → BR1 트래픽은 NAT 제외', points: 2, type: 'show', device: 'HQ-R', command: 'show ip nat translations', match: '\\s10\\.11\\.1\\.\\d+(:\\d+)?\\s', absent: true },
  { id: 'br1-nonat-br', part: 'br1', title: 'BR1-R: BR1 → 본사 트래픽은 NAT 제외', points: 2, type: 'show', device: 'BR1-R', command: 'show ip nat translations', match: '\\s10\\.10\\.10\\.\\d+(:\\d+)?\\s', absent: true },
  { id: 'br1-acl', part: 'br1', title: 'BR1-R OUTSIDE-IN 유지', points: 1, type: 'config', device: 'BR1-R', match: ifLine('GigabitEthernet0/1', 'ip access-group OUTSIDE-IN in') },
  // 2. 지사 2 GRE over IPsec
  { id: 'br2-ping', part: 'br2', title: 'BR2-PC → SRV (GRE over IPsec)', points: 5, type: 'ping', from: 'BR2-PC', to: '10.10.10.100' },
  { id: 'br2-back', part: 'br2', title: 'HQ-PC → BR2-PC', points: 2, type: 'ping', from: 'HQ-PC', to: '10.12.1.10' },
  { id: 'br2-nbr', part: 'br2', title: 'HQ-R Tunnel2 OSPF 이웃 FULL', points: 3, type: 'show', device: 'HQ-R', command: 'show ip ospf neighbor', match: '^\\S+\\s+\\d+\\s+FULL/\\s*-\\s+\\S+\\s+172\\.31\\.2\\.2\\s+Tunnel2' },
  { id: 'br2-rt-hq', part: 'br2', title: 'HQ-R: BR2 LAN 경로 O, 다음 홉 터널', points: 2, type: 'show', device: 'HQ-R', command: 'show ip route 10.12.1.0', match: 'Known via "ospf 1"[\\s\\S]*\\* 172\\.31\\.2\\.2, via Tunnel2' },
  { id: 'br2-rt-br', part: 'br2', title: 'BR2-R: 본사 LAN 경로 O', points: 2, type: 'route', device: 'BR2-R', prefix: '10.10.10.0/24', code: 'O' },
  { id: 'br2-sa', part: 'br2', title: 'HQ-R ↔ BR2 IPsec SA 암호화·복호화', points: 3, type: 'ipsecSa', device: 'HQ-R', peer: '198.51.100.5', minEncaps: 1, minDecaps: 1 },
  { id: 'br2-ike', part: 'br2', title: 'BR2-R ISAKMP SA QM_IDLE', points: 1, type: 'show', device: 'BR2-R', command: 'show crypto isakmp sa', match: qm('203.0.113.1', '198.51.100.5') },
  { id: 'br2-p1', part: 'br2', title: 'BR2-R 1단계 정책 10', points: 1, type: 'show', device: 'BR2-R', command: 'show crypto isakmp policy', match: p1 },
  { id: 'br2-mode', part: 'br2', title: 'BR2-R 2단계 전송 모드', points: 2, type: 'show', device: 'BR2-R', command: 'show crypto ipsec sa', match: ts('Transport') },
  { id: 'br2-prot-hq', part: 'br2', title: 'HQ-R Tunnel2 tunnel protection', points: 1, type: 'config', device: 'HQ-R', match: ifLine('Tunnel2', 'tunnel protection ipsec profile \\S+') },
  { id: 'br2-prot-br', part: 'br2', title: 'BR2-R Tunnel0 tunnel protection', points: 1, type: 'config', device: 'BR2-R', match: ifLine('Tunnel0', 'tunnel protection ipsec profile \\S+') },
  { id: 'br2-no-rec', part: 'br2', title: '인터넷 쪽 대역을 OSPF로 배우지 않음', points: 1, type: 'route', device: 'BR2-R', prefix: '203.0.113.0/30', code: 'O', expect: false },
  { id: 'br2-passive', part: 'br2', title: 'BR2-R Gi0/0 passive', points: 1, type: 'show', device: 'BR2-R', command: 'show ip protocols', match: 'Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/0$' },
  // 3. 지사 3 VTI
  { id: 'br3-ping', part: 'br3', title: 'BR3-PC → SRV (VTI)', points: 5, type: 'ping', from: 'BR3-PC', to: '10.10.10.100' },
  { id: 'br3-back', part: 'br3', title: 'HQ-PC → BR3-PC', points: 2, type: 'ping', from: 'HQ-PC', to: '10.13.1.10' },
  { id: 'br3-http', part: 'br3', title: 'BR3-PC → SRV HTTP', points: 2, type: 'tcp', from: 'BR3-PC', to: '10.10.10.100', port: 80 },
  { id: 'br3-tun', part: 'br3', title: 'BR3-R Tunnel0 172.31.3.2 up/up', points: 2, type: 'show', device: 'BR3-R', command: 'show ip interface brief', match: brief('Tunnel0', '172.31.3.2') },
  { id: 'br3-mode-hq', part: 'br3', title: 'HQ-R Tunnel3 IPsec 터널 모드(VTI)', points: 1, type: 'config', device: 'HQ-R', match: ifLine('Tunnel3', 'tunnel mode ipsec ipv4') },
  { id: 'br3-mode-br', part: 'br3', title: 'BR3-R Tunnel0 IPsec 터널 모드(VTI)', points: 1, type: 'config', device: 'BR3-R', match: ifLine('Tunnel0', 'tunnel mode ipsec ipv4') },
  { id: 'br3-rt-hq', part: 'br3', title: 'HQ-R: BR3 LAN 정적 경로', points: 2, type: 'route', device: 'HQ-R', prefix: '10.13.1.0/24', code: 'S' },
  { id: 'br3-rt-br', part: 'br3', title: 'BR3-R: 본사 LAN 정적 경로', points: 2, type: 'route', device: 'BR3-R', prefix: '10.10.10.0/24', code: 'S' },
  { id: 'br3-sa', part: 'br3', title: 'HQ-R ↔ BR3 IPsec SA 암호화·복호화', points: 3, type: 'ipsecSa', device: 'HQ-R', peer: '198.51.100.9', minEncaps: 1, minDecaps: 1 },
  { id: 'br3-ike', part: 'br3', title: 'BR3-R ISAKMP SA QM_IDLE', points: 1, type: 'show', device: 'BR3-R', command: 'show crypto isakmp sa', match: qm('203.0.113.1', '198.51.100.9') },
  { id: 'br3-p1', part: 'br3', title: 'BR3-R 1단계 정책 10', points: 1, type: 'show', device: 'BR3-R', command: 'show crypto isakmp policy', match: p1 },
  { id: 'br3-ident', part: 'br3', title: 'BR3-R SA 프록시 any/any, 터널 모드', points: 2, type: 'show', device: 'BR3-R', command: 'show crypto ipsec sa', match: 'local  ident \\(addr/mask/prot/port\\): \\(0\\.0\\.0\\.0/0\\.0\\.0\\.0/0/0\\)[\\s\\S]*in use settings =\\{Tunnel, \\}' },
  // 4. 인터넷·PAT·라이선스
  { id: 'inet-hq', part: 'inet', title: 'HQ-PC → INET (본사 PAT 유지)', points: 3, type: 'ping', from: 'HQ-PC', to: '192.0.2.100' },
  { id: 'inet-br1', part: 'inet', title: 'BR1-PC → INET', points: 3, type: 'ping', from: 'BR1-PC', to: '192.0.2.100' },
  { id: 'inet-br2', part: 'inet', title: 'BR2-PC → INET', points: 3, type: 'ping', from: 'BR2-PC', to: '192.0.2.100' },
  { id: 'inet-br3', part: 'inet', title: 'BR3-PC → INET', points: 3, type: 'ping', from: 'BR3-PC', to: '192.0.2.100' },
  { id: 'pat-br1', part: 'inet', title: 'BR1-R PAT 항목', points: 1, type: 'show', device: 'BR1-R', command: 'show ip nat translations', match: '198\\.51\\.100\\.1:\\d+\\s+10\\.11\\.1\\.10:' },
  { id: 'pat-br2', part: 'inet', title: 'BR2-R PAT 항목', points: 1, type: 'show', device: 'BR2-R', command: 'show ip nat translations', match: '198\\.51\\.100\\.5:\\d+\\s+10\\.12\\.1\\.10:' },
  { id: 'pat-br3', part: 'inet', title: 'BR3-R PAT 항목', points: 1, type: 'show', device: 'BR3-R', command: 'show ip nat translations', match: '198\\.51\\.100\\.9:\\d+\\s+10\\.13\\.1\\.10:' },
  { id: 'isp-clean', part: 'inet', title: 'ISP에 사설 대역 경로 없음', points: 1, type: 'show', device: 'ISP', command: 'show ip route', match: '\\s(10|172\\.31)\\.\\d+\\.\\d+\\.\\d+/', absent: true },
  { id: 'lic-hq', part: 'inet', title: 'HQ-R securityk9', points: 1, type: 'show', device: 'HQ-R', command: 'show version', match: '^security\\s+securityk9' },
  { id: 'lic-br1', part: 'inet', title: 'BR1-R securityk9', points: 1, type: 'show', device: 'BR1-R', command: 'show version', match: '^security\\s+securityk9' },
  { id: 'lic-br2', part: 'inet', title: 'BR2-R securityk9', points: 1, type: 'show', device: 'BR2-R', command: 'show version', match: '^security\\s+securityk9' },
  { id: 'lic-br3', part: 'inet', title: 'BR3-R securityk9', points: 1, type: 'show', device: 'BR3-R', command: 'show version', match: '^security\\s+securityk9' },
  // 5. 마감
  { id: 'save-hq', part: 'save', title: 'HQ-R 설정 저장', points: 1, type: 'saved', device: 'HQ-R' },
  { id: 'save-br1', part: 'save', title: 'BR1-R 설정 저장', points: 1, type: 'saved', device: 'BR1-R' },
  { id: 'save-br2', part: 'save', title: 'BR2-R 설정 저장', points: 1, type: 'saved', device: 'BR2-R' },
  { id: 'save-br3', part: 'save', title: 'BR3-R 설정 저장', points: 1, type: 'saved', device: 'BR3-R' },
];

const lic = 'license boot module c2900 technology-package securityk9';
const isakmp = (peer, key) => `crypto isakmp policy 10
        encryption aes 256
        hash sha256
        authentication pre-share
        group 14
        crypto isakmp key ${key} address ${peer}`;

export default {
  id: 'ne-e05-vpn',
  title: 'NE E-05 — VPN으로 지사 연결',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['IPsec', 'ISAKMP 정책', 'transform-set', 'crypto map', 'crypto ACL', 'NAT 제외', '외부 ACL', 'GRE over IPsec', 'tunnel protection', 'OSPF', 'VTI', '정적 경로', 'PAT', 'securityk9'],
  task: `[과제 안내] 제한 시간 4시간. 인터넷 회선만 있는 지사 세 곳을 본사와 암호화 터널로 잇는다. 지사마다 방식이 다르다: 지사 1은 crypto map, 지사 2는 GRE over IPsec 위 OSPF, 지사 3은 VTI와 정적 경로. ISP 라우터와 INET 서버는 통신사 장비이므로 수정하지 않는다(ISP는 사설 대역 경로를 갖고 있지 않다). 모든 라우터의 인터페이스 주소와 인터넷 쪽 기본 경로, HQ-R의 PAT, BR1-R의 외부 ACL OUTSIDE-IN은 이미 들어가 있다. 배점은 맨 아래 표와 같다.

[주소]
| 장비 | 인터페이스 | 주소 | 연결·용도 |
|---|---|---|---|
| HQ-R | Gi0/0 | 10.10.10.1/24 | 본사 LAN (SRV 10.10.10.100, HQ-PC 10.10.10.10) |
| HQ-R | Gi0/1 | 203.0.113.1/30 | ISP Gi0/0 (203.0.113.2) |
| HQ-R | Tunnel2 | 172.31.2.1/30 | 지사 2로 가는 GRE 터널 |
| HQ-R | Tunnel3 | 172.31.3.1/30 | 지사 3으로 가는 VTI |
| BR1-R | Gi0/0 / Gi0/1 | 10.11.1.1/24 / 198.51.100.1/30 | 지사 1 LAN (BR1-PC .10) / ISP Gi0/1 |
| BR2-R | Gi0/0 / Se0/1/0 | 10.12.1.1/24 / 198.51.100.5/30 | 지사 2 LAN (BR2-PC .10) / ISP Se0/1/0 |
| BR2-R | Tunnel0 | 172.31.2.2/30 | 본사로 가는 GRE 터널 |
| BR3-R | Gi0/0 / Se0/1/0 | 10.13.1.1/24 / 198.51.100.9/30 | 지사 3 LAN (BR3-PC .10) / ISP Se0/1/1 |
| BR3-R | Tunnel0 | 172.31.3.2/30 | 본사로 가는 VTI |
| INET | NIC | 192.0.2.100 | 인터넷 서버 |

[요구사항]
1. 공통
   - 네 라우터 모두 보안 기술 패키지(securityk9) 라이선스를 켠다.
   - 네 라우터 모두 ISAKMP 정책 10을 같은 값으로 만든다: 암호화 AES 256, 해시 SHA-256, 사전 공유 키 인증, DH 그룹 14.
   - 사전 공유 키는 상대 주소마다 따로 둔다: 지사 1 Br1Key2026, 지사 2 Br2Key2026, 지사 3 Br3Key2026.
2. 지사 1 (crypto map)
   - transform-set TS-BR1: ESP AES 256 + ESP SHA-256 HMAC, 터널 모드.
   - 보호 대상은 본사 LAN ↔ 지사 1 LAN이다. 양쪽 crypto ACL은 서로 거울이 되게 쓴다.
   - crypto map VPN-MAP 순번 10을 만들어 HQ-R Gi0/1과 BR1-R Gi0/1에 건다.
   - 두 LAN 사이 트래픽은 주소 변환을 하지 않는다. HQ-R의 기존 PAT는 다른 목적지에 대해 그대로 동작해야 한다. NAT 규칙을 바꾼 뒤에는 이전에 만들어진 동적 변환 항목을 지운다.
   - BR1-R의 OUTSIDE-IN은 지우거나 떼지 않는다. 터널에 필요한 트래픽만 더 허용한다.
3. 지사 2 (GRE over IPsec)
   - HQ-R Tunnel2 ↔ BR2-R Tunnel0 GRE 터널. 출발지는 각자의 인터넷 쪽 인터페이스, 목적지는 상대의 인터넷 쪽 주소다.
   - transform-set TS-GRE(ESP AES 256 + ESP SHA-256 HMAC, 전송 모드)와 IPsec 프로파일 PROF-GRE로 터널을 보호한다.
   - OSPF 프로세스 1, 영역 0: 터널과 본사 LAN, 지사 2 LAN을 광고한다. 인터넷 쪽 대역은 OSPF에 넣지 않는다. LAN 인터페이스는 hello를 보내지 않는다.
4. 지사 3 (VTI)
   - HQ-R Tunnel3 ↔ BR3-R Tunnel0을 IPsec 터널 모드 인터페이스(VTI)로 만든다. 출발지·목적지는 지사 2와 같은 원칙이다.
   - transform-set TS-VTI(ESP AES 256 + ESP SHA-256 HMAC, 터널 모드)와 IPsec 프로파일 PROF-VTI를 쓴다.
   - 경로는 정적 경로로 넣는다: HQ-R → 지사 3 LAN, BR3-R → 본사 LAN, 모두 터널 인터페이스로.
5. 인터넷: 세 지사 라우터는 자기 LAN을 인터넷 쪽 인터페이스 주소로 PAT 변환한다(NAT 내부 Gi0/0, 외부는 인터넷 쪽 인터페이스). 본사 LAN으로 가는 트래픽이 변환되면 안 된다.
6. 마감: 네 라우터의 설정을 저장한다.

[확인]
- show crypto isakmp sa, show crypto ipsec sa (암호화·복호화 패킷 수), show crypto map
- crypto map 방식은 첫 패킷이 SA를 만드는 동안 버려지므로 ping을 두 번 해 본다.
- show ip ospf neighbor (HQ-R Tunnel2), show ip route
- show ip nat translations (지사 ↔ 본사 항목이 없어야 한다)
- 각 PC에서 ping 10.10.10.100, ping 192.0.2.100

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('router', 'ISP', 480, 80);
    L.dev('server', 'INET', 720, 40);
    L.dev('router', 'HQ-R', 160, 240);
    L.dev('switch', 'HQ-SW', 160, 380);
    L.dev('server', 'SRV', 80, 520);
    L.dev('pc', 'HQ-PC', 240, 520);
    L.dev('router', 'BR1-R', 420, 300);
    L.dev('router', 'BR2-R', 620, 300);
    L.dev('router', 'BR3-R', 820, 300);
    L.dev('pc', 'BR1-PC', 420, 460);
    L.dev('pc', 'BR2-PC', 620, 460);
    L.dev('pc', 'BR3-PC', 820, 460);
    L.link('HQ-R', 'Gi0/1', 'ISP', 'Gi0/0');
    L.link('BR1-R', 'Gi0/1', 'ISP', 'Gi0/1');
    L.link('INET', 'Fa0', 'ISP', 'Gi0/2');
    L.link('ISP', 'Se0/1/0', 'BR2-R', 'Se0/1/0', { dce: 'a' });
    L.link('ISP', 'Se0/1/1', 'BR3-R', 'Se0/1/0', { dce: 'a' });
    L.link('HQ-R', 'Gi0/0', 'HQ-SW', 'Gi0/1');
    L.link('SRV', 'Fa0', 'HQ-SW', 'Fa0/1');
    L.link('HQ-PC', 'Fa0', 'HQ-SW', 'Fa0/2');
    L.link('BR1-R', 'Gi0/0', 'BR1-PC', 'Fa0');
    L.link('BR2-R', 'Gi0/0', 'BR2-PC', 'Fa0');
    L.link('BR3-R', 'Gi0/0', 'BR3-PC', 'Fa0');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 192.0.2.1 255.255.255.0
      no shutdown
      interface Serial0/1/0
      ip address 198.51.100.6 255.255.255.252
      clock rate 2000000
      no shutdown
      interface Serial0/1/1
      ip address 198.51.100.10 255.255.255.252
      clock rate 2000000
      no shutdown`);
    L.cfg('HQ-SW', 'hostname HQ-SW');
    L.cfg('HQ-R', `hostname HQ-R
      interface GigabitEthernet0/0
      ip address 10.10.10.1 255.255.255.0
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.1 255.255.255.252
      ip nat outside
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.2
      access-list 1 permit 10.10.10.0 0.0.0.255
      ip nat inside source list 1 interface GigabitEthernet0/1 overload`);
    L.cfg('BR1-R', `hostname BR1-R
      interface GigabitEthernet0/0
      ip address 10.11.1.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.252
      ip access-group OUTSIDE-IN in
      no shutdown
      ip route 0.0.0.0 0.0.0.0 198.51.100.2
      ip access-list extended OUTSIDE-IN
      permit icmp any any echo-reply
      permit icmp any any unreachable
      permit icmp any any time-exceeded`);
    L.cfg('BR2-R', `hostname BR2-R
      interface GigabitEthernet0/0
      ip address 10.12.1.1 255.255.255.0
      no shutdown
      interface Serial0/1/0
      ip address 198.51.100.5 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 198.51.100.6`);
    L.cfg('BR3-R', `hostname BR3-R
      interface GigabitEthernet0/0
      ip address 10.13.1.1 255.255.255.0
      no shutdown
      interface Serial0/1/0
      ip address 198.51.100.9 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 198.51.100.10`);
    L.host('INET', { ip: '192.0.2.100/24', gw: '192.0.2.1' });
    L.server('INET', { http: true });
    L.host('SRV', { ip: '10.10.10.100/24', gw: '10.10.10.1' });
    L.server('SRV', { http: true });
    L.host('HQ-PC', { ip: '10.10.10.10/24', gw: '10.10.10.1' });
    L.host('BR1-PC', { ip: '10.11.1.10/24', gw: '10.11.1.1' });
    L.host('BR2-PC', { ip: '10.12.1.10/24', gw: '10.12.1.1' });
    L.host('BR3-PC', { ip: '10.13.1.10/24', gw: '10.13.1.1' });
  },
  checks,
  solution: {
    config: {
      'HQ-R': `${lic}
        ${isakmp('198.51.100.1', 'Br1Key2026')}
        crypto isakmp key Br2Key2026 address 198.51.100.5
        crypto isakmp key Br3Key2026 address 198.51.100.9
        crypto ipsec transform-set TS-BR1 esp-aes 256 esp-sha256-hmac
        mode tunnel
        crypto ipsec transform-set TS-GRE esp-aes 256 esp-sha256-hmac
        mode transport
        crypto ipsec transform-set TS-VTI esp-aes 256 esp-sha256-hmac
        mode tunnel
        ip access-list extended VPN-BR1
        permit ip 10.10.10.0 0.0.0.255 10.11.1.0 0.0.0.255
        crypto map VPN-MAP 10 ipsec-isakmp
        set peer 198.51.100.1
        set transform-set TS-BR1
        match address VPN-BR1
        interface GigabitEthernet0/1
        crypto map VPN-MAP
        ip access-list extended NAT-HQ
        deny ip 10.10.10.0 0.0.0.255 10.11.1.0 0.0.0.255
        permit ip 10.10.10.0 0.0.0.255 any
        no ip nat inside source list 1 interface GigabitEthernet0/1 overload
        ip nat inside source list NAT-HQ interface GigabitEthernet0/1 overload
        crypto ipsec profile PROF-GRE
        set transform-set TS-GRE
        crypto ipsec profile PROF-VTI
        set transform-set TS-VTI
        interface Tunnel2
        ip address 172.31.2.1 255.255.255.252
        tunnel source GigabitEthernet0/1
        tunnel destination 198.51.100.5
        tunnel protection ipsec profile PROF-GRE
        interface Tunnel3
        ip address 172.31.3.1 255.255.255.252
        tunnel source GigabitEthernet0/1
        tunnel destination 198.51.100.9
        tunnel mode ipsec ipv4
        tunnel protection ipsec profile PROF-VTI
        ip route 10.13.1.0 255.255.255.0 Tunnel3
        router ospf 1
        network 10.10.10.0 0.0.0.255 area 0
        network 172.31.2.0 0.0.0.3 area 0
        passive-interface GigabitEthernet0/0
        do write memory`,
      'BR1-R': `${lic}
        ${isakmp('203.0.113.1', 'Br1Key2026')}
        crypto ipsec transform-set TS-BR1 esp-aes 256 esp-sha256-hmac
        mode tunnel
        ip access-list extended VPN-BR1
        permit ip 10.11.1.0 0.0.0.255 10.10.10.0 0.0.0.255
        crypto map VPN-MAP 10 ipsec-isakmp
        set peer 203.0.113.1
        set transform-set TS-BR1
        match address VPN-BR1
        interface GigabitEthernet0/1
        crypto map VPN-MAP
        ip nat outside
        interface GigabitEthernet0/0
        ip nat inside
        ip access-list extended NAT-BR1
        deny ip 10.11.1.0 0.0.0.255 10.10.10.0 0.0.0.255
        permit ip 10.11.1.0 0.0.0.255 any
        ip nat inside source list NAT-BR1 interface GigabitEthernet0/1 overload
        ip access-list extended OUTSIDE-IN
        permit udp host 203.0.113.1 host 198.51.100.1 eq isakmp
        permit esp host 203.0.113.1 host 198.51.100.1
        do write memory`,
      'BR2-R': `${lic}
        ${isakmp('203.0.113.1', 'Br2Key2026')}
        crypto ipsec transform-set TS-GRE esp-aes 256 esp-sha256-hmac
        mode transport
        crypto ipsec profile PROF-GRE
        set transform-set TS-GRE
        interface Tunnel0
        ip address 172.31.2.2 255.255.255.252
        tunnel source Serial0/1/0
        tunnel destination 203.0.113.1
        tunnel protection ipsec profile PROF-GRE
        router ospf 1
        network 10.12.1.0 0.0.0.255 area 0
        network 172.31.2.0 0.0.0.3 area 0
        passive-interface GigabitEthernet0/0
        interface GigabitEthernet0/0
        ip nat inside
        interface Serial0/1/0
        ip nat outside
        access-list 1 permit 10.12.1.0 0.0.0.255
        ip nat inside source list 1 interface Serial0/1/0 overload
        do write memory`,
      'BR3-R': `${lic}
        ${isakmp('203.0.113.1', 'Br3Key2026')}
        crypto ipsec transform-set TS-VTI esp-aes 256 esp-sha256-hmac
        mode tunnel
        crypto ipsec profile PROF-VTI
        set transform-set TS-VTI
        interface Tunnel0
        ip address 172.31.3.2 255.255.255.252
        tunnel source Serial0/1/0
        tunnel destination 203.0.113.1
        tunnel mode ipsec ipv4
        tunnel protection ipsec profile PROF-VTI
        ip route 10.10.10.0 255.255.255.0 Tunnel0
        interface GigabitEthernet0/0
        ip nat inside
        interface Serial0/1/0
        ip nat outside
        access-list 1 permit 10.13.1.0 0.0.0.255
        ip nat inside source list 1 interface Serial0/1/0 overload
        do write memory`,
    },
    steps: [{ device: 'HQ-R', exec: ['clear ip nat translation *'] }],
  },
};
