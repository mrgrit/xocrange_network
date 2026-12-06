# D-10. 잘못 건 passive-interface

- 팩: NG 장애 처리 드릴 · 드릴 10 / 20 · 계층 L3 · 영상 V-09
- 선수: NG 3, D-08·D-09
- 바탕 랩: `nb-03a-ospf-single-area`
- 예상 시간: 20분
- 엔진: 검증+(ng-d10-ospf-passive)

## 상황(티켓)
INC-D10(신고: 북관 영업팀). "북관 PC가 남관 PC에 닿지 않는다. 보안 점검에서 '사용자 LAN 쪽으로 OSPF hello를 보내지 말라'는 지적을 받아 NORTH 설정을 손봤다."

## 토폴로지(바탕 랩)
D-08과 같다. NORTH의 LAN 인터페이스 Gi0/1(10.20.10.1/24)은 원래 passive이고, 백본 Gi0/0(10.255.0.1/28)은 hello를 보내야 한다.

## 주입
```
NORTH
router ospf 20
 passive-interface default
```

## 증상
PC-N ↔ PC-S `ping`이 실패한다. NORTH는 이웃이 없고 EDGE·SOUTH는 서로만 이웃이다. EDGE에서 보면 DR이 NORTH(10.0.20.1)에서 SOUTH(10.0.20.2)로 바뀌었다. 오류 로그는 없다.

## 기대 진단 경로
1. 증상: NORTH가 OSPF에서 빠졌지만 D-08처럼 메시지가 없고, D-09처럼 타이머가 다르지도 않다.
2. 가설: passive, 인증, 서브넷.
3. 확인 명령: NORTH `show ip ospf interface brief`(두 인터페이스 모두 영역 0, Nbrs 0/0) → `show ip ospf interface GigabitEthernet0/0`("No Hellos (Passive interface)", Hello 10, Dead 40) → `show ip protocols`(Passive Interface(s)에 GigabitEthernet0/0과 GigabitEthernet0/1) → `show running-config | section router ospf`(`passive-interface default`, 예외 없음).
4. 원인: 점검 지적을 `passive-interface default`로 처리하면서 백본 인터페이스 예외를 넣지 않았다.

## 조치
```
NORTH
router ospf 20
 no passive-interface GigabitEthernet0/0
```
(`passive-interface default`는 남겨 사용자 LAN 쪽 passive를 유지한다.)

## 재발 확인
NORTH `show ip ospf neighbor`(이웃 2), EDGE에서 10.0.20.1 FULL/DR, `show ip protocols`의 Passive 목록에 Gi0/1만 있음, PC-N ↔ PC-S `ping`. 저장한다.

## 장애 보고서 요구 항목
passive가 이웃을 막는 원리(hello를 보내지 않음), `show ip protocols` 출력, 조치, 재발 방지(`passive-interface default`를 쓸 때 예외 목록을 변경 티켓에 함께 적음).

## 난이도
중. 메시지 없이 조건표를 끝까지 내려가야 한다.

## 채점
바탕 랩 검사 전체. 시뮬레이터에서 주입 뒤 nbr-north, nbr-edge, dr, bdr, edge-drother, cost, ping-n-s가 실패했다. 조치 뒤 100%, 저장·불러오기 후에도 100%다(passive 검사는 LAN 쪽 passive를 계속 요구한다).

## 영상 시놉시스
V-09(약 6분): 티켓 → "로그도 타이머도 정상" → 조건표 다음 칸 passive → `show ip ospf interface`의 "No Hellos" → `show ip protocols` → 예외 한 줄로 조치 → LAN passive 유지 확인 → 채점.

## 엔진
검증+(ng-d10-ospf-passive). 랩 파일 `labs/src/ng-d10-ospf-passive.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기
