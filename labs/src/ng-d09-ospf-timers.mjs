// NG D-09: OSPF hello·dead 타이머 불일치 — 드릴. 시작 = nb-03a-ospf-single-area 정답 상태 + 고장 하나(EDGE Gi0/0 hello 간격).
import base from './nb-03a-ospf-single-area.mjs';
import { drill } from '../../tools/lab-kit.mjs';
import { OSPF_DESIGN, TS_STEPS } from './ng-d08-ospf-area.mjs';

export default drill(base, {
  id: 'ng-d09-ospf-timers',
  title: 'NG D-09 — OSPF hello·dead 타이머 불일치',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', 'OSPF 이웃 조건', 'hello·dead 타이머', 'show ip ospf interface', 'debug ip ospf hello', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D09(신고: 네트워크 감시). "인터넷 경계 라우터 EDGE의 OSPF 이웃이 모두 사라졌다. 남관 PC가 인터넷에 못 나간다. 빠른 장애 감지를 위해 EDGE 설정을 바꿔 보는 시험 작업이 있었다." 북관과 남관 사이 통신은 정상이다.

${OSPF_DESIGN}
백본의 OSPF 타이머는 세 라우터 모두 기본값을 쓴다.

${TS_STEPS}

[확인]
- PC-S → 203.0.113.99, PC-N → PC-S ping
- 세 라우터: show ip ospf neighbor, show ip ospf interface GigabitEthernet0/0, show ip route ospf
- debug ip ospf hello (끝나면 undebug all)`,
  inject: [{ device: 'EDGE', config: 'interface GigabitEthernet0/0\n ip ospf hello-interval 5' }],
  fix: { config: { EDGE: 'interface GigabitEthernet0/0\n no ip ospf hello-interval' } },
});
