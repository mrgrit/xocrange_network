// NA 2-2: 브로드캐스트 도메인을 라우터로 나누기
// 관찰(ARP가 어디까지 가는지)은 결과 상태로 채점한다: 두 층 사이 2계층 경로(직결 링크)가 닫혀 있고, R1이 양쪽 ARP 표를 따로 가진다.
// 엔진은 ARP 브로드캐스트의 MAC 학습을 목적지까지의 경로에서만 하므로(src/engine/forward.js 144~149행) 직결 링크 상태는 HQ-A2 show interfaces status로 본다.
export default {
  id: 'na-02b-broadcast-domain',
  title: 'NA 2-2 — 브로드캐스트 도메인 나누기',
  track: 'NA 기초·스위칭',
  level: 1,
  minutes: 25,
  topics: ['브로드캐스트 도메인', 'ARP 브로드캐스트', '라우터 인터페이스', '기본 게이트웨이', 'show arp', 'show mac address-table'],
  task: `[상황] 누리마켓 사무실을 2층으로 넓히기 전에 시험을 한다. 2층 스위치 HQ-A2를 1층 HQ-A1에 그대로 이었을 때와, 실습용 라우터 R1로 두 층을 나눴을 때 ARP 브로드캐스트가 어디까지 가는지 비교한다. R1은 이 실습에만 쓰는 장비다.
HQ-A1 Gi0/2 ↔ HQ-A2 Gi0/2 직결 링크는 케이블이 연결되어 있지만 HQ-A1 쪽이 shutdown 상태다. R1 인터페이스에는 주소가 없고 꺼져 있다. PC에는 주소만 있고 기본 게이트웨이가 없다.

[연결과 주소]
| 장비 | 포트 | 주소 | 비고 |
|---|---|---|---|
| R1 | Gi0/0 | 10.20.10.1/24 | HQ-A1 Gi0/1 쪽(1층) |
| R1 | Gi0/1 | 10.20.20.1/24 | HQ-A2 Gi0/1 쪽(2층) |
| PC1 | HQ-A1 Fa0/1 | 10.20.10.11/24 | 1층 |
| PC2 | HQ-A1 Fa0/2 | 10.20.10.12/24 | 1층 |
| PC5 | HQ-A2 Fa0/1 | 10.20.20.15/24 | 2층 |
| PC6 | HQ-A2 Fa0/2 | 10.20.20.16/24 | 2층 |

[과제]
1. 직결 링크를 연다(HQ-A1 Gi0/2 no shutdown). 시뮬레이션 모드에서 PC1 → PC2 ping을 재생하고, PC1의 ARP 요청이 HQ-A1 Gi0/2를 지나 HQ-A2와 2층 PC5·PC6까지 플러딩되는지, 2층 PC가 그 요청을 어떻게 처리하는지 이벤트의 결정 문장으로 본다.
2. 직결 링크를 다시 닫는다. 두 층 사이는 R1만 거쳐야 한다.
3. R1 Gi0/0, Gi0/1에 주소표의 주소를 넣고 인터페이스를 켠다.
4. 모든 PC에 자기 층 R1 인터페이스 주소를 기본 게이트웨이로 넣는다.
5. PC1 → PC5 ping을 재생한다. PC1의 ARP 요청이 R1 Gi0/0에서 멈추고, R1이 Gi0/1 쪽에서 PC5를 찾는 ARP를 새로 보내는 것을 확인한다.
6. R1 show arp, PC1 arp -a에 각각 어떤 주소가 들어 있는지 비교한다. PC1 ARP 표에 PC5가 없는 이유를 설명할 수 있어야 한다.

[확인]
- R1: show ip interface brief, show arp
- PC: ipconfig, arp -a
- HQ-A1·HQ-A2: show mac address-table
- 시뮬레이션 모드 이벤트 목록(ARP만 걸러 보기)`,
  build(L) {
    L.dev('router', 'R1', 480, 100);
    L.dev('switch', 'HQ-A1', 260, 280);
    L.dev('switch', 'HQ-A2', 700, 280);
    L.dev('pc', 'PC1', 160, 470);
    L.dev('pc', 'PC2', 340, 480);
    L.dev('pc', 'PC5', 620, 480);
    L.dev('pc', 'PC6', 800, 470);
    L.link('R1', 'Gi0/0', 'HQ-A1', 'Gi0/1');
    L.link('R1', 'Gi0/1', 'HQ-A2', 'Gi0/1');
    L.link('HQ-A1', 'Gi0/2', 'HQ-A2', 'Gi0/2');
    L.link('PC1', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('PC2', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.link('PC5', 'Fa0', 'HQ-A2', 'Fa0/1');
    L.link('PC6', 'Fa0', 'HQ-A2', 'Fa0/2');
    L.cfg('R1', 'hostname R1');
    L.cfg('HQ-A1', `hostname HQ-A1
      interface GigabitEthernet0/2
      shutdown`);
    L.cfg('HQ-A2', 'hostname HQ-A2');
    L.host('PC1', { ip: '10.20.10.11/24' });
    L.host('PC2', { ip: '10.20.10.12/24' });
    L.host('PC5', { ip: '10.20.20.15/24' });
    L.host('PC6', { ip: '10.20.20.16/24' });
  },
  checks: [
    { id: 'r1-g0', title: 'R1 Gi0/0 10.20.10.1 up/up', points: 1, type: 'show', device: 'R1', command: 'show ip interface brief', match: '^GigabitEthernet0/0\\s+10\\.20\\.10\\.1\\s+YES\\s+\\S+\\s+up\\s+up' },
    { id: 'r1-g1', title: 'R1 Gi0/1 10.20.20.1 up/up', points: 1, type: 'show', device: 'R1', command: 'show ip interface brief', match: '^GigabitEthernet0/1\\s+10\\.20\\.20\\.1\\s+YES\\s+\\S+\\s+up\\s+up' },
    { id: 'gw-pc1', title: 'PC1 게이트웨이 R1 Gi0/0', points: 1, type: 'hostIp', device: 'PC1', gwIface: { device: 'R1', port: 'Gi0/0' } },
    { id: 'gw-pc2', title: 'PC2 게이트웨이 R1 Gi0/0', points: 1, type: 'hostIp', device: 'PC2', gwIface: { device: 'R1', port: 'Gi0/0' } },
    { id: 'gw-pc5', title: 'PC5 게이트웨이 R1 Gi0/1', points: 1, type: 'hostIp', device: 'PC5', gwIface: { device: 'R1', port: 'Gi0/1' } },
    { id: 'gw-pc6', title: 'PC6 게이트웨이 R1 Gi0/1', points: 1, type: 'hostIp', device: 'PC6', gwIface: { device: 'R1', port: 'Gi0/1' } },
    { id: 'p-1-5', title: 'PC1 → PC5 (R1 경유)', points: 2, type: 'ping', from: 'PC1', to: '10.20.20.15' },
    { id: 'p-6-2', title: 'PC6 → PC2 (R1 경유)', points: 2, type: 'ping', from: 'PC6', to: '10.20.10.12' },
    { id: 'p-1-2', title: 'PC1 → PC2 (같은 층)', points: 1, type: 'ping', from: 'PC1', to: '10.20.10.12' },
    // 아래는 위 ping이 채운 표를 읽는다(순서 유지)
    { id: 'arp-r1', title: 'R1 ARP 표에 2층 PC5', points: 1, type: 'show', device: 'R1', command: 'show arp', match: '^Internet\\s+10\\.20\\.20\\.15\\s+\\d+\\s+[0-9a-f.]+\\s+ARPA\\s+GigabitEthernet0/1$' },
    { id: 'arp-pc1', title: 'PC1 ARP 표에 게이트웨이 10.20.10.1', points: 1, type: 'show', device: 'PC1', command: 'arp -a', match: '^\\s+10\\.20\\.10\\.1\\s+[0-9a-f.]+\\s+dynamic$' },
    { id: 'boundary', title: '직결 링크 닫힘: 두 층 사이 2계층 경로 없음', points: 2, type: 'show', device: 'HQ-A2', command: 'show interfaces status', match: '^Gi0/2\\s+(disabled|notconnect)\\s' },
  ],
  solution: {
    steps: [
      { device: 'HQ-A1', config: `interface GigabitEthernet0/2
        no shutdown` },
      { device: 'PC1', exec: ['ping 10.20.10.12'] },
      { device: 'HQ-A2', exec: ['show mac address-table'] },
      { device: 'HQ-A1', config: `interface GigabitEthernet0/2
        shutdown` },
      { device: 'R1', config: `interface GigabitEthernet0/0
        ip address 10.20.10.1 255.255.255.0
        no shutdown
        interface GigabitEthernet0/1
        ip address 10.20.20.1 255.255.255.0
        no shutdown` },
      { host: 'PC1', ip: '10.20.10.11/24', gw: '10.20.10.1' },
      { host: 'PC2', ip: '10.20.10.12/24', gw: '10.20.10.1' },
      { host: 'PC5', ip: '10.20.20.15/24', gw: '10.20.20.1' },
      { host: 'PC6', ip: '10.20.20.16/24', gw: '10.20.20.1' },
    ],
  },
};
