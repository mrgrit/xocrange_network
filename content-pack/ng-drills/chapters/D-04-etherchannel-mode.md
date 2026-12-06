# D-04. EtherChannel 모드 불일치

- 팩: NG 장애 처리 드릴 · 드릴 4 / 20 · 계층 L2 · 영상 V-04
- 선수: NG 2
- 바탕 랩: `na-07a-etherchannel`(누리마켓 본사, 분배 HUB·1층 LIB-SW·2층 GYM-SW)
- 예상 시간: 20분
- 엔진: 검증+(ng-d04-etherchannel-mode)

## 상황(티켓)
INC-D04(신고: 1층 영업팀). "1층 PC에서 2층 PC로 통신이 안 된다. 어제 분배 스위치 HUB의 포트 설정을 표준 문서에 맞춰 정리했다고 한다."

## 토폴로지(바탕 랩)
HUB–LIB-SW는 Fa0/21-22 두 가닥을 LACP로 묶은 Po1(HUB active, LIB-SW passive), HUB–GYM-SW는 Fa0/23-24를 PAgP로 묶은 Po2(HUB desirable, GYM-SW auto)다. 두 묶음 모두 트렁크이고 VLAN 10,20만 허용한다. PC는 VLAN 10 SALES(LIB-T 10.20.10.11, GYM-T 10.20.10.12)와 VLAN 20 DEV(LIB-S 10.20.20.11, GYM-S 10.20.20.12)에 나뉘어 있다.

## 주입
```
HUB
interface range FastEthernet0/21 - 22
 channel-group 1 mode passive
```

## 증상
LIB-T → GYM-T, LIB-S → GYM-S `ping`이 실패한다. HUB–GYM-SW 쪽(Po2)은 정상이다. 케이블은 모두 연결되어 있고 물리 포트는 up이다.

## 기대 진단 경로
1. 증상: 1층 쪽만 끊겼다. 1층으로 가는 링크는 Po1 하나다.
2. 가설: (가) 물리 링크, (나) Po1 묶음, (다) Po1 트렁크·허용 VLAN.
3. 확인 명령: HUB `show interfaces status`(Fa0/21-22 connected) → `show etherchannel summary`(`Po1(SD) LACP Fa0/21(I) Fa0/22(I)`, Po2는 `Po2(SU) PAgP Fa0/23(P) Fa0/24(P)`) → `show running-config interface FastEthernet0/21`(mode passive) → LIB-SW 쪽 모드 확인(passive) → `show interfaces trunk`(Po2만 있고 Po1 없음).
4. 원인: 양쪽 모두 passive라 LACP 협상을 시작하는 쪽이 없다.

## 조치
```
HUB
interface range FastEthernet0/21 - 22
 channel-group 1 mode active
```

## 재발 확인
`show etherchannel summary`에서 `Po1(SU)`와 멤버 `(P)`, `show interfaces trunk`에 Po1, 두 `ping` 재시험. 저장한다.

## 장애 보고서 요구 항목
영향(1층 전체), `show etherchannel summary` 플래그 해석(SD·I → SU·P), 양쪽 모드 조합, 조치, 재발 방지(표준 문서에 "한쪽은 반드시 active" 명시).

## 난이도
중. 플래그를 읽고 모드 조합표를 적용해야 한다.

## 채점
바탕 랩 검사 전체. 시뮬레이터에서 주입 뒤 po1-hub, po1-lib, trunk-po1, p-t, p-s가 실패했다. 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-04(약 7분): 티켓 → 1층만 끊긴 범위 → 물리 정상 → `show etherchannel summary` 플래그 읽기(SD, I) → 모드 조합표(passive–passive) → 조치 → SU·P 확인 → 채점.

## 엔진
검증+(ng-d04-etherchannel-mode). 랩 파일 `labs/src/ng-d04-etherchannel-mode.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기

## 열린 문제
실제 장비에서 묶이지 않은 멤버 포트는 개별 포트로 STP에 참여해 한 가닥으로 통신이 될 수도 있다. 시뮬레이터에서는 묶이지 않은 멤버가 VLAN 1 access 포트로 남아 통신이 끊겼다. 원고에서 이 차이를 단정하지 말고, 실제 장비 결과는 원고 쓸 때 확인한다.
