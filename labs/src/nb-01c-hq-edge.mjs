// NB 1-3: 누리마켓 경계 라우터 HQ-R1을 붙이고 정적 경로(요약·ECMP·기본 경로)로 잇는다
// 누리마켓 랩 사슬의 첫 랩: nb-01c → nb-03c → nb-04b → nb-05b → nb-06c → nb-07b → nb-08b.
// 다음 랩은 이 랩의 build + solution 위에서 시작한다. 시작 토폴로지(n1 축소판)를 바꾸면 사슬 전체를 다시 시험한다.

const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;

export default {
  id: 'nb-01c-hq-edge',
  title: 'NB 1-3 — 누리마켓 경계 라우터 붙이기',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 35,
  topics: ['정적 경로', '요약 경로', '기본 경로', 'ECMP', 'L3 스위치 라우티드 포트', 'show ip route <주소>'],
  task: `[상황] 누리마켓 본사에 인터넷 회선을 받을 경계 라우터 HQ-R1이 들어왔다. 분배 스위치 HQ-D1·HQ-D2는 각자 라우티드 포트 Gi0/1로 HQ-R1에 연결되어 있고, 부서 VLAN의 SVI와 IP 라우팅은 이미 켜져 있다. 지금은 HQ-D1이 모든 부서 VLAN의 게이트웨이(.1)이고, HQ-D2는 실주소 .3을 갖고 있다. 동적 라우팅 없이 정적 경로만으로 본사 대역이 HQ-R1까지, HQ-R1이 ISP1까지 닿게 한다. ISP1·INET은 통신사 장비이므로 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 연결 |
|---|---|---|---|
| HQ-R1 | Gi0/0 | 10.255.0.1/30 | HQ-D1 Gi0/1 (10.255.0.2) |
| HQ-R1 | Gi0/1 | 10.255.0.5/30 | HQ-D2 Gi0/1 (10.255.0.6) |
| HQ-R1 | Gi0/2 | 203.0.113.2/30 | ISP1 Gi0/0 (203.0.113.1) |
| HQ-R1 | Loopback0 | 10.0.20.1/32 | |
| HQ-D1 / HQ-D2 | Loopback0 | 10.0.20.2/32 / 10.0.20.3/32 | |
| HQ-D1 / HQ-D2 | Vlan10·20·30·40·99 | 10.20.v.1 / 10.20.v.3 (/24) | v = VLAN 번호 |
| PC-10 | | 10.20.10.21/24, GW 10.20.10.1 | 영업 VLAN 10 |
| PC-20 | | 10.20.20.21/24, GW 10.20.20.1 | 개발 VLAN 20 |
| INET | | 203.0.113.200 | ISP1 뒤 인터넷 시험 서버 |

[과제]
1. HQ-D1과 HQ-D2에 HQ-R1 쪽 기본 경로를 넣는다.
2. HQ-R1에 본사 대역 전체(10.20.0.0/16)를 가리키는 경로를 하나의 요약 경로로 넣는다. 다음 홉은 HQ-D1과 HQ-D2 두 개로 해서 두 분배 스위치를 함께 쓴다. VLAN별 /24 경로는 넣지 않는다.
3. HQ-R1에 ISP1 쪽 기본 경로를 넣는다.
4. PC에서 HQ-R1의 바깥 주소(203.0.113.2)와 INET(203.0.113.200)으로 ping 해 본다.

[확인]
- HQ-R1에서 show ip route 10.20.10.0을 실행해, 어떤 경로가 선택되고 다음 홉이 몇 개인지 본다.
- HQ-D1에서 show ip route static으로 기본 경로를 본다.
- PC-10 → 203.0.113.2는 성공해야 한다. PC-10 → INET은 실패한다. ISP1의 라우팅 표에 무엇이 없어서인지 생각해 본다(5장에서 해결한다).`,
  build(L) {
    L.dev('server', 'INET', 820, 60);
    L.dev('router', 'ISP1', 600, 60);
    L.dev('router', 'HQ-R1', 400, 170);
    L.dev('l3switch', 'HQ-D1', 240, 310);
    L.dev('l3switch', 'HQ-D2', 560, 310);
    L.dev('switch', 'HQ-A1', 400, 450);
    L.dev('pc', 'PC-10', 220, 620);
    L.dev('pc', 'PC-20', 340, 620);
    L.link('ISP1', 'Gi0/1', 'INET', 'Fa0');
    L.link('ISP1', 'Gi0/0', 'HQ-R1', 'Gi0/2');
    L.link('HQ-R1', 'Gi0/0', 'HQ-D1', 'Gi0/1');
    L.link('HQ-R1', 'Gi0/1', 'HQ-D2', 'Gi0/1');
    L.link('HQ-D1', 'Gi0/2', 'HQ-A1', 'Gi0/1');
    L.link('HQ-D2', 'Gi0/2', 'HQ-A1', 'Gi0/2');
    L.link('PC-10', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('PC-20', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.cfg('ISP1', `hostname ISP1
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.193 255.255.255.192
      no shutdown`);
    L.host('INET', { ip: '203.0.113.200/26', gw: '203.0.113.193' });
    L.server('INET', { http: true, dns: [{ name: 'www.nurimarket.example', value: '192.0.2.10' }] });
    L.cfg('HQ-A1', `hostname HQ-A1
      vlan 10
      name SALES
      vlan 20
      name DEV
      vlan 30
      name OFFICE
      vlan 40
      name GUEST
      vlan 99
      name MGMT
      interface range GigabitEthernet0/1 - 2
      switchport mode trunk
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 10
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 20
      interface FastEthernet0/3
      switchport mode access
      switchport access vlan 30
      interface FastEthernet0/4
      switchport mode access
      switchport access vlan 40
      interface FastEthernet0/5
      switchport mode access
      switchport access vlan 30
      interface FastEthernet0/6
      switchport mode access
      switchport access vlan 99`);
    for (const [d, me, lo, up, roots, sec] of [
      ['HQ-D1', 1, 2, '10.255.0.2', '10,30,99', '20,40'],
      ['HQ-D2', 3, 3, '10.255.0.6', '20,40', '10,30,99'],
    ]) {
      L.cfg(d, `hostname ${d}
        ip routing
        vlan 10
        name SALES
        vlan 20
        name DEV
        vlan 30
        name OFFICE
        vlan 40
        name GUEST
        vlan 99
        name MGMT
        spanning-tree vlan ${roots} root primary
        spanning-tree vlan ${sec} root secondary
        interface GigabitEthernet0/1
        no switchport
        ip address ${up} 255.255.255.252
        no shutdown
        interface GigabitEthernet0/2
        switchport mode trunk
        interface Loopback0
        ip address 10.0.20.${lo} 255.255.255.255
        ${[10, 20, 30, 40, 99].map((v) => `interface Vlan${v}\nip address 10.20.${v}.${me} 255.255.255.0\nno shutdown`).join('\n')}`);
    }
    L.cfg('HQ-R1', `hostname HQ-R1
      interface GigabitEthernet0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 10.0.20.1 255.255.255.255`);
    L.host('PC-10', { ip: '10.20.10.21/24', gw: '10.20.10.1' });
    L.host('PC-20', { ip: '10.20.20.21/24', gw: '10.20.20.1' });
  },
  checks: [
    { id: 'd1-default', title: 'HQ-D1 정적 기본 경로', points: 2, type: 'route', device: 'HQ-D1', prefix: '0.0.0.0/0', code: 'S' },
    { id: 'd2-default', title: 'HQ-D2 정적 기본 경로', points: 2, type: 'route', device: 'HQ-D2', prefix: '0.0.0.0/0', code: 'S' },
    { id: 'd1-next', title: 'HQ-D1 기본 경로 다음 홉 = HQ-R1', points: 1, type: 'show', device: 'HQ-D1', command: 'show ip route 0.0.0.0', match: '10\\.255\\.0\\.1, via GigabitEthernet0/1' },
    { id: 'd2-next', title: 'HQ-D2 기본 경로 다음 홉 = HQ-R1', points: 1, type: 'show', device: 'HQ-D2', command: 'show ip route 0.0.0.0', match: '10\\.255\\.0\\.5, via GigabitEthernet0/1' },
    { id: 'summary', title: 'HQ-R1 요약 경로 10.20.0.0/16', points: 2, type: 'route', device: 'HQ-R1', prefix: '10.20.0.0/16', code: 'S' },
    { id: 'ecmp', title: 'HQ-R1 요약 경로의 다음 홉 두 개(HQ-D1·HQ-D2)', points: 3, type: 'show', device: 'HQ-R1', command: 'show ip route 10.20.10.0', match: all('Routing entry for 10\\.20\\.0\\.0/16', '10\\.255\\.0\\.2, via GigabitEthernet0/0', '10\\.255\\.0\\.6, via GigabitEthernet0/1') },
    { id: 'no-24', title: 'HQ-R1에 VLAN별 /24 정적 경로 없음', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip route static', match: '^S\\s+10\\.20\\.\\d+\\.0/24', absent: true },
    { id: 'r1-default', title: 'HQ-R1 기본 경로 → ISP1', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip route static', match: '^S\\*\\s+0\\.0\\.0\\.0/0 \\[1/0\\] via 203\\.0\\.113\\.1' },
    { id: 'p10-out', title: 'PC-10 → HQ-R1 바깥 주소 203.0.113.2', points: 2, type: 'ping', from: 'PC-10', to: '203.0.113.2' },
    { id: 'p20-out', title: 'PC-20 → HQ-R1 바깥 주소 203.0.113.2', points: 2, type: 'ping', from: 'PC-20', to: '203.0.113.2' },
    { id: 'p20-lo', title: 'PC-20 → HQ-R1 Loopback0', points: 1, type: 'ping', from: 'PC-20', to: '10.0.20.1' },
    { id: 'isp-untouched', title: 'ISP1에 사설 대역 경로를 넣지 않음', points: 1, type: 'show', device: 'ISP1', command: 'show ip route', match: '\\b10\\.\\d+\\.\\d+\\.\\d+', absent: true },
  ],
  solution: {
    config: {
      'HQ-D1': 'ip route 0.0.0.0 0.0.0.0 10.255.0.1',
      'HQ-D2': 'ip route 0.0.0.0 0.0.0.0 10.255.0.5',
      'HQ-R1': `ip route 10.20.0.0 255.255.0.0 10.255.0.2
        ip route 10.20.0.0 255.255.0.0 10.255.0.6
        ip route 0.0.0.0 0.0.0.0 203.0.113.1`,
    },
  },
};
