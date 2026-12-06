// NB 10-2: 실기 평가 3 — OSPFv2 단일 영역, 표준·확장 ACL, NAT/PAT, 기본 경로 전파
import { ifLine, lineBlock, secretRe, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['addr', '1. 인터페이스 주소'],
  ['ospf', '2. OSPFv2'],
  ['default', '3. 기본 경로 전파'],
  ['nat', '4. NAT/PAT'],
  ['acl', '5. ACL'],
];

const brief = (ifn, ip) => `^${ifn}\\s+${ip.replace(/\./g, '\\.')}\\s+YES manual up\\s+up`;
const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
const passive = (ifn) => `Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+${ifn}$`;

const checks = [
  // 1. 주소
  { id: 'r1-addr', part: 'addr', title: 'R1 인터페이스 주소', points: 3, type: 'show', device: 'R1', command: 'show ip interface brief', match: all(brief('GigabitEthernet0/0', '10.20.10.1'), brief('GigabitEthernet0/2', '10.255.0.9'), brief('Serial0/1/0', '10.255.0.1')) },
  { id: 'r2-addr', part: 'addr', title: 'R2 인터페이스 주소', points: 3, type: 'show', device: 'R2', command: 'show ip interface brief', match: all(brief('GigabitEthernet0/0', '10.20.100.1'), brief('GigabitEthernet0/1', '203.0.113.2'), brief('Serial0/1/0', '10.255.0.2'), brief('Serial0/1/1', '10.255.0.5')) },
  { id: 'r3-addr', part: 'addr', title: 'R3 인터페이스 주소', points: 3, type: 'show', device: 'R3', command: 'show ip interface brief', match: all(brief('GigabitEthernet0/0', '10.20.30.1'), brief('GigabitEthernet0/2', '10.255.0.10'), brief('Serial0/1/1', '10.255.0.6')) },
  { id: 'clock', part: 'addr', title: 'DCE 쪽 clock rate 128000', points: 1, type: 'config', device: 'R1', match: ifLine('Serial0/1/0', 'clock rate 128000') },
  { id: 'p-r1-r2', part: 'addr', title: 'R1 → R2 (직렬)', points: 1, type: 'ping', from: 'R1', to: '10.255.0.2' },
  { id: 'p-r2-r3', part: 'addr', title: 'R2 → R3 (직렬)', points: 1, type: 'ping', from: 'R2', to: '10.255.0.6' },
  // 2. OSPF
  { id: 'nbr-r2', part: 'ospf', title: 'R2 OSPF 이웃 2개', points: 3, type: 'ospfNeighbors', device: 'R2', count: 2 },
  { id: 'nbr-r1', part: 'ospf', title: 'R1 OSPF 이웃 2개', points: 3, type: 'ospfNeighbors', device: 'R1', count: 2 },
  { id: 'rid-r3', part: 'ospf', title: 'R3 router-id 10.0.20.3', points: 2, type: 'show', device: 'R3', command: 'show ip protocols', match: 'Router ID 10\\.0\\.20\\.3' },
  { id: 'rt-r1-lan30', part: 'ospf', title: 'R1 → LAN-R3 OSPF 경로', points: 2, type: 'route', device: 'R1', prefix: '10.20.30.0/24', code: 'O' },
  { id: 'rt-r3-dmz', part: 'ospf', title: 'R3 → DMZ OSPF 경로', points: 2, type: 'route', device: 'R3', prefix: '10.20.100.0/24', code: 'O' },
  { id: 'p2p', part: 'ospf', title: 'R1 Gi0/2 점대점 네트워크 유형', points: 3, type: 'show', device: 'R1', command: 'show ip ospf interface GigabitEthernet0/2', match: 'Network Type POINT_TO_POINT' },
  // R1's serial link costs 1000/1544 kbps = 647 with reference 1000 (64 with the default 100). Gigabit links cost 1
  // with either reference, so the earlier check (R1 → LAN-R3 metric 2) passed without auto-cost
  { id: 'refbw-r1', part: 'ospf', title: '참조 대역폭 1000 (R1 직렬 비용 647)', points: 3, type: 'show', device: 'R1', command: 'show ip ospf interface Serial0/1/0', match: 'Cost: 647\\b' },
  { id: 'refbw-r2', part: 'ospf', title: 'R2 참조 대역폭 1000', points: 1, type: 'config', device: 'R2', match: '^ auto-cost reference-bandwidth 1000$' },
  { id: 'refbw-r3', part: 'ospf', title: 'R3 참조 대역폭 1000', points: 1, type: 'config', device: 'R3', match: '^ auto-cost reference-bandwidth 1000$' },
  { id: 'pas-r1', part: 'ospf', title: 'R1 Gi0/0 passive', points: 2, type: 'show', device: 'R1', command: 'show ip protocols', match: passive('GigabitEthernet0/0') },
  { id: 'pas-r2', part: 'ospf', title: 'R2 Gi0/0 passive', points: 2, type: 'show', device: 'R2', command: 'show ip protocols', match: passive('GigabitEthernet0/0') },
  { id: 'pas-r3', part: 'ospf', title: 'R3 Gi0/0 passive', points: 2, type: 'show', device: 'R3', command: 'show ip protocols', match: passive('GigabitEthernet0/0') },
  // 3. 기본 경로
  { id: 'def-r2', part: 'default', title: 'R2 정적 기본 경로', points: 2, type: 'route', device: 'R2', prefix: '0.0.0.0/0', code: 'S' },
  { id: 'def-r1', part: 'default', title: 'R1 기본 경로 O*E2', points: 4, type: 'route', device: 'R1', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'def-r3', part: 'default', title: 'R3 기본 경로 O*E2', points: 4, type: 'route', device: 'R3', prefix: '0.0.0.0/0', code: 'O*E2' },
  // 4. NAT
  { id: 'inet-11', part: 'nat', title: 'PC-11 → INET', points: 4, type: 'ping', from: 'PC-11', to: '198.51.100.10' },
  { id: 'inet-31', part: 'nat', title: 'PC-31 → INET', points: 3, type: 'ping', from: 'PC-31', to: '198.51.100.10' },
  { id: 'pat', part: 'nat', title: 'R2 PAT 변환(풀 주소)', points: 3, type: 'show', device: 'R2', command: 'show ip nat translations', match: '203\\.0\\.113\\.[34]:\\d+\\s+10\\.20\\.(10|30)\\.' },
  { id: 'pool', part: 'nat', title: 'NAT 풀 NAT-POOL', points: 3, type: 'config', device: 'R2', match: '^ip nat pool NAT-POOL 203\\.0\\.113\\.3 203\\.0\\.113\\.4 (netmask 255\\.255\\.255\\.248|prefix-length 29)$' },
  { id: 'static', part: 'nat', title: 'WEB 정적 NAT 항목', points: 2, type: 'show', device: 'R2', command: 'show ip nat translations', match: '203\\.0\\.113\\.5\\s+10\\.20\\.100\\.10\\s' },
  { id: 'inet-web', part: 'nat', title: 'INET → 203.0.113.5 ping', points: 4, type: 'ping', from: 'INET', to: '203.0.113.5' },
  { id: 'inet-http', part: 'nat', title: 'INET → 203.0.113.5 HTTP', points: 3, type: 'tcp', from: 'INET', to: '203.0.113.5', port: 80 },
  // 5. ACL
  { id: 'vty-ok', part: 'acl', title: 'PC-11 → R2 텔넷 허용', points: 4, type: 'remote', from: 'PC-11', to: '10.255.0.2', proto: 'telnet' },
  { id: 'vty-deny', part: 'acl', title: 'PC-12 → R2 텔넷 거부', points: 3, type: 'remote', from: 'PC-12', to: '10.255.0.2', proto: 'telnet', expect: false },
  { id: 'vty-acl', part: 'acl', title: 'VTY-ADMIN을 vty에 적용', points: 2, type: 'config', device: 'R2', match: lineBlock('vty 0 4', 'access-class VTY-ADMIN in') },
  { id: 'vty-user', part: 'acl', title: 'R2 사용자 netops(secret)', points: 1, type: 'config', device: 'R2', match: `^username netops secret ${secretRe('Ops2026')}$` },
  { id: 'std-deny', part: 'acl', title: 'PC-12 → WEB 차단', points: 3, type: 'ping', from: 'PC-12', to: '10.20.100.10', expect: false },
  { id: 'std-ok', part: 'acl', title: 'PC-11 → WEB 허용', points: 3, type: 'ping', from: 'PC-11', to: '10.20.100.10' },
  { id: 'std-inet', part: 'acl', title: 'PC-12 → INET 허용', points: 2, type: 'ping', from: 'PC-12', to: '198.51.100.10' },
  { id: 'std-where', part: 'acl', title: 'ACL 10을 R2 Gi0/0 out에 적용', points: 2, type: 'config', device: 'R2', match: ifLine('GigabitEthernet0/0', 'ip access-group 10 out') },
  { id: 'ext-http', part: 'acl', title: 'PC-31 → WEB HTTP 허용', points: 3, type: 'tcp', from: 'PC-31', to: '10.20.100.10', port: 80 },
  { id: 'ext-icmp', part: 'acl', title: 'PC-31 → WEB ping 차단', points: 3, type: 'ping', from: 'PC-31', to: '10.20.100.10', expect: false },
  { id: 'ext-other', part: 'acl', title: 'PC-31 → PC-11 허용', points: 2, type: 'ping', from: 'PC-31', to: '10.20.10.11' },
  { id: 'ext-where', part: 'acl', title: 'LAN30-IN을 R3 Gi0/0 in에 적용', points: 2, type: 'config', device: 'R3', match: ifLine('GigabitEthernet0/0', 'ip access-group LAN30-IN in') },
];

export default {
  id: 'nb-10b-routing-security-assessment',
  title: 'NB 10-2 — 실기 평가 3 — OSPFv2, ACL, NAT/PAT, 기본 경로 전파',
  track: 'NB 라우팅·서비스',
  level: 3,
  minutes: 90,
  topics: ['OSPFv2 단일 영역', 'router-id', 'passive-interface', 'auto-cost reference-bandwidth', 'OSPF 점대점', 'default-information originate', '정적 NAT', 'NAT 풀 PAT', '표준 ACL', '확장 ACL', 'access-class'],
  task: `[평가 안내] 제한 시간 90분. 누리마켓 본사의 경계·분배 라우터 세 대를 구성한다. 호스트 이름, PC·서버 주소, 스위치, ISP 라우터는 설정되어 있다. ISP·INET은 통신사 장비이므로 수정하지 않는다(ISP는 누리마켓 사설 대역 경로를 갖고 있지 않다). 배점은 맨 아래 표와 같다.

[주소]
| 장비 | 인터페이스 | 주소 | 연결 |
|---|---|---|---|
| R1 | Gi0/0 | 10.20.10.1/24 | LAN-R1 (S1) |
| R1 | Se0/1/0 (DCE) | 10.255.0.1/30 | R2 Se0/1/0 |
| R1 | Gi0/2 | 10.255.0.9/30 | R3 Gi0/2 |
| R2 | Gi0/0 | 10.20.100.1/24 | DMZ (WEB) |
| R2 | Se0/1/0 | 10.255.0.2/30 | R1 |
| R2 | Se0/1/1 (DCE) | 10.255.0.5/30 | R3 Se0/1/1 |
| R2 | Gi0/1 | 203.0.113.2/29 | ISP Gi0/1 (203.0.113.1) |
| R3 | Gi0/0 | 10.20.30.1/24 | LAN-R3 (S3) |
| R3 | Se0/1/1 | 10.255.0.6/30 | R2 |
| R3 | Gi0/2 | 10.255.0.10/30 | R1 |
| PC-11 / PC-12 | NIC | 10.20.10.11 / .12 | S1 |
| PC-31 | NIC | 10.20.30.31 | S3 |
| WEB | NIC | 10.20.100.10 | DMZ, 웹 서버 |
| INET | NIC | 198.51.100.10 | 인터넷 서버 |

[요구사항]
1. 인터페이스: R1, R2, R3에 위 표의 주소를 넣고 켠다. DCE 쪽 직렬 인터페이스(R1 Se0/1/0, R2 Se0/1/1)에 clock rate 128000을 넣는다.
2. OSPFv2 (R1, R2, R3)
   - 프로세스 10, 영역 0. router-id는 R1 10.0.20.1, R2 10.0.20.2, R3 10.0.20.3.
   - 본사 대역 10.20.0.0/16과 링크 대역 10.255.0.0/16 안의 직접 연결 네트워크를 모두 광고한다. R2 Gi0/1(ISP 쪽)은 OSPF에 넣지 않는다.
   - LAN·DMZ 인터페이스(R1 Gi0/0, R2 Gi0/0, R3 Gi0/0)는 hello를 보내지 않는다.
   - 참조 대역폭을 1000 Mbps로 바꾼다(세 라우터 모두).
   - R1–R3 사이 Gi0/2 링크는 DR/BDR 선출이 없도록 점대점 네트워크 유형으로 바꾼다(양쪽 모두).
3. 기본 경로: R2에 ISP(203.0.113.1)로 가는 정적 기본 경로를 두고, OSPF로 R1·R3에 전파한다.
4. NAT/PAT (R2)
   - 내부: Gi0/0, Se0/1/0, Se0/1/1. 외부: Gi0/1.
   - WEB(10.20.100.10)을 공인 주소 203.0.113.5로 정적 변환한다.
   - 공인 주소 풀 NAT-POOL(203.0.113.3 ~ 203.0.113.4, /29)을 만들고, 표준 ACL 1로 본사 대역 10.20.0.0/16을 지정해 풀 주소로 PAT(overload) 한다.
5. ACL
   - VTY 보호(R2): 로컬 사용자 netops / secret Ops2026을 만들고 VTY 0-15는 로컬 로그인을 쓰고 텔넷 접속을 허용한다. 표준 이름 ACL VTY-ADMIN으로 PC-11(10.20.10.11)에서만 VTY 접속을 허용한다.
   - 표준 번호 ACL 10: PC-12(10.20.10.12)가 DMZ(10.20.100.0/24)에 닿지 못하게 하고 나머지는 허용한다. 표준 ACL 원칙대로 목적지에 가까운 인터페이스에 건다.
   - 확장 이름 ACL LAN30-IN: LAN-R3(10.20.30.0/24)에서 DMZ로는 WEB의 HTTP(TCP 80)만 허용하고 DMZ로 가는 나머지 IP는 막는다. 그 밖의 트래픽은 모두 허용한다. 확장 ACL 원칙대로 출발지에 가까운 인터페이스에 건다.

[확인]
- R1·R3 라우팅 표에 O*E2 기본 경로가 있고, PC 들이 INET(198.51.100.10)에 ping 된다.
- INET에서 203.0.113.5로 ping과 HTTP가 된다(HTTP는 명령 프롬프트에서 telnet 203.0.113.5 80으로 연결되는지 본다).
- PC-12는 WEB에 닿지 않고, PC-31은 WEB에 HTTP만 된다.
- PC-11에서 telnet 10.255.0.2로 R2에 접속되고 PC-12에서는 거부된다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 120, 60);
    L.dev('router', 'ISP', 320, 60);
    L.dev('router', 'R2', 520, 160);
    L.dev('server', 'WEB', 760, 160);
    L.dev('router', 'R1', 320, 320);
    L.dev('router', 'R3', 720, 320);
    L.dev('switch', 'S1', 320, 460);
    L.dev('switch', 'S3', 720, 460);
    L.dev('pc', 'PC-11', 200, 590);
    L.dev('pc', 'PC-12', 420, 590);
    L.dev('pc', 'PC-31', 720, 590);
    L.link('INET', 'Fa0', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'R2', 'Gi0/1');
    L.link('R2', 'Gi0/0', 'WEB', 'Fa0');
    L.link('R1', 'Se0/1/0', 'R2', 'Se0/1/0');
    L.link('R2', 'Se0/1/1', 'R3', 'Se0/1/1');
    L.link('R1', 'Gi0/2', 'R3', 'Gi0/2');
    L.link('R1', 'Gi0/0', 'S1', 'Gi0/1');
    L.link('R3', 'Gi0/0', 'S3', 'Gi0/1');
    L.link('PC-11', 'Fa0', 'S1', 'Fa0/1');
    L.link('PC-12', 'Fa0', 'S1', 'Fa0/2');
    L.link('PC-31', 'Fa0', 'S3', 'Fa0/1');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 198.51.100.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.1 255.255.255.248
      no shutdown`);
    L.cfg('R1', 'hostname R1');
    L.cfg('R2', 'hostname R2');
    L.cfg('R3', 'hostname R3');
    L.cfg('S1', 'hostname S1');
    L.cfg('S3', 'hostname S3');
    L.host('INET', { ip: '198.51.100.10/24', gw: '198.51.100.1' });
    L.server('INET', { http: true });
    L.host('WEB', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.server('WEB', { http: true });
    L.host('PC-11', { ip: '10.20.10.11/24', gw: '10.20.10.1' });
    L.host('PC-12', { ip: '10.20.10.12/24', gw: '10.20.10.1' });
    L.host('PC-31', { ip: '10.20.30.31/24', gw: '10.20.30.1' });
  },
  checks,
  solution: {
    config: {
      R1: `interface g0/0
        ip address 10.20.10.1 255.255.255.0
        no shutdown
        interface s0/1/0
        ip address 10.255.0.1 255.255.255.252
        clock rate 128000
        no shutdown
        interface g0/2
        ip address 10.255.0.9 255.255.255.252
        ip ospf network point-to-point
        no shutdown
        router ospf 10
        router-id 10.0.20.1
        auto-cost reference-bandwidth 1000
        network 10.20.10.0 0.0.0.255 area 0
        network 10.255.0.0 0.0.0.3 area 0
        network 10.255.0.8 0.0.0.3 area 0
        passive-interface g0/0`,
      R2: `interface g0/0
        ip address 10.20.100.1 255.255.255.0
        ip nat inside
        no shutdown
        interface s0/1/0
        ip address 10.255.0.2 255.255.255.252
        ip nat inside
        no shutdown
        interface s0/1/1
        ip address 10.255.0.5 255.255.255.252
        clock rate 128000
        ip nat inside
        no shutdown
        interface g0/1
        ip address 203.0.113.2 255.255.255.248
        ip nat outside
        no shutdown
        ip route 0.0.0.0 0.0.0.0 203.0.113.1
        router ospf 10
        router-id 10.0.20.2
        auto-cost reference-bandwidth 1000
        network 10.20.100.0 0.0.0.255 area 0
        network 10.255.0.0 0.0.0.3 area 0
        network 10.255.0.4 0.0.0.3 area 0
        passive-interface g0/0
        default-information originate
        ip nat inside source static 10.20.100.10 203.0.113.5
        ip nat pool NAT-POOL 203.0.113.3 203.0.113.4 netmask 255.255.255.248
        access-list 1 permit 10.20.0.0 0.0.255.255
        ip nat inside source list 1 pool NAT-POOL overload
        username netops secret Ops2026
        ip access-list standard VTY-ADMIN
        permit host 10.20.10.11
        line vty 0 15
        login local
        access-class VTY-ADMIN in
        access-list 10 deny host 10.20.10.12
        access-list 10 permit any
        interface g0/0
        ip access-group 10 out`,
      R3: `interface g0/0
        ip address 10.20.30.1 255.255.255.0
        no shutdown
        interface s0/1/1
        ip address 10.255.0.6 255.255.255.252
        no shutdown
        interface g0/2
        ip address 10.255.0.10 255.255.255.252
        ip ospf network point-to-point
        no shutdown
        router ospf 10
        router-id 10.0.20.3
        auto-cost reference-bandwidth 1000
        network 10.20.30.0 0.0.0.255 area 0
        network 10.255.0.4 0.0.0.3 area 0
        network 10.255.0.8 0.0.0.3 area 0
        passive-interface g0/0
        ip access-list extended LAN30-IN
        permit tcp 10.20.30.0 0.0.0.255 host 10.20.100.10 eq 80
        deny ip 10.20.30.0 0.0.0.255 10.20.100.0 0.0.0.255
        permit ip any any
        interface g0/0
        ip access-group LAN30-IN in`,
    },
  },
};
