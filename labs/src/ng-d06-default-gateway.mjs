// NG D-06: 단말 기본 게이트웨이 오류 — 드릴. 시작 = na-05b-l3-switch-intervlan 정답 상태 + 고장 하나(PC-SALES 게이트웨이).
// 추가 검사 gw-sales: PC-SALES의 게이트웨이가 설계 값 10.20.10.1인지 본다(SVI 주소를 단말에 맞춰 바꾸는 오답을 막는다).
import base from './na-05b-l3-switch-intervlan.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d06-default-gateway',
  title: 'NG D-06 — 단말 기본 게이트웨이 오류',
  track: 'NG 장애 처리',
  level: 1,
  minutes: 15,
  topics: ['장애 처리', '기본 게이트웨이', 'ipconfig', 'tracert', 'arp -a', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D06(신고: 영업팀). "오늘 아침 자리를 옮긴 영업팀 PC에서 사내 시스템과 인터넷이 모두 안 된다. 다른 부서 PC는 모두 정상이다."

[설계] L3 스위치 CORE1이 VLAN 간 라우팅을 하고 라우티드 포트로 경계 라우터 EDGE에 붙는다. 게이트웨이는 VLAN마다 CORE1 SVI의 .1이다. 외부(ISP1) 시험 주소는 EDGE Loopback0 203.0.113.1이다.
| VLAN | 이름 | 서브넷 | CORE1 SVI |
|---|---|---|---|
| 20 | DEV | 10.20.20.0/24 | 10.20.20.1 |
| 10 | SALES | 10.20.10.0/24 | 10.20.10.1 |
| 100 | SERVER | 10.20.100.0/24 | 10.20.100.1 |

| 장비 | 포트 | 연결·용도 | 주소 |
|---|---|---|---|
| CORE1 | Gi0/1 | EDGE Gi0/0 (라우티드 포트) | 10.255.0.2/30 |
| EDGE | Gi0/0 | CORE1 Gi0/1 | 10.255.0.1/30 |
| CORE1 | Gi0/2 | FLOOR1 Gi0/1 (트렁크) | - |
| CORE1 | Fa0/10 | PRN1, VLAN 100 | 10.20.100.50 |
| FLOOR1 | Fa0/4 | PC-ENG, VLAN 20 | 10.20.20.20 |
| FLOOR1 | Fa0/6 | PC-SALES, VLAN 10 | 10.20.10.20 |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 증상이 사라졌는지 다시 확인한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-ENG → PC-SALES, PC-SALES → 203.0.113.1 ping
- PC-SALES: ipconfig, ping 10.20.10.1, tracert 203.0.113.1, arp -a
- CORE1: show ip interface brief, show ip route`,
  inject: [{ host: 'PC-SALES', ip: '10.20.10.20/24', gw: '10.20.10.254' }],
  fix: { hosts: { 'PC-SALES': { ip: '10.20.10.20/24', gw: '10.20.10.1' } } },
  checks: [
    ...base.checks,
    { id: 'gw-sales', title: 'PC-SALES 기본 게이트웨이 = CORE1 Vlan10(10.20.10.1)', points: 2, type: 'show', device: 'PC-SALES', command: 'ipconfig', match: 'Default Gateway[. ]*: 10\\.20\\.10\\.1$' },
  ],
});
