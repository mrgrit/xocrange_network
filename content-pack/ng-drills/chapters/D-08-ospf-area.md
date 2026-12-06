# D-08. OSPF 영역 번호 불일치

- 팩: NG 장애 처리 드릴 · 드릴 8 / 20 · 계층 L3 · 영상 V-08(앞부분)
- 선수: NG 3(OSPF 이웃 성립 조건표)
- 바탕 랩: `ccna-11-ospf-single-area`(캠퍼스 백본, NORTH·SOUTH·EDGE·SW-BB)
- 예상 시간: 15분

## 상황(티켓)
INC-D08(신고: 남관 사용자). "남관 PC가 북관 서버와 인터넷에 모두 닿지 않는다. 어젯밤 남관 라우터 SOUTH의 OSPF 설정을 문서에 맞춰 다시 넣었다."

## 토폴로지(바탕 랩)
NORTH·SOUTH·EDGE가 백본 스위치 SW-BB의 10.50.0.0/28에 함께 붙고 OSPF 프로세스 20, 영역 0으로 이웃이 된다. NORTH가 DR, SOUTH가 BDR, EDGE는 우선순위 0이며 기본 경로를 내려 준다.

## 주입
```
SOUTH
router ospf 20
 no network 10.50.0.0 0.0.0.15 area 0
 network 10.50.0.0 0.0.0.15 area 1
```

## 증상
PC-N ↔ PC-S, PC-S → 203.0.113.99 `ping`이 실패한다. NORTH·EDGE의 이웃이 하나씩 줄고 SOUTH는 이웃이 없다. SOUTH에 기본 경로가 없다.

## 기대 진단 경로
1. 증상: SOUTH 한 대가 OSPF에서 빠졌다. 백본 링크 자체는 up이다.
2. 가설: 이웃 성립 조건표의 항목(영역, 서브넷, 타이머, passive, 인증, router-id).
3. 확인 명령: NORTH `show ip ospf neighbor`(SOUTH 없음) → SOUTH `show ip ospf interface brief`(백본 인터페이스 영역 1) → SOUTH `debug ip ospf adj`(`%OSPF-4-ERRRCV` ... mismatched area ID) → NORTH `show logging`.
4. 원인: 다시 넣는 과정에서 영역 번호를 1로 적었다.

## 조치
```
SOUTH
router ospf 20
 no network 10.50.0.0 0.0.0.15 area 1
 network 10.50.0.0 0.0.0.15 area 0
```
`undebug all`로 디버그를 끈다.

## 재발 확인
NORTH·EDGE `show ip ospf neighbor`(이웃 2, SOUTH BDR), SOUTH `show ip route ospf`(O*E2 기본 경로), 두 `ping`. 저장한다.

## 장애 보고서 요구 항목
이웃 성립 조건표(어긋난 칸 표시), 오류 메시지 원문 한 줄, 조치, 재발 방지(`network` 대신 인터페이스 `ip ospf 20 area 0` 방식 검토, 변경 후 이웃 수 확인).

## 난이도
하. 오류 메시지가 원인을 바로 알려 준다.

## 채점
바탕 랩 검사 전체. 주입 뒤 nbr-north, nbr-edge, bdr, cost, default, ping-n-s, ping-s-inet이 실패하고 조치 뒤 100%다.

## 영상 시놉시스
V-08 앞부분(약 5분): 티켓 → 이웃 표에서 SOUTH가 사라짐 → 이웃 조건표 → `show ip ospf interface brief`의 영역 칸 → `debug ip ospf adj` 메시지 → 조치 → 이웃 회복. 이어서 D-09로 "메시지가 다른 경우"를 보인다.

## 엔진
엔진 있음(바탕 랩 ccna-11-ospf-single-area 검증, 주입·조치를 시뮬레이터에서 실행해 채점 변화와 `%OSPF-4-ERRRCV` mismatched area 메시지 확인, 커밋 54ab2e9) / 빈 곳: 드릴 자동 생성기·랩 파일 주입 필드
