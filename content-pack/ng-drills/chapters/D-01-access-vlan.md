# D-01. 액세스 포트 VLAN 오배정

- 팩: NG 장애 처리 드릴 · 드릴 1 / 20 · 계층 L2 · 영상 V-01
- 선수: NG 2(2계층 점검표)
- 바탕 랩: `na-04a-vlan-trunk`(누리마켓 본사 2개 층, DS1·AS1·AS2)
- 예상 시간: 15분
- 엔진: 검증+(ng-d01-access-vlan)

## 상황(티켓)
INC-D01(신고: 경영지원팀). "2층 경영지원팀 PC-E2가 오늘 아침부터 1층 경영지원팀 PC-W2와 파일 공유가 안 된다. 어젯밤 2층 자리 배치를 바꿨다."

## 토폴로지(바탕 랩)
분배 스위치 DS1 아래 AS1(1층)·AS2(2층)가 트렁크로 붙는다. VLAN 20 DEV(10.20.20.0/24), 30 OFFICE(10.20.30.0/24), 50 VOICE, 99 MGMT(10.20.99.0/24), native 999. 트렁크 허용 VLAN은 20,30,50,99다. PC-E2(10.20.30.31)는 AS2 Fa0/12(VLAN 30)에, PC-W2(10.20.30.21)는 AS1 Fa0/12에 있다.

## 주입
```
AS2
interface FastEthernet0/12
 switchport access vlan 20
```

## 증상
PC-W2 → PC-E2 `ping`이 실패한다. 개발 VLAN(PC-W1 ↔ PC-E1), 관리 SVI, 트렁크는 정상이다. PC-E2의 주소 설정은 바뀌지 않았다.

## 기대 진단 경로
1. 증상: 경영지원 VLAN의 한 단말만 안 된다. 트렁크 문제라면 VLAN 30 전체가 안 되어야 하므로 범위는 PC-E2 포트다.
2. 가설: (가) 포트 상태, (나) access VLAN, (다) 단말 설정.
3. 확인 명령: AS2 `show interfaces status`(Fa0/12 connected) → `show vlan brief`(Fa0/12가 VLAN 20 DEV 줄에 Fa0/5와 함께 있음) → `show interfaces fa0/12 switchport`(Access Mode VLAN: 20 (DEV)).
4. 원인: 자리 배치 작업에서 Fa0/12를 개발 VLAN에 넣었다.

## 조치
```
AS2
interface FastEthernet0/12
 switchport access vlan 30
```

## 재발 확인
PC-W2 → PC-E2 `ping`, AS2 `show vlan brief`에서 Fa0/12가 VLAN 30 OFFICE 줄에 있는지 본다. 저장한다.

## 장애 보고서 요구 항목
영향(단말 한 대), 확인 명령 세 개와 결과 한 줄씩, 원인 포트와 잘못된 VLAN, 조치 명령, 재발 방지(자리 배치 작업 때 포트별 VLAN 표와 대조).

## 난이도
하. 확인 명령 하나로 원인이 드러난다.

## 채점
바탕 랩 검사 전체. 시뮬레이터에서 주입 뒤 vlan-as2, ping-account가 실패했다(isolated는 PC-W1과 PC-E2의 서브넷이 달라 계속 통과). 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-01(약 6분): 티켓 → "한 대만 안 된다"로 범위 좁히기 → `show vlan brief`에서 Fa0/12 위치 → `show interfaces switchport` → 조치 → `ping` → 채점 100%.

## 실제 장비와의 차이
시뮬레이터는 포트 VLAN을 바꾼 뒤에도 주입 전에 배운 VLAN 30 항목을 `show mac address-table`에 남겨 두었다. 실제 장비의 동작은 원고 쓸 때 확인하고, 진단 경로에서는 MAC 표를 쓰지 않는다.

## 엔진
검증+(ng-d01-access-vlan). 랩 파일 `labs/src/ng-d01-access-vlan.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기
