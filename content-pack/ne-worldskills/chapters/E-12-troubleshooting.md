# E-12. 고장 난 망 복구

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 12 / 전체 12
- 전제 팩: NG 1·2·3, NA, NB. E-01·E-02를 먼저 풀면 좋다
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 26쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — 검증+(ne-e12-troubleshoot): 모듈 안의 기준 망(설계대로 완성된 망)에 `drill()`로 고장 12개를 주입한다(`tools/lab-kit.mjs` drill). 다른 정답 1·오답 5 시험 `test/labs-ne.test.js`. 참고 장애 실습: 검증(ng-02a-l2-troubleshoot), 검증(ng-03a-routing-troubleshoot), 검증+(ng-02b·ng-03b·ng-03c·ng-03d). 액세스 VLAN 오배정 고장은 DHCP 중계가 없는 관리 VLAN 99로 잡아 PC가 169.254 주소로 떨어지게 했다(서버 DHCP 임대는 풀마다 따로라 다른 사용자 VLAN으로 잡아도 고친 뒤 제 대역 주소를 받는다, `src/engine/forward.js` allocServer). 고장 자동 생성기는 빈 곳
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
L2·L3·서비스·보안에 흩어진 여러 고장을 증상에서 원인까지 계층별로 좁혀 고치고, 고친 내용을 장애 보고서로 남기는 능력(NCS 능력단위 "백업·장애복구").

## 학습 목표
1. 요구사항 문서와 실제 동작의 차이를 증상 목록으로 만든다.
2. 증상마다 가설 → 확인 명령 → 원인 순서로 좁히고, 계층 아래부터 고친다.
3. 고장을 우회(설정 삭제, 다른 경로)로 덮지 않고 원래 의도대로 고친다.
4. 고장 하나를 고칠 때마다 다른 증상이 사라지거나 새로 나타나는지 확인한다.
5. 고장마다 증상·원인·조치·재발 확인을 장애 보고서 양식에 적는다.

## 새로 설명하는 개념
- 없음. 방법론은 NG 1장이다. 이 과제는 고장이 여러 개 겹친 상태에서 고치는 순서를 정하는 판단을 묻는다.

## 준비와 완료 기준
- 준비: 새 랩 `ne-e12-troubleshoot`. 요구사항 문서와 정답 구성도·주소표를 준다. 장비에는 고장 12개가 들어 있고 개수는 알려 준다.
- 완료 기준: 요구사항의 모든 도달·서비스·보안 항목이 만족되고, 우회 금지 항목(ACL·NAT·OSPF 설정이 의도대로 남아 있음)도 만족하며, 장애 보고서 12건을 낸다. 채점 100%.

## 과제 구성
- 토폴로지(15대): EDGE(경계, PAT), MLS1·MLS2(코어, HSRP, Po1 LACP), SW1·SW2(접근, 코어에 이중 연결), BR-R·BR-SW·BR-PC(지사, 직렬), ISP·INET, PC1~PC4(DHCP), SRV1(DNS·DHCP·웹). 주소는 대회형 자체 설계: 본사 172.16.v.0/24(VLAN 10·20·99·100, native 999, HSRP 가상 .1·실주소 .2/.3), 링크 10.1.1.0/30·.4/30·.8/30, 지사 192.168.50.0/24, ISP 203.0.113.0/30, INET 198.51.100.100(www.ws.example).
- 주입한 고장 12개(과제 문서에는 증상 6개만 쓴다): SW2 Fa0/2 액세스 VLAN 오배정(VLAN 99, D-01), SW1 Gi0/2 허용 VLAN 20 누락(D-02), SW2 Gi0/1 native VLAN 불일치(D-03), MLS1 Po1 LACP passive–passive(D-04), SW1이 VLAN 10 루트(D-05), SRV1 기본 게이트웨이 오류(D-06), BR-R 직렬 OSPF 영역 1(D-08), MLS2 업링크 passive-interface(D-10), MLS1 VLAN 10 preempt 누락(D-11), VLAN 20 DHCP 릴레이 누락(MLS1·MLS2, D-12), EDGE NAT inside·outside 뒤바뀜(D-14), BR-R BR-IN 항목 순서 오류(D-17). 겹침: SRV1 게이트웨이 오류가 VLAN 10의 DHCP까지 막아 릴레이 누락을 가리고, 허용 VLAN 누락은 다른 업링크·Po1 경로가 가려 `show interfaces trunk`로만 드러난다.

## 과제 읽기
요구사항 문서를 확인 항목 목록으로 바꾸고, 시작하자마자 모든 항목을 한 번 시험해 증상 표(무엇이 안 되는가, 어디서부터 안 되는가)를 만든다. 증상을 계층별로 묶고, 아래 계층 증상부터 고치는 순서를 정한다.

## 설계(주소·VLAN·경로 표)
- 주어진 정답 구성도·주소표와 장비의 `show` 출력을 대조하는 차이 표: 항목, 기대, 실제, 계층.
- 증상 표: 번호, 증상, 처음 실패하는 구간, 가설, 확인 명령.
- 장애 보고서 양식: 증상, 원인 장비·설정, 조치 명령, 재발 확인 결과.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·증상 표 | 30분 | 전 항목 시험, 증상 표, 계층 묶기 |
| 2 | L2 | 50분 | VLAN·트렁크·native·묶음·STP |
| 3 | L3·게이트웨이 | 45분 | 게이트웨이, OSPF 영역·passive, HSRP |
| 4 | 서비스 | 35분 | 릴레이, NAT |
| 5 | 보안 | 20분 | ACL 순서 |
| 6 | 전 항목 재시험 | 20분 | 증상 표 다시 채우기 |
| 7 | 장애 보고서·저장 | 30분 | 12건 작성, 저장 |
| 8 | 예비 | 10분 | |

## 자가 채점
처음 만든 확인 항목 목록을 다시 전부 시험하고, 고장마다 재발 확인 명령의 출력을 보고서에 붙인다. `show running-config`에서 ACL·NAT·OSPF 설정이 지워지지 않고 의도대로 남아 있는지 확인한다.

## 해설 요점
- native VLAN 불일치와 허용 VLAN 누락은 같은 트렁크에서 겹치면 한쪽을 고쳐도 증상이 남는다. 양쪽 장비의 `show interfaces trunk`를 나란히 본다.
- 게이트웨이 오류와 HSRP preempt 누락은 둘 다 "가끔 되는" 증상을 낸다. 단말 `ipconfig`와 `show standby brief`를 함께 본다.
- NAT inside·outside가 뒤바뀌면 변환 표가 비거나 이상한 항목이 생긴다. `show ip nat translations`와 `show ip nat statistics`의 인터페이스 줄을 읽는다.
- ACL 순서 오류를 ACL 삭제로 덮으면 우회 금지 항목에서 점수를 잃는다.

## 실습
### 과제 E-12 (240분) — 검증+(ne-e12-troubleshoot)
- 상황: 인수인계받은 망이 요구사항대로 동작하지 않는다. 고장은 12개다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 확인 항목 목록 전부와 장애 보고서 12건.
- 원상복구: 랩 다시 불러오기.

## 채점
- 검사 48개, 100점, 다섯 영역: L2 스위칭 18(`vlan` access 포트, `show interfaces trunk` 허용 목록·native, `show etherchannel summary`, `stpRoot` 2, `trunk`), L3 라우팅·게이트웨이 22(`ospfNeighbors` EDGE 3·MLS2, `route` O*E2·지사 LAN, `show standby brief`의 우선순위·P·Active, SRV1 `ipconfig` 게이트웨이, `ping` SRV1 → INET), 주소 배정·인터넷 32(`hostIp` dhcp 4건, `config` VLAN 20 릴레이 2건, PC `ipconfig` 게이트웨이, 이름 ping 2건, `tcp` 80, `ping` 인터넷, `show ip nat translations`), 지사 접근 정책 11(`tcp` 허용, `ping` 거부 2건, `tcp` SSH 거부, `ping` 허용), 우회 금지·저장 17(`config` BR-IN 거부·허용 항목과 적용 위치, PAT 규칙·NAT outside, 영역 0, 정적 경로 없음(absent) 2건, 다른 영역으로 맞추지 않음(absent), `saved` 6대). 장애 보고서는 사람 채점.

## 영상
- 과제 풀이편(약 15분): 훅 — 시작하자마자 확인 항목 30개 중 대부분이 실패하는 시험 결과 → 증상 표와 계층 묶기 → L2 고장 둘이 겹쳐 하나를 고쳐도 안 되는 장면 → 게이트웨이와 HSRP의 "가끔 되는" 증상 → ACL을 지워서 덮는 실수, 되감기, 순서로 고침 → 장애 보고서 한 건 쓰기 → 채점 결과 → 팩 마무리.

## 실제 장비와의 차이
- 수렴이 즉시 일어나 고친 결과가 바로 보인다(`src/network.js:136-148`). 대회 환경에서는 고친 뒤 기다렸다가 확인해야 고친 것을 고장으로 잘못 보지 않는다.
- `debug`는 `debug ip ospf adj|hello|events`만 내용을 내고, 나머지는 "… debugging is on" 한 줄만 낸다(`src/ios/cli.js:93-97`). 풀이집은 `show` 명령 위주로 쓰고 OSPF 인접 실패에만 `debug`를 쓴다.

## 확인 문제 후보
- 증상 세 개가 한 트렁크에서 나온다. 어느 순서로 확인하는지와 근거를 쓴다.
- "가끔 인터넷이 된다"는 증상의 원인 후보 두 가지와 확인 명령을 쓴다.
- ACL 순서 오류를 고치는 바른 방법과 우회 방법의 차이를 쓴다.
- 장애 보고서 한 건을 양식에 맞춰 쓴다.

## 참고 자료
- [1] Cisco, Troubleshooting Methodology(Cisco Networking Academy 자료) (원고 쓸 때 URL 확인)
- [2] 마이스터넷, IT네트워크시스템 직종 설명서(2024 개정). https://meister.hrdkorea.or.kr/uploads/jobMenual/N_337_IT%EB%84%A4%ED%8A%B8%EC%9B%8C%ED%81%AC%EC%8B%9C%EC%8A%A4%ED%85%9C.pdf

## 열린 문제
1. 고장 자동 생성기가 없다(`docs/content-pack-estimate.md` 4절 우선 3). 지금은 고장 12개를 손으로 정해 넣는다. 생성기가 생기면 같은 토폴로지에서 고장 조합을 바꾼 변형 과제를 만들 수 있다.
2. PLAN.md는 이 과제를 "Secret Challenges형"이라 불렀으나, `docs/labs-research.md`에는 4과제 이름이 Secret Challenges라는 것만 있고 고장 복구 형식이라는 근거는 없다. 공개과제로 확인한다.
3. NG 드릴(D-01~D-20)과 고장 목록이 겹친다. NG 드릴 랩을 먼저 만들면 이 과제의 고장 주입 코드를 재사용할 수 있다.
