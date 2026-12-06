// NG D-11: HSRP preempt 누락 — 드릴. 시작 = nb-07a-hsrp 정답 상태 + 고장 하나(GW-A standby 10 preempt 삭제) + 상위 회선 내렸다 올림.
// HSRP 역할은 저장되지 않는다: 랩 파일을 불러오면 선출을 다시 해 GW-A가 Active(선점 P 표시 없음)로 시작한다.
// 그래서 지문 과제 1에서 학습자가 GW-A Gi0/1을 내렸다 올려 어젯밤 상황을 재현하고, 추가 검사 a-reclaim(failover)이
// 랩 복사본에서 같은 재현을 한 뒤 GW-A가 Active를 되찾는지 본다. 설정 기반이라 저장·불러오기와 무관하다.
import base from './nb-07a-hsrp.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d11-hsrp-preempt',
  title: 'NG D-11 — HSRP preempt 누락',
  track: 'NG 장애 처리',
  level: 3,
  minutes: 25,
  topics: ['장애 처리', 'HSRP', 'preempt', 'interface tracking', 'show standby', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D11(신고: 네트워크 감시). "어젯밤 GW-A 상위 회선이 잠깐 끊겼다 돌아왔다. 회선은 정상인데 영업 LAN 트래픽이 아직 예비 라우터 GW-B로 나간다. 사용자 신고는 없다. 지난달 GW-A 설정을 정리한 적이 있다." 이 랩은 장비를 다시 켠 상태로 열리므로, 어젯밤 상황은 직접 재현해서 본다.

[설계] 영업 LAN의 기본 게이트웨이는 HSRP 그룹 10(버전 2)의 가상 IP 10.20.10.1이다. 평소 Active는 GW-A다. GW-A는 상위 회선(Gi0/1)을 추적해 끊기면 우선순위를 60 낮추고, 회선이 돌아오면 Active를 되찾아야 한다.
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| GW-A | Gi0/0 | 10.20.10.2/24 | 영업 LAN, HSRP 우선순위 150, 선점 |
| GW-A | Gi0/1 | 10.255.0.2/30 | UP 쪽 상위 회선 |
| GW-B | Gi0/0 | 10.20.10.3/24 | 영업 LAN, HSRP 우선순위 120, 선점 |
| GW-B | Gi0/1 | 10.255.0.6/30 | UP 쪽 상위 회선 |
| 가상 게이트웨이 | | 10.20.10.1 | HSRP 그룹 10 |
| UP | Gi0/2 | 10.20.100.1/24 | 서버 대역 |
| SRV | | 10.20.100.10/24 | 시험용 서버 |
| PC1, PC2 | | 10.20.10.11, .12 /24 | |

[과제]
1. GW-A에서 Gi0/1을 shutdown 한 뒤 no shutdown 해 어젯밤 상황을 재현하고, 두 라우터의 HSRP 상태를 본다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 상위 회선이 다시 끊겼다 돌아와도 GW-A가 Active를 되찾는지 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC1, PC2 → SRV ping, PC1: tracert 10.20.100.10
- GW-A, GW-B: show standby brief, show standby, show running-config`,
  inject: [
    { device: 'GW-A', config: 'interface GigabitEthernet0/0\n no standby 10 preempt' },
    { device: 'GW-A', config: 'interface GigabitEthernet0/1\n shutdown' },
    { device: 'GW-A', config: 'interface GigabitEthernet0/1\n no shutdown' },
  ],
  fix: { config: { 'GW-A': 'interface GigabitEthernet0/0\n standby 10 preempt' } },
  checks: [
    ...base.checks,
    {
      id: 'a-reclaim', title: '상위 회선이 끊겼다 돌아오면 GW-A가 Active를 되찾음', points: 3, type: 'failover',
      fault: [
        { device: 'GW-A', config: 'interface GigabitEthernet0/1\n shutdown' },
        { device: 'GW-A', config: 'interface GigabitEthernet0/1\n no shutdown' },
      ],
      checks: [
        { id: 'a-back', type: 'show', device: 'GW-A', command: 'show standby brief', match: 'Gi0/0\\s+10\\s+150 P Active' },
        { id: 'b-back', type: 'show', device: 'GW-B', command: 'show standby brief', match: 'Gi0/0\\s+10\\s+120 P Standby' },
      ],
    },
  ],
});
