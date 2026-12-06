// NG D-04: EtherChannel 모드 불일치 — 드릴. 시작 = na-07a-etherchannel 정답 상태 + 고장 하나(HUB Fa0/21-22 LACP 모드).
import base from './na-07a-etherchannel.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d04-etherchannel-mode',
  title: 'NG D-04 — EtherChannel 모드 불일치',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', 'EtherChannel', 'LACP active/passive', 'show etherchannel summary', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D04(신고: 1층 영업팀). "1층 PC에서 2층 PC로 통신이 안 된다. 어제 분배 스위치 HUB의 포트 설정을 표준 문서에 맞춰 정리했다고 한다." 케이블은 모두 꽂혀 있다.

[설계] 분배 스위치 HUB와 층 스위치는 케이블 두 가닥을 이더채널로 묶은 트렁크로 연결한다. 두 묶음 모두 VLAN 10, 20만 허용한다.
| 묶음 | 포트 | 프로토콜과 모드 |
|---|---|---|
| Port-channel 1 | HUB Fa0/21-22 ↔ LIB-SW(1층) Fa0/21-22 | LACP. HUB active, LIB-SW passive |
| Port-channel 2 | HUB Fa0/23-24 ↔ GYM-SW(2층) Fa0/23-24 | PAgP. HUB desirable, GYM-SW auto |

| VLAN | 이름 | 서브넷 | PC |
|---|---|---|---|
| 10 | SALES | 10.20.10.0/24 | LIB-T 10.20.10.11, GYM-T 10.20.10.12 |
| 20 | DEV | 10.20.20.0/24 | LIB-S 10.20.20.11, GYM-S 10.20.20.12 |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- LIB-T → GYM-T, LIB-S → GYM-S ping
- HUB, LIB-SW: show interfaces status, show etherchannel summary, show interfaces trunk`,
  inject: [{ device: 'HUB', config: 'interface range FastEthernet0/21 - 22\n channel-group 1 mode passive' }],
  fix: { config: { HUB: 'interface range FastEthernet0/21 - 22\n channel-group 1 mode active' } },
});
