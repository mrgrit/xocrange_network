// NG D-03: native VLAN 불일치 — 드릴. 시작 = na-05a-router-on-a-stick 정답 상태 + 고장 하나(SW-B Gi0/2 native VLAN).
import base from './na-05a-router-on-a-stick.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d03-native-vlan',
  title: 'NG D-03 — native VLAN 불일치',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', 'native VLAN', '관리 VLAN', 'show interfaces trunk', 'CDP 로그', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D03(신고: 개발팀). "개발팀 PC에서 SW-B 관리 화면에 접속이 안 된다. 업무용 PC 통신은 모두 정상이다. 지난주 SW-B를 교체하면서 설정을 다시 넣었다."

[설계] 라우터 GW1 한 대와 트렁크로 VLAN 간 라우팅을 한다(router-on-a-stick). 관리 VLAN 99는 두 트렁크 구간(GW1–SW-A, SW-A–SW-B)의 native VLAN이고, 스위치 관리 주소의 게이트웨이는 10.20.99.1이다.
| VLAN | 이름 | 서브넷 | GW1 주소 |
|---|---|---|---|
| 30 | OFFICE | 10.20.30.0/24 | 10.20.30.1 |
| 20 | DEV | 10.20.20.0/24 | 10.20.20.1 |
| 40 | GUEST | 10.20.40.0/24 | 10.20.40.1 |
| 99 | MGMT (트렁크 native) | 10.20.99.0/24 | 10.20.99.1 |

| 장비 | 포트 | 연결·용도 | 주소 |
|---|---|---|---|
| GW1 | Gi0/1 | SW-A Gi0/1 (트렁크) | 서브인터페이스 |
| SW-A | Gi0/2 | SW-B Gi0/2 (트렁크) | - |
| SW-A | Fa0/3, Fa0/7 | PC-STAFF1 (VLAN 30), PC-LAB1 (VLAN 20) | 10.20.30.31, 10.20.20.31 |
| SW-B | Fa0/3, Fa0/9 | PC-STAFF2 (VLAN 30), PC-GUEST1 (VLAN 40) | 10.20.30.32, 10.20.40.31 |
| SW-A / SW-B | Vlan99 | 관리 | 10.20.99.11 / 10.20.99.12 |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-LAB1 → 10.20.99.12 ping, PC-STAFF1 → PC-GUEST1 ping
- SW-B: show ip interface brief, show interfaces trunk, show logging (SW-A도 같은 명령으로 비교)`,
  inject: [{ device: 'SW-B', config: 'interface GigabitEthernet0/2\n no switchport trunk native vlan 99' }],
  fix: { config: { 'SW-B': 'interface GigabitEthernet0/2\n switchport trunk native vlan 99' } },
  // 추가 검사: SW-A–SW-B 구간 양쪽 native VLAN 99(설계). 바탕 검사 native-sw는 SW-A Gi0/1만 보므로,
  // SW-A Gi0/2를 1로 바꿔 "맞추는" 오답(관리 통신은 태그로 넘어가 ping이 된다)을 잡는다.
  checks: [
    ...base.checks,
    { id: 'native-a2', title: 'SW-A Gi0/2 native VLAN 99', points: 1, type: 'show', device: 'SW-A', command: 'show interfaces trunk', match: '^Gi0/2\\s+on\\s+802\\.1q\\s+trunking\\s+99$' },
    { id: 'native-b', title: 'SW-B Gi0/2 native VLAN 99', points: 1, type: 'show', device: 'SW-B', command: 'show interfaces trunk', match: '^Gi0/2\\s+on\\s+802\\.1q\\s+trunking\\s+99$' },
  ],
});
