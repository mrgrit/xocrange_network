// NG D-02: 트렁크 허용 VLAN 누락 — 드릴. 시작 = na-05a-router-on-a-stick 정답 상태 + 고장 하나(SW-A Gi0/2 허용 목록).
import base from './na-05a-router-on-a-stick.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d02-trunk-allowed',
  title: 'NG D-02 — 트렁크 허용 VLAN 누락',
  track: 'NG 장애 처리',
  level: 1,
  minutes: 15,
  topics: ['장애 처리', '802.1Q 트렁크', 'allowed VLAN', 'show interfaces trunk', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D02(신고: 본사 안내 데스크). "손님 망(GUEST) PC가 경영지원·개발 PC에 닿지 않는다. 어제 스위치 보안 점검으로 트렁크 설정을 정리했다고 한다." 경영지원·개발 사이 통신과 관리 주소 통신은 정상이다.

[설계] 라우터 GW1 한 대와 트렁크로 VLAN 간 라우팅을 한다(router-on-a-stick). 게이트웨이는 GW1 서브인터페이스의 .1이다.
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
| SW-A | Fa0/3 | PC-STAFF1, VLAN 30 | 10.20.30.31 |
| SW-A | Fa0/7 | PC-LAB1, VLAN 20 | 10.20.20.31 |
| SW-B | Fa0/3 | PC-STAFF2, VLAN 30 | 10.20.30.32 |
| SW-B | Fa0/9 | PC-GUEST1, VLAN 40 | 10.20.40.31 |
| SW-A / SW-B | Vlan99 | 관리 | 10.20.99.11 / .12 |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-STAFF1 → PC-GUEST1, PC-GUEST1 → PC-LAB1 ping
- SW-A, SW-B: show vlan brief, show interfaces trunk`,
  inject: [{ device: 'SW-A', config: 'interface GigabitEthernet0/2\n switchport trunk allowed vlan 20,30,99' }],
  fix: { config: { 'SW-A': 'interface GigabitEthernet0/2\n switchport trunk allowed vlan all' } },
});
