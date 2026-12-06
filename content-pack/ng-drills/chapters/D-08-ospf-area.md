# D-08. OSPF 영역 번호 불일치

- 팩: NG 장애 처리 드릴 · 드릴 8 / 20 · 계층 L3 · 영상 V-08(앞부분)
- 선수: NG 3(OSPF 이웃 성립 조건표)
- 바탕 랩: `nb-03a-ospf-single-area`(누리마켓 본사 백본, NORTH·SOUTH·EDGE·SW-BB)
- 예상 시간: 15분
- 엔진: 검증+(ng-d08-ospf-area)

## 상황(티켓)
INC-D08(신고: 남관 개발팀). "남관 PC가 북관 PC와 인터넷에 모두 닿지 않는다. 어젯밤 남관 라우터 SOUTH의 OSPF 설정을 문서에 맞춰 다시 넣었다."

## 토폴로지(바탕 랩)
NORTH(10.255.0.1)·SOUTH(10.255.0.2)·EDGE(10.255.0.3)가 백본 스위치 SW-BB의 10.255.0.0/28에 함께 붙고 OSPF 프로세스 20, 영역 0으로 이웃이 된다. router-id는 본사 루프백 계획대로 10.0.20.1·.2·.3이다. NORTH가 DR(우선순위 200), SOUTH가 BDR(100), EDGE는 우선순위 0이며 ISP(203.0.113.1) 쪽 기본 경로를 OSPF로 내려 준다. 북관 LAN 10.20.10.0/24(PC-N), 남관 LAN 10.20.20.0/24(PC-S), 외부 시험 주소 203.0.113.99.

## 주입
```
SOUTH
router ospf 20
 no network 10.255.0.0 0.0.0.15 area 0
 network 10.255.0.0 0.0.0.15 area 1
```

## 증상
PC-N ↔ PC-S, PC-S → 203.0.113.99 `ping`이 실패한다. NORTH·EDGE의 이웃이 하나씩 줄고 SOUTH는 이웃이 없다. SOUTH에 기본 경로가 없다.

## 기대 진단 경로
1. 증상: SOUTH 한 대가 OSPF에서 빠졌다. 백본 링크 자체는 up이다.
2. 가설: 이웃 성립 조건표의 항목(영역, 서브넷, 타이머, passive, 인증, router-id).
3. 확인 명령: NORTH `show ip ospf neighbor`(10.0.20.3만 남음) → SOUTH `show ip ospf interface brief`(Gi0/0 영역 1, Nbrs 0/0) → SOUTH `debug ip ospf adj`(`%OSPF-4-ERRRCV: Received invalid packet: mismatched area ID from 10.255.0.1, GigabitEthernet0/0`) → NORTH `show logging`.
4. 원인: 다시 넣는 과정에서 영역 번호를 1로 적었다.

## 조치
```
SOUTH
router ospf 20
 no network 10.255.0.0 0.0.0.15 area 1
 network 10.255.0.0 0.0.0.15 area 0
```
`undebug all`로 디버그를 끈다.

## 재발 확인
NORTH·EDGE `show ip ospf neighbor`(이웃 2, 10.0.20.2 BDR), SOUTH `show ip route ospf`(O*E2 기본 경로), 두 `ping`. 저장한다.

## 장애 보고서 요구 항목
이웃 성립 조건표(어긋난 칸 표시), 오류 메시지 원문 한 줄, 조치, 재발 방지(`network` 대신 인터페이스 `ip ospf 20 area 0` 방식 검토, 변경 후 이웃 수 확인).

## 난이도
하. 오류 메시지가 원인을 바로 알려 준다.

## 채점
바탕 랩 검사 전체. 시뮬레이터에서 주입 뒤 nbr-north, nbr-edge, bdr, cost, default, ping-n-s, ping-s-inet이 실패했다(dr은 NORTH가 DR을 유지해 통과). 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-08 앞부분(약 5분): 티켓 → 이웃 표에서 SOUTH가 사라짐 → 이웃 조건표 → `show ip ospf interface brief`의 영역 칸 → `debug ip ospf adj` 메시지 → 조치 → 이웃 회복. 이어서 D-09로 "메시지가 다른 경우"를 보인다.

## 엔진
검증+(ng-d08-ospf-area). 랩 파일 `labs/src/ng-d08-ospf-area.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기
