// NB 2-2: 홉 수만 보는 RIP 경로 선택의 약점 — 느린 직렬 1홉 경로를 관리 거리(정적 경로)로 비켜 가기
const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
const RIP = `router rip
  version 2
  no auto-summary
  network 10.0.0.0
  passive-interface GigabitEthernet0/0`;

export default {
  id: 'nb-02b-rip-hopcount',
  title: 'NB 2-2 — 홉 수만 보는 경로 선택',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 30,
  topics: ['RIPv2', '홉 수', '같은 홉 수 경로', '대역폭', '관리 거리', '정적 경로', 'tracert'],
  task: `[상황] 누리마켓 부산 물류센터(LAN 10.30.10.0/24, R1)와 물류 캠퍼스(LAN 10.80.10.0/24, R3)를 잇는 망은 RIPv2로 경로를 주고받는다. 두 곳 사이에는 기가비트 회선으로 R2를 거치는 길과 R4를 거치는 길이 있고, 옛날에 깐 직렬 회선(R1–R3)도 남아 있다. 그런데 두 LAN 사이 트래픽이 빠른 기가비트 회선을 두고 느린 직렬 회선으로 흐른다는 보고가 들어왔다. RIP 설정은 그대로 두고(다른 대역은 계속 RIP로 배운다), 두 LAN 사이 트래픽만 R2를 거치게 바꾼다.
[시작 상태] 모든 인터페이스 주소와 RIPv2(no auto-summary, LAN passive)가 설정되어 있다.

[주소]
| 링크 | 왼쪽 | 오른쪽 | 종류 |
|---|---|---|---|
| R1–R2 | R1 Gi0/1 10.255.0.1/30 | R2 Gi0/0 10.255.0.2/30 | 기가비트 |
| R2–R3 | R2 Gi0/1 10.255.0.5/30 | R3 Gi0/1 10.255.0.6/30 | 기가비트 |
| R1–R4 | R1 Gi0/2 10.255.0.9/30 | R4 Gi0/0 10.255.0.10/30 | 기가비트 |
| R4–R3 | R4 Gi0/1 10.255.0.13/30 | R3 Gi0/2 10.255.0.14/30 | 기가비트 |
| R1–R3 | R1 Se0/1/0 10.255.0.17/30 | R3 Se0/1/0 10.255.0.18/30 | 직렬(1544 Kbit/s) |
| LAN | R1 Gi0/0 10.30.10.1/24 (PC-1 .10) | R3 Gi0/0 10.80.10.1/24 (PC-3 .10) | |

[과제]
1. R1의 show ip route rip과 PC-1의 tracert 10.80.10.10으로 지금 경로를 확인하고, RIP가 회선 속도가 아니라 홉 수로 경로를 고른다는 것을 [120/1]의 두 숫자로 설명한다.
2. R1·R3에서 show interfaces로 직렬 회선과 기가비트 회선의 BW를 비교한다.
3. R1의 Se0/1/0을 shutdown 하고 R1의 10.80.10.0/24 경로를 다시 본다. 홉 수가 같은 경로가 몇 개 오르는지 확인한 뒤 no shutdown으로 되돌린다.
4. R1과 R3에 상대 LAN으로 가는 정적 경로를 넣어 두 LAN 사이 트래픽이 갈 때와 올 때 모두 R2를 거치게 한다. RIP 설정은 지우지 않는다.

[확인]
- R1: show ip route 10.80.10.0이 Known via "static", 다음 홉 10.255.0.2
- R1: show ip route rip에 다른 대역(링크 대역)은 그대로 R로 남아 있음
- PC-1 → PC-3 tracert에 R2 주소가 보임`,
  build(L) {
    L.dev('router', 'R1', 200, 280);
    L.dev('router', 'R2', 460, 120);
    L.dev('router', 'R3', 720, 280);
    L.dev('router', 'R4', 460, 440);
    L.dev('pc', 'PC-1', 40, 280);
    L.dev('pc', 'PC-3', 880, 280);
    L.link('R1', 'Gi0/0', 'PC-1', 'Fa0');
    L.link('R3', 'Gi0/0', 'PC-3', 'Fa0');
    L.link('R1', 'Gi0/1', 'R2', 'Gi0/0');
    L.link('R2', 'Gi0/1', 'R3', 'Gi0/1');
    L.link('R1', 'Gi0/2', 'R4', 'Gi0/0');
    L.link('R4', 'Gi0/1', 'R3', 'Gi0/2');
    L.link('R1', 'Se0/1/0', 'R3', 'Se0/1/0', { dce: 'a' });
    L.cfg('R1', `hostname R1
      interface GigabitEthernet0/0
      ip address 10.30.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      interface Serial0/1/0
      ip address 10.255.0.17 255.255.255.252
      clock rate 1536000
      no shutdown
      ${RIP}`);
    L.cfg('R2', `hostname R2
      interface GigabitEthernet0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      router rip
      version 2
      no auto-summary
      network 10.0.0.0`);
    L.cfg('R3', `hostname R3
      interface GigabitEthernet0/0
      ip address 10.80.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.6 255.255.255.252
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.255.0.14 255.255.255.252
      no shutdown
      interface Serial0/1/0
      ip address 10.255.0.18 255.255.255.252
      no shutdown
      ${RIP}`);
    L.cfg('R4', `hostname R4
      interface GigabitEthernet0/0
      ip address 10.255.0.10 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.255.0.13 255.255.255.252
      no shutdown
      router rip
      version 2
      no auto-summary
      network 10.0.0.0`);
    L.host('PC-1', { ip: '10.30.10.10/24', gw: '10.30.10.1' });
    L.host('PC-3', { ip: '10.80.10.10/24', gw: '10.80.10.1' });
  },
  checks: [
    { id: 'r1-static', title: 'R1: 10.80.10.0/24가 정적 경로, 다음 홉 R2', points: 3, type: 'show', device: 'R1', command: 'show ip route 10.80.10.0', match: all('Routing entry for 10\\.80\\.10\\.0/24', 'Known via "static"', '10\\.255\\.0\\.2\\b') },
    { id: 'r3-static', title: 'R3: 10.30.10.0/24가 정적 경로, 다음 홉 R2', points: 3, type: 'show', device: 'R3', command: 'show ip route 10.30.10.0', match: all('Routing entry for 10\\.30\\.10\\.0/24', 'Known via "static"', '10\\.255\\.0\\.5\\b') },
    { id: 'r1-rip', title: 'R1: 링크 대역은 계속 RIP로 배움', points: 2, type: 'show', device: 'R1', command: 'show ip route rip', match: all('^R\\s+10\\.255\\.0\\.4/30 \\[120/1\\]', '^R\\s+10\\.255\\.0\\.12/30 \\[120/1\\]') },
    { id: 'r3-rip', title: 'R3: RIP 설정 유지(R1–R2 링크를 RIP로 배움)', points: 1, type: 'route', device: 'R3', prefix: '10.255.0.0/30', code: 'R' },
    { id: 'serial-up', title: 'R1 Se0/1/0 되돌림(up/up)', points: 1, type: 'iface', device: 'R1', port: 'Serial0/1/0', status: 'up' },
    { id: 'trace-go', title: 'PC-1 → PC-3 tracert가 R2(10.255.0.2) 경유', points: 2, type: 'show', device: 'PC-1', command: 'tracert 10.80.10.10', match: all('\\s10\\.255\\.0\\.2\\s*$', '\\d+ ms\\s+10\\.80\\.10\\.10\\s*$') },
    { id: 'trace-back', title: 'PC-3 → PC-1 tracert가 R2(10.255.0.5) 경유', points: 2, type: 'show', device: 'PC-3', command: 'tracert 10.30.10.10', match: all('\\s10\\.255\\.0\\.5\\s*$', '\\d+ ms\\s+10\\.30\\.10\\.10\\s*$') },
    { id: 'ping', title: 'PC-1 → PC-3', points: 1, type: 'ping', from: 'PC-1', to: '10.80.10.10' },
  ],
  solution: {
    config: {
      R1: 'ip route 10.80.10.0 255.255.255.0 10.255.0.2',
      R3: 'ip route 10.30.10.0 255.255.255.0 10.255.0.5',
    },
  },
};
