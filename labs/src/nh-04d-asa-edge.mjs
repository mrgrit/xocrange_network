// NH 4-4: ASA 경계 방화벽 — nameif와 security-level, 보안 수준에 따른 기본 정책(높은 곳 → 낮은 곳 허용, 상태 기반),
// object NAT(PAT, 고정 NAT), 바깥 access-group(8.3 이후 실제 주소), inspect icmp, SSH 관리 접속 제한, packet-tracer
// 엔진 메모: src/asa/. 처리 순서는 연결 표 → un-NAT → 경로 → access-group(없으면 보안 수준) → NAT → 연결 생성.
// 그래서 바깥 ACL은 고정 NAT의 실제 주소(10.20.100.10)로 써야 맞는다.
// 막아야 하는 검사(expect:false)는 ASA가 처음에 아무것도 통과시키지 않아 저절로 맞는다. 그래서 허용 검사와 함께
// 묶어(fault 없는 failover 검사) 둘 다 맞아야 점수를 준다.
const FW = 'HQ-FW1';
const ADMIN_PW = 'Nuri#Fw26';
// 허용 검사와 차단 검사를 함께 만족해야 점수: 아무것도 안 통하는 상태에서 차단 점수만 받는 일을 막는다
const both = (id, title, points, checks) => ({ id, title, points, type: 'failover', fault: [], checks });
const nameifRe = (port, nameif, level, addr, mask) =>
  `^interface ${port.replace(/\//g, '\\/')}\\n(?: .*\\n)*? nameif ${nameif}\\n security-level ${level}\\n ip address ${addr.replace(/\./g, '\\.')} ${mask.replace(/\./g, '\\.')}$`;
const OUT_WEB = { id: 'w', type: 'tcp', from: 'INET', to: '192.0.2.10', port: 80 };
const ADMIN_SSH = { id: 'a', type: 'remote', from: 'ADMIN', to: '10.20.99.1', proto: 'ssh' };

export default {
  id: 'nh-04d-asa-edge',
  title: 'NH 4-4 — ASA 경계 방화벽',
  track: 'NH 보안',
  level: 3,
  minutes: 60,
  topics: ['Cisco ASA', 'nameif', 'security-level', '상태 기반 기본 정책', 'object NAT', 'PAT', '고정 NAT', 'access-group', '실제 주소 ACL(8.3 이후)', 'inspect icmp', 'SSH 관리 접속', 'packet-tracer'],
  task: `[상황] 4-3에서는 경계 라우터 HQ-R1에 영역 기반 방화벽을 올렸다. 본사는 경계 장비를 전용 방화벽으로 바꾸기로 하고 Cisco ASA 5506-X(HQ-FW1)를 들였다. 회선과 케이블은 연결해 두었고 HQ-FW1은 이름만 정한 공장 초기 상태다. HQ-FW1을 구성해 영업 LAN(inside), 공개 서버 구역(dmz), 인터넷(outside)을 나눈다.
- ASA는 인터페이스마다 이름(nameif)과 보안 수준(security-level, 0~100)을 둔다. 이름이 없는 인터페이스는 트래픽을 다루지 않는다.
- ACL이 없으면 높은 수준에서 낮은 수준으로 가는 연결은 허용되고, 돌아오는 응답은 연결 표로 통과한다. 낮은 곳에서 높은 곳으로 가는 연결은 ACL로 허용해야 한다.
- ping 응답(echo-reply)은 연결 표에 없으면 바깥에서 안으로 들어오는 트래픽으로 보고 버린다.
- ISP1, INET, 스위치, 서버, PC는 수정하지 않는다. ISP1은 192.0.2.0/28을 HQ-FW1(203.0.113.2)로 보낸다.

[주소]
| 장비 | 인터페이스 | nameif / security-level | 주소 | 비고 |
|---|---|---|---|---|
| HQ-FW1 | Gi1/1 | outside / 0 | 203.0.113.2/30 | ISP1 쪽 |
| HQ-FW1 | Gi1/2 | inside / 100 | 10.20.10.1/24 | 영업 LAN(HQ-A1) |
| HQ-FW1 | Gi1/3 | dmz / 50 | 10.20.100.1/24 | 공개 서버 구역 |
| HQ-FW1 | Management1/1 | management / 100 | 10.20.99.1/24 | 관리 전용(management-only) |
| ISP1 | Gi0/0 / Gi0/1 | | 203.0.113.1/30, 203.0.113.193/26 | 통신사 |
| SALES-1, SALES-2 | | | 10.20.10.11, .12/24, GW .1, DNS 203.0.113.200 | 영업 PC |
| WEB-DMZ | | | 10.20.100.10/24, GW .1 | 공개 웹 서버(HTTP 공개, FTP는 사내용) |
| ADMIN | | | 10.20.99.10/24, GW .1 | 관리자 PC |
| INET | | | 203.0.113.200/26, GW .193 | 인터넷 시험 호스트(웹, DNS: www.partner.example) |

[과제]
1. 위 표대로 네 인터페이스에 nameif, security-level, 주소를 주고 켠다. 기본 경로는 ISP1(203.0.113.1)로 둔다.
2. 영업 LAN 10.20.10.0/24는 outside 인터페이스 주소로 PAT 한다(object NAT).
3. WEB-DMZ는 공인 주소 192.0.2.10으로 고정 NAT 한다(object NAT).
4. 인터넷에서는 WEB-DMZ의 HTTP만 받는다. outside에 들어오는 방향 ACL을 걸고, ACL에 어떤 주소를 써야 하는지 생각해서 정한다. FTP와 ping은 막는다. ACL 이름은 자유다.
5. 영업 PC가 인터넷에 ping 할 수 있게 기본 정책(global_policy)의 inspection_default에 ICMP 검사를 더한다. 바깥 ACL에 echo-reply를 여는 방법은 쓰지 않는다.
6. 관리 접속: 로컬 사용자 admin(암호 ${ADMIN_PW}, privilege 15)을 만들고 SSH 로그인에 LOCAL 데이터베이스를 쓴다. RSA 키를 만들고, SSH는 ADMIN(10.20.99.10) 한 대에서 management 인터페이스로만 받는다.
7. 설정을 저장한다.

[확인]
- show nameif, show interface ip brief, show route, show nat, show xlate, show conn, show access-list
- SALES-1: ping 203.0.113.200, nslookup www.partner.example, telnet 203.0.113.200 80(통과), telnet 10.20.100.10 21(통과)
- INET: telnet 192.0.2.10 80(통과), telnet 192.0.2.10 21(차단), ping 192.0.2.10(차단)
- WEB-DMZ: ping 10.20.10.11(차단)
- ADMIN: ssh -l admin 10.20.99.1(통과), SALES-1: ssh -l admin 10.20.10.1(차단)
- HQ-FW1: packet-tracer input outside tcp 203.0.113.200 1234 192.0.2.10 80 / 21`,
  build(L) {
    L.dev('server', 'INET', 720, 60);
    L.dev('router', 'ISP1', 460, 60);
    L.dev('asa', FW, 460, 240);
    L.dev('switch', 'HQ-A1', 260, 360);
    L.dev('pc', 'SALES-1', 160, 500);
    L.dev('pc', 'SALES-2', 360, 500);
    L.dev('server', 'WEB-DMZ', 700, 400);
    L.dev('pc', 'ADMIN', 220, 200);
    L.link('ISP1', 'GigabitEthernet0/1', 'INET', 'FastEthernet0');
    L.link(FW, 'GigabitEthernet1/1', 'ISP1', 'GigabitEthernet0/0');
    L.link(FW, 'GigabitEthernet1/2', 'HQ-A1', 'GigabitEthernet0/1');
    L.link('HQ-A1', 'FastEthernet0/1', 'SALES-1', 'FastEthernet0');
    L.link('HQ-A1', 'FastEthernet0/2', 'SALES-2', 'FastEthernet0');
    L.link(FW, 'GigabitEthernet1/3', 'WEB-DMZ', 'FastEthernet0');
    L.link(FW, 'Management1/1', 'ADMIN', 'FastEthernet0');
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
    L.cfg(FW, `hostname ${FW}`);
    L.host('SALES-1', { ip: '10.20.10.11/24', gw: '10.20.10.1', dns: '203.0.113.200' });
    L.host('SALES-2', { ip: '10.20.10.12/24', gw: '10.20.10.1', dns: '203.0.113.200' });
    L.host('WEB-DMZ', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.host('ADMIN', { ip: '10.20.99.10/24', gw: '10.20.99.1' });
    L.host('INET', { ip: '203.0.113.200/26', gw: '203.0.113.193' });
    L.server('WEB-DMZ', { http: true, ftp: { enabled: true } });
    L.server('INET', { http: true, dns: [{ name: 'www.partner.example', value: '203.0.113.200' }] });
  },
  checks: [
    { id: 'if-out', title: 'Gi1/1 outside, 수준 0, 203.0.113.2/30', points: 1, type: 'config', device: FW, match: nameifRe('GigabitEthernet1/1', 'outside', 0, '203.0.113.2', '255.255.255.252') },
    { id: 'if-in', title: 'Gi1/2 inside, 수준 100, 10.20.10.1/24', points: 1, type: 'config', device: FW, match: nameifRe('GigabitEthernet1/2', 'inside', 100, '10.20.10.1', '255.255.255.0') },
    { id: 'if-dmz', title: 'Gi1/3 dmz, 수준 50, 10.20.100.1/24', points: 1, type: 'config', device: FW, match: nameifRe('GigabitEthernet1/3', 'dmz', 50, '10.20.100.1', '255.255.255.0') },
    { id: 'if-mgmt', title: 'Management1/1 management, 수준 100, 10.20.99.1/24', points: 1, type: 'config', device: FW, match: nameifRe('Management1/1', 'management', 100, '10.20.99.1', '255.255.255.0') },
    { id: 'route', title: '기본 경로 outside → 203.0.113.1', points: 1, type: 'show', device: FW, command: 'show route', match: '^S\\*\\s+0\\.0\\.0\\.0 0\\.0\\.0\\.0 \\[1\\/0\\] via 203\\.0\\.113\\.1, outside$' },
    { id: 'in-web', title: 'SALES-1 → INET 웹(PAT, 응답은 연결 표로)', points: 3, type: 'tcp', from: 'SALES-1', to: '203.0.113.200', port: 80 },
    { id: 'in-dns', title: 'SALES-1 → INET DNS 조회', points: 2, type: 'cli', device: 'SALES-1', commands: ['nslookup www.partner.example'], match: 'Name:\\s+www\\.partner\\.example\\nAddress:\\s+203\\.0\\.113\\.200' },
    { id: 'in-ping', title: 'SALES-1 → INET ping(inspect icmp)', points: 2, type: 'ping', from: 'SALES-1', to: '203.0.113.200' },
    { id: 'pat', title: 'show xlate에 SALES-1의 PAT 항목(바깥 인터페이스 주소)', points: 2, type: 'show', device: FW, command: 'show xlate', match: '^TCP PAT from inside:10\\.20\\.10\\.11\\/\\d+ to outside:203\\.0\\.113\\.2\\/\\d+' },
    { id: 'in-dmz', title: 'SALES-1 → WEB-DMZ 웹과 FTP(100 → 50)', points: 2, type: 'failover', fault: [], checks: [
      { id: 'web', type: 'tcp', from: 'SALES-1', to: '10.20.100.10', port: 80 },
      { id: 'ftp', type: 'tcp', from: 'SALES-1', to: '10.20.100.10', port: 21 },
    ] },
    { id: 'static', title: 'show xlate에 WEB-DMZ 고정 NAT 192.0.2.10', points: 1, type: 'show', device: FW, command: 'show xlate', match: '^NAT from dmz:10\\.20\\.100\\.10 to outside:192\\.0\\.2\\.10$' },
    { ...OUT_WEB, id: 'out-web', title: 'INET → 공개 웹 192.0.2.10:80', points: 3 },
    both('out-ftp', 'INET → 192.0.2.10 FTP 차단(웹은 통과)', 2, [OUT_WEB, { id: 'ftp', type: 'tcp', from: 'INET', to: '192.0.2.10', port: 21, expect: false }]),
    both('out-ping', 'INET → 192.0.2.10 ping 차단(웹은 통과)', 1, [OUT_WEB, { id: 'ping', type: 'ping', from: 'INET', to: '192.0.2.10', expect: false }]),
    both('dmz-in', 'WEB-DMZ → SALES-1 차단(50 → 100, 안쪽에서 DMZ로는 통과)', 2, [
      { id: 'in', type: 'tcp', from: 'SALES-1', to: '10.20.100.10', port: 80 },
      { id: 'dmz', type: 'ping', from: 'WEB-DMZ', to: '10.20.10.11', expect: false },
    ]),
    { id: 'acl-bound', title: 'outside에 들어오는 방향 access-group', points: 1, type: 'config', device: FW, match: '^access-group \\S+ in interface outside$' },
    { id: 'acl-real', title: '바깥 ACL이 실제 주소 10.20.100.10의 www를 허용하고 적중함', points: 2, type: 'show', device: FW, command: 'show access-list', match: 'extended permit tcp any4? (?:host 10\\.20\\.100\\.10|10\\.20\\.100\\.10 255\\.255\\.255\\.255) eq www \\(hitcnt=[1-9]' },
    { id: 'conn', title: 'show conn에 INET → WEB-DMZ 웹 연결(실제 주소)', points: 1, type: 'show', device: FW, command: 'show conn', match: '^TCP outside 203\\.0\\.113\\.200:\\d+ dmz 10\\.20\\.100\\.10:80,' },
    { id: 'pt-allow', title: 'packet-tracer: 바깥 → 192.0.2.10:80 allow', points: 2, type: 'show', device: FW, command: 'packet-tracer input outside tcp 203.0.113.200 1234 192.0.2.10 80', match: '^Action: allow$' },
    { id: 'pt-drop', title: 'packet-tracer: 바깥 → 192.0.2.10:21은 ACL에서 drop', points: 1, type: 'show', device: FW, command: 'packet-tracer input outside tcp 203.0.113.200 1234 192.0.2.10 21', match: '^Drop-reason: \\(acl-drop\\) Flow is denied by configured rule$' },
    { id: 'inspect', title: 'global_policy에 inspect icmp', points: 1, type: 'config', device: FW, match: '^policy-map global_policy\\n class inspection_default\\n(?:  .*\\n)*?  inspect icmp $' },
    { id: 'ssh-admin', title: 'ADMIN → HQ-FW1 SSH 로그인(admin, LOCAL)', points: 3, type: 'cli', device: 'ADMIN', commands: ['ssh -l admin 10.20.99.1', ADMIN_PW], match: `^${FW}> $` },
    both('ssh-only', '다른 곳에서 SSH 차단(SALES-1 → inside, INET → outside)', 2, [
      ADMIN_SSH,
      { id: 's', type: 'remote', from: 'SALES-1', to: '10.20.10.1', proto: 'ssh', expect: false },
      { id: 'i', type: 'remote', from: 'INET', to: '203.0.113.2', proto: 'ssh', expect: false },
    ]),
    { id: 'aaa', title: 'aaa authentication ssh console LOCAL', points: 1, type: 'config', device: FW, match: '^aaa authentication ssh console LOCAL$' },
    { id: 'saved', title: '설정 저장', points: 1, type: 'saved', device: FW },
    {
      id: 'reload', title: '재시작한 뒤에도 공개 웹과 관리 접속이 그대로', points: 2, type: 'failover',
      fault: [{ device: FW, exec: ['reload noconfirm'] }],
      checks: [OUT_WEB, { id: 'in', type: 'tcp', from: 'SALES-1', to: '203.0.113.200', port: 80 }, ADMIN_SSH],
    },
  ],
  solution: {
    config: {
      [FW]: `interface GigabitEthernet1/1
        nameif outside
        security-level 0
        ip address 203.0.113.2 255.255.255.252
        no shutdown
        interface GigabitEthernet1/2
        nameif inside
        security-level 100
        ip address 10.20.10.1 255.255.255.0
        no shutdown
        interface GigabitEthernet1/3
        nameif dmz
        security-level 50
        ip address 10.20.100.1 255.255.255.0
        no shutdown
        interface Management1/1
        nameif management
        security-level 100
        ip address 10.20.99.1 255.255.255.0
        no shutdown
        exit
        route outside 0.0.0.0 0.0.0.0 203.0.113.1
        object network INSIDE-NET
        subnet 10.20.10.0 255.255.255.0
        nat (inside,outside) dynamic interface
        object network WEB-DMZ
        host 10.20.100.10
        nat (dmz,outside) static 192.0.2.10
        exit
        access-list OUTSIDE_IN extended permit tcp any host 10.20.100.10 eq www
        access-group OUTSIDE_IN in interface outside
        policy-map global_policy
        class inspection_default
        inspect icmp
        exit
        exit
        username admin password ${ADMIN_PW} privilege 15
        aaa authentication ssh console LOCAL
        crypto key generate rsa modulus 2048
        ssh 10.20.99.10 255.255.255.255 management
        write memory`,
    },
  },
};
