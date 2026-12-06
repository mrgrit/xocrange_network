// NB 8-2: 누리마켓 부산 물류센터 연결 — 직렬 PPP CHAP, 지사 PAT, 본사–부산 GRE 터널과 터널 위 OSPF
// 사슬: 시작 = nb-07b-hsrp-svi 정답 + BS-R1·BS-A1·부산 PC 두 대 + ISP1의 부산 쪽 직렬 회선. 사슬의 마지막 랩.
import { applySolution } from '../../tools/lab-kit.mjs';
import prev from './nb-07b-hsrp-svi.mjs';

const brief = (ifn, ip) => `^${ifn}\\s+${ip.replace(/\./g, '\\.')}\\s+YES\\s+\\S+\\s+up\\s+up`;

export default {
  id: 'nb-08b-branch-gre',
  title: 'NB 8-2 — 누리마켓 부산 물류센터 연결',
  track: 'NB 라우팅·서비스',
  level: 3,
  minutes: 45,
  topics: ['PPP', 'CHAP', 'PAT', 'GRE 터널', '터널 위 OSPF', '재귀 경로', 'passive-interface'],
  task: `[상황] 누리마켓 부산 물류센터가 문을 연다. 통신사 ISP1이 부산 라우터 BS-R1까지 직렬 회선을 깔아 주었다(PPP, CHAP). 부산 PC의 인터넷은 BS-R1에서 바로 나가고(PAT), 본사와의 사내 통신은 인터넷 위 GRE 터널로 한다. 터널 위에서는 본사와 같은 OSPF를 돌려 경로를 주고받는다. ISP1·INET은 통신사 장비이므로 수정하지 않는다. ISP1은 사설 대역을 라우팅하지 않는다.
[시작 상태] 실습 7-2의 정답 구성. BS-R1에는 호스트 이름과 인터페이스 주소만 있다. 부산 PC 두 대는 고정 주소다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| BS-R1 | Se0/1/0 | 203.0.113.6/30 | ISP1 Se0/1/0 (203.0.113.5, DCE) |
| BS-R1 | Gi0/0 | 10.30.10.1/24 | 부산 LAN |
| BS-R1 | Loopback0 | 10.0.30.1/32 | 라우터 ID로 쓴다 |
| HQ-R1 | Tunnel0 | 10.255.1.1/30 | 새로 만든다 |
| BS-R1 | Tunnel0 | 10.255.1.2/30 | 새로 만든다 |
| PC-BS1, PC-BS2 | | 10.30.10.21, .22 /24, GW 10.30.10.1 | |

[통신사가 알려 준 직렬 회선 조건]
- 캡슐화 PPP, 인증 CHAP. ISP1에는 username BS-R1 password nuriBusan30이 등록되어 있다. BS-R1도 ISP1을 인증한다(양방향 CHAP).

[과제]
1. BS-R1 Se0/1/0을 PPP·CHAP으로 올린다.
2. BS-R1에 ISP1 쪽 기본 경로를 넣고, 부산 LAN(10.30.10.0/24)을 Se0/1/0 주소로 PAT 한다(표준 ACL 1).
3. HQ-R1과 BS-R1에 Tunnel0을 만든다. 출발지는 각자의 바깥 인터페이스(HQ-R1 Gi0/2, BS-R1 Se0/1/0), 목적지는 상대의 공인 주소다.
4. BS-R1에서 OSPF 프로세스 1(라우터 ID 10.0.30.1)을 켜고 Tunnel0, 부산 LAN, Loopback0을 영역 0으로 광고한다. 부산 LAN에서는 이웃을 맺지 않는다. HQ-R1은 Tunnel0에서도 이웃을 맺게 한다. 공인 대역(203.0.113.0/24)은 어느 쪽에서도 OSPF에 넣지 않는다.
5. (관찰) HQ-R1의 공인 링크(203.0.113.0/30)를 OSPF에 넣으면 BS-R1이 터널 목적지로 가는 경로를 터널 너머에서 배우게 된다(재귀 경로). 넣었다가 빼 보며 HQ-R1 show ip ospf neighbor의 BS-R1 이웃과 PC-BS1 → PC-10 ping이 어떻게 되는지 본다. 채점은 뺀 상태로 한다.

[확인]
- BS-R1: show interfaces serial 0/1/0의 LCP Open, show ip interface brief의 Tunnel0 up/up
- HQ-R1: show ip ospf neighbor에 이웃 3개(HQ-D1, HQ-D2, BS-R1)
- HQ-D1: show ip route 10.30.10.0이 Known via "ospf 1"
- PC-BS1 → PC-10 ping, PC-BS1 → WEB-HQ(10.20.30.5) tracert에 203.0.113.x 주소가 보이지 않음
- PC-BS1 → INET ping, BS-R1 show ip nat translations`,
  build(L) {
    prev.build(L);
    applySolution(L.net, prev.solution);
    L.dev('router', 'BS-R1', 860, 220);
    L.dev('switch', 'BS-A1', 900, 380);
    L.dev('pc', 'PC-BS1', 840, 520);
    L.dev('pc', 'PC-BS2', 960, 520);
    L.link('BS-R1', 'Se0/1/0', 'ISP1', 'Se0/1/0', { dce: 'b' });
    L.link('BS-R1', 'Gi0/0', 'BS-A1', 'Gi0/1');
    L.link('PC-BS1', 'Fa0', 'BS-A1', 'Fa0/1');
    L.link('PC-BS2', 'Fa0', 'BS-A1', 'Fa0/2');
    L.cfg('ISP1', `username BS-R1 password nuriBusan30
      interface Serial0/1/0
      ip address 203.0.113.5 255.255.255.252
      encapsulation ppp
      ppp authentication chap
      clock rate 128000
      no shutdown`);
    L.cfg('BS-A1', 'hostname BS-A1');
    L.cfg('BS-R1', `hostname BS-R1
      interface GigabitEthernet0/0
      ip address 10.30.10.1 255.255.255.0
      no shutdown
      interface Serial0/1/0
      ip address 203.0.113.6 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 10.0.30.1 255.255.255.255`);
    L.host('PC-BS1', { ip: '10.30.10.21/24', gw: '10.30.10.1' });
    L.host('PC-BS2', { ip: '10.30.10.22/24', gw: '10.30.10.1' });
  },
  checks: [
    { id: 'bs-serial', title: 'BS-R1 Se0/1/0 up/up (PPP·CHAP 성립)', points: 2, type: 'iface', device: 'BS-R1', port: 'Serial0/1/0', status: 'up' },
    { id: 'bs-lcp', title: 'BS-R1 Se0/1/0 PPP LCP Open', points: 1, type: 'show', device: 'BS-R1', command: 'show interfaces serial 0/1/0', match: 'LCP Open' },
    { id: 'bs-chap', title: 'BS-R1도 CHAP으로 ISP1을 인증(양방향)', points: 1, type: 'config', device: 'BS-R1', match: '^interface Serial0/1/0\\n(?: .*\\n)*? ppp authentication chap' },
    { id: 'bs-default', title: 'BS-R1 기본 경로 → 203.0.113.5', points: 1, type: 'show', device: 'BS-R1', command: 'show ip route static', match: '^S\\*\\s+0\\.0\\.0\\.0/0 \\[1/0\\] via 203\\.0\\.113\\.5' },
    { id: 'bs-inet', title: 'PC-BS1 → INET (부산 PAT)', points: 2, type: 'ping', from: 'PC-BS1', to: '203.0.113.200' },
    { id: 'bs-pat', title: 'BS-R1 변환 항목 203.0.113.6:포트', points: 1, type: 'show', device: 'BS-R1', command: 'show ip nat translations', match: '^icmp\\s+203\\.0\\.113\\.6:\\d+\\s+10\\.30\\.10\\.\\d+:\\d+' },
    { id: 'tun-hq', title: 'HQ-R1 Tunnel0 10.255.1.1 up/up', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip interface brief', match: brief('Tunnel0', '10.255.1.1') },
    { id: 'tun-bs', title: 'BS-R1 Tunnel0 10.255.1.2 up/up', points: 1, type: 'show', device: 'BS-R1', command: 'show ip interface brief', match: brief('Tunnel0', '10.255.1.2') },
    { id: 'tun-ping', title: 'HQ-R1 → 10.255.1.2 (터널 건너편)', points: 2, type: 'ping', from: 'HQ-R1', to: '10.255.1.2' },
    { id: 'nbr-r1', title: 'HQ-R1 OSPF 이웃 3개(HQ-D1, HQ-D2, BS-R1)', points: 3, type: 'ospfNeighbors', device: 'HQ-R1', count: 3 },
    { id: 'bs-rid', title: 'BS-R1 라우터 ID 10.0.30.1', points: 1, type: 'show', device: 'BS-R1', command: 'show ip protocols', match: 'Router ID 10\\.0\\.30\\.1$' },
    { id: 'd1-bs', title: 'HQ-D1: 부산 LAN 경로가 OSPF', points: 2, type: 'show', device: 'HQ-D1', command: 'show ip route 10.30.10.0', match: 'Routing entry for 10\\.30\\.10\\.0/24\\n\\s+Known via "ospf 1"' },
    { id: 'bs-hq', title: 'BS-R1: 본사 VLAN 10 경로가 Tunnel0(10.255.1.1) 경유', points: 2, type: 'show', device: 'BS-R1', command: 'show ip route 10.20.10.0', match: '10\\.255\\.1\\.1, via Tunnel0' },
    { id: 'bs-passive', title: 'BS-R1 부산 LAN(Gi0/0)은 passive', points: 1, type: 'show', device: 'BS-R1', command: 'show ip protocols', match: '^\\s+Passive Interface\\(s\\):\\n(?:\\s+\\S+\\n)*?\\s+GigabitEthernet0/0$' },
    { id: 'hq-nopub', title: 'HQ-R1 공인 링크(Gi0/2)는 OSPF에 넣지 않음', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip ospf interface brief', match: '^Gi0/2\\s', absent: true },
    { id: 'bs-nopub', title: 'BS-R1 공인 링크(Se0/1/0)는 OSPF에 넣지 않음', points: 1, type: 'show', device: 'BS-R1', command: 'show ip ospf interface brief', match: '^Se0/1/0\\s', absent: true },
    { id: 'p-bs-hq', title: 'PC-BS1 → PC-10', points: 3, type: 'ping', from: 'PC-BS1', toHost: 'PC-10' },
    { id: 'p-hq-bs', title: 'PC-20 → PC-BS2', points: 1, type: 'ping', from: 'PC-20', to: '10.30.10.22' },
    { id: 'trace', title: 'PC-BS1 → WEB-HQ tracert에 ISP 주소가 없음', points: 2, type: 'show', device: 'PC-BS1', command: 'tracert 10.20.30.5', match: '(?<![\\s\\S])(?![\\s\\S]*203\\.0\\.113\\.)[\\s\\S]*\\d+ ms\\s+10\\.20\\.30\\.5\\s*$' },
    { id: 'isp-untouched', title: 'ISP1에 사설 대역 경로를 넣지 않음', points: 1, type: 'show', device: 'ISP1', command: 'show ip route', match: '\\b10\\.\\d+\\.\\d+\\.\\d+', absent: true },
  ],
  solution: {
    config: {
      'BS-R1': `username ISP1 password nuriBusan30
        interface Serial0/1/0
        encapsulation ppp
        ppp authentication chap
        ip nat outside
        interface GigabitEthernet0/0
        ip nat inside
        exit
        ip route 0.0.0.0 0.0.0.0 203.0.113.5
        access-list 1 permit 10.30.10.0 0.0.0.255
        ip nat inside source list 1 interface Serial0/1/0 overload
        interface Tunnel0
        ip address 10.255.1.2 255.255.255.252
        tunnel source Serial0/1/0
        tunnel destination 203.0.113.2
        exit
        router ospf 1
        router-id 10.0.30.1
        passive-interface GigabitEthernet0/0
        network 10.255.1.0 0.0.0.3 area 0
        network 10.30.10.0 0.0.0.255 area 0
        network 10.0.30.1 0.0.0.0 area 0`,
      'HQ-R1': `interface Tunnel0
        ip address 10.255.1.1 255.255.255.252
        tunnel source GigabitEthernet0/2
        tunnel destination 203.0.113.6
        exit
        router ospf 1
        no passive-interface Tunnel0
        network 10.255.1.0 0.0.0.3 area 0`,
    },
  },
};
