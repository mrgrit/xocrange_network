// NH 4-3: 영역 기반 방화벽(ZPF) — zone security, zone-member, class-map/policy-map type inspect, zone-pair,
// inspect(상태 기반)와 pass(한 방향), class-default drop, self 영역, NAT와 함께 쓸 때 실제 주소로 맞추기
// 엔진 메모: src/engine/zpf.js. 방화벽 검사는 들어오는 ACL·NAT(outside→inside) 뒤, NAT(inside→outside)·나가는 ACL 앞에서 한다.
// 그래서 클래스의 ACL과 세션 표는 inside local(실제) 주소를 쓴다.
import { ifLine } from '../lib/util.mjs';

const pairRe = (src, dst) => `^zone-pair security \\S+ source ${src} destination ${dst}\\n(?: description .*\\n)? service-policy type inspect \\S+$`;

export default {
  id: 'nh-04c-zone-firewall',
  title: 'NH 4-3 — 영역 기반 방화벽',
  track: 'NH 보안',
  level: 3,
  minutes: 50,
  topics: ['영역 기반 방화벽(ZPF)', 'zone security', 'zone-pair', 'class-map type inspect', 'policy-map type inspect', 'inspect와 pass', 'self 영역', 'NAT와 방화벽 순서', 'DMZ'],
  task: `[상황] 4-1에서 정비한 경계 ACL은 상태를 기억하지 못해 established 같은 우회책에 기댄다. 감사팀은 경계 라우터 HQ-R1을 상태 기반 방화벽으로 바꾸라고 권고했다. HQ-R1에 영역 기반 방화벽(Zone-Based Policy Firewall)을 구성해 안쪽(INSIDE), 공개 서버 구역(DMZ), 바깥(OUTSIDE)의 통신을 정책대로 나눈다.
- DMZ에는 본사 서버 대역 10.20.100.0/24를 쓴다. 공개 웹 서버 WEB-DMZ(10.20.100.10)는 회사 공인 주소 192.0.2.10으로 고정 NAT 되어 있다. HTTP(80)는 공개 서비스이고 FTP(21)는 직원 전용이다.
- 영업 LAN(10.20.10.0/24)은 HQ-R1의 바깥 주소로 PAT 되어 나간다. 다만 SALES-2(10.20.10.12)는 옛 원격 지원 때문에 공인 주소 192.0.2.12로 고정 NAT 되어 있어, 지금은 인터넷에서 SALES-2에 바로 닿는다. 이 NAT는 다른 부서가 쓰고 있으니 지우지 말고 방화벽으로 막는다.
- ISP1, INET, 서버, PC는 수정하지 않는다. NAT 설정과 라우팅도 바꾸지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Gi0/0 | 10.20.10.1/24 | 영업 LAN(VLAN 10), NAT inside, 영역 INSIDE |
| HQ-R1 | Gi0/2 | 10.20.100.1/24 | 서버 대역 = DMZ, NAT inside, 영역 DMZ |
| HQ-R1 | Gi0/1 | 203.0.113.2/30 | ISP1 쪽, NAT outside, 영역 OUTSIDE |
| ISP1 | Gi0/0 / Gi0/1 | 203.0.113.1/30, 203.0.113.193/26 | 통신사(192.0.2.0/28을 HQ-R1로 보냄) |
| SALES-1 | | 10.20.10.11/24, GW .1, DNS 203.0.113.200 | 영업 PC(PAT) |
| SALES-2 | | 10.20.10.12/24, GW .1, DNS 203.0.113.200 | 영업 PC(고정 NAT 192.0.2.12) |
| WEB-DMZ | | 10.20.100.10/24, GW .1 | 공개 웹 서버(고정 NAT 192.0.2.10), 사내용 FTP |
| INET | | 203.0.113.200/26, GW .193 | 인터넷 시험 호스트(웹, DNS: www.partner.example) |

[과제]
1. 영역 INSIDE, DMZ, OUTSIDE를 만들고 위 표대로 인터페이스를 넣는다(영역 이름은 표와 같게 쓴다).
2. INSIDE → OUTSIDE: 웹(HTTP, HTTPS), DNS, ICMP만 검사(inspect)해 내보낸다. 돌아오는 트래픽은 따로 허용하지 않고 검사 세션으로 받는다. 그 밖의 트래픽은 버리고 버린 기록을 로그로 남긴다.
3. INSIDE → DMZ: 웹과 FTP를 검사해 허용한다.
4. OUTSIDE → DMZ: 공개 웹 서버의 HTTP만 검사해 허용한다. 서버 지정은 ACL로 한다. 방화벽이 NAT의 어느 쪽 주소를 보는지 생각해서 ACL 주소를 정한다.
5. OUTSIDE → INSIDE는 아무것도 허용하지 않는다. DMZ에서 먼저 시작하는 연결도 허용하지 않는다.
6. HQ-R1 자신(self 영역): 바깥에서는 ICMP만 받는다(통신사 장애 확인용). 텔넷 등 나머지는 막는다. 안쪽에서의 관리 접속은 그대로 둔다.
클래스 맵·정책 맵·영역 쌍의 이름은 자유다.

[확인]
- show zone security, show zone-pair security, show class-map type inspect, show policy-map type inspect zone-pair sessions
- SALES-1: ping 203.0.113.200, nslookup www.partner.example, telnet 203.0.113.200 80(통과), telnet 203.0.113.1(차단), telnet 10.20.100.10 21(통과)
- INET: telnet 192.0.2.10 80(통과), telnet 192.0.2.10 21(차단), ping 192.0.2.12(차단), ping 203.0.113.2(통과), telnet 203.0.113.2(차단)
- WEB-DMZ: telnet 203.0.113.200 80(차단)`,
  build(L) {
    L.dev('server', 'INET', 720, 60);
    L.dev('router', 'ISP1', 460, 60);
    L.dev('router', 'HQ-R1', 460, 240);
    L.dev('switch', 'HQ-A1', 260, 360);
    L.dev('pc', 'SALES-1', 160, 500);
    L.dev('pc', 'SALES-2', 360, 500);
    L.dev('server', 'WEB-DMZ', 680, 400);
    L.link('ISP1', 'GigabitEthernet0/1', 'INET', 'FastEthernet0');
    L.link('HQ-R1', 'GigabitEthernet0/1', 'ISP1', 'GigabitEthernet0/0');
    L.link('HQ-R1', 'GigabitEthernet0/0', 'HQ-A1', 'GigabitEthernet0/1');
    L.link('HQ-A1', 'FastEthernet0/1', 'SALES-1', 'FastEthernet0');
    L.link('HQ-A1', 'FastEthernet0/2', 'SALES-2', 'FastEthernet0');
    L.link('HQ-R1', 'GigabitEthernet0/2', 'WEB-DMZ', 'FastEthernet0');
    L.cfg('ISP1', `hostname ISP1
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.193 255.255.255.192
      no shutdown
      ip route 192.0.2.0 255.255.255.240 203.0.113.2
      line vty 0 4
      password Isp2026
      login`);
    L.cfg('HQ-A1', 'hostname HQ-A1');
    L.cfg('HQ-R1', `hostname HQ-R1
      enable secret Nuri#Enable26
      interface GigabitEthernet0/0
      ip address 10.20.10.1 255.255.255.0
      ip nat inside
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.20.100.1 255.255.255.0
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      access-list 1 permit 10.20.10.0 0.0.0.255
      ip nat inside source static 10.20.100.10 192.0.2.10
      ip nat inside source static 10.20.10.12 192.0.2.12
      ip nat inside source list 1 interface GigabitEthernet0/1 overload
      line vty 0 15
      password Vty2026
      login`);
    L.host('SALES-1', { ip: '10.20.10.11/24', gw: '10.20.10.1', dns: '203.0.113.200' });
    L.host('SALES-2', { ip: '10.20.10.12/24', gw: '10.20.10.1', dns: '203.0.113.200' });
    L.host('WEB-DMZ', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.host('INET', { ip: '203.0.113.200/26', gw: '203.0.113.193' });
    L.server('WEB-DMZ', { http: true, ftp: { enabled: true } });
    L.server('INET', { http: true, dns: [{ name: 'www.partner.example', value: '203.0.113.200' }] });
  },
  checks: [
    { id: 'z-in', title: 'Gi0/0 영역 INSIDE', points: 1, type: 'config', device: 'HQ-R1', match: ifLine('GigabitEthernet0/0', 'zone-member security INSIDE') },
    { id: 'z-out', title: 'Gi0/1 영역 OUTSIDE', points: 1, type: 'config', device: 'HQ-R1', match: ifLine('GigabitEthernet0/1', 'zone-member security OUTSIDE') },
    { id: 'z-dmz', title: 'Gi0/2 영역 DMZ', points: 1, type: 'config', device: 'HQ-R1', match: ifLine('GigabitEthernet0/2', 'zone-member security DMZ') },
    { id: 'zp-in-out', title: 'INSIDE → OUTSIDE 영역 쌍과 정책', points: 1, type: 'config', device: 'HQ-R1', match: pairRe('INSIDE', 'OUTSIDE') },
    { id: 'zp-out-dmz', title: 'OUTSIDE → DMZ 영역 쌍과 정책', points: 1, type: 'config', device: 'HQ-R1', match: pairRe('OUTSIDE', 'DMZ') },
    { id: 'zp-self', title: 'OUTSIDE → self 영역 쌍과 정책', points: 1, type: 'config', device: 'HQ-R1', match: pairRe('OUTSIDE', 'self') },
    { id: 'https', title: 'HTTPS도 검사 대상', points: 1, type: 'config', device: 'HQ-R1', match: '^ match protocol https$' },
    { id: 'drop-log', title: '버린 트래픽 로그(drop log)', points: 1, type: 'config', device: 'HQ-R1', match: '^  drop log$' },
    { id: 'in-web', title: 'SALES-1 → INET 웹(검사 세션으로 응답 통과)', points: 3, type: 'tcp', from: 'SALES-1', to: '203.0.113.200', port: 80 },
    { id: 'in-dns', title: 'SALES-1 → INET DNS 조회', points: 2, type: 'cli', device: 'SALES-1', commands: ['nslookup www.partner.example'], match: 'Name:\\s+www\\.partner\\.example\\nAddress:\\s+203\\.0\\.113\\.200' },
    { id: 'in-ping', title: 'SALES-1 → INET ping', points: 2, type: 'ping', from: 'SALES-1', to: '203.0.113.200' },
    { id: 'in-static', title: 'SALES-2(고정 NAT) → INET 웹', points: 1, type: 'tcp', from: 'SALES-2', to: '203.0.113.200', port: 80 },
    { id: 'in-other', title: 'SALES-1 → ISP1 텔넷(허용 목록 밖, 차단)', points: 2, type: 'tcp', from: 'SALES-1', to: '203.0.113.1', port: 23, expect: false },
    { id: 'in-dmz-ftp', title: 'SALES-1 → DMZ FTP', points: 2, type: 'tcp', from: 'SALES-1', to: '10.20.100.10', port: 21 },
    { id: 'in-dmz-web', title: 'SALES-1 → DMZ 웹', points: 1, type: 'tcp', from: 'SALES-1', to: '10.20.100.10', port: 80 },
    { id: 'out-dmz-web', title: 'INET → 공개 웹 192.0.2.10:80', points: 3, type: 'tcp', from: 'INET', to: '192.0.2.10', port: 80 },
    { id: 'out-dmz-ftp', title: 'INET → 공개 서버 FTP(차단)', points: 2, type: 'tcp', from: 'INET', to: '192.0.2.10', port: 21, expect: false },
    { id: 'out-dmz-ping', title: 'INET → 공개 서버 ping(차단)', points: 1, type: 'ping', from: 'INET', to: '192.0.2.10', expect: false },
    { id: 'out-in', title: 'INET → SALES-2 고정 NAT 주소(차단)', points: 3, type: 'ping', from: 'INET', to: '192.0.2.12', expect: false },
    { id: 'dmz-out', title: 'WEB-DMZ가 먼저 시작하는 연결(차단)', points: 2, type: 'tcp', from: 'WEB-DMZ', to: '203.0.113.200', port: 80, expect: false },
    { id: 'self-ping', title: 'INET → HQ-R1 ping(self 영역 ICMP 허용)', points: 1, type: 'ping', from: 'INET', to: '203.0.113.2' },
    { id: 'self-telnet', title: 'INET → HQ-R1 텔넷(차단)', points: 2, type: 'remote', from: 'INET', to: '203.0.113.2', proto: 'telnet', expect: false },
    { id: 'in-mgmt', title: 'SALES-1 → HQ-R1 텔넷(안쪽 관리 접속 유지)', points: 1, type: 'remote', from: 'SALES-1', to: '10.20.10.1', proto: 'telnet' },
    { id: 'sessions', title: '검사 세션 표에 SALES-1의 웹 세션(실제 주소)', points: 2, type: 'show', device: 'HQ-R1', command: 'show policy-map type inspect zone-pair sessions', match: '\\(10\\.20\\.10\\.11:\\d+\\)=>\\(203\\.0\\.113\\.200:80\\)' },
    { id: 'nat-kept', title: '고정 NAT 두 줄 유지', points: 1, type: 'config', device: 'HQ-R1', match: '^ip nat inside source static 10\\.20\\.100\\.10 192\\.0\\.2\\.10\\n(?:.*\\n)*?ip nat inside source static 10\\.20\\.10\\.12 192\\.0\\.2\\.12$' },
  ],
  solution: {
    config: {
      'HQ-R1': `ip access-list extended DMZ-WEB-SRV
        permit tcp any host 10.20.100.10 eq www
        exit
        class-map type inspect match-any IN-OUT-CM
        match protocol http
        match protocol https
        match protocol dns
        match protocol icmp
        class-map type inspect match-any IN-DMZ-CM
        match protocol http
        match protocol ftp
        class-map type inspect match-all OUT-DMZ-CM
        match access-group name DMZ-WEB-SRV
        match protocol http
        class-map type inspect match-any OUT-SELF-CM
        match protocol icmp
        policy-map type inspect IN-OUT-PM
        class type inspect IN-OUT-CM
        inspect
        class class-default
        drop log
        policy-map type inspect IN-DMZ-PM
        class type inspect IN-DMZ-CM
        inspect
        policy-map type inspect OUT-DMZ-PM
        class type inspect OUT-DMZ-CM
        inspect
        policy-map type inspect OUT-SELF-PM
        class type inspect OUT-SELF-CM
        inspect
        zone security INSIDE
        zone security DMZ
        zone security OUTSIDE
        zone-pair security IN-OUT source INSIDE destination OUTSIDE
        service-policy type inspect IN-OUT-PM
        zone-pair security IN-DMZ source INSIDE destination DMZ
        service-policy type inspect IN-DMZ-PM
        zone-pair security OUT-DMZ source OUTSIDE destination DMZ
        service-policy type inspect OUT-DMZ-PM
        zone-pair security OUT-SELF source OUTSIDE destination self
        service-policy type inspect OUT-SELF-PM
        interface GigabitEthernet0/0
        zone-member security INSIDE
        interface GigabitEthernet0/2
        zone-member security DMZ
        interface GigabitEthernet0/1
        zone-member security OUTSIDE`,
    },
  },
};
