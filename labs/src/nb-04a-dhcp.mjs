// NB 4-1: 라우터 DHCP 서버, 서버 장비 DHCP, DHCP 릴레이
export default {
  id: 'nb-04a-dhcp',
  title: 'NB 4-1 — 라우터 DHCP와 DHCP 릴레이',
  track: 'NB 라우팅·서비스',
  level: 1,
  minutes: 35,
  topics: ['DHCP 서버(IOS)', 'excluded-address', 'DHCP 풀', 'ip helper-address', '서버 DHCP', 'DNS 옵션'],
  task: `[상황] 누리마켓 본사. 1층 영업 LAN(LAN-A, VLAN 10)은 라우터 GW가 직접 주소를 나눠 주고, 2층 개발 LAN(LAN-B, VLAN 20)은 서버 대역의 SRV 서버가 주소를 나눠 준다. SRV는 사내 DNS도 맡는다. 모든 PC는 DHCP로 주소를 받아야 한다. GW의 인터페이스 주소와 SRV의 주소는 이미 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| GW | Gi0/0 | 10.20.10.1/24 | LAN-A (1층) |
| GW | Gi0/1 | 10.20.20.1/24 | LAN-B (2층) |
| GW | Gi0/2 | 10.20.100.1/24 | 서버 대역 |
| SRV | Fa0 | 10.20.100.5/24, GW 10.20.100.1 | DHCP·DNS 서버 |
| PC-A1, PC-A2 | | DHCP | LAN-A |
| PC-B1, PC-B2 | | DHCP | LAN-B |

[과제]
1. GW에서 LAN-A의 10.20.10.1 ~ 10.20.10.20은 장비용으로 남겨 두고 나눠 주지 않는다.
2. GW에 풀 FLOOR1을 만든다: 네트워크 10.20.10.0/24, 기본 게이트웨이 10.20.10.1, DNS 서버 10.20.100.5.
3. SRV에 DHCP 풀 FLOOR2를 만든다: 게이트웨이 10.20.20.1, DNS 10.20.100.5, 시작 주소 10.20.20.100, 마스크 255.255.255.0, 최대 50개.
4. SRV의 DNS에 intra.nurimarket.example → 10.20.100.5 레코드를 넣는다.
5. LAN-B의 DHCP 요청이 SRV까지 가도록 GW의 LAN-B 인터페이스에 DHCP 릴레이를 설정한다.
6. 풀과 릴레이 설정을 모두 마친 뒤 네 PC의 IP 설정을 DHCP로 바꾼다. (풀을 다 만들기 전에 주소를 받은 PC는 게이트웨이·DNS가 빠진 임대를 받을 수 있다.)

[확인]
- 각 PC의 ipconfig /all에서 주소·게이트웨이·DNS를 확인한다.
- GW의 show ip dhcp binding에서 첫 임대 주소가 10.20.10.21 인지 본다.
- PC-B1에서 ping intra.nurimarket.example이 되는지 확인한다.`,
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
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.20.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.20.100.1 255.255.255.0
      no shutdown`);
    L.host('SRV', { ip: '10.20.100.5/24', gw: '10.20.100.1' });
  },
  checks: [
    { id: 'excl', title: 'GW 제외 범위 10.20.10.1-20', points: 1, type: 'config', device: 'GW', match: '^ip dhcp excluded-address 10\\.20\\.10\\.1 10\\.20\\.10\\.20$' },
    { id: 'pool', title: 'GW 풀 FLOOR1', points: 1, type: 'config', device: 'GW', match: '^ip dhcp pool FLOOR1\\n(?: .*\\n)*? default-router 10\\.20\\.10\\.1' },
    { id: 'a1', title: 'PC-A1 DHCP 주소(LAN-A)', points: 2, type: 'hostIp', device: 'PC-A1', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'a2', title: 'PC-A2 DHCP 주소(LAN-A)', points: 1, type: 'hostIp', device: 'PC-A2', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'binding', title: '첫 임대 주소 10.20.10.21(제외 범위 적용)', points: 2, type: 'show', device: 'GW', command: 'show ip dhcp binding', match: '^10\\.20\\.10\\.21\\s' },
    { id: 'helper', title: 'GW LAN-B 인터페이스 DHCP 릴레이', points: 2, type: 'config', device: 'GW', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip helper-address 10\\.20\\.100\\.5$' },
    { id: 'b1', title: 'PC-B1 DHCP 주소(LAN-B)', points: 2, type: 'hostIp', device: 'PC-B1', dhcp: true, subnet: '10.20.20.0/24' },
    { id: 'b2', title: 'PC-B2 DHCP 주소(LAN-B)', points: 2, type: 'hostIp', device: 'PC-B2', dhcp: true, subnet: '10.20.20.0/24' },
    { id: 'b1-range', title: 'PC-B1 주소가 SRV 풀(10.20.20.100~)에서 옴', points: 1, type: 'show', device: 'PC-B1', command: 'ipconfig /all', match: 'IPv4 Address[. ]*: 10\\.20\\.20\\.1[0-4]\\d' },
    { id: 'a1-dns', title: 'PC-A1이 DNS 10.20.100.5를 받음', points: 1, type: 'show', device: 'PC-A1', command: 'ipconfig /all', match: 'DNS Servers[. ]*:[^\\n]*\\n?\\s*10\\.20\\.100\\.5(?![0-9])' },
    { id: 'dns', title: 'PC-B1 → intra.nurimarket.example', points: 2, type: 'show', device: 'PC-B1', command: 'ping intra.nurimarket.example', match: 'Reply from 10\\.20\\.100\\.5' },
    { id: 'ping-a2', title: 'PC-A2 → SRV', points: 1, type: 'ping', from: 'PC-A2', to: '10.20.100.5' },
  ],
  solution: {
    config: {
      GW: `ip dhcp excluded-address 10.20.10.1 10.20.10.20
        ip dhcp pool FLOOR1
        network 10.20.10.0 255.255.255.0
        default-router 10.20.10.1
        dns-server 10.20.100.5
        interface GigabitEthernet0/1
        ip helper-address 10.20.100.5`,
    },
    hosts: { 'PC-A1': { dhcp: true }, 'PC-A2': { dhcp: true }, 'PC-B1': { dhcp: true }, 'PC-B2': { dhcp: true } },
    servers: {
      SRV: {
        dhcp: [{ name: 'FLOOR2', gateway: '10.20.20.1', dns: '10.20.100.5', start: '10.20.20.100', mask: '255.255.255.0', max: 50 }],
        dns: [{ name: 'intra.nurimarket.example', value: '10.20.100.5' }],
      },
    },
  },
};
