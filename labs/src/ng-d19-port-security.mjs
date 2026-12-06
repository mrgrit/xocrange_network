// NG D-19: 포트 보안 위반으로 err-disabled — 드릴. 시작 = nh-02a-port-security 정답 상태
//   + 고장 하나(Fa0/2 sticky를 지우고 노트북 MAC 0019.e8a7.3c42를 sticky로 등록) + PC-ACC2 통신(위반).
// err-disabled 상태는 저장되지 않는다: 랩 파일을 불러오면 Fa0/2가 up으로 시작하지만 잘못된 sticky 설정이 남아 있어,
// PC-ACC2가 처음 보내는 프레임(학습자의 ping 또는 채점의 p-acc2)에서 다시 위반이 나 err-disabled가 된다.
// 추가 검사 p-acc2, st-acc2, old-acc2. 바탕 검사 old-gone은 예전 PC MAC(…3C41)을 보므로 겹치지 않는다.
import base from './nh-02a-port-security.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d19-port-security',
  title: 'NG D-19 — 포트 보안 위반으로 err-disabled',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', 'port-security', 'sticky MAC', 'err-disabled', 'show port-security', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D19(신고: 경영지원팀). "경영지원팀 두 번째 자리 PC-ACC2가 오늘 아침부터 NAS에 연결되지 않는다. 어제 저녁 다른 직원이 그 자리에서 노트북을 잠깐 꽂았다고 한다." 같은 스위치의 다른 PC는 정상이다.

[설계] OFFICE-SW의 모든 포트는 경영지원 VLAN 30(10.20.30.0/24) access 포트다. 자리 PC 포트 Fa0/1·Fa0/2는 포트 보안(sticky 학습, 최대 1개, 위반 시 shutdown)으로 그 자리 PC 한 대만 허용한다. 회의실 포트 Fa0/10은 고정 보안 MAC 두 개(restrict), err-disabled 자동 복구는 psecure-violation 120초다.
| 장비 | 연결 | 주소 |
|---|---|---|
| NAS | OFFICE-SW Fa0/24 | 10.20.30.10 |
| PC-ACC1 | OFFICE-SW Fa0/1 | 10.20.30.21 |
| PC-ACC2 | OFFICE-SW Fa0/2 | 10.20.30.22 |
| PC-NEW | OFFICE-SW Fa0/5 | 10.20.30.25 |
| MEET-HUB(회의실 소형 스위치) | OFFICE-SW Fa0/10 | - |
| MEET-1, MEET-2, MEET-3 | MEET-HUB Fa0/2~4 | 10.20.30.31~33 |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고치고 포트를 복구한다. 자동 복구 시간을 기다리지 않는다. 포트 보안을 끄거나 최대 개수를 늘리지 않는다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-ACC2 → 10.20.30.10 ping
- OFFICE-SW: show interfaces status, show logging, show port-security interface fa0/2, show running-config, show errdisable recovery`,
  inject: [
    { device: 'OFFICE-SW', exec: ['clear port-security sticky interface fa0/2'] },
    { device: 'OFFICE-SW', config: 'interface FastEthernet0/2\n switchport port-security mac-address sticky 0019.e8a7.3c42' },
    { device: 'PC-ACC2', exec: ['ping 10.20.30.10'] },
  ],
  fix: { config: { 'OFFICE-SW': 'interface FastEthernet0/2\n no switchport port-security mac-address sticky 0019.e8a7.3c42\n shutdown\n no shutdown' } },
  checks: [
    ...base.checks,
    { id: 'p-acc2', title: 'PC-ACC2 → NAS', points: 3, type: 'ping', from: 'PC-ACC2', to: '10.20.30.10' },
    { id: 'st-acc2', title: 'Fa0/2 connected', points: 1, type: 'show', device: 'OFFICE-SW', command: 'show interfaces status', match: '^Fa0/2\\s+connected' },
    { id: 'old-acc2', title: '노트북 sticky MAC 0019.E8A7.3C42 삭제', points: 1, type: 'config', device: 'OFFICE-SW', match: '0019\\.E8A7\\.3C42', absent: true },
  ],
});
