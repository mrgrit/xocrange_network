// CCNA 10: 정적 경로, 기본 경로, 플로팅 정적 경로, 요약 정적 경로
export default {
  id: 'ccna-10-static-routing',
  title: 'CCNA 10 — 정적 경로와 플로팅 백업 경로',
  track: 'CCNA',
  level: 1,
  minutes: 40,
  topics: ['정적 경로', '기본 경로', '요약 정적 경로', '플로팅 정적 경로', '관리 거리(AD)'],
  task: `[상황] 물류회사 본사(HQ)와 물류센터(DC) 라우터를 직접 연결했다. 주 회선은 GigabitEthernet 전용선이고, 예비 회선으로 시리얼 회선이 하나 더 있다. 동적 라우팅 없이 정적 경로만으로 통신이 되게 만든다. ISP 라우터와 WEB 서버는 이미 구성되어 있으므로 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 용도 |
|---|---|---|---|
| HQ | Gi0/0 | 172.20.10.1/24 | 본사 LAN |
| HQ | Gi0/1 | 10.20.0.1/30 | 주 회선(DC 쪽) |
| HQ | Se0/1/0 | 10.20.0.5/30 | 예비 회선(DC 쪽) |
| HQ | Gi0/2 | 100.64.7.1/30 | ISP 쪽 |
| DC | Gi0/1 | 10.20.0.2/30 | 주 회선 |
| DC | Se0/1/0 | 10.20.0.6/30 | 예비 회선 |
| DC | Gi0/0 | 172.20.32.1/24 | 창고 LAN |
| DC | Gi0/2 | 172.20.33.1/24 | 사무 LAN |
| ISP | Gi0/0 | 100.64.7.2/30 | |
| PC-HQ | | 172.20.10.10/24, GW .1 | |
| PC-WH | | 172.20.32.10/24, GW .1 | |
| PC-OF | | 172.20.33.10/24, GW .1 | |
| WEB | | 198.51.100.10/24 | 인터넷 서버 |

HQ와 DC의 시리얼 인터페이스를 뺀 나머지 주소는 이미 설정되어 있다.

[과제]
1. HQ Se0/1/0 과 DC Se0/1/0 에 예비 회선 주소를 넣고 켠다(HQ 쪽이 DCE, clock rate 128000).
2. HQ 에 DC 의 두 LAN(172.20.32.0/24, 172.20.33.0/24)을 하나로 묶는 요약 정적 경로를 만든다. 다음 홉은 주 회선의 DC 주소(10.20.0.2)로 한다.
3. HQ 에 같은 요약 경로를 예비 회선(다음 홉 10.20.0.6)으로 하나 더 넣되, 관리 거리를 20 으로 두어 평소에는 쓰이지 않게 한다.
4. HQ 에 ISP(100.64.7.2)로 가는 기본 경로를 넣는다.
5. DC 에 HQ(10.20.0.1)로 가는 기본 경로를 넣고, 예비 회선(다음 홉 10.20.0.5)으로 관리 거리 20 인 플로팅 기본 경로를 넣는다.

[확인]
- HQ 의 show ip route static 에서 요약 경로가 [1/0] 로 주 회선을 가리키는지 본다.
- PC-HQ ↔ PC-WH, PC-OF ↔ PC-HQ, PC-WH → WEB 이 통신되는지 ping 으로 확인한다.
- (선택) HQ Gi0/1 을 shutdown 하면 요약 경로가 [20/0] via 10.20.0.6 으로 바뀌는지 보고, 다시 no shutdown 해 둔다. 채점은 주 회선이 살아 있는 최종 상태로 한다.`,
  build(L) {
    L.dev('router', 'ISP', 200, 80);
    L.dev('server', 'WEB', 420, 80);
    L.dev('router', 'HQ', 200, 260);
    L.dev('router', 'DC', 640, 260);
    L.dev('switch', 'SW-HQ', 200, 440);
    L.dev('pc', 'PC-HQ', 200, 600);
    L.dev('pc', 'PC-WH', 540, 460);
    L.dev('pc', 'PC-OF', 780, 460);
    L.link('HQ', 'Gi0/2', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'WEB', 'Fa0');
    L.link('HQ', 'Gi0/1', 'DC', 'Gi0/1');
    L.link('HQ', 'Se0/1/0', 'DC', 'Se0/1/0', { dce: 'a' });
    L.link('HQ', 'Gi0/0', 'SW-HQ', 'Gi0/1');
    L.link('PC-HQ', 'Fa0', 'SW-HQ', 'Fa0/1');
    L.link('DC', 'Gi0/0', 'PC-WH', 'Fa0');
    L.link('DC', 'Gi0/2', 'PC-OF', 'Fa0');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 100.64.7.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.0
      no shutdown
      ip route 172.20.0.0 255.255.0.0 100.64.7.1`);
    L.cfg('HQ', `hostname HQ
      interface GigabitEthernet0/0
      ip address 172.20.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 100.64.7.1 255.255.255.252
      no shutdown`);
    L.cfg('DC', `hostname DC
      interface GigabitEthernet0/0
      ip address 172.20.32.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.0.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 172.20.33.1 255.255.255.0
      no shutdown`);
    L.host('WEB', { ip: '198.51.100.10/24', gw: '198.51.100.1' });
    L.host('PC-HQ', { ip: '172.20.10.10/24', gw: '172.20.10.1' });
    L.host('PC-WH', { ip: '172.20.32.10/24', gw: '172.20.32.1' });
    L.host('PC-OF', { ip: '172.20.33.10/24', gw: '172.20.33.1' });
  },
  checks: [
    { id: 'serial-up', title: '예비 회선 HQ Se0/1/0 up/up', points: 1, type: 'iface', device: 'HQ', port: 'Serial0/1/0', status: 'up' },
    { id: 'serial-ping', title: 'HQ → DC 예비 회선 주소 ping', points: 1, type: 'ping', from: 'HQ', to: '10.20.0.6' },
    { id: 'summary', title: 'HQ 요약 정적 경로 172.20.32.0/23', points: 2, type: 'route', device: 'HQ', prefix: '172.20.32.0/23', code: 'S' },
    { id: 'summary-primary', title: '요약 경로가 주 회선을 사용([1/0] via 10.20.0.2)', points: 2, type: 'show', device: 'HQ', command: 'show ip route static', match: 'S\\s+172\\.20\\.32\\.0/23 \\[1/0\\] via 10\\.20\\.0\\.2' },
    { id: 'summary-float', title: 'HQ 플로팅 요약 경로(AD 20, via 10.20.0.6)', points: 2, type: 'config', device: 'HQ', match: '^ip route 172\\.20\\.32\\.0 255\\.255\\.254\\.0 10\\.20\\.0\\.6 20$' },
    { id: 'hq-default', title: 'HQ 기본 경로(ISP)', points: 1, type: 'route', device: 'HQ', prefix: '0.0.0.0/0', code: 'S' },
    { id: 'dc-default', title: 'DC 기본 경로가 주 회선 사용', points: 2, type: 'show', device: 'DC', command: 'show ip route static', match: 'S\\*\\s+0\\.0\\.0\\.0/0 \\[1/0\\] via 10\\.20\\.0\\.1' },
    { id: 'dc-float', title: 'DC 플로팅 기본 경로(AD 20, via 10.20.0.5)', points: 2, type: 'config', device: 'DC', match: '^ip route 0\\.0\\.0\\.0 0\\.0\\.0\\.0 10\\.20\\.0\\.5 20$' },
    { id: 'ping-hq-wh', title: 'PC-HQ → PC-WH', points: 2, type: 'ping', from: 'PC-HQ', to: '172.20.32.10' },
    { id: 'ping-of-hq', title: 'PC-OF → PC-HQ', points: 2, type: 'ping', from: 'PC-OF', to: '172.20.10.10' },
    { id: 'ping-wh-web', title: 'PC-WH → WEB(인터넷)', points: 2, type: 'ping', from: 'PC-WH', to: '198.51.100.10' },
  ],
  solution: {
    config: {
      HQ: `interface Serial0/1/0
        ip address 10.20.0.5 255.255.255.252
        clock rate 128000
        no shutdown
        ip route 172.20.32.0 255.255.254.0 10.20.0.2
        ip route 172.20.32.0 255.255.254.0 10.20.0.6 20
        ip route 0.0.0.0 0.0.0.0 100.64.7.2`,
      DC: `interface Serial0/1/0
        ip address 10.20.0.6 255.255.255.252
        no shutdown
        ip route 0.0.0.0 0.0.0.0 10.20.0.1
        ip route 0.0.0.0 0.0.0.0 10.20.0.5 20`,
    },
  },
};
