# D-20. DHCP 스누핑 trust 누락

- 팩: NG 장애 처리 드릴 · 드릴 20 / 20 · 계층 보안 · 영상 V-17
- 선수: NG 3(DHCP 점검 순서), DHCP 스누핑(NH 3, 바탕 랩 nh-03a) — OUTLINE 8절 결정 1
- 바탕 랩: `nh-03a-dhcp-snooping-dai`(누리마켓 본사 교육실, CLASS-SW·EDU-GW·ROGUE)
- 예상 시간: 25분
- 엔진: 검증+(ng-d20-dhcp-snooping-trust)

## 상황(티켓)
INC-D20(신고: 교육 담당자). "교육실 PC들이 오늘 아침 주소를 못 받는다. 지난달 불법 공유기 사건 뒤로 보안 설정을 했는데, 어제 스위치 업링크 포트를 교체 작업하며 설정을 다시 넣었다."

## 토폴로지(바탕 랩)
CLASS-SW Gi0/1이 정상 DHCP 서버 EDU-GW(10.20.10.1, 풀 SALES, 10.20.10.100부터 임대) 쪽 업링크이고, 교육실 PC-01~03(Fa0/1~3)과 NVR(Fa0/12, 10.20.10.50 고정), 그리고 꽂혀 있는 ROGUE(Fa0/7, 192.168.0.x를 나눠 주는 불법 서버)가 같은 영업 VLAN 10(10.20.10.0/24)에 있다. DHCP 스누핑과 DAI가 켜져 있고 Gi0/1만 신뢰 포트여야 한다.

## 주입
```
CLASS-SW
interface GigabitEthernet0/1
 no ip dhcp snooping trust
```
뒤이어 PC-01~03에서 `ipconfig /release`, `ipconfig /renew`.

## 증상
PC-01~03이 정상 주소(10.20.10.0/24)를 받지 못하고 169.254.x.x가 된다. PC-01·PC-03 → EDU-GW `ping`이 실패한다. `show ip dhcp snooping binding`에는 이전 항목 세 개(10.20.10.100~102)가 남아 있어 정상처럼 보인다(주입 직후. 랩 파일을 열면 바인딩은 저장되지 않아 비어 있다).

## 기대 진단 경로
1. 증상: 모든 PC가 주소를 못 받는다. 지난달 사건이 있어 "ROGUE가 또"라는 가설이 먼저 떠오른다.
2. 가설: (가) ROGUE의 응답, (나) EDU-GW DHCP 서버, (다) 스누핑이 정상 서버 응답을 버림.
3. 확인 명령: PC-01 `ipconfig`(169.254.x.x, 정상 대역도 ROGUE 대역 192.168.0.x도 아님 → (가) 약해짐) → CLASS-SW `show logging | include DHCP`(Fa0/7 항목 사이에 `%DHCP_SNOOPING-5-UNTRUSTED_REPLY: server message (DHCPOFFER) from <EDU-GW MAC> arrived on untrusted port Gi0/1 in vlan 10; dropped`) → `show ip dhcp snooping`(신뢰 인터페이스 목록이 비어 있음) → `show ip dhcp snooping binding`(남은 항목이 오래된 것임을 임대 시간으로 판단).
4. 원인: 업링크 설정을 다시 넣으며 trust를 빠뜨려, 정상 서버의 응답이 비신뢰 포트에서 들어온 것으로 버려졌다.

## 조치
```
CLASS-SW
interface GigabitEthernet0/1
 ip dhcp snooping trust
```
PC-01~03에서 `ipconfig /renew`.

## 재발 확인
`show ip dhcp snooping`(GigabitEthernet0/1 yes), PC 세 대 `ipconfig`(10.20.10.0/24), `show ip dhcp snooping binding`(새 임대), PC-01·PC-03 → EDU-GW `ping`, ROGUE 포트 Fa0/7은 계속 비신뢰. 저장한다.

## 장애 보고서 요구 항목
처음 가설(ROGUE)을 버린 근거, 로그 한 줄의 포트 이름, 바인딩 표가 오해를 부른 이유, 조치, 재발 방지(업링크 교체 점검표에 스누핑·DAI trust 항목).

## 난이도
상. 보안 기능이 정상 서비스를 막는 경우이고, 바인딩 표와 과거 사건이 진단을 엉뚱한 쪽으로 이끈다.

## 채점
바탕 랩 검사 전체. 주입 직후에는 trust, ip-pc01, ip-pc02, ip-pc03, p-pc01, p-pc03이 실패한다. 랩 파일은 저장·불러오기 뒤 상태로 열리므로 바인딩이 비어 binding도 실패한다(시작 상태 실패 검사 7개). 고장은 설정이라 불러온 뒤에도 그대로 재현된다. 조치(trust 복구 뒤 재요청) 뒤 100%, 저장·불러오기 후에도 100%다. 169.254 주소의 PC는 스스로 다시 요청하므로 `ipconfig /renew`를 빠뜨려도 채점은 100%가 된다.

## 영상 시놉시스
V-17(약 8분): 티켓 → "ROGUE가 또?" 가설 → PC 주소가 ROGUE 대역도 아님 → 스누핑 로그의 포트 이름 Gi0/1 → 바인딩 표 함정 → trust 복구·재요청 → 채점 → "보안 기능도 장애 원인이 된다" 정리.

## 엔진
검증+(ng-d20-dhcp-snooping-trust). 랩 파일 `labs/src/ng-d20-dhcp-snooping-trust.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기·스누핑 바인딩 저장

## 실제 장비와의 차이
시뮬레이터는 trust를 지운 뒤에도 기존 바인딩 항목을 임대가 끝날 때까지 남겨 둔다. 실제 장비도 바인딩은 임대 시간 동안 남지만 표시 형식과 잔여 시간 계산은 다를 수 있어 원고 쓸 때 확인한다. 바인딩은 저장되지 않아 불러오면 비어 있다.
