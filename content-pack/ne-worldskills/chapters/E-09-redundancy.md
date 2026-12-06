# E-09. 이중화

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 9 / 전체 12
- 전제 팩: NA 6·7, NB 7, NC 8·10. ND 2·3장을 먼저 풀면 좋다
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 24쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — `test/protocols.test.js`(STP 루트, LACP와 불일치, SVI·HSRP), `test/l2sec.test.js` MST 시험, `test/routing-adv.test.js` "VRRP, GLBP, HSRP object tracking with IP SLA, tracked floating static", HSRP 인터페이스 추적 `src/engine/l3.js:1087-1093`, PAgP 모드 `src/ios/config.js:438`, 검증(ccna-05-stp-tuning), 검증(ccna-06-etherchannel), 검증(ccna-16-hsrp), 검증(ccnp-08-pbr-ipsla), 검증(ccnp-10-fhrp), 검증(ccnp-11-mst), 검증+(campus-1-l2·campus-2-l3). 이 과제의 랩은 새로 쓴다
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
스위치·링크·게이트웨이·ISP 회선 가운데 하나가 빠져도 서비스가 이어지도록 L2·L3·경계 이중화를 설계하고, 장애를 일부러 일으켜 전환을 증명하는 능력(NCS 능력단위 "이중화").

## 학습 목표
1. MST 인스턴스 두 개로 VLAN 묶음마다 다른 루트를 두고 차단 포트를 예측한다.
2. LACP와 PAgP로 묶음을 만들고 모드 조합에 따른 결과를 설명한다.
3. HSRP에 인터페이스 추적을, 다른 구간에 VRRP를 걸어 게이트웨이 전환을 만든다.
4. IP SLA icmp-echo와 track으로 주 ISP 기본 경로를 감시하고 플로팅 정적 경로로 넘어가게 한다.
5. 링크를 내려 전환 결과를 출력으로 기록하고 원래 상태로 되돌린다.

## 새로 설명하는 개념
- 없음. 이중화 요소를 "무엇이 빠지면 → 무엇이 감지하고 → 무엇이 바뀌는가" 표로 정리하는 방법을 해설 요점에 둔다.

## 준비와 완료 기준
- 준비: 새 랩 `skills-e09-redundancy`. 주소와 기본 라우팅(OSPF)은 구성되어 있다.
- 완료 기준: 정상 상태 채점 항목을 모두 만족하고, 과제가 지정한 두 장애(주 ISP 링크 다운, 코어 업링크 다운)를 일으킨 상태에서 전환 항목을 만족한다. 채점은 과제 지시에 따라 장애를 건 상태에서 한다. 채점 100%.

## 과제 구성
- 토폴로지(제안, 약 15대): 코어 MLS 2, 접근 스위치 3, 경계 라우터 2(EDGE1·EDGE2), ISP1·ISP2, INET 서버, PC 4, 서버 1.
- 요구사항 요지: MST 리전 이름·리비전·인스턴스 1(VLAN 10·20)과 2(VLAN 30·40), 인스턴스별 루트, 코어 간 LACP, 접근–코어 한 쌍은 PAgP, PortFast·BPDU Guard, HSRP(VLAN 10·20, 코어 업링크 추적), VRRP(VLAN 30·40), EDGE1·EDGE2 사이 HSRP(내부 쪽), EDGE1 IP SLA → ISP1, track, 주 기본 경로 track 연동, EDGE2 플로팅 기본 경로, OSPF 기본 경로 전파, 장애 시험 지시.

## 과제 읽기
요구를 L2(MST·묶음), 게이트웨이(HSRP·VRRP), 경계(IP SLA·플로팅) 세 층으로 나누고, 층마다 "빠지는 것 → 감지 → 바뀌는 것" 표를 만든다. 장애를 걸고 채점한다는 지시가 있으면 장애 전 확인을 먼저 끝내고 기록해 둔다.

## 설계(주소·VLAN·경로 표)
- L2 표: MST 인스턴스·VLAN·루트·보조 루트, 묶음 번호·모드·포트.
- 게이트웨이 표: VLAN, 프로토콜, 가상 주소, Active/Master, 우선순위, 추적 대상·감소 값.
- 경계 표: SLA 번호·대상·주기, track 번호, 주 경로·플로팅 경로와 거리 값.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | 세 층 표, 장애 표 |
| 2 | MST | 35분 | 리전·인스턴스·루트, PortFast·BPDU Guard |
| 3 | EtherChannel | 25분 | LACP·PAgP, 트렁크 |
| 4 | HSRP·VRRP | 40분 | 그룹, 우선순위, preempt, 추적 |
| 5 | 경계 | 45분 | EDGE HSRP, IP SLA, track, 플로팅, 전파 |
| 6 | 정상 상태 확인 | 20분 | 표 대조 |
| 7 | 장애 시험 | 30분 | 지시된 장애, 전환 확인과 기록 |
| 8 | 저장·예비 | 25분 | 지시된 최종 상태로 저장 |

## 자가 채점
`show spanning-tree mst`, `show etherchannel summary`, `show standby brief`, `show vrrp brief`, `show track`, `show ip sla statistics`(`src/ios/cli.js:184`), EDGE `show ip route 0.0.0.0`, 장애 뒤 같은 명령과 PC → INET `tracert` 비교.

## 해설 요점
- MST는 리전 이름·리비전·인스턴스 대응이 모두 같아야 한 리전이다. 하나라도 다르면 경계 포트가 된다(`test/l2sec.test.js` "MST region mismatch").
- LACP active–passive, PAgP desirable–auto는 묶이고 passive–passive, auto–auto는 묶이지 않는다.
- 추적 감소 값은 우선순위 차보다 커야 넘어간다. preempt가 없으면 넘어가지 않는다.
- track이 내려가면 주 정적 경로가 빠지고 플로팅 경로가 올라온다(`test/routing-adv.test.js` 195행 시험의 흐름).

## 실습
### 과제 E-09 (240분) — 새로 씀 `skills-e09-redundancy`
- 상황: 무중단 요구가 있는 사내망의 이중화를 구성하고 장애 시험으로 증명한다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(머리 참고). 장애 주입은 학습자가 한다(열린 문제 1).

## 채점
- 쓸 검사(100점, 다섯 영역): L2(`stpRoot` VLAN별 — MST도 VLAN마다 상태를 채운다 `src/engine/mst.js:217`, `show` spanning-tree mst 차단 포트), 묶음(`show` etherchannel summary 2건), 게이트웨이(`show` standby·vrrp brief), 경계(`show` track, `route` S* 다음 홉, `config` 플로팅 거리), 장애 상태(`show` 지시된 링크 administratively down, `show` 넘어간 Active, `route` 플로팅 경로, `ping` PC → INET).

## 영상
- 과제 풀이편(약 15분): 훅 — 주 ISP 회선을 끊었는데 사무실 인터넷이 그대로 끊긴 화면 → 세 층 표로 과제 정리 → MST 리전 불일치 실수와 해결 → LACP·PAgP 조합 → HSRP 추적 감소 값이 모자라 안 넘어가는 실패, 되감기 → IP SLA·track·플로팅으로 회선 전환 → 장애 시험 기록 → 채점 결과 → 다음 과제(BGP) 예고.

## 실제 장비와의 차이
- 전환이 즉시 일어난다(`src/network.js:136-148`). IP SLA 주기와 track 지연, HSRP·VRRP 타이머에 따른 전환 시간은 재지 못한다. 대회 환경에서는 전환을 기다린 뒤 확인해야 한다.
- IP SLA는 대상 도달 여부만 본다. 왕복 시간은 성공 시 1로 고정이라(`src/engine/track.js:31`) 지연 기준 SLA는 연습할 수 없다.

## 확인 문제 후보
- MST 리전 리비전만 다른 두 스위치 사이 포트의 역할을 예측한다.
- HSRP 우선순위 110, 상대 105, 추적 감소 4일 때 업링크가 끊기면 어떻게 되는가?
- 플로팅 정적 경로의 거리 값을 OSPF 외부 경로보다 크게 또는 작게 둘 때의 차이를 쓴다.
- 장애 시험 기록표에 들어가야 할 칸을 쓴다.

## 참고 자료
- [1] IEEE 802.1Q(MSTP 포함), Bridges and Bridged Networks (원고 쓸 때 URL 확인)
- [2] RFC 2281, Cisco Hot Standby Router Protocol (HSRP). https://www.rfc-editor.org/rfc/rfc2281
- [3] RFC 5798, Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6. https://www.rfc-editor.org/rfc/rfc5798
- [4] Cisco, IP SLAs Configuration Guide (원고 쓸 때 URL 확인)

## 열린 문제
1. 장애 주입 검사가 없다(`src/grader/index.js:45-239`). 지금은 "장애를 건 상태에서 채점"을 과제 지시로 둔다. 채점기가 링크를 내렸다 올리는 검사가 생기면 정상·장애 두 상태를 한 번에 채점할 수 있다.
2. `stpRoot`는 VLAN 단위로 본다(`src/grader/index.js:144-147`). MST 인스턴스 단위 검사는 없으므로 인스턴스마다 대표 VLAN 하나씩 채점한다.
