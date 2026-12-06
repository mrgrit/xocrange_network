// CCNA 27: 직렬 PPP CHAP 과 GRE 터널(본사-지사 사설망 연결)
export default {
  id: 'ccna-27-ppp-chap-gre',
  title: 'CCNA 27 — PPP CHAP 인증과 GRE 터널로 지사 연결',
  track: 'CCNA',
  level: 2,
  minutes: 45,
  topics: ['PPP 캡슐화', 'CHAP 인증', 'username password', 'GRE 터널', 'tunnel source/destination', '터널 위 라우팅'],
  task: `[상황] 제조사 "누리공업" 본사(HQ)는 통신사(ISP)와 직렬 회선으로, 지사(BR)는 이더넷으로 연결되어 있다. 통신사는 사설 주소(10.0.0.0/8)를 라우팅하지 않으므로, 본사와 지사 LAN 은 두 라우터 사이에 GRE 터널을 만들어 연결한다. ISP 라우터는 통신사 장비이므로 수정하지 않는다. 인터페이스 주소는 모두 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ | Gi0/0 | 10.10.0.1/24 | 본사 LAN (PC-HQ 10.10.0.10) |
| HQ | Se0/1/0 | 198.51.100.2/30 | ISP 쪽 직렬, 공인 주소 |
| BR | Gi0/1 | 10.20.0.1/24 | 지사 LAN (PC-BR 10.20.0.10) |
| BR | Gi0/0 | 203.0.113.6/30 | ISP 쪽, 공인 주소 |
| ISP | Se0/1/0 | 198.51.100.1/30 | HQ 쪽 (DCE) |
| ISP | Gi0/0 | 203.0.113.5/30 | BR 쪽 |
| HQ | Tunnel0 | 172.31.255.1/30 | 새로 만든다 |
| BR | Tunnel0 | 172.31.255.2/30 | 새로 만든다 |

[통신사가 알려 준 직렬 회선 조건]
- 캡슐화 PPP, 인증 CHAP. ISP 라우터의 호스트 이름은 ISP 이고, ISP 에는 username HQ password chapLink7 이 등록되어 있다.
- CHAP 은 양쪽이 같은 암호로 응답값을 계산하므로 username 은 password 형식으로 넣는다. secret 형식(단방향 해시)으로는 응답할 수 없다.

[과제]
1. HQ Se0/1/0 을 PPP 로 바꾸고 CHAP 인증을 건다. HQ 도 ISP 를 인증해야 한다(양방향 CHAP). 회선이 올라오면 show interfaces serial 0/1/0 에서 LCP Open, line protocol up 을 확인한다.
2. HQ 와 BR 에 ISP 쪽 다음 홉으로 기본 경로를 넣는다.
3. HQ 와 BR 에 Tunnel0 을 만든다. 터널 출발지는 각자의 공인 인터페이스(또는 그 주소), 목적지는 상대의 공인 주소, 모드는 GRE(기본값)다.
4. 본사 LAN 과 지사 LAN 사이 트래픽이 터널을 지나가게 경로를 만든다. 정적 경로와 OSPF 중 하나를 고른다. OSPF 를 쓰면 터널과 LAN 만 넣고, 공인 인터페이스는 OSPF 에 넣지 않는다(터널 목적지를 터널로 배우면 터널이 끊긴다).

[확인]
- HQ 에서 ping 172.31.255.2(터널 건너편) 성공
- HQ 의 show ip route 10.20.0.0 에서 다음 홉이 172.31.255.2(Tunnel0)
- PC-HQ ↔ PC-BR ping 성공, tracert 결과에 ISP 주소가 보이지 않음`,
  build(L) {
    L.dev('router', 'ISP', 500, 100);
    L.dev('router', 'HQ', 230, 280);
    L.dev('router', 'BR', 770, 280);
    L.dev('pc', 'PC-HQ', 230, 470);
    L.dev('pc', 'PC-BR', 770, 470);
    L.link('HQ', 'Se0/1/0', 'ISP', 'Se0/1/0', { dce: 'b' });
    L.link('BR', 'Gi0/0', 'ISP', 'Gi0/0');
    L.link('HQ', 'Gi0/0', 'PC-HQ', 'Fa0');
    L.link('BR', 'Gi0/1', 'PC-BR', 'Fa0');
    L.cfg('ISP', `hostname ISP
      username HQ password chapLink7
      interface Serial0/1/0
      ip address 198.51.100.1 255.255.255.252
      encapsulation ppp
      ppp authentication chap
      clock rate 128000
      no shutdown
      interface GigabitEthernet0/0
      ip address 203.0.113.5 255.255.255.252
      no shutdown`);
    L.cfg('HQ', `hostname HQ
      interface GigabitEthernet0/0
      ip address 10.10.0.1 255.255.255.0
      no shutdown
      interface Serial0/1/0
      ip address 198.51.100.2 255.255.255.252
      no shutdown`);
    L.cfg('BR', `hostname BR
      interface GigabitEthernet0/0
      ip address 203.0.113.6 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.0.1 255.255.255.0
      no shutdown`);
    L.host('PC-HQ', { ip: '10.10.0.10/24', gw: '10.10.0.1' });
    L.host('PC-BR', { ip: '10.20.0.10/24', gw: '10.20.0.1' });
  },
  checks: [
    { id: 'serial-up', title: 'HQ Se0/1/0 up/up (PPP·CHAP 성립)', points: 2, type: 'iface', device: 'HQ', port: 'Serial0/1/0', status: 'up' },
    { id: 'ppp', title: 'HQ Se0/1/0 PPP 캡슐화', points: 1, type: 'show', device: 'HQ', command: 'show interfaces serial 0/1/0', match: 'Encapsulation PPP' },
    { id: 'chap-2way', title: 'HQ 도 CHAP 으로 ISP 를 인증(양방향)', points: 2, type: 'config', device: 'HQ', match: '^interface Serial0/1/0\\n(?: .*\\n)*? ppp authentication chap' },
    { id: 'hq-default', title: 'HQ 기본 경로 → 198.51.100.1', points: 1, type: 'show', device: 'HQ', command: 'show ip route static', match: '^S\\*\\s+0\\.0\\.0\\.0/0 \\[1/0\\] via 198\\.51\\.100\\.1' },
    { id: 'br-default', title: 'BR 기본 경로 → 203.0.113.5', points: 1, type: 'show', device: 'BR', command: 'show ip route static', match: '^S\\*\\s+0\\.0\\.0\\.0/0 \\[1/0\\] via 203\\.0\\.113\\.5' },
    { id: 'hq-tunnel', title: 'HQ Tunnel0 up/up, 172.31.255.1/30', points: 1, type: 'show', device: 'HQ', command: 'show ip interface brief', match: '^Tunnel0\\s+172\\.31\\.255\\.1\\s+YES\\s+\\S+\\s+up\\s+up' },
    { id: 'br-tunnel', title: 'BR Tunnel0 up/up, 172.31.255.2/30', points: 1, type: 'show', device: 'BR', command: 'show ip interface brief', match: '^Tunnel0\\s+172\\.31\\.255\\.2\\s+YES\\s+\\S+\\s+up\\s+up' },
    { id: 'tunnel-ping', title: 'HQ → 172.31.255.2 (터널 건너편)', points: 2, type: 'ping', from: 'HQ', to: '172.31.255.2' },
    { id: 'hq-route', title: 'HQ: 지사 LAN 경로의 다음 홉이 터널(172.31.255.2)', points: 2, type: 'show', device: 'HQ', command: 'show ip route 10.20.0.0', match: '^\\s*\\* 172\\.31\\.255\\.2, via Tunnel0' },
    { id: 'br-route', title: 'BR: 본사 LAN 경로의 다음 홉이 터널(172.31.255.1)', points: 2, type: 'show', device: 'BR', command: 'show ip route 10.10.0.0', match: '^\\s*\\* 172\\.31\\.255\\.1, via Tunnel0' },
    { id: 'pc-pc', title: 'PC-HQ → PC-BR', points: 3, type: 'ping', from: 'PC-HQ', to: '10.20.0.10' },
    { id: 'pc-pc2', title: 'PC-BR → PC-HQ', points: 1, type: 'ping', from: 'PC-BR', to: '10.10.0.10' },
    { id: 'isp-untouched', title: 'ISP 에 사설망 경로를 넣지 않음', points: 1, type: 'show', device: 'ISP', command: 'show ip route', match: '10\\.(10|20)\\.0\\.0', absent: true },
  ],
  solution: {
    config: {
      HQ: `username ISP password chapLink7
        interface Serial0/1/0
        encapsulation ppp
        ppp authentication chap
        ip route 0.0.0.0 0.0.0.0 198.51.100.1
        interface Tunnel0
        ip address 172.31.255.1 255.255.255.252
        tunnel source Serial0/1/0
        tunnel destination 203.0.113.6
        ip route 10.20.0.0 255.255.255.0 172.31.255.2`,
      BR: `ip route 0.0.0.0 0.0.0.0 203.0.113.5
        interface Tunnel0
        ip address 172.31.255.2 255.255.255.252
        tunnel source GigabitEthernet0/0
        tunnel destination 198.51.100.2
        ip route 10.10.0.0 255.255.255.0 172.31.255.1`,
    },
  },
};
