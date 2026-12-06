# D-17. ACL 항목 순서 오류

- 팩: NG 장애 처리 드릴 · 드릴 17 / 20 · 계층 보안 · 영상 V-15(앞부분)
- 선수: NG 3(ACL 네 질문)
- 바탕 랩: `nb-06b-acl`(누리마켓 본사, CORE·SRVGW)
- 예상 시간: 20분
- 엔진: 검증+(ng-d17-acl-order)

## 상황(티켓)
INC-D17(신고: 직원·손님). "서버 대역의 웹과 DNS가 모두 안 된다. 보안팀이 '서버 대역 ping을 확실히 막으라'는 요청으로 CORE ACL에 한 줄을 더했다."

## 토폴로지(바탕 랩)
CORE Gi0/0(직원 LAN 10.20.10.0/24)·Gi0/1(게스트 LAN 10.20.40.0/24)의 들어오는 방향에 이름 확장 ACL SRV-POLICY가 걸려 있다. 정책은 서버 대역 10.20.100.0/24에 웹(TCP 80·443)과 DNS(10.20.100.53, UDP 53)만 허용하고 ICMP를 포함한 나머지는 막는 것이다. WEB은 10.20.100.80, 이름은 portal.nurimarket.example이다.

## 주입
```
CORE
ip access-list extended SRV-POLICY
 5 deny ip any 10.20.100.0 0.0.0.255
```

## 증상
PC-GUEST `nslookup portal.nurimarket.example`, PC-STAFF·PC-GUEST → 10.20.100.80:80 접속이 실패한다. 서버 대역 `ping` 차단은 계속 유지되어 보안 점검 항목은 그대로 통과한다. 경영지원팀·게스트 사이 정책은 정상이다.

## 기대 진단 경로
1. 증상: 서버 대역으로 가는 모든 것이 막혔다. 막혀야 할 ICMP도 막혀 있어 겉으로는 정책을 지킨 것처럼 보인다.
2. 가설: (가) 서버 경로·SRVGW, (나) CORE SRV-POLICY 내용, (다) ACL 적용 위치.
3. 확인 명령: CORE `show ip interface GigabitEthernet0/0`(SRV-POLICY in, 변화 없음) → `show access-lists SRV-POLICY`(맨 위 `10 deny ip any 10.20.100.0 0.0.0.255`에 일치 횟수가 쌓이고 www·domain permit 줄은 그대로. 랩 파일을 불러오면 시퀀스가 10부터 다시 매겨져 주입한 5번 줄이 10번으로 보인다) → PC-STAFF `nslookup portal.nurimarket.example`(DNS request timed out) 뒤 다시 `show access-lists`로 10번 일치 횟수가 하나 늘었는지 확인.
4. 원인: 새 줄을 시퀀스 5(불러온 랩에서는 10)로 넣어 기존 허용 줄보다 먼저 검사된다. ACL은 위에서부터 첫 일치로 끝난다.

## 조치
```
CORE
ip access-list extended SRV-POLICY
 no 10
```
(주입 직후 같은 세션이라면 `no 5`. `no deny ip any 10.20.100.0 0.0.0.255`는 같은 내용의 두 줄을 모두 지워 서버 대역 ICMP 차단까지 없애므로 오답이다.)
(ICMP를 더 확실히 막는 것이 목적이었다면 `deny icmp any 10.20.100.0 0.0.0.255`를 허용 줄 뒤, 마지막 permit 앞 번호로 넣는다.)

## 재발 확인
`show access-lists SRV-POLICY`의 줄 순서, PC-GUEST `nslookup`, 두 PC의 웹 접속, 서버 대역 `ping` 차단 유지. 저장한다.

## 장애 보고서 요구 항목
ACL 네 질문(위치·방향·순서·일치 횟수)에 대한 답, 일치 횟수 증가를 확인한 방법, 조치, 재발 방지(ACL 변경 티켓에 "몇 번 줄 앞뒤에 넣는가"를 적고 적용 후 허용 트래픽 시험).

## 난이도
중. 보안 점검 항목이 통과해 고장으로 보이지 않을 수 있다.

## 채점
바탕 랩 검사 전체 + 추가 `tcp` 두 개(staff-web: PC-STAFF → 10.20.100.80:80, guest-web: PC-GUEST → 10.20.100.80:80). 랩 파일의 정답은 `no 10`이다(시퀀스 다시 매김). 시뮬레이터에서 주입 뒤 dns-ok, staff-web, guest-web이 실패했다. 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-15 앞부분(약 6분): 티켓 → 막혀야 할 것과 열려야 할 것 표 → `show access-lists`의 일치 횟수 → 트래픽을 한 번 더 보내 숫자가 느는 줄 찾기 → 시퀀스 번호로 한 줄 삭제 → 채점. 이어서 D-18 "줄은 맞는데 방향이 틀린" 사례.

## 엔진
검증+(ng-d17-acl-order). 랩 파일 `labs/src/ng-d17-acl-order.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기·`clear access-list counters`

## 실제 장비와의 차이
`clear access-list counters`가 없어(`src/ios/cli.js` 72~79행) 일치 횟수를 0으로 돌릴 수 없다. 원고에서는 "보내기 전 숫자와 보낸 뒤 숫자를 비교"하는 방식으로 쓴다.
running-config에는 시퀀스 번호가 없어 저장·불러오기(실제 장비의 재시작)를 거치면 항목이 10, 20, …으로 다시 매겨진다. 시뮬레이터도 같아서 랩 파일에서는 주입한 줄이 10번이다(2026-12-06 확인).
