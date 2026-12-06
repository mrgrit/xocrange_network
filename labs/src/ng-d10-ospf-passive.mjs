// NG D-10: 잘못 건 passive-interface — 드릴. 시작 = nb-03a-ospf-single-area 정답 상태 + 고장 하나(NORTH passive-interface default).
import base from './nb-03a-ospf-single-area.mjs';
import { drill } from '../../tools/lab-kit.mjs';
import { OSPF_DESIGN, TS_STEPS } from './ng-d08-ospf-area.mjs';

export default drill(base, {
  id: 'ng-d10-ospf-passive',
  title: 'NG D-10 — 잘못 건 passive-interface',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', 'OSPF 이웃 조건', 'passive-interface default', 'show ip protocols', 'show ip ospf interface', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D10(신고: 북관 영업팀). "북관 PC가 남관 PC에 닿지 않는다. 보안 점검에서 '사용자 LAN 쪽으로 OSPF hello를 보내지 말라'는 지적을 받아 NORTH 설정을 손봤다." 오류 로그는 보이지 않는다고 한다.

${OSPF_DESIGN}
보안 점검 지적 사항(사용자 LAN 쪽으로 hello를 보내지 않음)은 조치 뒤에도 지켜야 한다.

${TS_STEPS}

[확인]
- PC-N → PC-S ping
- 세 라우터: show ip ospf neighbor, show ip ospf interface brief, show ip ospf interface GigabitEthernet0/0
- NORTH: show ip protocols, show running-config`,
  inject: [{ device: 'NORTH', config: 'router ospf 20\n passive-interface default' }],
  fix: { config: { NORTH: 'router ospf 20\n no passive-interface GigabitEthernet0/0' } },
});
