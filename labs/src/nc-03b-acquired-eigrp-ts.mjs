// NC 3-2: 인수한 회사망 EIGRP 이웃 진단(고장 진단 랩)
// 시작 상태에 넣은 고장(지문에는 쓰지 않음): AQ-R2 AS 55, AQ-R3 key-string 불일치,
// AQ-R4 업링크 passive, AQ-R4 지점 LAN이 network 문에서 빠짐.
const P4 = ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2', 'GigabitEthernet0/3'];

export default {
  id: 'nc-03b-acquired-eigrp-ts',
  title: 'NC 3-2 — 인수한 회사망 EIGRP 이웃 진단',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 40,
  topics: ['EIGRP 이웃 조건', 'AS 번호', 'key chain 인증', 'passive-interface', 'show ip eigrp neighbors', 'show ip protocols', '장애 기록'],
  task: `[티켓] "인수 회사 지점 세 곳(AQ-R2, AQ-R3, AQ-R4 아래)의 PC가 모두 인수 회사 서버 AQ-SRV에 접속하지 못함. 지점 안에서는 정상. 인수 회사 IT 담당자가 퇴사해 설정 근거 문서 없음."

[상황] 인수한 회사망은 classic mode EIGRP AS 50 하나로 운영하기로 되어 있다. 코어 AQ-R1과 지점 라우터 사이 링크 중 AQ-R1–AQ-R3 링크는 회사 보안 기준에 따라 MD5 인증(key chain AQ-KEY, key 1, 키 문자열 Aq50-Link)을 쓴다. 인증을 없애서 해결하면 안 된다. 주소는 모두 맞게 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| AQ-R1 | Gi0/0 (AQ-R2) | 10.255.50.1/30 |
| AQ-R1 | Gi0/1 (AQ-R3) | 10.255.50.5/30 |
| AQ-R1 | Gi0/2 (AQ-R4) | 10.255.50.9/30 |
| AQ-R1 | Gi0/3 (서버 LAN) | 10.50.100.1/24 |
| AQ-R2 | Gi0/0 (AQ-R1) / Gi0/1 (지점 LAN) | 10.255.50.2/30, 10.50.21.1/24 |
| AQ-R3 | Gi0/0 (AQ-R1) / Gi0/1 (지점 LAN) | 10.255.50.6/30, 10.50.22.1/24 |
| AQ-R4 | Gi0/0 (AQ-R1) / Gi0/1 (지점 LAN) | 10.255.50.10/30, 10.50.23.1/24 |
| AQ-SRV | 서버 | 10.50.100.10/24, GW 10.50.100.1 |
| PC2 / PC3 / PC4 | 지점 PC | 10.50.21.10, 10.50.22.10, 10.50.23.10 /24, GW 각 지점 .1 |

[과제]
1. AQ-R1에서 EIGRP 이웃 수와 라우팅 표를 확인해 증상을 기록한다.
2. 지점 라우터마다 EIGRP 상태를 AQ-R1과 비교해 이웃이 맺어지지 않거나 경로가 빠지는 원인을 찾는다.
3. 한 번에 한 가지씩 고치고, 고칠 때마다 이웃 수와 라우팅 표를 다시 확인한다.
4. 고장마다 장애 기록(증상, 확인한 명령과 결과, 원인, 조치)을 남긴다.
5. 끝나면 모든 지점 PC에서 AQ-SRV로 ping이 되어야 한다. 운영 기준(AS 50, AQ-R1–AQ-R3 링크 MD5 인증)은 지킨다.

[확인]
- show ip eigrp neighbors, show ip eigrp interfaces, show ip protocols
- show ip route eigrp, show key chain, show running-config
- PC2·PC3·PC4에서 10.50.100.10으로 ping`,
  build(L) {
    L.dev('router', 'AQ-R1', 450, 150, { ports: P4 });
    L.dev('server', 'AQ-SRV', 450, 20);
    L.dev('router', 'AQ-R2', 180, 330);
    L.dev('router', 'AQ-R3', 450, 330);
    L.dev('router', 'AQ-R4', 720, 330);
    L.dev('pc', 'PC2', 180, 500);
    L.dev('pc', 'PC3', 450, 500);
    L.dev('pc', 'PC4', 720, 500);
    L.link('AQ-R1', 'Gi0/0', 'AQ-R2', 'Gi0/0');
    L.link('AQ-R1', 'Gi0/1', 'AQ-R3', 'Gi0/0');
    L.link('AQ-R1', 'Gi0/2', 'AQ-R4', 'Gi0/0');
    L.link('AQ-R1', 'Gi0/3', 'AQ-SRV', 'Fa0');
    L.link('AQ-R2', 'Gi0/1', 'PC2', 'Fa0');
    L.link('AQ-R3', 'Gi0/1', 'PC3', 'Fa0');
    L.link('AQ-R4', 'Gi0/1', 'PC4', 'Fa0');
    L.cfg('AQ-R1', `hostname AQ-R1
      key chain AQ-KEY
      key 1
      key-string Aq50-Link
      interface g0/0
      ip address 10.255.50.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.50.5 255.255.255.252
      ip authentication mode eigrp 50 md5
      ip authentication key-chain eigrp 50 AQ-KEY
      no shutdown
      interface g0/2
      ip address 10.255.50.9 255.255.255.252
      no shutdown
      interface g0/3
      ip address 10.50.100.1 255.255.255.0
      no shutdown
      router eigrp 50
      network 10.255.50.0 0.0.0.255
      network 10.50.0.0 0.0.255.255
      passive-interface g0/3
      no auto-summary`);
    L.cfg('AQ-R2', `hostname AQ-R2
      interface g0/0
      ip address 10.255.50.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.50.21.1 255.255.255.0
      no shutdown
      router eigrp 55
      network 10.255.50.0 0.0.0.3
      network 10.50.21.0 0.0.0.255
      passive-interface g0/1
      no auto-summary`);
    L.cfg('AQ-R3', `hostname AQ-R3
      key chain AQ-KEY
      key 1
      key-string Aq50-link
      interface g0/0
      ip address 10.255.50.6 255.255.255.252
      ip authentication mode eigrp 50 md5
      ip authentication key-chain eigrp 50 AQ-KEY
      no shutdown
      interface g0/1
      ip address 10.50.22.1 255.255.255.0
      no shutdown
      router eigrp 50
      network 10.255.50.4 0.0.0.3
      network 10.50.22.0 0.0.0.255
      passive-interface g0/1
      no auto-summary`);
    L.cfg('AQ-R4', `hostname AQ-R4
      interface g0/0
      ip address 10.255.50.10 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.50.23.1 255.255.255.0
      no shutdown
      router eigrp 50
      network 10.255.50.8 0.0.0.3
      passive-interface g0/0
      passive-interface g0/1
      no auto-summary`);
    L.host('AQ-SRV', { ip: '10.50.100.10/24', gw: '10.50.100.1' });
    L.host('PC2', { ip: '10.50.21.10/24', gw: '10.50.21.1' });
    L.host('PC3', { ip: '10.50.22.10/24', gw: '10.50.22.1' });
    L.host('PC4', { ip: '10.50.23.10/24', gw: '10.50.23.1' });
  },
  checks: [
    { id: 'nbr-r1', title: 'AQ-R1 EIGRP 이웃 3개', points: 3, type: 'eigrpNeighbors', device: 'AQ-R1', count: 3 },
    { id: 'as50', title: 'AQ-R2는 AS 50으로 동작(AS 55 프로세스 없음)', points: 1, type: 'config', device: 'AQ-R2', match: String.raw`^router eigrp 55`, absent: true },
    { id: 'auth-r1', title: 'AQ-R1–AQ-R3 링크 MD5 인증 유지(AQ-R1)', points: 1, type: 'config', device: 'AQ-R1', match: String.raw`^interface GigabitEthernet0/1\n(?: .*\n)*? ip authentication mode eigrp 50 md5` },
    { id: 'auth-r3', title: 'AQ-R1–AQ-R3 링크 MD5 인증 유지(AQ-R3)', points: 1, type: 'config', device: 'AQ-R3', match: String.raw`^interface GigabitEthernet0/0\n(?: .*\n)*? ip authentication mode eigrp 50 md5` },
    { id: 'rt-21', title: 'AQ-R1에 D 10.50.21.0/24', points: 2, type: 'route', device: 'AQ-R1', prefix: '10.50.21.0/24', code: 'D' },
    { id: 'rt-22', title: 'AQ-R1에 D 10.50.22.0/24', points: 2, type: 'route', device: 'AQ-R1', prefix: '10.50.22.0/24', code: 'D' },
    { id: 'rt-23', title: 'AQ-R1에 D 10.50.23.0/24', points: 2, type: 'route', device: 'AQ-R1', prefix: '10.50.23.0/24', code: 'D' },
    { id: 'r4-srv', title: 'AQ-R4에 D 10.50.100.0/24', points: 1, type: 'route', device: 'AQ-R4', prefix: '10.50.100.0/24', code: 'D' },
    { id: 'ping-2', title: 'PC2 → AQ-SRV', points: 2, type: 'ping', from: 'PC2', to: '10.50.100.10' },
    { id: 'ping-3', title: 'PC3 → AQ-SRV', points: 2, type: 'ping', from: 'PC3', to: '10.50.100.10' },
    { id: 'ping-4', title: 'PC4 → AQ-SRV', points: 2, type: 'ping', from: 'PC4', to: '10.50.100.10' },
    { id: 'ping-24', title: 'PC2 → PC4(지점 사이)', points: 1, type: 'ping', from: 'PC2', to: '10.50.23.10' },
  ],
  solution: {
    config: {
      'AQ-R2': `no router eigrp 55
        router eigrp 50
        network 10.255.50.0 0.0.0.3
        network 10.50.21.0 0.0.0.255
        passive-interface g0/1
        no auto-summary`,
      'AQ-R3': `key chain AQ-KEY
        key 1
        key-string Aq50-Link`,
      'AQ-R4': `router eigrp 50
        no passive-interface g0/0
        network 10.50.23.0 0.0.0.255`,
    },
  },
};
