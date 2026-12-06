# D-19. 포트 보안 위반으로 err-disabled

- 팩: NG 장애 처리 드릴 · 드릴 19 / 20 · 계층 보안 · 영상 V-16
- 선수: NG 2, 포트 보안(NH 2, 바탕 랩 ccna-07) — OUTLINE 8절 결정 1
- 바탕 랩: `ccna-07-port-security`(세무사무소 "바른셈", OFFICE-SW·NAS)
- 예상 시간: 20분

## 상황(티켓)
INC-D19(신고: 회계팀). "회계팀 두 번째 자리 PC-ACC2가 오늘 아침부터 NAS에 연결되지 않는다. 어제 저녁 다른 직원이 그 자리에서 노트북을 잠깐 꽂았다고 한다."

## 토폴로지(바탕 랩)
OFFICE-SW Fa0/1·Fa0/2에 회계 PC가 붙고, 포트 보안(sticky 학습, 최대 1개, 위반 시 shutdown)이 켜져 있다. NAS는 10.30.1.10이다. errdisable 자동 복구는 120초로 설정되어 있다.

## 주입
```
OFFICE-SW (특권 모드)
clear port-security sticky interface fa0/2
OFFICE-SW (설정 모드)
interface FastEthernet0/2
 switchport port-security mac-address sticky 0019.e8a7.3c42
```
뒤이어 PC-ACC2에서 `ping 10.30.1.10`(위반 발생).

## 증상
PC-ACC2 → NAS `ping`이 실패한다. Fa0/2가 err-disabled다. 같은 스위치의 다른 PC는 정상이다.

## 기대 진단 경로
1. 증상: 포트 하나가 통째로 죽었다. 전날 다른 장비가 그 포트에 꽂혔다.
2. 가설: (가) 케이블·PC, (나) 포트 보안 위반, (다) VLAN.
3. 확인 명령: OFFICE-SW `show interfaces status | include Fa0/2`(err-disabled) → `show logging | include PM|PORT`(`%PM-4-ERR_DISABLE`, `%PORT_SECURITY-2-PSECURE_VIOLATION`) → `show port-security interface fa0/2`(Secure-shutdown, 마지막 출발지 MAC, 위반 횟수) → `show running-config interface FastEthernet0/2`(sticky MAC 0019.e8a7.3c42가 저장되어 있음) → `show errdisable recovery`.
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
바탕 랩 검사 전체 + 추가 세 개(p-acc2: PC-ACC2 → 10.30.1.10 `ping`, st-acc2: `show interfaces status`에 Fa0/2 connected, old-acc2: 설정에 0019.E8A7.3C42 없음). 주입 뒤 세 추가 검사가 실패하고 조치 뒤 100%다.

## 영상 시놉시스
V-16(약 7분): 티켓 → err-disabled 화면 → 로그 두 줄 → `show port-security interface`의 마지막 출발지 → running-config의 낯선 sticky MAC → "그냥 shutdown/no shutdown만 하면?" 다시 꺼지는 장면 → 올바른 조치 → 채점.

## 엔진
엔진 있음(바탕 랩 ccna-07-port-security 검증, 주입·조치를 시뮬레이터에서 실행해 err-disabled와 두 로그, 채점 변화 확인, 커밋 54ab2e9) / 빈 곳: 드릴 자동 생성기·랩 파일 주입 필드·err-disabled 상태 저장

## 실제 장비와의 차이
시뮬레이터는 sticky MAC이 이미 있는 포트에 MAC을 하나 더 추가해도 최대치 초과로 막지 않았다. 그래서 주입 때 기존 sticky를 먼저 지운다(`clear port-security sticky`). 실제 장비는 최대치를 넘는 추가를 거부한다.

## 열린 문제
err-disabled 상태는 저장되지 않는다. 주입 상태를 저장·불러오면 포트가 up으로 돌아오지만 잘못된 sticky MAC 설정은 남아, 채점의 `ping`이 다시 위반을 일으켜 같은 증상이 재현된다. 실제 장비 재시작 뒤의 동작과 같은지는 원고 쓸 때 확인한다.
