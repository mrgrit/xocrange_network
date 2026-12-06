// NG D-01: 액세스 포트 VLAN 오배정 — 드릴. 시작 = na-04a-vlan-trunk 정답 상태 + 고장 하나(AS2 Fa0/12 access VLAN).
import base from './na-04a-vlan-trunk.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d01-access-vlan',
  title: 'NG D-01 — 액세스 포트 VLAN 오배정',
  track: 'NG 장애 처리',
  level: 1,
  minutes: 15,
  topics: ['장애 처리', 'access VLAN', 'show vlan brief', 'show interfaces switchport', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D01(신고: 경영지원팀). "2층 경영지원팀 PC-E2가 오늘 아침부터 1층 경영지원팀 PC-W2와 파일 공유가 안 된다. 어젯밤 2층 자리 배치를 바꿨다." 개발팀 PC끼리와 스위치 관리 통신은 정상이라고 한다. PC-E2의 주소 설정은 바꾸지 않았다.

[설계] 본사 2개 층. 라우터가 없으므로 같은 VLAN끼리만 통신한다.
| VLAN | 이름 | 서브넷 |
|---|---|---|
| 20 | DEV | 10.20.20.0/24 |
| 30 | OFFICE | 10.20.30.0/24 |
| 50 | VOICE | 내선 전화 |
| 99 | MGMT | 10.20.99.0/24 |
| 999 | NATIVE | 트렁크 native 전용 |

| 장비 | 포트 | 연결·용도 | 주소 |
|---|---|---|---|
| DS1 | Gi0/1, Gi0/2 | AS1, AS2 Gi0/1 트렁크(native 999, 허용 20,30,50,99) | - |
| AS1 | Fa0/5 | PC-W1 (DEV) | 10.20.20.21/24 |
| AS1 | Fa0/12 | PC-W2 (OFFICE) | 10.20.30.21/24 |
| AS1 | Fa0/18 | 회의실 전화 겸용(데이터 OFFICE, 음성 VOICE) | - |
| AS2 | Fa0/5 | PC-E1 (DEV) | 10.20.20.31/24 |
| AS2 | Fa0/12 | PC-E2 (OFFICE) | 10.20.30.31/24 |
| DS1 / AS1 / AS2 | Vlan99 | 관리 | 10.20.99.2 / .11 / .12 |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-W2 → PC-E2, PC-W1 → PC-E1 ping
- AS2: show interfaces status, show vlan brief, show interfaces trunk`,
  inject: [{ device: 'AS2', config: 'interface FastEthernet0/12\n switchport access vlan 20' }],
  fix: { config: { AS2: 'interface FastEthernet0/12\n switchport access vlan 30' } },
});
