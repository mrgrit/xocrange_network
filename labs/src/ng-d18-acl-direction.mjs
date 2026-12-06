// NG D-18: ACL 적용 방향 오류 — 드릴. 시작 = nb-06b-acl 정답 상태 + 고장 하나(SRVGW Gi0/1의 ACL 15를 out → in).
// 추가 검사 no-in: 정책에 없는 방향(SRVGW Gi0/1 in)에 ACL 15가 남지 않음(out만 다시 걸고 in을 그대로 두는 조치를 잡는다).
import base from './nb-06b-acl.mjs';
import { drill } from '../../tools/lab-kit.mjs';
import { ACL_DESIGN } from './ng-d17-acl-order.mjs';

export default drill(base, {
  id: 'ng-d18-acl-direction',
  title: 'NG D-18 — ACL 적용 방향 오류',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', '표준 ACL', 'ip access-group in/out', 'show ip interface', 'show access-lists', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D18(신고: 보안팀 정기 점검). "게스트 PC에서 경영지원팀 PC로 ping이 된다. 경영지원팀 보호 ACL 15는 그대로 있다. 지난주 SRVGW 인터페이스 설정을 다시 넣었다." 사용자 불편 신고는 없다.

[설계]
${ACL_DESIGN}

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 정책을 기준으로 원인이 된 설정만 고친다. 정책과 맞는 다른 설정은 바꾸지 않는다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-GUEST → PC-HR ping(막혀야 함), PC-STAFF → PC-HR ping
- SRVGW: show access-lists 15 (보내기 전과 뒤의 일치 횟수를 비교), show ip interface GigabitEthernet0/1`,
  inject: [{ device: 'SRVGW', config: 'interface GigabitEthernet0/1\n no ip access-group 15 out\n ip access-group 15 in' }],
  fix: { config: { SRVGW: 'interface GigabitEthernet0/1\n no ip access-group 15 in\n ip access-group 15 out' } },
  checks: [
    ...base.checks,
    { id: 'no-in', title: 'SRVGW Gi0/1 in에 ACL 15를 걸지 않음', points: 1, type: 'config', device: 'SRVGW', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip access-group 15 in$', absent: true },
  ],
});
