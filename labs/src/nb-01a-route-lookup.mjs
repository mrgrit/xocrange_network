// NB 1-1: 라우팅 표 읽기 — 최장 일치, 기본 경로, 돌아오는 경로, 같은 대역의 다음 홉 두 개(ECMP)
const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;

export default {
  id: 'nb-01a-route-lookup',
  title: 'NB 1-1 — 라우팅 표 읽기와 최장 일치',
  track: 'NB 라우팅·서비스',
  level: 1,
  minutes: 30,
  topics: ['라우팅 표', 'show ip route <주소>', '최장 일치', '기본 경로', '돌아오는 경로', 'ECMP'],
  task: `[상황] 누리마켓 망 관리를 넘겨받기 전에, 앞 담당자가 정적 경로를 여러 겹 넣어 둔 시험망에서 라우팅 표를 읽는 연습을 한다. 시험망은 부산 물류센터 대역(10.30.0.0/16)을 흉내 낸다. 가운데 라우터 R1에는 경로가 이미 들어 있고, 지금은 PC-R1에서 PC-R3으로 ping이 되지 않는다는 보고가 있다. 서버 대역 10.30.100.0/24는 R3과 R4 뒤에 함께 붙어 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 연결 |
|---|---|---|---|
| R1 | Gi0/0 | 10.20.10.1/24 | PC-R1 (10.20.10.10) |
| R1 | Gi0/1 / R2 Gi0/0 | 10.255.0.1/30 / 10.255.0.2/30 | |
| R1 | Gi0/2 / R3 Gi0/0 | 10.255.0.5/30 / 10.255.0.6/30 | |
| R1 | Se0/1/0 / R4 Se0/1/0 | 10.255.0.9/30 / 10.255.0.10/30 | |
| R2 | Gi0/1 | 10.30.1.1/24 | PC-R2 (10.30.1.10) |
| R3 | Gi0/1 | 10.30.4.1/24 | PC-R3 (10.30.4.10) |
| R4 | Gi0/0 | 10.30.5.129/25 | PC-R4 (10.30.5.130) |
| R3 / R4 | Gi0/2 / Gi0/1 | 10.30.100.2/24 / 10.30.100.3/24 | 서버 대역 SW-SRV |
| SRV | | 10.30.100.10/24, GW 10.30.100.2 | |

[과제]
1. R1의 show ip route를 읽고, 다음 목적지마다 R1이 어느 다음 홉(10.255.0.2, .6, .10)으로 보낼지 먼저 표로 예측한다: 10.30.5.130, 10.30.6.20, 10.30.9.9, 198.51.100.10, 10.30.100.10. 그 다음 R1에서 show ip route <목적지>로 예측을 확인한다.
2. PC-R1 → PC-R3 ping이 실패하는 원인을 "갈 때"와 "올 때"로 나눠 찾는다. 각 라우터에서 show ip route를 본다.
3. 원인이 있는 라우터에 PC-R1 쪽 LAN으로 돌아오는 경로를 넣는다. R1의 기존 경로 네 개는 지우거나 바꾸지 않는다.
4. R1에 서버 대역 10.30.100.0/24 경로를 넣는다. R3과 R4를 둘 다 다음 홉으로 써서 두 경로로 나눠 보내게 한다.

[확인]
- R1: show ip route 10.30.5.130이 어느 경로(접두사 길이)를 고르는지
- R1: show ip route 10.30.100.10에 Routing Descriptor Blocks가 두 개
- PC-R1 → PC-R3, PC-R1 → SRV ping`,
  build(L) {
    L.dev('router', 'R1', 400, 260);
    L.dev('router', 'R2', 160, 120);
    L.dev('router', 'R3', 640, 120);
    L.dev('router', 'R4', 640, 420);
    L.dev('switch', 'SW-SRV', 860, 270);
    L.dev('server', 'SRV', 980, 270);
    L.dev('pc', 'PC-R1', 200, 420);
    L.dev('pc', 'PC-R2', 160, 0);
    L.dev('pc', 'PC-R3', 640, 0);
    L.dev('pc', 'PC-R4', 640, 580);
    L.link('R1', 'Gi0/0', 'PC-R1', 'Fa0');
    L.link('R1', 'Gi0/1', 'R2', 'Gi0/0');
    L.link('R1', 'Gi0/2', 'R3', 'Gi0/0');
    L.link('R1', 'Se0/1/0', 'R4', 'Se0/1/0', { dce: 'a' });
    L.link('R2', 'Gi0/1', 'PC-R2', 'Fa0');
    L.link('R3', 'Gi0/1', 'PC-R3', 'Fa0');
    L.link('R4', 'Gi0/0', 'PC-R4', 'Fa0');
    L.link('R3', 'Gi0/2', 'SW-SRV', 'Gi0/1');
    L.link('R4', 'Gi0/1', 'SW-SRV', 'Gi0/2');
    L.link('SRV', 'Fa0', 'SW-SRV', 'Fa0/1');
    L.cfg('R1', `hostname R1
      interface GigabitEthernet0/0
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface Serial0/1/0
      ip address 10.255.0.9 255.255.255.252
      clock rate 128000
      no shutdown
      ip route 10.30.0.0 255.255.0.0 10.255.0.2
      ip route 10.30.4.0 255.255.252.0 10.255.0.6
      ip route 10.30.5.128 255.255.255.128 10.255.0.10
      ip route 0.0.0.0 0.0.0.0 10.255.0.2`);
    L.cfg('R2', `hostname R2
      interface GigabitEthernet0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.30.1.1 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.255.0.1`);
    L.cfg('R3', `hostname R3
      interface GigabitEthernet0/0
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.30.4.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.30.100.2 255.255.255.0
      no shutdown`);
    L.cfg('R4', `hostname R4
      interface Serial0/1/0
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      interface GigabitEthernet0/0
      ip address 10.30.5.129 255.255.255.128
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.30.100.3 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.255.0.9`);
    L.cfg('SW-SRV', 'hostname SW-SRV');
    L.host('PC-R1', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-R2', { ip: '10.30.1.10/24', gw: '10.30.1.1' });
    L.host('PC-R3', { ip: '10.30.4.10/24', gw: '10.30.4.1' });
    L.host('PC-R4', { ip: '10.30.5.130/25', gw: '10.30.5.129' });
    L.host('SRV', { ip: '10.30.100.10/24', gw: '10.30.100.2' });
  },
  checks: [
    { id: 'keep', title: 'R1의 기존 경로 네 개 유지', points: 2, type: 'config', device: 'R1', match: all('^ip route 10\\.30\\.0\\.0 255\\.255\\.0\\.0 10\\.255\\.0\\.2$', '^ip route 10\\.30\\.4\\.0 255\\.255\\.252\\.0 10\\.255\\.0\\.6$', '^ip route 10\\.30\\.5\\.128 255\\.255\\.255\\.128 10\\.255\\.0\\.10$', '^ip route 0\\.0\\.0\\.0 0\\.0\\.0\\.0 10\\.255\\.0\\.2$') },
    { id: 'lpm', title: 'R1: 10.30.5.130은 /25 경로(R4)로', points: 1, type: 'show', device: 'R1', command: 'show ip route 10.30.5.130', match: all('Routing entry for 10\\.30\\.5\\.128/25', '10\\.255\\.0\\.10') },
    { id: 'p-r3', title: 'PC-R1 → PC-R3', points: 3, type: 'ping', from: 'PC-R1', to: '10.30.4.10' },
    { id: 'p-r3-back', title: 'PC-R3 → PC-R1', points: 2, type: 'ping', from: 'PC-R3', to: '10.20.10.10' },
    { id: 'ecmp', title: 'R1: 10.30.100.0/24 다음 홉 두 개(R3·R4)', points: 3, type: 'show', device: 'R1', command: 'show ip route 10.30.100.10', match: all('Routing entry for 10\\.30\\.100\\.0/24', '10\\.255\\.0\\.6, via GigabitEthernet0/2', '(?:10\\.255\\.0\\.10, via |directly connected, via )Serial0/1/0') },
    { id: 'p-srv', title: 'PC-R1 → SRV', points: 2, type: 'ping', from: 'PC-R1', to: '10.30.100.10' },
    { id: 'p-r2', title: 'PC-R1 → PC-R2 (요약 경로)', points: 1, type: 'ping', from: 'PC-R1', to: '10.30.1.10' },
    { id: 'p-r4', title: 'PC-R1 → PC-R4 (최장 일치)', points: 1, type: 'ping', from: 'PC-R1', to: '10.30.5.130' },
  ],
  solution: {
    config: {
      R3: 'ip route 10.20.10.0 255.255.255.0 10.255.0.5',
      R1: `ip route 10.30.100.0 255.255.255.0 10.255.0.6
        ip route 10.30.100.0 255.255.255.0 10.255.0.10`,
    },
  },
};
