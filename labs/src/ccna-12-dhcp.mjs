// CCNA 12: 라우터 DHCP 서버, 서버 장비 DHCP, DHCP 릴레이
export default {
  id: 'ccna-12-dhcp',
  title: 'CCNA 12 — 라우터 DHCP와 DHCP 릴레이',
  track: 'CCNA',
  level: 1,
  minutes: 35,
  topics: ['DHCP 서버(IOS)', 'excluded-address', 'DHCP 풀', 'ip helper-address', '서버 DHCP', 'DNS 옵션'],
  task: `[상황] 3층짜리 사무실 건물. 1층 LAN(LAN-A)은 라우터 GW 가 직접 주소를 나눠 주고, 2층 LAN(LAN-B)은 서버실의 SRV 서버가 주소를 나눠 준다. SRV 는 사내 DNS 도 맡는다. 모든 PC 는 DHCP 로 주소를 받아야 한다. GW 의 인터페이스 주소와 SRV 의 주소는 이미 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| GW | Gi0/0 | 10.30.1.1/24 | LAN-A (1층) |
| GW | Gi0/1 | 10.30.2.1/24 | LAN-B (2층) |
| GW | Gi0/2 | 10.30.9.1/24 | 서버실 |
| SRV | Fa0 | 10.30.9.5/24, GW 10.30.9.1 | DHCP·DNS 서버 |
| PC-A1, PC-A2 | | DHCP | LAN-A |
| PC-B1, PC-B2 | | DHCP | LAN-B |

[과제]
1. GW 에서 LAN-A 의 10.30.1.1 ~ 10.30.1.20 은 장비용으로 남겨 두고 나눠 주지 않는다.
2. GW 에 풀 FLOOR1 을 만든다: 네트워크 10.30.1.0/24, 기본 게이트웨이 10.30.1.1, DNS 서버 10.30.9.5.
3. SRV 에 DHCP 풀 FLOOR2 를 만든다: 게이트웨이 10.30.2.1, DNS 10.30.9.5, 시작 주소 10.30.2.100, 마스크 255.255.255.0, 최대 50개.
4. SRV 의 DNS 에 intra.mulberry.lab → 10.30.9.5 레코드를 넣는다.
5. LAN-B 의 DHCP 요청이 SRV 까지 가도록 GW 의 LAN-B 인터페이스에 DHCP 릴레이를 설정한다.
6. 풀과 릴레이 설정을 모두 마친 뒤 네 PC 의 IP 설정을 DHCP 로 바꾼다. (풀을 다 만들기 전에 주소를 받은 PC 는 게이트웨이·DNS 가 빠진 임대를 받을 수 있다.)

[확인]
- 각 PC 의 ipconfig /all 에서 주소·게이트웨이·DNS 를 확인한다.
- GW 의 show ip dhcp binding 에서 첫 임대 주소가 10.30.1.21 인지 본다.
- PC-B1 에서 ping intra.mulberry.lab 이 되는지 확인한다.`,
  build(L) {
    L.dev('router', 'GW', 500, 120);
    L.dev('server', 'SRV', 800, 120);
    L.dev('switch', 'SW-A', 280, 330);
    L.dev('switch', 'SW-B', 720, 330);
    L.dev('pc', 'PC-A1', 180, 520);
    L.dev('pc', 'PC-A2', 380, 520);
    L.dev('pc', 'PC-B1', 620, 520);
    L.dev('pc', 'PC-B2', 820, 520);
    L.link('GW', 'Gi0/2', 'SRV', 'Fa0');
    L.link('GW', 'Gi0/0', 'SW-A', 'Gi0/1');
    L.link('GW', 'Gi0/1', 'SW-B', 'Gi0/1');
    L.link('PC-A1', 'Fa0', 'SW-A', 'Fa0/1');
    L.link('PC-A2', 'Fa0', 'SW-A', 'Fa0/2');
    L.link('PC-B1', 'Fa0', 'SW-B', 'Fa0/1');
    L.link('PC-B2', 'Fa0', 'SW-B', 'Fa0/2');
    L.cfg('GW', `hostname GW
      interface GigabitEthernet0/0
      ip address 10.30.1.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.30.2.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.30.9.1 255.255.255.0
      no shutdown`);
    L.host('SRV', { ip: '10.30.9.5/24', gw: '10.30.9.1' });
  },
  checks: [
    { id: 'excl', title: 'GW 제외 범위 10.30.1.1-20', points: 1, type: 'config', device: 'GW', match: '^ip dhcp excluded-address 10\\.30\\.1\\.1 10\\.30\\.1\\.20$' },
    { id: 'pool', title: 'GW 풀 FLOOR1', points: 1, type: 'config', device: 'GW', match: '^ip dhcp pool FLOOR1\\n(?: .*\\n)*? default-router 10\\.30\\.1\\.1' },
    { id: 'a1', title: 'PC-A1 DHCP 주소(LAN-A)', points: 2, type: 'hostIp', device: 'PC-A1', dhcp: true, subnet: '10.30.1.0/24' },
    { id: 'a2', title: 'PC-A2 DHCP 주소(LAN-A)', points: 1, type: 'hostIp', device: 'PC-A2', dhcp: true, subnet: '10.30.1.0/24' },
    { id: 'binding', title: '첫 임대 주소 10.30.1.21(제외 범위 적용)', points: 2, type: 'show', device: 'GW', command: 'show ip dhcp binding', match: '^10\\.30\\.1\\.21\\s' },
    { id: 'helper', title: 'GW LAN-B 인터페이스 DHCP 릴레이', points: 2, type: 'config', device: 'GW', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip helper-address 10\\.30\\.9\\.5$' },
    { id: 'b1', title: 'PC-B1 DHCP 주소(LAN-B)', points: 2, type: 'hostIp', device: 'PC-B1', dhcp: true, subnet: '10.30.2.0/24' },
    { id: 'b2', title: 'PC-B2 DHCP 주소(LAN-B)', points: 2, type: 'hostIp', device: 'PC-B2', dhcp: true, subnet: '10.30.2.0/24' },
    { id: 'b1-range', title: 'PC-B1 주소가 SRV 풀(10.30.2.100~)에서 옴', points: 1, type: 'show', device: 'PC-B1', command: 'ipconfig /all', match: 'IPv4 Address[. ]*: 10\\.30\\.2\\.1[0-4]\\d' },
    { id: 'a1-dns', title: 'PC-A1 이 DNS 10.30.9.5 를 받음', points: 1, type: 'show', device: 'PC-A1', command: 'ipconfig /all', match: 'DNS Servers[. ]*:[^\\n]*\\n?\\s*10\\.30\\.9\\.5' },
    { id: 'dns', title: 'PC-B1 → intra.mulberry.lab', points: 2, type: 'show', device: 'PC-B1', command: 'ping intra.mulberry.lab', match: 'Reply from 10\\.30\\.9\\.5' },
    { id: 'ping-a2', title: 'PC-A2 → SRV', points: 1, type: 'ping', from: 'PC-A2', to: '10.30.9.5' },
  ],
  solution: {
    config: {
      GW: `ip dhcp excluded-address 10.30.1.1 10.30.1.20
        ip dhcp pool FLOOR1
        network 10.30.1.0 255.255.255.0
        default-router 10.30.1.1
        dns-server 10.30.9.5
        interface GigabitEthernet0/1
        ip helper-address 10.30.9.5`,
    },
    hosts: { 'PC-A1': { dhcp: true }, 'PC-A2': { dhcp: true }, 'PC-B1': { dhcp: true }, 'PC-B2': { dhcp: true } },
    servers: {
      SRV: {
        dhcp: [{ name: 'FLOOR2', gateway: '10.30.2.1', dns: '10.30.9.5', start: '10.30.2.100', mask: '255.255.255.0', max: 50 }],
        dns: [{ name: 'intra.mulberry.lab', value: '10.30.9.5' }],
      },
    },
  },
};
