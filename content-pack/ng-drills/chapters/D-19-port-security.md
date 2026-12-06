# D-19. 포트 보안 위반으로 err-disabled

- 팩: NG 장애 처리 드릴 · 드릴 19 / 20 · 계층 보안 · 영상 V-16
- 선수: NG 2, 포트 보안(NH 2, 바탕 랩 nh-02a) — OUTLINE 8절 결정 1
- 바탕 랩: `nh-02a-port-security`(누리마켓 본사 경영지원팀 사무실, OFFICE-SW·NAS)
- 예상 시간: 20분
- 엔진: 검증+(ng-d19-port-security)

## 상황(티켓)
INC-D19(신고: 경영지원팀). "경영지원팀 두 번째 자리 PC-ACC2가 오늘 아침부터 NAS에 연결되지 않는다. 어제 저녁 다른 직원이 그 자리에서 노트북을 잠깐 꽂았다고 한다."

## 토폴로지(바탕 랩)
OFFICE-SW의 모든 포트는 경영지원 VLAN 30(10.20.30.0/24) access 포트다. Fa0/1(PC-ACC1 10.20.30.21)·Fa0/2(PC-ACC2 10.20.30.22)에는 포트 보안(sticky 학습, 최대 1개, 위반 시 shutdown)이 켜져 있다. NAS는 Fa0/24의 10.20.30.10이다. psecure-violation errdisable 자동 복구는 120초로 설정되어 있다.

## 주입
```
OFFICE-SW (특권 모드)
clear port-security sticky interface fa0/2
OFFICE-SW (설정 모드)
interface FastEthernet0/2
 switchport port-security mac-address sticky 0019.e8a7.3c42
```
뒤이어 PC-ACC2에서 `ping 10.20.30.10`(위반 발생). 0019.e8a7.3c42는 노트북 MAC으로 정한 값이다.

## 증상
PC-ACC2 → NAS `ping`이 실패한다. Fa0/2가 err-disabled다. 같은 스위치의 다른 PC는 정상이다.

## 기대 진단 경로
1. 증상: 포트 하나가 통째로 죽었다. 전날 다른 장비가 그 포트에 꽂혔다.
2. 가설: (가) 케이블·PC, (나) 포트 보안 위반, (다) VLAN.
3. 확인 명령: OFFICE-SW `show interfaces status | include Fa0/2`(err-disabled, VLAN 30) → `show logging | include PM|PORT`(`%PM-4-ERR_DISABLE: psecure-violation error detected on FastEthernet0/2`, `%PORT_SECURITY-2-PSECURE_VIOLATION: ... caused by MAC address <PC-ACC2 MAC> on port FastEthernet0/2.`) → `show port-security interface fa0/2`(Port Status Secure-shutdown, Sticky MAC Addresses 1, Last Source Address:Vlan이 PC-ACC2 MAC:30, 위반 횟수) → `show running-config interface FastEthernet0/2`(`switchport port-security mac-address sticky 0019.E8A7.3C42`가 남아 있음) → `show errdisable recovery`(psecure-violation Enabled).
4. 원인: 노트북 MAC이 sticky로 배워져 최대 1개를 채웠고, 원래 PC가 보내자 위반으로 포트가 꺼졌다.

## 조치
```
OFFICE-SW
interface FastEthernet0/2
 no switchport port-security mac-address sticky 0019.e8a7.3c42
 shutdown
 no shutdown
```

## 재발 확인
`show interfaces status`(Fa0/2 connected), `show port-security interface fa0/2`(Secure-up, PC-ACC2 MAC 학습), PC-ACC2 → NAS `ping`. 저장해 새 sticky MAC을 남긴다.

## 장애 보고서 요구 항목
로그 두 줄(시각 포함), 포트 보안 상태 출력, 원인 MAC과 그 장비, 조치 순서(잘못된 MAC 삭제가 먼저인 이유), 재발 방지(빈 자리 포트 정책, 방문자 장비 연결 규칙).

## 난이도
중. 자동 복구가 켜져 있어도 잘못된 sticky MAC이 남아 있으면 다시 꺼진다는 점을 알아야 한다.

## 채점
바탕 랩 검사 전체 + 추가 세 개(p-acc2: PC-ACC2 → 10.20.30.10 `ping`, st-acc2: `show interfaces status`에 Fa0/2 connected, old-acc2: 설정에 0019.E8A7.3C42 없음). 바탕 랩의 old-gone 검사는 예전 PC MAC 0019.E8A7.3C41을 보므로 주입 MAC(…3C42)과 겹치지 않는다. 시뮬레이터에서 주입 뒤 p-acc2, st-acc2, old-acc2가 실패했다(바탕 검사는 모두 통과 유지). 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-16(약 7분): 티켓 → err-disabled 화면 → 로그 두 줄 → `show port-security interface`의 마지막 출발지 → running-config의 낯선 sticky MAC → "그냥 shutdown/no shutdown만 하면?" 다시 꺼지는 장면 → 올바른 조치 → 채점.

## 엔진
검증+(ng-d19-port-security). 랩 파일 `labs/src/ng-d19-port-security.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기·err-disabled 상태 저장

## 실제 장비와의 차이
시뮬레이터는 sticky MAC이 이미 있는 포트에 MAC을 하나 더 추가해도 최대치 초과로 막지 않았다. 그래서 주입 때 기존 sticky를 먼저 지운다(`clear port-security sticky`). 실제 장비는 최대치를 넘는 추가를 거부한다.

## 열린 문제
err-disabled 상태는 저장되지 않는다. 랩 파일은 저장·불러오기 뒤 상태로 열리므로 Fa0/2가 up으로 시작하지만 잘못된 sticky MAC 설정이 남아, 학습자의 첫 `ping`(지문 과제 1의 증상 재현)이나 채점의 p-acc2가 다시 위반을 일으켜 err-disabled가 된다. 시작 상태 실패 검사는 p-acc2, st-acc2, old-acc2로 같다(2026-12-06 랩 파일로 확인). 실제 장비 재시작 뒤의 동작과 같은지는 원고 쓸 때 확인한다.
