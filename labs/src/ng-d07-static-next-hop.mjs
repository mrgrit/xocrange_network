// NG D-07: 정적 경로 다음 홉 오류 — 드릴. 시작 = nb-06b-acl 정답 상태 + 고장 하나(CORE의 10.20.30.0/24 다음 홉).
// 추가 검사 route-hr: CORE 라우팅 표에 10.20.30.0/24 정적 경로.
import base from './nb-06b-acl.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d07-static-next-hop',
  title: 'NG D-07 — 정적 경로 다음 홉 오류',
  track: 'NG 장애 처리',
  level: 1,
  minutes: 15,
  topics: ['장애 처리', '정적 경로', '다음 홉', 'show ip route', 'tracert', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D07(신고: 영업팀 직원). "직원 PC에서 경영지원팀 PC로 통신이 안 된다. 서버 대역은 잘 된다. 어제 CORE 라우터의 정적 경로를 정리했다." 보안 점검 항목(게스트 → 경영지원팀 차단, 서버 대역 ping 차단)은 그대로 통과한다.

[설계] CORE는 직원·게스트 LAN의 게이트웨이이고, 서버 대역과 경영지원팀 LAN은 SRVGW 뒤에 있다. CORE는 두 대역을 정적 경로로 SRVGW에 보낸다. ACL 정책은 바꾸지 않는다.
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| CORE | Gi0/0 | 10.20.10.1/24 | 직원 LAN(영업 VLAN 10) |
| CORE | Gi0/1 | 10.20.40.1/24 | 게스트 LAN(손님 VLAN 40) |
| CORE | Gi0/2 | 10.255.0.1/30 | SRVGW 쪽 |
| SRVGW | Gi0/2 | 10.255.0.2/30 | CORE 쪽 |
| SRVGW | Gi0/0 | 10.20.100.1/24 | 서버 대역 |
| SRVGW | Gi0/1 | 10.20.30.1/24 | 경영지원팀 LAN(VLAN 30) |
| PC-STAFF / PC-ADMIN | | 10.20.10.10 / 10.20.10.100 | 직원 / 관리자 |
| PC-GUEST | | 10.20.40.10/24 | 게스트 |
| PC-HR | | 10.20.30.10/24 | 경영지원팀 |
| WEB / DNS | | 10.20.100.80 / 10.20.100.53 | 서버 |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-STAFF → PC-HR ping, PC-STAFF: tracert 10.20.30.10
- CORE: show ip route, show ip interface brief, show running-config`,
  inject: [{ device: 'CORE', config: 'no ip route 10.20.30.0 255.255.255.0 10.255.0.2\nip route 10.20.30.0 255.255.255.0 10.255.0.6' }],
  fix: { config: { CORE: 'no ip route 10.20.30.0 255.255.255.0 10.255.0.6\nip route 10.20.30.0 255.255.255.0 10.255.0.2' } },
  checks: [
    ...base.checks,
    { id: 'route-hr', title: 'CORE 10.20.30.0/24 정적 경로 설치', points: 2, type: 'route', device: 'CORE', prefix: '10.20.30.0/24', code: 'S' },
  ],
});
