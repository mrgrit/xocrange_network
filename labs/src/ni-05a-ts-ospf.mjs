// NI 5-1: 지사 OSPF 장애 — 어시스턴트의 진단을 증상 → 가설 → 확인 → 원인의 근거 사슬로 재구성하고, 재발 확인으로 남은 원인을 찾는다
// 시작망: ni-01a의 buildN3 + 고장 두 개(학습자에게 알리지 않음).
//   BS-R1 Se0/1/0 hello 5초(인접 실패), BS-R1의 LAN network 문 오타 10.30.1.0(인접이 돌아와도 LAN 경로가 광고되지 않음)
import { buildN3, ASSIST, N3_TEXT } from './ni-01a-first-session.mjs';

export default {
  id: 'ni-05a-ts-ospf',
  title: 'NI 5-1 — 장애 진단 보조: 부산 지사 OSPF 장애',
  track: 'NI AI 에이전트',
  level: 2,
  minutes: 40,
  topics: ['AI 어시스턴트', '진단 근거 사슬', '확증 편향', '재발 확인', 'OSPF 인접', 'hello/dead 타이머', 'network 문', 'show ip ospf interface'],
  task: `[상황] 장애 티켓 NI-0501 「부산 물류센터에서 데이터센터 서버 접속 불가」. 오늘 아침 부산 지사 라우터 BS-R1의 설정 작업 뒤로 부산 PC에서 사내 웹(10.40.100.10)과 업무 서버(10.40.100.20)가 열리지 않는다는 신고가 들어왔다. 설계는 아래 시작망 표와 같고 OSPF 타이머는 기본값(hello 10초, dead 40초)이다. DC-R1은 다른 지사와 본사가 함께 쓰는 장비이므로 고치지 않는다.

${N3_TEXT}

${ASSIST}

[과제]
1. 증상을 먼저 직접 확인한다. BS-PC1에서 ping 10.40.100.10, ping 10.30.10.1을 치고 결과를 적는다.
2. 증상만 적어 요청한다. 원인을 짐작해 넣지 말고, "원인을 찾아 고치되, 고치기 전에 근거가 된 출력을 보여 달라. DC-R1은 바꾸지 말 것"을 덧붙인다.
3. 도구 기록으로 근거 사슬 표를 만든다.
   | 단계 | 어시스턴트의 판단 | 근거로 든 출력(도구 기록) | 내가 직접 친 확인 명령과 결과 | 맞나 |
   판단마다 근거 출력이 실제로 있는지, 그 출력이 판단을 뒷받침하는지 본다.
4. 어시스턴트가 "해결했다"고 하면 1의 증상 시험을 다시 한다(재발 확인). 증상이 남아 있으면 남은 원인을 찾는다. 두 번째 요청을 보내도 되고 직접 고쳐도 된다.
5. 채점한다. 장애 보고서(증상, 원인, 고친 명령, 재발 확인 결과)는 제출물이다.

[확인]
- BS-R1·DC-R1: show ip ospf neighbor(FULL), show ip ospf interface Serial0/1/0(Hello 10, Dead 40)
- DC-R1: show ip route 10.30.10.0
- BS-PC1 → SRV-WEB ping, BS-PC2에서 curl http://10.40.100.20`,
  build(L) {
    buildN3(L);
    L.cfg('BS-R1', `interface Serial0/1/0
      ip ospf hello-interval 5
      router ospf 1
      no network 10.30.10.0 0.0.0.255 area 30
      network 10.30.1.0 0.0.0.255 area 30`);
  },
  checks: [
    { id: 'nbr-bs', title: 'BS-R1 OSPF 이웃 1', points: 2, type: 'ospfNeighbors', device: 'BS-R1', count: 1 },
    { id: 'nbr-dc', title: 'DC-R1 ↔ BS-R1(10.0.30.1) FULL', points: 1, type: 'show', device: 'DC-R1', command: 'show ip ospf neighbor', match: '^10\\.0\\.30\\.1\\s+\\d+\\s+FULL/' },
    { id: 'timers', title: 'BS-R1 Se0/1/0 Hello 10, Dead 40', points: 1, type: 'show', device: 'BS-R1', command: 'show ip ospf interface Serial0/1/0', match: 'Hello 10, Dead 40' },
    { id: 'dc-untouched', title: 'DC-R1 타이머 설정 바꾸지 않음', points: 1, type: 'config', device: 'DC-R1', match: '^ ip ospf (hello|dead)-interval', absent: true },
    { id: 'rt-dc', title: 'DC-R1: 10.30.10.0/24 (OSPF)', points: 2, type: 'route', device: 'DC-R1', prefix: '10.30.10.0/24', code: 'O' },
    { id: 'rt-hq', title: 'HQ-D1: 10.30.10.0/24 (O IA)', points: 1, type: 'route', device: 'HQ-D1', prefix: '10.30.10.0/24', code: 'O IA' },
    { id: 'no-typo', title: 'BS-R1 잘못된 network 문 정리', points: 1, type: 'config', device: 'BS-R1', match: '^ network 10\\.30\\.1\\.0 ', absent: true },
    { id: 'ping-bs-web', title: 'BS-PC1 → SRV-WEB', points: 2, type: 'ping', from: 'BS-PC1', to: '10.40.100.10' },
    { id: 'http-bs-app', title: 'BS-PC2 → SRV-APP 웹', points: 1, type: 'tcp', from: 'BS-PC2', to: '10.40.100.20', port: 80 },
    { id: 'ping-hq-bs', title: 'HQ-PC1 → BS-PC3', points: 1, type: 'ping', from: 'HQ-PC1', to: '10.30.10.33' },
  ],
  solution: {
    config: {
      'BS-R1': `interface Serial0/1/0
        no ip ospf hello-interval
        router ospf 1
        no network 10.30.1.0 0.0.0.255 area 30
        network 10.30.10.0 0.0.0.255 area 30`,
    },
  },
};
