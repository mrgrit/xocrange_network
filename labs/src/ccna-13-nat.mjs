// CCNA 13: 정적 NAT 과 PAT
export default {
  id: 'ccna-13-nat',
  title: 'CCNA 13 — 정적 NAT 와 PAT(overload)',
  track: 'CCNA',
  level: 2,
  minutes: 35,
  topics: ['NAT inside/outside', '정적 NAT', 'PAT(overload)', '표준 ACL', 'show ip nat translations'],
  task: `[상황] 작은 디자인 스튜디오가 ISP 와 198.51.100.0/30 회선으로 연결되어 있고, 서버 공개용으로 공인 주소 블록 203.0.113.16/29 를 따로 받았다(ISP 가 이 블록을 BORDER 쪽으로 라우팅해 준다). 사내 LAN 은 사설 주소를 쓰고, 경계 라우터 BORDER 에서 주소 변환을 한다. 사내 포트폴리오 웹 서버(WEB-IN)는 외부에서 고정 공인 주소로 접속할 수 있어야 하고, 나머지 PC 는 라우터 바깥 인터페이스 주소 하나를 함께 쓴다. ISP 라우터와 외부 PC(REMOTE)는 수정하지 않는다. ISP 는 사설 대역으로 가는 경로를 갖고 있지 않다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| BORDER | Gi0/0 | 192.168.77.1/24 | inside |
| BORDER | Gi0/1 | 198.51.100.2/30 | outside |
| ISP | Gi0/0 | 198.51.100.1/30 | |
| ISP | Gi0/1 | 198.18.5.1/24 | 외부망 |
| WEB-IN | | 192.168.77.80/24, GW .1 | 공인 203.0.113.20 으로 공개 |
| PC1 | | 192.168.77.11/24, GW .1 | |
| PC2 | | 192.168.77.12/24, GW .1 | |
| REMOTE | | 198.18.5.10/24, GW .1 | 인터넷 사용자 |

인터페이스 주소는 모두 설정되어 있다.

[과제]
1. BORDER 에 ISP(198.51.100.1)로 가는 기본 경로를 넣는다.
2. Gi0/0 을 NAT inside, Gi0/1 을 NAT outside 로 지정한다.
3. WEB-IN(192.168.77.80)을 공인 주소 203.0.113.20 으로 정적 NAT 한다.
4. 표준 ACL 1 로 사내 LAN 192.168.77.0/24 를 지정하고, 그 대역을 Gi0/1 주소로 PAT(overload) 한다.

[확인]
- PC1, PC2 에서 REMOTE(198.18.5.10)로 ping 한 뒤, BORDER 에서 show ip nat translations 로 198.51.100.2:포트 형태의 변환 항목을 확인한다.
- 정적 변환(203.0.113.20 ↔ 192.168.77.80)이 항상 표에 있는지 확인한다.
- REMOTE 에서 203.0.113.20 으로 ping 이 되고, 사설 주소 192.168.77.80 으로는 되지 않는지 확인한다.`,
  build(L) {
    L.dev('pc', 'REMOTE', 760, 80);
    L.dev('router', 'ISP', 500, 80);
    L.dev('router', 'BORDER', 500, 260);
    L.dev('switch', 'SW-IN', 500, 420);
    L.dev('server', 'WEB-IN', 260, 580);
    L.dev('pc', 'PC1', 500, 600);
    L.dev('pc', 'PC2', 740, 580);
    L.link('REMOTE', 'Fa0', 'ISP', 'Gi0/1');
    L.link('ISP', 'Gi0/0', 'BORDER', 'Gi0/1');
    L.link('BORDER', 'Gi0/0', 'SW-IN', 'Gi0/1');
    L.link('WEB-IN', 'Fa0', 'SW-IN', 'Fa0/1');
    L.link('PC1', 'Fa0', 'SW-IN', 'Fa0/2');
    L.link('PC2', 'Fa0', 'SW-IN', 'Fa0/3');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.18.5.1 255.255.255.0
      no shutdown
      ip route 203.0.113.16 255.255.255.248 198.51.100.2`);
    L.cfg('BORDER', `hostname BORDER
      interface GigabitEthernet0/0
      ip address 192.168.77.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.2 255.255.255.252
      no shutdown`);
    L.host('REMOTE', { ip: '198.18.5.10/24', gw: '198.18.5.1' });
    L.host('WEB-IN', { ip: '192.168.77.80/24', gw: '192.168.77.1' });
    L.host('PC1', { ip: '192.168.77.11/24', gw: '192.168.77.1' });
    L.host('PC2', { ip: '192.168.77.12/24', gw: '192.168.77.1' });
  },
  checks: [
    { id: 'default', title: 'BORDER 기본 경로', points: 1, type: 'route', device: 'BORDER', prefix: '0.0.0.0/0', code: 'S' },
    { id: 'inside', title: 'Gi0/0 NAT inside', points: 1, type: 'config', device: 'BORDER', match: '^interface GigabitEthernet0/0\\n(?: .*\\n)*? ip nat inside$' },
    { id: 'outside', title: 'Gi0/1 NAT outside', points: 1, type: 'config', device: 'BORDER', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip nat outside$' },
    { id: 'static-cfg', title: '정적 NAT 192.168.77.80 ↔ 203.0.113.20', points: 2, type: 'config', device: 'BORDER', match: '^ip nat inside source static 192\\.168\\.77\\.80 203\\.0\\.113\\.20$' },
    { id: 'pat-cfg', title: 'ACL 1 + overload(Gi0/1)', points: 2, type: 'config', device: 'BORDER', match: '^ip nat inside source list 1 interface GigabitEthernet0/1 overload$' },
    { id: 'ping-pc1', title: 'PC1 → REMOTE', points: 2, type: 'ping', from: 'PC1', to: '198.18.5.10' },
    { id: 'ping-pc2', title: 'PC2 → REMOTE', points: 2, type: 'ping', from: 'PC2', to: '198.18.5.10' },
    { id: 'pat-xlate', title: 'PAT 변환 항목(198.51.100.2:포트)', points: 2, type: 'show', device: 'BORDER', command: 'show ip nat translations', match: '198\\.51\\.100\\.2:\\d+\\s+192\\.168\\.77\\.1[12]:\\d+' },
    { id: 'static-xlate', title: '정적 변환 항목', points: 1, type: 'show', device: 'BORDER', command: 'show ip nat translations', match: '---\\s+203\\.0\\.113\\.20\\s+192\\.168\\.77\\.80\\s' },
    { id: 'inbound', title: 'REMOTE → 203.0.113.20(공개 서버)', points: 3, type: 'ping', from: 'REMOTE', to: '203.0.113.20' },
    { id: 'private-hidden', title: 'REMOTE → 192.168.77.80 은 실패', points: 1, type: 'ping', from: 'REMOTE', to: '192.168.77.80', expect: false },
  ],
  solution: {
    config: {
      BORDER: `ip route 0.0.0.0 0.0.0.0 198.51.100.1
        interface GigabitEthernet0/0
        ip nat inside
        interface GigabitEthernet0/1
        ip nat outside
        ip nat inside source static 192.168.77.80 203.0.113.20
        access-list 1 permit 192.168.77.0 0.0.0.255
        ip nat inside source list 1 interface GigabitEthernet0/1 overload`,
    },
  },
};
