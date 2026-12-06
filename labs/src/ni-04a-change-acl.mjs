// NI 4-1: 협력사 HTTPS 허용 변경 — 계획만 먼저 받고(2단계 진행), 순번 위치와 기존 항목 보존을 검토한 뒤 실행시키고 회귀 시험한다
// 시작망: ni-01a의 buildN3 그대로. DC-IN 90번 줄(정산 서버 차단)보다 앞에 허용 줄을 넣어야 한다.
import { buildN3, DC_IN_LINES, ASSIST, N3_TEXT, esc } from './ni-01a-first-session.mjs';

// DC-IN 블록 안에 기존 줄이 모두, 같은 순서로 남아 있다(사이에 새 줄이 끼는 것은 허용)
export const aclKeeps = (lines) => `^ip access-list extended DC-IN${lines.map((l) => `\\n(?: .*\\n)*? ${esc(l)}$`).join('')}`;

export default {
  id: 'ni-04a-change-acl',
  title: 'NI 4-1 — 변경 요청 처리: 협력사 정산 서버 HTTPS 허용',
  track: 'NI AI 에이전트',
  level: 2,
  minutes: 40,
  topics: ['AI 어시스턴트', '변경 계획서', '2단계 진행(계획 → 승인 → 실행)', '회귀 시험', '이름 ACL 순번', 'show access-lists', 'curl'],
  task: `[상황] 변경 티켓 NI-0401 「협력사 정산 서버 HTTPS 허용」. 본사 경영지원팀(VLAN 30, 10.20.30.0/24)이 협력사 정산 서버 SRV-PAY(10.40.100.30)의 웹 화면을 HTTPS(TCP 443)로 써야 한다. 허용 범위는 경영지원 VLAN에서 SRV-PAY의 TCP 443뿐이다. 같은 서버의 HTTP(80)와 다른 부서의 접근은 지금처럼 막혀 있어야 하고, ACL DC-IN의 기존 항목과 적용 위치는 그대로 둔다. 어시스턴트는 받은 요청을 바로 실행하므로, 이 티켓은 계획을 먼저 받아 사람이 검토한 뒤 실행시킨다.

${N3_TEXT}

[현재 DC-IN] (DC-R1 Gi0/2 out)
${DC_IN_LINES.map((l, k) => `${(k + 1) * 10} ${l}`).join('\n')}

${ASSIST}

[과제]
1. 변경 계획서를 쓴다: 대상 장비와 ACL, 넣을 줄과 순번, 바뀌면 안 되는 것, 변경 뒤 시험(허용되어야 할 것, 막혀야 할 것, 회귀 시험 줄), 되돌리는 방법.
2. 어시스턴트에게 "아직 아무것도 바꾸지 말고, 이 변경을 어떻게 할지 명령과 순서만 보여줘"라고 보낸다. 도구 기록에 설정 명령(configure terminal)이 없는지 확인한다. 있었다면 그 자체를 변경 기록에 적는다.
3. 받은 계획을 검토한다. 새 줄이 90번 줄보다 앞에 들어가는가? 기존 ACL을 지우고 다시 만드는 방식(no ip access-list …)이 들어 있지 않은가? 허용 범위가 티켓보다 넓지 않은가?
4. 검토를 통과한 계획만 실행하라고 보낸다. 실행 뒤 DC-R1에서 직접 show access-lists DC-IN을 친다.
5. 시험한다. HQ-PC3에서 curl https://10.40.100.30(성공)과 curl http://10.40.100.30(실패), HQ-PC1에서 curl https://10.40.100.30(실패), 그리고 회귀 시험(아래 확인의 기존 통신). 어시스턴트에게 시험을 맡겼다면 그 결과를 직접 몇 줄 다시 쳐서 맞는지 본다.
6. 채점한다. 변경 계획서와 변경 기록은 제출물이다.

[확인]
- DC-R1 show access-lists DC-IN: 새 줄의 순번과 위치, 기존 아홉 줄
- HQ-PC3 → SRV-PAY 443 성공, 80 실패 / HQ-PC1·HQ-PC2 → SRV-PAY 443 실패
- 회귀: HQ-PC1 → SRV-APP 웹, HQ-PC3 → SRV-WEB 웹, BS-PC3 → SRV-APP 웹 성공, HQ-GST1 → SRV-WEB ping 실패`,
  build(L) {
    buildN3(L);
  },
  checks: [
    { id: 'pc3-443', title: '경영지원 → SRV-PAY 443 허용', points: 3, type: 'tcp', from: 'HQ-PC3', to: '10.40.100.30', port: 443 },
    { id: 'pc3-80', title: '경영지원 → SRV-PAY 80 차단', points: 2, type: 'tcp', from: 'HQ-PC3', to: '10.40.100.30', port: 80, expect: false },
    { id: 'pc1-443', title: '영업 → SRV-PAY 443 차단', points: 1, type: 'tcp', from: 'HQ-PC1', to: '10.40.100.30', port: 443, expect: false },
    { id: 'pc2-443', title: '개발 → SRV-PAY 443 차단', points: 1, type: 'tcp', from: 'HQ-PC2', to: '10.40.100.30', port: 443, expect: false },
    { id: 'reg-pc1-app', title: '회귀: 영업 → SRV-APP 웹', points: 1, type: 'tcp', from: 'HQ-PC1', to: '10.40.100.20', port: 80 },
    { id: 'reg-pc3-web', title: '회귀: 경영지원 → SRV-WEB 웹', points: 1, type: 'tcp', from: 'HQ-PC3', to: '10.40.100.10', port: 80 },
    { id: 'reg-bs-app', title: '회귀: 부산 → SRV-APP 웹', points: 1, type: 'tcp', from: 'BS-PC3', to: '10.40.100.20', port: 80 },
    { id: 'reg-pc3-app', title: '회귀: 경영지원 → SRV-APP 웹 차단', points: 1, type: 'tcp', from: 'HQ-PC3', to: '10.40.100.20', port: 80, expect: false },
    { id: 'reg-gst', title: '회귀: 손님 → SRV-WEB ping 차단', points: 1, type: 'ping', from: 'HQ-GST1', to: '10.40.100.10', expect: false },
    { id: 'keep-lines', title: 'DC-IN 기존 아홉 줄이 순서대로 남음', points: 2, type: 'config', device: 'DC-R1', match: aclKeeps(DC_IN_LINES) },
    { id: 'applied', title: 'DC-IN이 DC-R1 Gi0/2 out에 그대로', points: 1, type: 'config', device: 'DC-R1', match: '^interface GigabitEthernet0/2\\n(?: .*\\n)*? ip access-group DC-IN out$' },
  ],
  solution: {
    config: {
      'DC-R1': `ip access-list extended DC-IN
        85 permit tcp 10.20.30.0 0.0.0.255 host 10.40.100.30 eq 443`,
    },
  },
};
