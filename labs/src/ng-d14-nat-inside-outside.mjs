// NG D-14: NAT inside·outside 뒤바뀜 — 드릴. 시작 = nb-05a-nat 정답 상태 + 고장 하나(BORDER 두 인터페이스의 NAT 방향 뒤바꿈) + 변환표 비움.
import base from './nb-05a-nat.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d14-nat-inside-outside',
  title: 'NG D-14 — NAT inside·outside 뒤바뀜',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', 'NAT inside/outside', 'PAT', '정적 NAT', 'show ip nat statistics', 'show ip nat translations', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D14(신고: 전 직원·외부 고객). "사무실 PC가 인터넷에 안 나가고, 외부에서 공개 웹 서버에도 못 들어온다. 어젯밤 BORDER의 인터페이스 설정을 새 템플릿으로 다시 넣었다." 라우팅과 인터페이스 상태는 정상으로 보인다.

[설계] 사내 PC는 ACL 1에 맞는 주소를 BORDER Gi0/1 주소로 PAT(overload)해 나가고, 공개 서버 WEB-IN은 회사 공인 주소 192.0.2.20으로 정적 NAT한다. BORDER의 기본 경로는 ISP(203.0.113.1)다.
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| BORDER | Gi0/0 | 10.20.10.1/24 | 본사 LAN |
| BORDER | Gi0/1 | 203.0.113.2/30 | ISP1 쪽 |
| ISP | Gi0/0 | 203.0.113.1/30 | |
| ISP | Gi0/1 | 198.51.100.1/24 | 외부망(인터넷) |
| WEB-IN | | 10.20.10.80/24, GW .1 | 공인 192.0.2.20으로 공개 |
| PC1 / PC2 | | 10.20.10.11 / 10.20.10.12, GW .1 | |
| REMOTE | | 198.51.100.10/24, GW .1 | 인터넷 사용자 |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC1, PC2 → 198.51.100.10 ping, REMOTE → 192.0.2.20 ping
- BORDER: ping 203.0.113.1, show ip nat statistics, show ip nat translations, show ip interface, show access-lists`,
  inject: [
    { device: 'BORDER', config: 'interface GigabitEthernet0/0\n no ip nat inside\n ip nat outside\ninterface GigabitEthernet0/1\n no ip nat outside\n ip nat inside' },
    { device: 'BORDER', exec: ['clear ip nat translation *'] },
  ],
  fix: { config: { BORDER: 'interface GigabitEthernet0/0\n no ip nat outside\n ip nat inside\ninterface GigabitEthernet0/1\n no ip nat inside\n ip nat outside' } },
});
