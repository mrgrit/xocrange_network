// NI 2-2: 새 지사 라우터 연결 요청 — 광주 지사 GJ-R1의 주소·OSPF 영역 70을 요청문으로 맡기고 인접·경로·통신을 대조한다
// 시작망: ni-01a의 buildN3 + 광주 지사 GJ-R1·GJ-SW1·GJ-PC1(배선만). 영역 번호는 누리마켓 관례(영역 = 사이트 번호)를 따라 70.
import { buildN3, ASSIST, N3_TEXT, all } from './ni-01a-first-session.mjs';

export default {
  id: 'ni-02b-nl-ospf-branch',
  title: 'NI 2-2 — 새 지사 라우터의 OSPF 연결을 자연어로 요청하기',
  track: 'NI AI 에이전트',
  level: 2,
  minutes: 45,
  topics: ['AI 어시스턴트', '요청문', '빈칸 채우기', 'OSPF 다중 영역', 'ABR', 'O IA', 'clock rate', 'passive-interface', 'show ip ospf neighbor'],
  task: `[상황] 운영 티켓 NI-0202 「광주 지사 개설」. 광주 지사 라우터 GJ-R1, 스위치 GJ-SW1, PC GJ-PC1이 설치되고 배선이 끝났다. GJ-R1은 공장 출고 상태다. 데이터센터 라우터 DC-R1과 GJ-R1 사이 전용 회선(DC-R1 Se0/1/1 – GJ-R1 Se0/1/0, DC-R1이 DCE)으로 연결하고, 광주는 OSPF 영역 70으로 넣는다. 본사에서 광주 PC로, 광주 PC에서 데이터센터 웹 서버로 통신이 되어야 한다. DC-R1의 다른 인터페이스와 영역은 건드리지 않는다.

${N3_TEXT}

[요구사항 문서]
| 장비 | 항목 | 값 |
|---|---|---|
| DC-R1 | Se0/1/1 | 10.255.0.13/30, clock rate 128000 |
| GJ-R1 | Se0/1/0 | 10.255.0.14/30 |
| GJ-R1 | Gi0/0 | 10.70.10.1/24 (광주 LAN, GJ-SW1 쪽) |
| GJ-R1 | Loopback0 | 10.0.70.1/32 |
| GJ-R1 | OSPF | 프로세스 1, router-id 10.0.70.1. 회선, LAN, Loopback0을 영역 70에 넣는다. LAN 쪽 Gi0/0에서는 Hello를 보내지 않는다 |
| DC-R1 | OSPF | 기존 프로세스 1에 회선 10.255.0.12/30을 영역 70으로 더한다 |
| GJ-PC1 | 주소 | 10.70.10.11/24, 게이트웨이 10.70.10.1, DNS 10.40.100.10 |

${ASSIST}

[과제]
1. (비교용) 영역 번호와 포트를 빼고 "광주 지사 라우터를 OSPF로 연결해줘"를 먼저 보내 본다. 어시스턴트가 고른 영역·포트·주소를 도구 기록에서 찾아 적은 뒤, 랩을 다시 불러오고 어시스턴트를 초기화한다.
2. 요구사항 문서로 요청문을 쓴다. 장비를 새로 더하거나 케이블을 다시 잇지 말라는 제약(이미 배선되어 있다)과, 끝나면 이웃 상태·경로·ping으로 확인하라는 요청을 넣는다.
3. 도구 기록에서 어시스턴트가 영역 70과 Se0/1/1을 썼는지, clock rate를 넣었는지 확인한다.
4. 직접 확인한다. 본사 HQ-D1의 경로 표에서 광주 LAN의 경로 코드가 무엇인지, 왜 그 코드인지 적는다.
5. 채점한다.

[확인]
- DC-R1, GJ-R1: show ip ospf neighbor(서로 FULL), show ip ospf interface brief(영역 70)
- HQ-D1: show ip route ospf에서 10.70.10.0/24
- HQ-PC1 → GJ-PC1(10.70.10.11) ping, GJ-PC1에서 curl http://10.40.100.10`,
  build(L) {
    buildN3(L);
    L.dev('router', 'GJ-R1', 420, -80);
    L.dev('switch', 'GJ-SW1', 660, -80);
    L.dev('pc', 'GJ-PC1', 860, -80);
    L.link('DC-R1', 'Se0/1/1', 'GJ-R1', 'Se0/1/0', { dce: 'a' });
    L.link('GJ-R1', 'Gi0/0', 'GJ-SW1', 'Gi0/1');
    L.link('GJ-PC1', 'Fa0', 'GJ-SW1', 'Fa0/1');
  },
  checks: [
    { id: 'if-gj', title: 'GJ-R1 Se0/1/0 up/up', points: 1, type: 'iface', device: 'GJ-R1', port: 'Se0/1/0' },
    { id: 'if-dc', title: 'DC-R1 Se0/1/1 up/up', points: 1, type: 'iface', device: 'DC-R1', port: 'Se0/1/1' },
    { id: 'clock', title: 'DC-R1 Se0/1/1(DCE) clock rate', points: 1, type: 'config', device: 'DC-R1', match: '^interface Serial0/1/1\\n(?: .*\\n)*? clock rate \\d+$' },
    { id: 'nbr-gj', title: 'GJ-R1 OSPF 이웃 1', points: 2, type: 'ospfNeighbors', device: 'GJ-R1', count: 1 },
    { id: 'nbr-dc', title: 'DC-R1 ↔ GJ-R1(10.0.70.1) FULL', points: 2, type: 'show', device: 'DC-R1', command: 'show ip ospf neighbor', match: '^10\\.0\\.70\\.1\\s+\\d+\\s+FULL/' },
    { id: 'area-70', title: 'GJ-R1 회선·LAN이 영역 70', points: 2, type: 'show', device: 'GJ-R1', command: 'show ip ospf interface brief', match: all('^Se0/1/0\\s+1\\s+70\\s+10\\.255\\.0\\.14/30\\s', '^Gi0/0\\s+1\\s+70\\s+10\\.70\\.10\\.1/24\\s') },
    { id: 'area-dc', title: 'DC-R1 Se0/1/1이 영역 70', points: 1, type: 'show', device: 'DC-R1', command: 'show ip ospf interface brief', match: '^Se0/1/1\\s+1\\s+70\\s+10\\.255\\.0\\.13/30\\s' },
    { id: 'rid', title: 'GJ-R1 router-id 10.0.70.1', points: 1, type: 'show', device: 'GJ-R1', command: 'show ip ospf', match: 'with ID 10\\.0\\.70\\.1\\b' },
    { id: 'passive', title: 'GJ-R1 Gi0/0 Hello 보내지 않음', points: 1, type: 'show', device: 'GJ-R1', command: 'show ip ospf interface GigabitEthernet0/0', match: 'No Hellos \\(Passive interface\\)' },
    { id: 'rt-hq', title: 'HQ-D1: 10.70.10.0/24 (O IA)', points: 2, type: 'route', device: 'HQ-D1', prefix: '10.70.10.0/24', code: 'O IA' },
    { id: 'rt-lo', title: 'HQ-D1: 10.0.70.1/32 (O IA)', points: 1, type: 'route', device: 'HQ-D1', prefix: '10.0.70.1/32', code: 'O IA' },
    { id: 'pc-ip', title: 'GJ-PC1 주소·게이트웨이', points: 1, type: 'hostIp', device: 'GJ-PC1', subnet: '10.70.10.0/24', gwIface: { device: 'GJ-R1', port: 'Gi0/0' } },
    { id: 'ping-hq-gj', title: 'HQ-PC1 → GJ-PC1', points: 2, type: 'ping', from: 'HQ-PC1', to: '10.70.10.11' },
    { id: 'http-gj-web', title: 'GJ-PC1 → SRV-WEB HTTP', points: 1, type: 'tcp', from: 'GJ-PC1', to: '10.40.100.10', port: 80 },
    { id: 'ping-bs', title: '기존 지사 BS-PC1 → SRV-APP', points: 1, type: 'ping', from: 'BS-PC1', to: '10.40.100.20' },
  ],
  solution: {
    config: {
      'DC-R1': `interface Serial0/1/1
        ip address 10.255.0.13 255.255.255.252
        clock rate 128000
        no shutdown
        router ospf 1
        network 10.255.0.12 0.0.0.3 area 70`,
      'GJ-R1': `hostname GJ-R1
        interface Loopback0
        ip address 10.0.70.1 255.255.255.255
        interface Serial0/1/0
        ip address 10.255.0.14 255.255.255.252
        no shutdown
        interface GigabitEthernet0/0
        ip address 10.70.10.1 255.255.255.0
        no shutdown
        router ospf 1
        router-id 10.0.70.1
        passive-interface GigabitEthernet0/0
        network 10.0.70.1 0.0.0.0 area 70
        network 10.255.0.12 0.0.0.3 area 70
        network 10.70.10.0 0.0.0.255 area 70`,
    },
    hosts: { 'GJ-PC1': { ip: '10.70.10.11/24', gw: '10.70.10.1', dns: '10.40.100.10' } },
  },
};
