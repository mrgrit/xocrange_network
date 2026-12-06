// NG 3-4: ACL 장애 처리 — 줄 순서, 적용 인터페이스, 방향, 암묵적 deny
export default {
  id: 'ng-03d-ts-acl-order',
  title: 'NG 3-4 — ACL 장애 처리(순서·방향·위치·암묵적 deny)',
  track: 'NG 장애 처리',
  level: 3,
  minutes: 45,
  topics: ['장애 처리', 'ACL 처리 순서', '암묵적 deny', 'ip access-group in/out', 'ACL 적용 인터페이스', 'access-class in/out', '시퀀스 번호로 ACL 편집', 'show access-lists'],
  task: `[상황] 누리마켓 본사 라우터 R-GW에 보안 정책을 ACL로 넣었는데, 막아야 할 것은 열려 있고 열어야 할 것은 막혀 있다. 아래 정책과 증상을 보고 ACL을 고친다. 주소, 라우팅, 서버 설정은 올바르다. ACL 이름·번호는 그대로 쓴다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| R-GW | Gi0/0 | 10.20.10.1/24 | 직원 LAN, 영업 VLAN 10 (SW-STAFF) |
| R-GW | Gi0/1 | 10.20.40.1/24 | 손님 무선 LAN, VLAN 40 |
| R-GW | Gi0/2 | 10.20.100.1/24 | 서버 LAN (SW-SRV) |
| PC-STAFF | | 10.20.10.10/24 | 직원 |
| PC-ADMIN | | 10.20.10.5/24 | 관리자 |
| PC-QUAR | | 10.20.10.66/24 | 악성코드 검사 중인 격리 대상 PC |
| PC-GUEST | | 10.20.40.10/24 | 손님 |
| WEB | | 10.20.100.80/24 | 사내 포털 웹(HTTP) |
| DNS | | 10.20.100.53/24 | portal.nurimarket.example → 10.20.100.80 |

[정책]
1. 이름 확장 ACL GUEST-IN을 손님 LAN 인터페이스의 들어오는 방향에 적용한다. 순서대로
   - 손님 LAN에서 WEB(10.20.100.80)으로 가는 TCP www 허용
   - 손님 LAN에서 DNS(10.20.100.53)로 가는 UDP domain 허용
   - 손님 LAN에서 사내 대역 10.0.0.0/8로 가는 나머지 IP 거부
   - 그 밖의 IP 허용
2. 번호 표준 ACL 20을 서버 LAN 인터페이스의 나가는 방향에 적용한다. PC-QUAR(10.20.10.66)만 서버 LAN에 닿지 못하게 하고, 나머지는 모두 허용한다.
3. R-GW 텔넷(vty 0 4)은 표준 ACL 5(PC-ADMIN만 허용)로 R-GW에 들어오는 연결을 제한한다. vty 암호는 Gw#Vty26이다.
4. 정책에 없는 인터페이스·방향에는 ACL을 걸지 않는다.

[신고된 증상]
1. PC-GUEST에서 직원 PC(10.20.10.10)로 ping이 된다.
2. 직원 PC에서 서버 LAN의 어떤 서버에도 닿지 않는다.
3. PC-GUEST에서 웹 포털(portal.nurimarket.example)이 열리지 않는다.
4. 보안 점검에서 PC-STAFF 로도 R-GW 텔넷 로그인 화면이 열린다고 지적되었다.

[과제]
- 원인을 모두 찾아 정책대로 고친다. 증상 하나에 원인이 둘 이상일 수 있고, 하나를 고쳐야 다음 원인이 드러나기도 한다.
- show access-lists의 적중 수, show ip interface, show running-config로 ACL의 내용·위치·방향을 확인한다.
- 이름 ACL의 줄 순서는 시퀀스 번호로 고치거나 ACL을 지우고 다시 만들어 고친다.

[확인]
- PC-GUEST: 웹(TCP 80)과 nslookup portal.nurimarket.example은 되고, 직원 PC·서버로 ping은 안 된다.
- PC-STAFF: 웹 접속과 서버 ping이 된다. PC-QUAR는 서버 LAN에 닿지 않는다.
- PC-ADMIN 에서만 telnet 10.20.10.1 로그인 화면이 열린다.`,
  build(L) {
    L.dev('router', 'R-GW', 480, 280);
    L.dev('switch', 'SW-STAFF', 220, 420);
    L.dev('pc', 'PC-STAFF', 100, 600);
    L.dev('pc', 'PC-ADMIN', 240, 600);
    L.dev('pc', 'PC-QUAR', 380, 600);
    L.dev('pc', 'PC-GUEST', 760, 460);
    L.dev('switch', 'SW-SRV', 480, 110);
    L.dev('server', 'WEB', 340, 30);
    L.dev('server', 'DNS', 640, 30);
    L.link('R-GW', 'Gi0/0', 'SW-STAFF', 'Gi0/1');
    L.link('R-GW', 'Gi0/1', 'PC-GUEST', 'Fa0');
    L.link('R-GW', 'Gi0/2', 'SW-SRV', 'Gi0/1');
    L.link('PC-STAFF', 'Fa0', 'SW-STAFF', 'Fa0/1');
    L.link('PC-ADMIN', 'Fa0', 'SW-STAFF', 'Fa0/2');
    L.link('PC-QUAR', 'Fa0', 'SW-STAFF', 'Fa0/3');
    L.link('WEB', 'Fa0', 'SW-SRV', 'Fa0/1');
    L.link('DNS', 'Fa0', 'SW-SRV', 'Fa0/2');
    L.cfg('SW-STAFF', 'hostname SW-STAFF');
    L.cfg('SW-SRV', 'hostname SW-SRV');
    // 장애 1: GUEST-IN의 거부 줄이 허용 줄보다 앞에 있음
    // 장애 2: GUEST-IN이 직원 LAN(Gi0/0)에 걸림
    // 장애 3: ACL 20에 permit이 없어 암묵적 deny로 전부 막힘
    // 장애 4: access-class 방향이 out
    L.cfg('R-GW', `hostname R-GW
      ip access-list extended GUEST-IN
      10 deny ip 10.20.40.0 0.0.0.255 10.0.0.0 0.255.255.255
      20 permit tcp 10.20.40.0 0.0.0.255 host 10.20.100.80 eq www
      30 permit udp 10.20.40.0 0.0.0.255 host 10.20.100.53 eq domain
      40 permit ip any any
      access-list 20 deny host 10.20.10.66
      access-list 5 permit host 10.20.10.5
      interface GigabitEthernet0/0
      ip address 10.20.10.1 255.255.255.0
      ip access-group GUEST-IN in
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.40.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.20.100.1 255.255.255.0
      ip access-group 20 out
      no shutdown
      line vty 0 4
      password Gw#Vty26
      login
      transport input telnet
      access-class 5 out`);
    const dns = '10.20.100.53';
    L.host('PC-STAFF', { ip: '10.20.10.10/24', gw: '10.20.10.1', dns });
    L.host('PC-ADMIN', { ip: '10.20.10.5/24', gw: '10.20.10.1', dns });
    L.host('PC-QUAR', { ip: '10.20.10.66/24', gw: '10.20.10.1', dns });
    L.host('PC-GUEST', { ip: '10.20.40.10/24', gw: '10.20.40.1', dns });
    L.host('WEB', { ip: '10.20.100.80/24', gw: '10.20.100.1' });
    L.host('DNS', { ip: '10.20.100.53/24', gw: '10.20.100.1' });
    L.server('WEB', { http: true });
    L.server('DNS', { dns: [{ name: 'portal.nurimarket.example', value: '10.20.100.80' }] });
  },
  checks: [
    { id: 'guest-staff', title: 'PC-GUEST → 직원 PC 차단', points: 2, type: 'ping', from: 'PC-GUEST', to: '10.20.10.10', expect: false },
    { id: 'guest-web', title: 'PC-GUEST → WEB TCP 80 허용', points: 2, type: 'tcp', from: 'PC-GUEST', to: '10.20.100.80', port: 80 },
    { id: 'guest-dns', title: 'PC-GUEST nslookup portal.nurimarket.example', points: 2, type: 'show', device: 'PC-GUEST', command: 'nslookup portal.nurimarket.example', match: 'Address:\\s+10\\.20\\.100\\.80' },
    { id: 'guest-icmp', title: 'PC-GUEST → WEB ping 차단(www 외 거부)', points: 1, type: 'ping', from: 'PC-GUEST', to: '10.20.100.80', expect: false },
    { id: 'guest-on-gi01', title: 'GUEST-IN을 Gi0/1 in에 적용', points: 1, type: 'config', device: 'R-GW', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip access-group GUEST-IN in$' },
    { id: 'gi00-clean', title: '직원 LAN(Gi0/0)에는 ACL 없음', points: 1, type: 'config', device: 'R-GW', match: '^interface GigabitEthernet0/0\\n(?: .*\\n)*? ip access-group ', absent: true },
    { id: 'staff-web', title: 'PC-STAFF → WEB TCP 80', points: 2, type: 'tcp', from: 'PC-STAFF', to: '10.20.100.80', port: 80 },
    { id: 'staff-dns', title: 'PC-STAFF → DNS ping', points: 1, type: 'ping', from: 'PC-STAFF', to: '10.20.100.53' },
    { id: 'quar-blocked', title: 'PC-QUAR → WEB 차단', points: 2, type: 'ping', from: 'PC-QUAR', to: '10.20.100.80', expect: false },
    { id: 'quar-web', title: 'PC-QUAR → WEB TCP 80도 차단', points: 1, type: 'tcp', from: 'PC-QUAR', to: '10.20.100.80', port: 80, expect: false },
    { id: 'vty-in', title: 'vty 0 4 access-class 5 in', points: 1, type: 'config', device: 'R-GW', match: '^line vty 0 4\\n(?: .*\\n)*? access-class 5 in$' },
    { id: 'vty-admin', title: 'PC-ADMIN → R-GW 텔넷 로그인 화면', points: 1, type: 'show', device: 'PC-ADMIN', command: 'telnet 10.20.10.1', match: 'Open\\s+User Access Verification' },
    { id: 'vty-staff', title: 'PC-STAFF → R-GW 텔넷 거부', points: 2, type: 'remote', from: 'PC-STAFF', to: '10.20.10.1', proto: 'telnet', expect: false },
  ],
  solution: {
    config: {
      'R-GW': `interface GigabitEthernet0/0
        no ip access-group GUEST-IN in
        interface GigabitEthernet0/1
        ip access-group GUEST-IN in
        no ip access-list extended GUEST-IN
        ip access-list extended GUEST-IN
        permit tcp 10.20.40.0 0.0.0.255 host 10.20.100.80 eq www
        permit udp 10.20.40.0 0.0.0.255 host 10.20.100.53 eq domain
        deny ip 10.20.40.0 0.0.0.255 10.0.0.0 0.255.255.255
        permit ip any any
        access-list 20 permit any
        line vty 0 4
        no access-class 5 out
        access-class 5 in`,
    },
  },
};
