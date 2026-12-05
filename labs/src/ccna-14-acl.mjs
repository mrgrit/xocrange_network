// CCNA 14: 표준·확장·이름 ACL 과 VTY access-class
export default {
  id: 'ccna-14-acl',
  title: 'CCNA 14 — 표준·확장·이름 ACL 과 VTY 접근 제한',
  track: 'CCNA',
  level: 2,
  minutes: 45,
  topics: ['표준 ACL', '확장 ACL', '이름 ACL', 'ACL 배치 원칙', 'access-class', 'Telnet'],
  task: `[상황] 사내망에 보안 정책을 적용한다. 서버 대역은 웹과 DNS 만 열고, 인사팀 LAN 은 게스트가 들어갈 수 없게 막고, 라우터 원격 접속은 관리자 PC 한 대로만 제한한다. 주소와 정적 경로는 모두 설정되어 있어 지금은 모든 PC 가 서로 통신된다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| CORE | Gi0/0 | 10.14.10.1/24 | 직원 LAN |
| CORE | Gi0/1 | 10.14.20.1/24 | 게스트 LAN |
| CORE | Gi0/2 | 10.14.0.1/30 | SRVGW 쪽 |
| SRVGW | Gi0/2 | 10.14.0.2/30 | CORE 쪽 |
| SRVGW | Gi0/0 | 10.14.50.1/24 | 서버 대역 |
| SRVGW | Gi0/1 | 10.14.60.1/24 | 인사팀 LAN |
| PC-STAFF | | 10.14.10.10/24 | 직원 |
| PC-ADMIN | | 10.14.10.100/24 | 관리자 |
| PC-GUEST | | 10.14.20.10/24 | 게스트 |
| PC-HR | | 10.14.60.10/24 | 인사팀 |
| WEB | | 10.14.50.80/24 | 웹 서버 |
| DNS | | 10.14.50.53/24 | portal.gaon.lab → 10.14.50.80 |

[과제]
1. (표준 ACL, 목적지 가까이) SRVGW 에 번호 ACL 15 를 만든다: 게스트 LAN 10.14.20.0/24 를 거부하고 나머지는 모두 허용. 인사팀 LAN 으로 나가는 인터페이스에 적용한다.
2. (이름 확장 ACL, 출발지 가까이) CORE 에 SRV-POLICY 를 다음 순서로 만든다.
   - 서버 대역 10.14.50.0/24 로 가는 TCP www(80) 허용
   - 서버 대역으로 가는 TCP 443 허용
   - DNS 서버 10.14.50.53 으로 가는 UDP domain(53) 허용
   - 서버 대역으로 가는 나머지 IP 거부
   - 그 밖의 모든 IP 허용
   직원 LAN 과 게스트 LAN 인터페이스의 들어오는 방향에 적용한다.
3. (VTY) CORE 의 vty 0 4 에 암호 Gaon!vty 와 로그인을 걸고 텔넷만 허용한다. 이름 표준 ACL MGMT-HOSTS 로 PC-ADMIN(10.14.10.100)만 허용하고 access-class 로 vty 에 건다.

[확인]
- PC-STAFF → PC-HR 은 되고, PC-GUEST → PC-HR 은 막힌다.
- PC-STAFF·PC-GUEST 에서 서버로 ping 은 막히지만 nslookup portal.gaon.lab 은 답이 온다. PC-HR → WEB ping 은 된다(정책 대상 아님).
- PC-STAFF → PC-GUEST 통신은 그대로 된다.
- PC-ADMIN 에서 telnet 10.14.10.1 은 열리고, PC-STAFF·PC-GUEST 에서는 거부된다.
- show access-lists 로 적중 수를 본다.`,
  build(L) {
    L.dev('router', 'CORE', 300, 260);
    L.dev('router', 'SRVGW', 700, 260);
    L.dev('switch', 'SW-STAFF', 160, 440);
    L.dev('pc', 'PC-STAFF', 100, 600);
    L.dev('pc', 'PC-ADMIN', 260, 600);
    L.dev('pc', 'PC-GUEST', 420, 480);
    L.dev('switch', 'SW-SRV', 700, 100);
    L.dev('server', 'WEB', 560, 60);
    L.dev('server', 'DNS', 860, 60);
    L.dev('pc', 'PC-HR', 800, 480);
    L.link('CORE', 'Gi0/2', 'SRVGW', 'Gi0/2');
    L.link('CORE', 'Gi0/0', 'SW-STAFF', 'Gi0/1');
    L.link('PC-STAFF', 'Fa0', 'SW-STAFF', 'Fa0/1');
    L.link('PC-ADMIN', 'Fa0', 'SW-STAFF', 'Fa0/2');
    L.link('CORE', 'Gi0/1', 'PC-GUEST', 'Fa0');
    L.link('SRVGW', 'Gi0/0', 'SW-SRV', 'Gi0/1');
    L.link('WEB', 'Fa0', 'SW-SRV', 'Fa0/1');
    L.link('DNS', 'Fa0', 'SW-SRV', 'Fa0/2');
    L.link('SRVGW', 'Gi0/1', 'PC-HR', 'Fa0');
    L.cfg('CORE', `hostname CORE
      interface GigabitEthernet0/0
      ip address 10.14.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.14.20.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.14.0.1 255.255.255.252
      no shutdown
      ip route 10.14.50.0 255.255.255.0 10.14.0.2
      ip route 10.14.60.0 255.255.255.0 10.14.0.2`);
    L.cfg('SRVGW', `hostname SRVGW
      interface GigabitEthernet0/0
      ip address 10.14.50.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.14.60.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.14.0.2 255.255.255.252
      no shutdown
      ip route 10.14.10.0 255.255.255.0 10.14.0.1
      ip route 10.14.20.0 255.255.255.0 10.14.0.1`);
    L.host('PC-STAFF', { ip: '10.14.10.10/24', gw: '10.14.10.1', dns: '10.14.50.53' });
    L.host('PC-ADMIN', { ip: '10.14.10.100/24', gw: '10.14.10.1', dns: '10.14.50.53' });
    L.host('PC-GUEST', { ip: '10.14.20.10/24', gw: '10.14.20.1', dns: '10.14.50.53' });
    L.host('PC-HR', { ip: '10.14.60.10/24', gw: '10.14.60.1', dns: '10.14.50.53' });
    L.host('WEB', { ip: '10.14.50.80/24', gw: '10.14.50.1' });
    L.host('DNS', { ip: '10.14.50.53/24', gw: '10.14.50.1' });
    L.server('WEB', { http: true });
    L.server('DNS', { dns: [{ name: 'portal.gaon.lab', value: '10.14.50.80' }] });
  },
  checks: [
    { id: 'std-applied', title: 'ACL 15 를 SRVGW Gi0/1 out 에 적용', points: 1, type: 'config', device: 'SRVGW', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip access-group 15 out$' },
    { id: 'hr-staff', title: 'PC-STAFF → PC-HR 허용', points: 1, type: 'ping', from: 'PC-STAFF', to: '10.14.60.10' },
    { id: 'hr-guest', title: 'PC-GUEST → PC-HR 차단', points: 2, type: 'ping', from: 'PC-GUEST', to: '10.14.60.10', expect: false },
    { id: 'ext-web', title: 'SRV-POLICY: 서버 대역 www 허용 항목', points: 1, type: 'config', device: 'CORE', match: '^ip access-list extended SRV-POLICY\\n(?: .*\\n)*? permit tcp any 10\\.14\\.50\\.0 0\\.0\\.0\\.255 eq www' },
    { id: 'ext-applied', title: 'SRV-POLICY 를 Gi0/0·Gi0/1 in 에 적용', points: 2, type: 'config', device: 'CORE', match: '^interface GigabitEthernet0/0\\n(?: .*\\n)*? ip access-group SRV-POLICY in\\n[\\s\\S]*^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip access-group SRV-POLICY in$' },
    { id: 'srv-icmp-staff', title: 'PC-STAFF → WEB ping 차단', points: 2, type: 'ping', from: 'PC-STAFF', to: '10.14.50.80', expect: false },
    { id: 'srv-icmp-guest', title: 'PC-GUEST → DNS ping 차단', points: 1, type: 'ping', from: 'PC-GUEST', to: '10.14.50.53', expect: false },
    { id: 'dns-ok', title: 'PC-GUEST nslookup 허용(UDP 53)', points: 2, type: 'show', device: 'PC-GUEST', command: 'nslookup portal.gaon.lab', match: 'Address:\\s+10\\.14\\.50\\.80' },
    { id: 'hr-web', title: 'PC-HR → WEB 는 영향 없음', points: 1, type: 'ping', from: 'PC-HR', to: '10.14.50.80' },
    { id: 'staff-guest', title: 'PC-STAFF → PC-GUEST 허용(마지막 permit)', points: 1, type: 'ping', from: 'PC-STAFF', to: '10.14.20.10' },
    { id: 'vty-admin', title: 'PC-ADMIN → CORE 텔넷 로그인 화면', points: 2, type: 'show', device: 'PC-ADMIN', command: 'telnet 10.14.10.1', match: 'Open\\s+User Access Verification' },
    { id: 'vty-staff', title: 'PC-STAFF → CORE 텔넷 거부', points: 2, type: 'remote', from: 'PC-STAFF', to: '10.14.10.1', proto: 'telnet', expect: false },
    { id: 'vty-guest', title: 'PC-GUEST → CORE 텔넷 거부', points: 1, type: 'remote', from: 'PC-GUEST', to: '10.14.20.1', proto: 'telnet', expect: false },
    { id: 'vty-acl', title: 'vty 에 access-class MGMT-HOSTS', points: 1, type: 'config', device: 'CORE', match: '^line vty 0 4\\n(?: .*\\n)*? access-class MGMT-HOSTS in' },
  ],
  solution: {
    config: {
      SRVGW: `access-list 15 deny 10.14.20.0 0.0.0.255
        access-list 15 permit any
        interface GigabitEthernet0/1
        ip access-group 15 out`,
      CORE: `ip access-list extended SRV-POLICY
        permit tcp any 10.14.50.0 0.0.0.255 eq www
        permit tcp any 10.14.50.0 0.0.0.255 eq 443
        permit udp any host 10.14.50.53 eq domain
        deny ip any 10.14.50.0 0.0.0.255
        permit ip any any
        interface GigabitEthernet0/0
        ip access-group SRV-POLICY in
        interface GigabitEthernet0/1
        ip access-group SRV-POLICY in
        ip access-list standard MGMT-HOSTS
        permit host 10.14.10.100
        line vty 0 4
        password Gaon!vty
        login
        transport input telnet
        access-class MGMT-HOSTS in`,
    },
  },
};
