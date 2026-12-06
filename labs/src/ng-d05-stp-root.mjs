// NG D-05: 의도하지 않은 STP 루트 선출 — 드릴. 시작 = na-06a-stp-tuning 정답 상태 + 고장 하나(LINE-1 브리지 우선순위).
import base from './na-06a-stp-tuning.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d05-stp-root',
  title: 'NG D-05 — 의도하지 않은 STP 루트 선출',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', 'Rapid-PVST+', '루트 브리지', '브리지 우선순위', 'show spanning-tree', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D05(신고: 네트워크 감시). "부산 물류센터 작업동 정기 점검에서 DIST-N과 DIST-S 사이 링크가 차단 상태로 보인다. 사용자 신고는 없다. 라인 스위치 LINE-1은 지난주 교체 장비다."

[설계] 설비망(10.30.200.0/23) 스위치 세 대가 삼각형으로 연결된다. STP 모드는 Rapid-PVST다.
| 링크 | 용도 |
|---|---|
| DIST-N Gi0/1 ↔ DIST-S Gi0/1 | 트렁크(두 VLAN 모두 전달해야 함) |
| DIST-N Gi0/2 ↔ LINE-1 Gi0/1 | 트렁크 |
| DIST-S Gi0/2 ↔ LINE-1 Gi0/2 | 트렁크 |

| VLAN | 이름 | 서브넷 | 루트 / 백업 루트(28672) | 막히는 포트 |
|---|---|---|---|---|
| 200 | MES | 10.30.200.0/24 | DIST-N / DIST-S | LINE-1 Gi0/2 |
| 201 | QC | 10.30.201.0/24 | DIST-S / DIST-N | LINE-1 Gi0/1 |

| 장비 | 연결 | 주소 |
|---|---|---|
| HMI-1 | LINE-1 Fa0/1 (VLAN 200, PortFast·BPDU Guard) | 10.30.200.21 |
| QC-PC | LINE-1 Fa0/2 (VLAN 201, PortFast·BPDU Guard) | 10.30.201.21 |
| MES-SRV | DIST-S Fa0/1 | 10.30.200.10 |
| QC-SRV | DIST-N Fa0/1 | 10.30.201.10 |

[과제]
1. 티켓의 증상을 직접 확인한다. 통신이 되더라도 경로가 설계와 같은지 본다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 각 VLAN의 루트와 막히는 포트가 설계와 같아졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- HMI-1 → MES-SRV, QC-PC → QC-SRV ping
- 세 스위치: show spanning-tree vlan 200, show spanning-tree vlan 201, show running-config`,
  inject: [{ device: 'LINE-1', config: 'spanning-tree vlan 200,201 priority 4096' }],
  fix: { config: { 'LINE-1': 'no spanning-tree vlan 200,201 priority' } },
});
