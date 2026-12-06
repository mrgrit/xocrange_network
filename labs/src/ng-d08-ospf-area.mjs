// NG D-08: OSPF 영역 번호 불일치 — 드릴. 시작 = nb-03a-ospf-single-area 정답 상태 + 고장 하나(SOUTH 백본 network 문의 영역).
import base from './nb-03a-ospf-single-area.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export const OSPF_DESIGN = `[설계] NORTH·SOUTH·EDGE가 백본 스위치 SW-BB의 10.255.0.0/28에 함께 붙고 OSPF 프로세스 20, 영역 0 하나로 이웃이 된다. router-id는 NORTH 10.0.20.1, SOUTH 10.0.20.2, EDGE 10.0.20.3이다. 백본에서 NORTH가 DR(우선순위 200), SOUTH가 BDR(100), EDGE는 우선순위 0이다. 사용자 LAN 인터페이스는 passive이고, 참조 대역폭은 10000이다. EDGE는 ISP 쪽 기본 경로를 OSPF로 내려 준다.
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| NORTH | Gi0/0 | 10.255.0.1/28 | 백본(SW-BB) |
| NORTH | Gi0/1 | 10.20.10.1/24 | 북관 LAN(영업 VLAN 10) |
| SOUTH | Gi0/0 | 10.255.0.2/28 | 백본(SW-BB) |
| SOUTH | Gi0/1 | 10.20.20.1/24 | 남관 LAN(개발 VLAN 20) |
| EDGE | Gi0/0 | 10.255.0.3/28 | 백본(SW-BB) |
| EDGE | Gi0/1 | 203.0.113.2/30 | ISP 쪽 |
| ISP | Gi0/0, Lo0 | 203.0.113.1/30, 203.0.113.99/32 | 외부 시험 주소 |
| PC-N / PC-S | | 10.20.10.10 / 10.20.20.10, GW .1 | |`;

export const TS_STEPS = `[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다. debug를 켰다면 끄고 끝낸다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.`;

export default drill(base, {
  id: 'ng-d08-ospf-area',
  title: 'NG D-08 — OSPF 영역 번호 불일치',
  track: 'NG 장애 처리',
  level: 1,
  minutes: 15,
  topics: ['장애 처리', 'OSPF 이웃 조건', '영역 번호', 'show ip ospf interface brief', 'debug ip ospf adj', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D08(신고: 남관 개발팀). "남관 PC가 북관 PC와 인터넷에 모두 닿지 않는다. 어젯밤 남관 라우터 SOUTH의 OSPF 설정을 문서에 맞춰 다시 넣었다."

${OSPF_DESIGN}

${TS_STEPS}

[확인]
- PC-N → PC-S, PC-S → 203.0.113.99 ping
- 세 라우터: show ip ospf neighbor, show ip ospf interface brief, show ip route ospf
- show logging, debug ip ospf adj (끝나면 undebug all)`,
  inject: [{ device: 'SOUTH', config: 'router ospf 20\n no network 10.255.0.0 0.0.0.15 area 0\n network 10.255.0.0 0.0.0.15 area 1' }],
  fix: { config: { SOUTH: 'router ospf 20\n no network 10.255.0.0 0.0.0.15 area 1\n network 10.255.0.0 0.0.0.15 area 0' } },
});
