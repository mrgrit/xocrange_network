// NB 6-2: 표준·확장·이름 ACL과 VTY access-class
export default {
  id: 'nb-06b-acl',
  title: 'NB 6-2 — 표준·확장·이름 ACL과 VTY 접근 제한',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 45,
  topics: ['표준 ACL', '확장 ACL', '이름 ACL', 'ACL 배치 원칙', 'access-class', 'Telnet'],
  task: `[상황] 누리마켓 본사망에 보안 정책을 적용한다. 서버 대역은 웹과 DNS만 열고, 경영지원팀 LAN은 게스트가 들어갈 수 없게 막고, 라우터 원격 접속은 관리자 PC 한 대로만 제한한다. 주소와 정적 경로는 모두 설정되어 있어 지금은 모든 PC가 서로 통신된다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| CORE | Gi0/0 | 10.20.10.1/24 | 직원 LAN(영업 VLAN 10) |
| CORE | Gi0/1 | 10.20.40.1/24 | 게스트 LAN(손님 VLAN 40) |
| CORE | Gi0/2 | 10.255.0.1/30 | SRVGW 쪽 |
| SRVGW | Gi0/2 | 10.255.0.2/30 | CORE 쪽 |
| SRVGW | Gi0/0 | 10.20.100.1/24 | 서버 대역 |
| SRVGW | Gi0/1 | 10.20.30.1/24 | 경영지원팀 LAN(VLAN 30) |
| PC-STAFF | | 10.20.10.10/24 | 직원 |
| PC-ADMIN | | 10.20.10.100/24 | 관리자 |
| PC-GUEST | | 10.20.40.10/24 | 게스트 |
| PC-HR | | 10.20.30.10/24 | 경영지원팀 |
| WEB | | 10.20.100.80/24 | 웹 서버 |
| DNS | | 10.20.100.53/24 | portal.nurimarket.example → 10.20.100.80 |

[과제]
1. (표준 ACL, 목적지 가까이) SRVGW에 번호 ACL 15를 만든다: 게스트 LAN 10.20.40.0/24를 거부하고 나머지는 모두 허용. 경영지원팀 LAN으로 나가는 인터페이스에 적용한다.
2. (이름 확장 ACL, 출발지 가까이) CORE에 SRV-POLICY를 다음 순서로 만든다.
   - 서버 대역 10.20.100.0/24로 가는 TCP www(80) 허용
   - 서버 대역으로 가는 TCP 443 허용
   - DNS 서버 10.20.100.53으로 가는 UDP domain(53) 허용
   - 서버 대역으로 가는 나머지 IP 거부
   - 그 밖의 모든 IP 허용
   직원 LAN과 게스트 LAN 인터페이스의 들어오는 방향에 적용한다.
3. (VTY) CORE의 vty 0 4에 암호 Nuri!vty와 로그인을 걸고 텔넷만 허용한다. 이름 표준 ACL MGMT-HOSTS로 PC-ADMIN(10.20.10.100)만 허용하고 access-class로 vty에 건다.

[확인]
- PC-STAFF → PC-HR은 되고, PC-GUEST → PC-HR은 막힌다.
- PC-STAFF·PC-GUEST에서 서버로 ping은 막히지만 nslookup portal.nurimarket.example은 답이 온다. PC-HR → WEB ping은 된다(정책 대상 아님).
- PC-STAFF → PC-GUEST 통신은 그대로 된다.
- PC-ADMIN에서 telnet 10.20.10.1은 열리고, PC-STAFF·PC-GUEST에서는 거부된다.
- show access-lists로 적중 수를 본다.`,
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
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.40.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      ip route 10.20.100.0 255.255.255.0 10.255.0.2
      ip route 10.20.30.0 255.255.255.0 10.255.0.2`);
    L.cfg('SRVGW', `hostname SRVGW
      interface GigabitEthernet0/0
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.30.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      ip route 10.20.10.0 255.255.255.0 10.255.0.1
      ip route 10.20.40.0 255.255.255.0 10.255.0.1`);
    L.host('PC-STAFF', { ip: '10.20.10.10/24', gw: '10.20.10.1', dns: '10.20.100.53' });
    L.host('PC-ADMIN', { ip: '10.20.10.100/24', gw: '10.20.10.1', dns: '10.20.100.53' });
    L.host('PC-GUEST', { ip: '10.20.40.10/24', gw: '10.20.40.1', dns: '10.20.100.53' });
    L.host('PC-HR', { ip: '10.20.30.10/24', gw: '10.20.30.1', dns: '10.20.100.53' });
    L.host('WEB', { ip: '10.20.100.80/24', gw: '10.20.100.1' });
    L.host('DNS', { ip: '10.20.100.53/24', gw: '10.20.100.1' });
    L.server('WEB', { http: true });
    L.server('DNS', { dns: [{ name: 'portal.nurimarket.example', value: '10.20.100.80' }] });
  },
  checks: [
    { id: 'std-applied', title: 'ACL 15를 SRVGW Gi0/1 out에 적용', points: 1, type: 'config', device: 'SRVGW', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip access-group 15 out$' },
    { id: 'hr-staff', title: 'PC-STAFF → PC-HR 허용', points: 1, type: 'ping', from: 'PC-STAFF', to: '10.20.30.10' },
    { id: 'hr-guest', title: 'PC-GUEST → PC-HR 차단', points: 2, type: 'ping', from: 'PC-GUEST', to: '10.20.30.10', expect: false },
    { id: 'ext-web', title: 'SRV-POLICY: 서버 대역 www 허용 항목', points: 1, type: 'config', device: 'CORE', match: '^ip access-list extended SRV-POLICY\\n(?: .*\\n)*? permit tcp any 10\\.20\\.100\\.0 0\\.0\\.0\\.255 eq www' },
    { id: 'ext-applied', title: 'SRV-POLICY를 Gi0/0·Gi0/1 in에 적용', points: 2, type: 'config', device: 'CORE', match: '^interface GigabitEthernet0/0\\n(?: .*\\n)*? ip access-group SRV-POLICY in\\n[\\s\\S]*^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip access-group SRV-POLICY in$' },
    { id: 'srv-icmp-staff', title: 'PC-STAFF → WEB ping 차단', points: 2, type: 'ping', from: 'PC-STAFF', to: '10.20.100.80', expect: false },
    { id: 'srv-icmp-guest', title: 'PC-GUEST → DNS ping 차단', points: 1, type: 'ping', from: 'PC-GUEST', to: '10.20.100.53', expect: false },
    { id: 'dns-ok', title: 'PC-GUEST nslookup 허용(UDP 53)', points: 2, type: 'show', device: 'PC-GUEST', command: 'nslookup portal.nurimarket.example', match: 'Address:\\s+10\\.20\\.100\\.80' },
    { id: 'hr-web', title: 'PC-HR → WEB는 영향 없음', points: 1, type: 'ping', from: 'PC-HR', to: '10.20.100.80' },
    { id: 'staff-guest', title: 'PC-STAFF → PC-GUEST 허용(마지막 permit)', points: 1, type: 'ping', from: 'PC-STAFF', to: '10.20.40.10' },
    { id: 'vty-admin', title: 'PC-ADMIN → CORE 텔넷 로그인 화면', points: 2, type: 'show', device: 'PC-ADMIN', command: 'telnet 10.20.10.1', match: 'Open\\s+User Access Verification' },
    { id: 'vty-staff', title: 'PC-STAFF → CORE 텔넷 거부', points: 2, type: 'remote', from: 'PC-STAFF', to: '10.20.10.1', proto: 'telnet', expect: false },
    { id: 'vty-guest', title: 'PC-GUEST → CORE 텔넷 거부', points: 1, type: 'remote', from: 'PC-GUEST', to: '10.20.40.1', proto: 'telnet', expect: false },
    { id: 'vty-acl', title: 'vty에 access-class MGMT-HOSTS', points: 1, type: 'config', device: 'CORE', match: '^line vty 0 4\\n(?: .*\\n)*? access-class MGMT-HOSTS in' },
  ],
  solution: {
    config: {
      SRVGW: `access-list 15 deny 10.20.40.0 0.0.0.255
        access-list 15 permit any
        interface GigabitEthernet0/1
        ip access-group 15 out`,
      CORE: `ip access-list extended SRV-POLICY
        permit tcp any 10.20.100.0 0.0.0.255 eq www
        permit tcp any 10.20.100.0 0.0.0.255 eq 443
        permit udp any host 10.20.100.53 eq domain
        deny ip any 10.20.100.0 0.0.0.255
        permit ip any any
        interface GigabitEthernet0/0
        ip access-group SRV-POLICY in
        interface GigabitEthernet0/1
        ip access-group SRV-POLICY in
        ip access-list standard MGMT-HOSTS
        permit host 10.20.10.100
        line vty 0 4
        password Nuri!vty
        login
        transport input telnet
        access-class MGMT-HOSTS in`,
    },
  },
};
