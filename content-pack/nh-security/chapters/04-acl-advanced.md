# 4장. ACL 심화

- 팩: NH 네트워크 보안 · 장 4 / 전체 8
- 선수: NB 6장(표준·확장·이름 ACL, 와일드카드, 암묵적 deny), NB 3장(OSPF), NB 5장(NAT), NF 4장 권장(NTP)
- 시나리오: 누리마켓 n2 → 경계 라우터 HQ-R1의 바깥 ACL 정비, 라우팅·시간 동기화의 위조 방지
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 엔진 있음(`src/engine/acl.js` 71~132줄, `src/ios/config.js` 493~495·701~709줄, `test/mgmt.test.js` 21줄). 빈 곳: time-range, object-group, ACL log 메시지, 방화벽(ZPF)

## 장의 질문
"안에서 시작한 연결은 돌려받고, 바깥에서 시작한 연결은 막는다"를 ACL만으로 어디까지 할 수 있고, 라우터끼리 주고받는 정보는 어떻게 믿는가?

## 학습 목표
1. 이름 ACL의 순번으로 항목을 끼워 넣고 지우며, 적중 수로 각 항목이 실제로 쓰이는지 판단할 수 있다.
2. `established`로 안쪽에서 시작한 TCP의 돌아오는 트래픽만 허용하는 바깥 ACL을 만들고, 그 한계를 설명할 수 있다.
3. OSPF MD5 인증을 걸어 키가 없는 라우터와 인접을 맺지 않게 하고 이웃 상태로 확인할 수 있다.
4. NTP 인증을 걸고 동기화 상태로 확인할 수 있다.
5. 상태 기반 방화벽이 ACL과 무엇이 다른지 설명하고, 시뮬레이터에 없는 기능을 구분할 수 있다.

## 새로 설명하는 개념
- ACL 항목 순번 편집과 remark: 기존 ACL을 지우지 않고 고치는 절차까지
- TCP 플래그와 `established`: ACK·RST가 켜진 세그먼트만 맞는다는 것과, 상태를 기억하지 않는다는 한계까지
- 상태 기반 검사(stateful inspection)와 방화벽: ACL과의 차이까지(설명만)
- 제어 평면 보호: 라우팅 프로토콜 인증(OSPF 평문·MD5), 키 번호까지
- 관리 평면 보호: NTP 인증(인증 키, 신뢰 키)까지
- 시간 기반 ACL(time-range)과 객체 그룹(object-group): 역할만(설명만)

## 준비와 완료 기준
- 준비: 새 랩 nh-04a-acl-established, nh-04b-control-plane-auth.
- 완료 기준: 안쪽 PC의 바깥 웹 접속은 되고 바깥에서 안쪽으로의 TCP 연결은 거부되며, 본사 라우터끼리 OSPF 인접은 인증과 함께 FULL이고 키 없는 라우터와는 인접이 없으며 채점이 100%.

## 절 구성
### 4.1 이름 ACL 고치기
NB 6장의 이름 ACL을 한 줄로 상기하고, `show access-lists`의 순번과 적중 수를 읽는 법을 정한다. 순번을 지정해 항목을 끼워 넣고(`15 permit …`), 한 항목만 지우고(`no 20`), remark로 이유를 적는다. 적중 수가 0인 항목을 찾아 정리 대상으로 표시하는 점검 절차를 만든다.
- 핵심 개념: 순번, remark, 적중 수
- 확인 명령: `show access-lists`, `show ip interface Gi0/1`
- 그림 후보: 화면 4-1 순번과 적중 수가 보이는 `show access-lists`, 표 4-1 ACL 정리 점검표

### 4.2 돌아오는 연결만 받기
바깥 ACL에 `permit tcp any … established`를 두면 SYN만 켜진 첫 세그먼트는 막히고 응답은 통과하는 것을 PC의 웹 접속과 바깥 서버의 연결 시도로 비교한다. ICMP 응답(echo-reply, unreachable)을 따로 허용해야 하는 이유를 설명한다. `established`는 상태를 기억하지 않으므로 ACK를 켠 위조 세그먼트를 막지 못한다는 한계를 짚는다.
- 핵심 개념: TCP 3방향 핸드셰이크, ACK 플래그, established
- 확인 명령: `show access-lists`, PC의 `curl http://<주소>/`, `telnet <주소> 80`
- 그림 후보: 도식 4-1 SYN·SYN/ACK·ACK가 바깥 ACL을 지나는 모습(시뮬레이션 모드 재생)

### 4.3 ACL과 방화벽의 차이
`established`의 한계에서 출발해 상태 기반 방화벽이 연결 표를 두고 돌아오는 트래픽을 판정한다는 차이를 설명한다. ASA와 영역 기반 방화벽은 시뮬레이터에 없으므로 원리만 다루고, 8장 종합에서도 ACL로 대신한다.
- 핵심 개념: 상태 기반 검사, 연결 표, 영역
- 확인 명령: 없음(설명만)
- 그림 후보: 표 4-2 표준 ACL·확장 ACL·established·상태 기반 방화벽 비교

### 4.4 라우팅 정보를 믿는 근거
본사 분배 스위치 VLAN에 누군가 라우터를 꽂고 OSPF를 켜면 경로를 주입할 수 있다는 위험을 키 없는 라우터(ROGUE-R) 장비로 재현한다. 인터페이스 단위 `ip ospf authentication message-digest`와 `ip ospf message-digest-key`를 걸고, 인증이 다르면 인접이 맺히지 않는 것을 `show ip ospf neighbor`와 `show ip ospf interface`로 확인한다. 영역 단위 설정과 비교한다.
- 핵심 개념: 경로 주입, OSPF 인증, 키 번호
- 확인 명령: `show ip ospf neighbor`, `show ip ospf interface Gi0/1`, `show ip route ospf`
- 그림 후보: 도식 4-2 ROGUE-R의 위치와 주입하려던 경로, 화면 4-2 인증 전후 이웃 목록

### 4.5 시간을 믿는 근거
NF 4장의 NTP를 한 줄로 상기하고, 로그 시각이 증거가 되려면 시간 출처를 믿을 수 있어야 한다는 점을 설명한다. `ntp authenticate`, `ntp authentication-key`, `ntp trusted-key`, `ntp server … key`를 걸고 키가 다를 때와 같을 때의 `show ntp status`를 비교한다.
- 핵심 개념: NTP 인증, 신뢰 키
- 확인 명령: `show ntp status`, `show ntp associations`
- 그림 후보: 표 4-3 NTP 인증 명령 네 개의 역할

### 4.6 시뮬레이터에 없는 ACL 기능
시간 기반 ACL(`time-range`)과 객체 그룹(`object-group`)은 실무에서 자주 쓰지만 엔진에 없다. 역할과 쓰는 상황만 설명하고, 같은 정책을 일반 ACL 여러 줄로 쓰면 어떻게 되는지 비교한다. ACL의 `log` 키워드는 받아들이지만 로그 메시지를 만들지 않는다.
- 핵심 개념: time-range, object-group, ACL 로그
- 확인 명령: 없음(설명만)
- 그림 후보: 표 4-4 기능, 쓰는 상황, 시뮬레이터 상태

## 실습
### 실습 4-1 바깥 ACL 정비 (약 40분) — 랩 `nh-04a-acl-established` 새로 씀
- 상황: 감사 지적 10·11번. HQ-R1 바깥 ACL `OUTSIDE-IN`이 `permit ip any any`로 끝나 사실상 열려 있고, 항목 순서가 뒤섞여 있다.
- 하는 일: HQ-R1에서 백업 확인 → 적중 수로 쓰이지 않는 항목 찾기 → 순번 편집으로 공개 웹 서버(DMZ 주소) 허용 항목 끼워 넣기 → `established`와 ICMP 응답 허용 → 마지막 `permit ip any any` 제거 → remark.
- 확인: 영업 PC → 인터넷 웹(ISP 쪽 서버) TCP 80 성공, 인터넷 서버 → 영업 PC TCP 연결 거부, 인터넷 → 공개 웹 서버 TCP 80 성공, 적중 수 증가.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(`src/engine/acl.js` 75·132줄 established, `src/ios/config.js` 701줄 순번 편집)

### 실습 4-2 라우팅과 시간의 위조 막기 (약 40분) — 랩 `nh-04b-control-plane-auth` 새로 씀
- 상황: 감사 지적 12·13번. 본사 OSPF에 인증이 없고, 장비 시계가 인증 없는 NTP 서버를 따른다.
- 하는 일: HQ-R1·HQ-D1·HQ-D2의 OSPF 인터페이스에 MD5 인증 → 분배 VLAN에 꽂힌 ROGUE-R(키 없음)과 인접이 사라지는지 확인 → NTP 서버와 장비에 같은 인증 키 → 동기화 확인.
- 확인: 정상 라우터 사이 인접 FULL, ROGUE-R와 인접 없음, ROGUE-R가 광고하던 경로가 라우팅 표에서 사라짐, `show ntp status` 동기화.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(`src/engine/l3.js` 278~296줄 OSPF 인증 비교, `src/engine/services.js` 84~90줄 NTP 키 검사, `test/mgmt.test.js` 21줄)

## 채점
- nh-04a-acl-established: `tcp`(안쪽 → 바깥 80 성공, 바깥 → 안쪽 expect false, 바깥 → 공개 서버 80 성공), `ping`(안쪽 → 바깥 성공), `config`(`OUTSIDE-IN`에 established 항목, `permit ip any any` absent, Gi0/1 in 적용), `show`(`show access-lists`에 적중 수).
- nh-04b-control-plane-auth: `ospfNeighbors`(HQ-R1 이웃 수), `show`(`show ip ospf neighbor`에 ROGUE-R 라우터 ID absent, `show ip ospf interface`에 message digest, `show ntp status`의 synchronized), `route`(ROGUE-R 주입 경로 expect false), `config`(MD5 키).

## 영상
- 강의편(약 10분): "permit ip any any 한 줄이 모든 걸 무력화한다" 훅 → 적중 수로 쓰이지 않는 항목 찾기 → SYN·ACK와 established를 시뮬레이션 모드로 재생 → established의 한계와 방화벽 → 꽂기만 하면 경로를 주입하는 라우터 장면 → OSPF·NTP 인증 → 정리, 다음 편(AAA) 예고.
- 실습편(약 10분): nh-07 초기화 → ROGUE-R가 경로를 주입한 라우팅 표 → HQ-R1에만 인증을 걸어 정상 이웃까지 끊기는 장면(한쪽만 설정한 실수) → 나머지 장비에 키 → 정상 이웃 복구와 ROGUE-R 탈락 → NTP 동기화 → 채점 100%. nh-06은 결과만 보인다.

## 실제 장비와의 차이
- ACL `log`·`log-input`은 구문만 받아들이고 `%SEC-6-IPACCESSLOGP` 메시지를 만들지 않는다(`src/engine/acl.js` 56·76줄, 이 메시지를 내는 곳 없음).
- `established`는 세그먼트의 ACK 표시만 본다(`src/engine/acl.js` 132줄). 시뮬레이터의 TCP는 연결 설정과 요청·응답 한 쌍만 만든다(`docs/sim-mode.md` 42줄).
- time-range, object-group이 없다(`src/ios`·`src/engine`에 없음).
- OSPF MD5는 키 값을 비교해 일치 여부만 판정하며 실제 해시를 계산하지 않는다(`src/engine/l3.js` 279~282줄).

## 확인 문제 후보
- 적중 수가 있는 `show access-lists`를 주고 끼워 넣을 순번과 지울 항목을 고르게 한다(목표 1).
- `established` 항목이 막지 못하는 경우를 TCP 플래그로 설명하게 한다(목표 2, 5).
- `show ip ospf interface`와 이웃 목록을 주고 인접이 안 맺히는 원인을 찾게 한다(목표 3).
- NTP 인증 명령 네 개 중 하나가 빠졌을 때의 동기화 상태를 예측하게 한다(목표 4).

## 참고 자료
- [1] Cisco, Security Configuration Guide: Access Control Lists — IP Access List Entry Sequence Numbering (원고 쓸 때 URL 확인)
- [2] RFC 9293 Transmission Control Protocol (TCP) (원고 쓸 때 URL 확인)
- [3] RFC 2328 OSPF Version 2, 부록 D Authentication (원고 쓸 때 URL 확인)
- [4] RFC 5905 Network Time Protocol Version 4 (원고 쓸 때 URL 확인)

## 열린 문제
- 공격 단말이 들어오면: 바깥에서 포트 검색을 하고 ACL 적중 수와 로그로 탐지하는 실습, ACK를 켠 위조 세그먼트로 `established`의 한계를 직접 보이는 실습을 더한다. ACL `log` 메시지가 엔진에 있어야 공격 일지 ↔ 장비 로그 대조가 된다.
- 빈 곳: time-range, object-group, ACL log 메시지, ASA·ZPF(우선 1, `docs/content-pack-estimate.md` 4절).
- PLAN.md 4절 개념 색인은 이 장을 「시간·객체 그룹 ACL, 관리 평면 보호」로 적었으나 앞의 둘은 엔진에 없어 설명만 한다. 색인을 「ACL 편집·established, 제어·관리 평면 인증」으로 바꿀지 소유자가 정한다.
- 새 랩 nh-06, nh-07을 써야 한다. ROGUE-R는 일반 라우터 장비로 만든다.
