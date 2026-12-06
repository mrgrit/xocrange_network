# D-09. OSPF hello·dead 타이머 불일치

- 팩: NG 장애 처리 드릴 · 드릴 9 / 20 · 계층 L3 · 영상 V-08(뒷부분)
- 선수: NG 3, D-08
- 바탕 랩: `nb-03a-ospf-single-area`
- 예상 시간: 20분
- 엔진: 검증+(ng-d09-ospf-timers)

## 상황(티켓)
INC-D09(신고: 네트워크 감시). "인터넷 경계 라우터 EDGE의 OSPF 이웃이 모두 사라졌다. 남관 PC가 인터넷에 못 나간다. 빠른 장애 감지를 위해 EDGE 타이머를 줄여 보자는 시험 작업이 있었다."

## 토폴로지(바탕 랩)
D-08과 같다. EDGE Gi0/0(10.255.0.3/28)이 백본 10.255.0.0/28에 붙는다. 기본 hello 10초, dead 40초.

## 주입
```
EDGE
interface GigabitEthernet0/0
 ip ospf hello-interval 5
```

## 증상
EDGE와 다른 두 라우터 사이 이웃이 끊긴다. NORTH의 이웃은 SOUTH(10.0.20.2) 하나뿐이고, EDGE의 이웃 표는 비어 있다. SOUTH에 기본 경로가 없어 PC-S → 203.0.113.99 `ping`이 실패한다. PC-N ↔ PC-S는 정상이다.

## 기대 진단 경로
1. 증상: EDGE 한 대만 빠졌다. 영역 메시지는 없다.
2. 가설: 이웃 조건표에서 영역을 뺀 나머지(타이머, passive, 인증, 서브넷).
3. 확인 명령: EDGE `show ip ospf interface GigabitEthernet0/0`("Hello 5, Dead 20", Neighbor Count is 0) → NORTH의 같은 출력(Hello 10, Dead 40)과 비교 → EDGE `debug ip ospf hello`(`Mismatched hello parameters from 10.255.0.1`, `Dead R 40 C 20, Hello R 10 C 5`) → SOUTH `show ip route ospf`(10.20.10.0/24만 있고 기본 경로 없음).
4. 원인: hello만 바꿔도 dead가 4배로 따라 바뀌어 두 값 모두 이웃과 달라졌다.

## 조치
```
EDGE
interface GigabitEthernet0/0
 no ip ospf hello-interval
```
`undebug all`로 디버그를 끈다. (타이머를 줄이는 것이 목적이라면 백본의 세 라우터에 같은 값을 넣는 변경 티켓을 따로 쓴다.)

## 재발 확인
세 라우터 `show ip ospf neighbor`, EDGE `show ip ospf interface`(Hello 10, Dead 40), NORTH에서 본 10.0.20.3 FULL/DROTHER, SOUTH 기본 경로, PC-S → 203.0.113.99 `ping`. 저장한다.

## 장애 보고서 요구 항목
양쪽 타이머 값 비교표, `debug` 출력 해석(R=받은 값, C=설정 값), 원인, 조치, 재발 방지(시험 변경도 변경 티켓으로, 같은 세그먼트 전체에 함께 적용).

## 난이도
중. 영역 불일치와 달리 로그가 없고 `debug` 출력을 읽어야 한다.

## 채점
바탕 랩 검사 전체. 시뮬레이터에서 주입 뒤 nbr-north, nbr-edge, dr, bdr, edge-drother, default, ping-s-inet이 실패했다. 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-08 뒷부분(약 5분): D-08과 같은 증상처럼 시작 → 이번에는 로그가 없음 → `show ip ospf interface` 두 장비 비교 → `debug ip ospf hello`의 R·C 값 읽기 → 조치 → 정리 "이웃이 안 될 때 조건표를 위에서부터".

## 엔진
검증+(ng-d09-ospf-timers). 랩 파일 `labs/src/ng-d09-ospf-timers.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기

## 실제 장비와의 차이
실제 장비에서는 타이머를 바꾼 직후 바로 끊기지 않고 상대의 dead 시간(40초)이 지난 뒤 이웃이 사라진다. 시뮬레이터는 즉시 반영된다.
