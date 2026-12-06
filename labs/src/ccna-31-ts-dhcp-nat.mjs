// CCNA 31: DHCP·NAT 장애 처리 (증상만 주어짐)
export default {
  id: 'ccna-31-ts-dhcp-nat',
  title: 'CCNA 31 — DHCP·NAT 장애 처리',
  track: 'CCNA',
  level: 3,
  minutes: 45,
  topics: ['장애 처리', 'ip dhcp excluded-address', 'DHCP 풀 옵션', 'ip helper-address', 'ip nat inside/outside', 'NAT 대상 ACL', 'show ip dhcp binding', 'show ip nat translations'],
  task: `[상황] 학원 "새솔아카데미"의 라우터 설정을 새로 넣은 뒤 PC 들이 주소를 받지 못하고 인터넷도 되지 않는다. 아래 설계와 증상을 보고 원인을 찾아 고친다. ISP 라우터와 WEB 서버는 통신사 쪽 장비이므로 수정하지 않는다. 라우터 인터페이스 주소와 정적 경로는 설계대로 들어가 있다. PC 는 모두 DHCP 를 쓴다.

[설계]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| EDGE | Gi0/0 | 192.168.31.1/24 | 1층 LAN-A (SW-A, PC-A1·PC-A2) |
| EDGE | Gi0/1 | 10.31.0.1/30 | BR 쪽 |
| EDGE | Gi0/2 | 198.51.100.2/30 | ISP 쪽, 공인 주소 |
| BR | Gi0/0 | 10.31.0.2/30 | EDGE 쪽 |
| BR | Gi0/1 | 192.168.32.1/24 | 2층 LAN-B (SW-B, PC-B1) |
| ISP | Gi0/0 | 198.51.100.1/30 | |
| WEB | | 203.0.113.80/24 | 인터넷 웹 서버(HTTP) |

- DHCP 서버는 EDGE 하나다. 풀 LAN-A(192.168.31.0/24, 게이트웨이 192.168.31.1), 풀 LAN-B(192.168.32.0/24, 게이트웨이 192.168.32.1). 두 LAN 모두 .1 ~ .20 은 장비용으로 남겨 두고 DHCP 로 주지 않는다.
- BR 은 LAN-B 의 DHCP 요청을 EDGE(10.31.0.1)로 중계한다.
- EDGE 는 두 LAN 을 Gi0/2 주소 하나로 PAT 변환한다. 변환 대상은 표준 ACL 1 로 정한다(192.168.31.0/24, 192.168.32.0/24). EDGE 의 LAN 쪽 두 인터페이스는 NAT inside, ISP 쪽은 NAT outside 다.

[신고된 증상]
1. 1층 PC 들의 ipconfig 에 169.254.x.x 주소가 보인다. EDGE 의 show ip dhcp pool 에서 LAN-A 풀은 존재한다.
2. 2층 PC-B1 도 169.254.x.x 주소를 받는다. 예전 장비에서는 주소는 받았지만 게이트웨이로 ping 이 안 되던 때가 있었다고 한다.
3. EDGE 에서 WEB(203.0.113.80)으로 ping 은 되지만, 사내 어느 PC 에서도 WEB 에 닿지 않는다. show ip nat translations 가 비어 있다.

[과제]
- 원인을 모두 찾아 설계대로 고친다. 증상 하나에 원인이 둘 이상일 수 있고, 하나를 고쳐야 다음 원인이 드러나기도 한다.
- DHCP 풀이나 중계 설정을 고친 뒤에는 PC 에서 ipconfig /renew 로 주소를 다시 받는다. 이미 잘못 나간 임대는 EDGE 에서 clear ip dhcp binding 으로 지운 뒤 다시 받는다.
- PC 에 고정 주소를 넣어 우회하지 않는다.

[확인]
- 세 PC 가 자기 LAN 의 .21 이후 주소와 올바른 게이트웨이를 받는다.
- PC-A1, PC-B1 에서 WEB 으로 ping, 웹 접속(TCP 80) 성공
- EDGE 의 show ip nat translations 에 두 LAN 주소의 변환 항목이 보인다.`,
  build(L) {
    L.dev('router', 'ISP', 760, 90);
    L.dev('server', 'WEB', 960, 90);
    L.dev('router', 'EDGE', 500, 90);
    L.dev('router', 'BR', 500, 330);
    L.dev('switch', 'SW-A', 240, 90);
    L.dev('switch', 'SW-B', 500, 480);
    L.dev('pc', 'PC-A1', 120, 270);
    L.dev('pc', 'PC-A2', 300, 270);
    L.dev('pc', 'PC-B1', 500, 640);
    L.link('EDGE', 'Gi0/2', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'WEB', 'Fa0');
    L.link('EDGE', 'Gi0/0', 'SW-A', 'Gi0/1');
    L.link('EDGE', 'Gi0/1', 'BR', 'Gi0/0');
    L.link('BR', 'Gi0/1', 'SW-B', 'Gi0/1');
    L.link('PC-A1', 'Fa0', 'SW-A', 'Fa0/1');
    L.link('PC-A2', 'Fa0', 'SW-A', 'Fa0/2');
    L.link('PC-B1', 'Fa0', 'SW-B', 'Fa0/1');
    L.cfg('SW-A', 'hostname SW-A');
    L.cfg('SW-B', 'hostname SW-B');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.1 255.255.255.0
      no shutdown`);
    // 장애 1: 제외 범위가 LAN-A 전체를 덮음
    // 장애 3: LAN-B 풀 게이트웨이 오타
    // 장애 4: Gi0/2 가 NAT inside 로 잘못 들어감
    // 장애 5: ACL 1 의 LAN-B 항목 오타(23 ↔ 32)
    L.cfg('EDGE', `hostname EDGE
      ip dhcp excluded-address 192.168.31.1 192.168.31.254
      ip dhcp excluded-address 192.168.32.1 192.168.32.20
      ip dhcp pool LAN-A
      network 192.168.31.0 255.255.255.0
      default-router 192.168.31.1
      ip dhcp pool LAN-B
      network 192.168.32.0 255.255.255.0
      default-router 192.168.32.254
      access-list 1 permit 192.168.31.0 0.0.0.255
      access-list 1 permit 192.168.23.0 0.0.0.255
      interface GigabitEthernet0/0
      ip address 192.168.31.1 255.255.255.0
      ip nat inside
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.31.0.1 255.255.255.252
      ip nat inside
      no shutdown
      interface GigabitEthernet0/2
      ip address 198.51.100.2 255.255.255.252
      ip nat inside
      no shutdown
      ip nat inside source list 1 interface GigabitEthernet0/2 overload
      ip route 0.0.0.0 0.0.0.0 198.51.100.1
      ip route 192.168.32.0 255.255.255.0 10.31.0.2`);
    // 장애 2: helper 주소 오타
    L.cfg('BR', `hostname BR
      interface GigabitEthernet0/0
      ip address 10.31.0.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 192.168.32.1 255.255.255.0
      ip helper-address 10.31.0.5
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.31.0.1`);
    L.host('WEB', { ip: '203.0.113.80/24', gw: '203.0.113.1' });
    L.server('WEB', { http: true });
    for (const p of ['PC-A1', 'PC-A2', 'PC-B1']) L.host(p, { dhcp: true });
  },
  checks: [
    { id: 'dhcp-a1', title: 'PC-A1 DHCP 주소(LAN-A)', points: 2, type: 'hostIp', device: 'PC-A1', dhcp: true, subnet: '192.168.31.0/24' },
    { id: 'dhcp-a2', title: 'PC-A2 DHCP 주소(LAN-A)', points: 1, type: 'hostIp', device: 'PC-A2', dhcp: true, subnet: '192.168.31.0/24' },
    { id: 'excluded', title: 'LAN-A 첫 임대 주소가 .21 (제외 범위 .1~.20)', points: 1, type: 'show', device: 'EDGE', command: 'show ip dhcp binding', match: '^192\\.168\\.31\\.21\\s' },
    { id: 'dhcp-b1', title: 'PC-B1 DHCP 주소(LAN-B, 중계)', points: 2, type: 'hostIp', device: 'PC-B1', dhcp: true, subnet: '192.168.32.0/24' },
    { id: 'helper', title: 'BR Gi0/1 helper-address 10.31.0.1', points: 1, type: 'config', device: 'BR', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip helper-address 10\\.31\\.0\\.1$' },
    { id: 'gw-b1', title: 'PC-B1 이 게이트웨이 192.168.32.1 을 받음', points: 2, type: 'show', device: 'PC-B1', command: 'ipconfig', match: 'Default Gateway[. ]*: 192\\.168\\.32\\.1\\s*$' },
    { id: 'nat-outside', title: 'EDGE Gi0/2 NAT outside', points: 1, type: 'config', device: 'EDGE', match: '^interface GigabitEthernet0/2\\n(?: .*\\n)*? ip nat outside$' },
    { id: 'nat-inside', title: 'EDGE Gi0/0·Gi0/1 NAT inside 유지', points: 1, type: 'config', device: 'EDGE', match: '^interface GigabitEthernet0/0\\n(?: .*\\n)*? ip nat inside\\n[\\s\\S]*^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip nat inside\\n' },
    { id: 'web-a1', title: 'PC-A1 → WEB 웹 접속(TCP 80)', points: 2, type: 'tcp', from: 'PC-A1', to: '203.0.113.80', port: 80 },
    { id: 'ping-a2', title: 'PC-A2 → WEB ping', points: 1, type: 'ping', from: 'PC-A2', to: '203.0.113.80' },
    { id: 'ping-b1', title: 'PC-B1 → WEB ping', points: 2, type: 'ping', from: 'PC-B1', to: '203.0.113.80' },
    { id: 'xlate-b', title: 'LAN-B PC 의 ping 이 PAT 로 변환됨', points: 1, type: 'show', device: 'EDGE', command: 'show ip nat translations', match: 'icmp\\s+198\\.51\\.100\\.2:\\d+\\s+192\\.168\\.32\\.\\d+:\\d+' },
    { id: 'internal', title: 'PC-B1 → PC-A1 (사내)', points: 1, type: 'ping', from: 'PC-B1', toHost: 'PC-A1' },
  ],
  solution: {
    config: {
      EDGE: `ip dhcp excluded-address 192.168.31.1 192.168.31.20
        no ip dhcp excluded-address 192.168.31.1 192.168.31.254
        ip dhcp pool LAN-B
        default-router 192.168.32.1
        no access-list 1
        access-list 1 permit 192.168.31.0 0.0.0.255
        access-list 1 permit 192.168.32.0 0.0.0.255
        interface GigabitEthernet0/2
        no ip nat inside
        ip nat outside`,
      BR: `interface GigabitEthernet0/1
        no ip helper-address 10.31.0.5
        ip helper-address 10.31.0.1`,
    },
    hosts: { 'PC-A1': { dhcp: true }, 'PC-A2': { dhcp: true }, 'PC-B1': { dhcp: true } },
  },
};
