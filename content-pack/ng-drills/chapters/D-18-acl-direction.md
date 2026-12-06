# D-18. ACL 적용 방향 오류

- 팩: NG 장애 처리 드릴 · 드릴 18 / 20 · 계층 보안 · 영상 V-15(뒷부분)
- 선수: NG 3, D-17
- 바탕 랩: `nb-06b-acl`
- 예상 시간: 20분
- 엔진: 검증+(ng-d18-acl-direction)

## 상황(티켓)
INC-D18(신고: 보안팀 정기 점검). "게스트 PC에서 경영지원팀 PC로 ping이 된다. 경영지원팀 보호 ACL 15는 그대로 있다. 지난주 SRVGW 인터페이스 설정을 다시 넣었다."

## 토폴로지(바탕 랩)
SRVGW Gi0/1(10.20.30.1/24)에 경영지원팀 PC-HR(10.20.30.10)이 붙는다. 표준 ACL 15는 게스트 출발지 10.20.40.0/24를 막고 나머지를 허용하며, 목적지 가까이인 SRVGW Gi0/1의 나가는 방향(out)에 걸어야 한다.

## 주입
```
SRVGW
interface GigabitEthernet0/1
 no ip access-group 15 out
 ip access-group 15 in
```

## 증상
PC-GUEST → PC-HR `ping`이 성공한다(막혀야 함). 직원 → 경영지원팀, 경영지원팀 → 웹은 정상이다. 사용자 불편 신고는 없고 보안 점검에서만 드러난다.

## 기대 진단 경로
1. 증상: 막혀야 할 트래픽이 지나간다. ACL은 있다.
2. 가설: (가) ACL 15 내용, (나) 적용 인터페이스, (다) 적용 방향.
3. 확인 명령: SRVGW `show access-lists 15`(`10 deny 10.20.40.0 0.0.0.255`의 일치 횟수가 게스트 `ping`을 보내도 늘지 않음) → `show ip interface GigabitEthernet0/1`("Outgoing access list is not set", "Inbound access list is 15") → 경영지원팀 쪽에서 들어오는 패킷의 출발지는 10.20.30.0/24이므로 게스트 deny가 일치할 수 없음을 설명.
4. 원인: 다시 넣으면서 방향을 in으로 적었다. 표준 ACL은 출발지만 보므로 방향이 바뀌면 의도한 트래픽에 닿지 않는다.

## 조치
```
SRVGW
interface GigabitEthernet0/1
 no ip access-group 15 in
 ip access-group 15 out
```

## 재발 확인
`show ip interface GigabitEthernet0/1`(Outgoing access list is 15), PC-GUEST → PC-HR 실패, PC-STAFF → PC-HR 성공, `show access-lists 15`의 deny 줄 일치 횟수 증가. 저장한다.

## 장애 보고서 요구 항목
패킷이 인터페이스를 지나는 방향 도식, `show ip interface`의 두 줄, 허용·차단 양쪽 시험 결과, 조치, 재발 방지(보안 변경 후 차단 시험을 확인 점검표에 넣기).

## 난이도
중. 사용자 증상이 없고, 방향을 패킷 흐름으로 따져야 한다.

## 채점
바탕 랩 검사 전체 + 추가 `config`(no-in: SRVGW Gi0/1 in에 ACL 15가 없음). out만 다시 걸고 in을 남겨 두는 조치는 바탕 검사를 모두 통과하므로 정책 4(정책에 없는 방향에는 걸지 않음)를 이 검사로 본다. 시뮬레이터에서 주입 뒤 std-applied, hr-guest, no-in이 실패했다. 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-15 뒷부분(약 5분): D-17과 같은 망 → "이번에는 막혀야 할 것이 열렸다" → `show access-lists` 일치 횟수가 늘지 않음 → `show ip interface`의 Inbound 줄 → 패킷 방향 도식 → 조치 → 허용·차단 양쪽 확인 → 채점.

## 엔진
검증+(ng-d18-acl-direction). 랩 파일 `labs/src/ng-d18-acl-direction.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기
