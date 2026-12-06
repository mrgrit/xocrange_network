// NG D-17: ACL 항목 순서 오류 — 드릴. 시작 = nb-06b-acl 정답 상태 + 고장 하나(SRV-POLICY 맨 앞 시퀀스 5에 서버 대역 deny).
// 추가 검사 staff-web, guest-web: 직원·게스트 → WEB 80.
// running-config에는 시퀀스 번호가 없어 랩 파일을 불러오면 ACL 항목이 10, 20, …으로 다시 매겨진다(실제 IOS 재시작과 같음).
// 그래서 주입한 시퀀스 5 줄은 불러온 랩에서 10번 줄로 보이고, 정답은 no 10이다.
import base from './nb-06b-acl.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export const ACL_DESIGN = `| 장비 | 인터페이스 | 주소 | 비고 |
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
| WEB | | 10.20.100.80/24 | 웹 서버 |
| DNS | | 10.20.100.53/24 | portal.nurimarket.example → 10.20.100.80 |

[정책]
1. 표준 ACL 15: 게스트 LAN(10.20.40.0/24)에서 경영지원팀 LAN으로 가는 트래픽만 막고 나머지는 허용한다. 목적지에 가까운 SRVGW Gi0/1의 나가는 방향에 건다.
2. 이름 확장 ACL SRV-POLICY: 서버 대역(10.20.100.0/24)에는 웹(TCP 80·443)과 DNS 서버(10.20.100.53)의 UDP 53만 허용하고, ICMP를 포함한 나머지는 막는다. 그 밖의 트래픽은 허용한다. CORE Gi0/0·Gi0/1의 들어오는 방향에 건다.
3. CORE 텔넷(vty 0 4)은 PC-ADMIN에서만 열린다(표준 이름 ACL MGMT-HOSTS).
4. 정책에 없는 인터페이스·방향에는 ACL을 걸지 않는다.`;

export default drill(base, {
  id: 'ng-d17-acl-order',
  title: 'NG D-17 — ACL 항목 순서 오류',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', '확장 ACL', 'ACL 처리 순서', '시퀀스 번호', 'show access-lists', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D17(신고: 직원·손님). "서버 대역의 웹과 DNS가 모두 안 된다. 보안팀이 '서버 대역 ping을 확실히 막으라'는 요청으로 CORE ACL에 한 줄을 더했다." 서버 대역 ping은 계속 막혀 있어 보안 점검 항목은 통과한다.

[설계]
${ACL_DESIGN}

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 정책을 기준으로 원인이 된 설정만 고친다. 정책과 맞는 다른 설정은 바꾸지 않는다. 서버 대역 ping은 계속 막혀야 한다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-STAFF, PC-GUEST: 웹 브라우저 또는 curl로 http://10.20.100.80, nslookup portal.nurimarket.example, ping 10.20.100.80
- CORE: show ip interface GigabitEthernet0/0, show access-lists (보내기 전과 뒤의 일치 횟수를 비교)`,
  inject: [{ device: 'CORE', config: 'ip access-list extended SRV-POLICY\n 5 deny ip any 10.20.100.0 0.0.0.255' }],
  fix: { config: { CORE: 'ip access-list extended SRV-POLICY\n no 10' } },
  checks: [
    ...base.checks,
    { id: 'staff-web', title: 'PC-STAFF → WEB 80 허용', points: 2, type: 'tcp', from: 'PC-STAFF', to: '10.20.100.80', port: 80 },
    { id: 'guest-web', title: 'PC-GUEST → WEB 80 허용', points: 2, type: 'tcp', from: 'PC-GUEST', to: '10.20.100.80', port: 80 },
  ],
});
