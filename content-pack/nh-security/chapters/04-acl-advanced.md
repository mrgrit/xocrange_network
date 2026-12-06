# 4장. ACL 심화

- 팩: NH 네트워크 보안 · 장 4 / 전체 8
- 선수: NB 6장(표준·확장·이름 ACL, 와일드카드, 암묵적 deny), NB 3장(OSPF), NB 5장(NAT), NF 4장 권장(NTP)
- 시나리오: 누리마켓 n2 → 경계 라우터 HQ-R1의 바깥 ACL 정비, 라우팅·시간 동기화의 위조 방지
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nh-04a-acl-established, nh-04b-control-plane-auth). 빈 곳: time-range, object-group, ACL log 메시지, 방화벽(ZPF), `show ip ospf interface`의 인증 표시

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
- 준비: 랩 nh-04a-acl-established, nh-04b-control-plane-auth.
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
### 실습 4-1 바깥 ACL 정비 (약 40분) — 랩 `nh-04a-acl-established` 검증+(nh-04a-acl-established)
- 상황: 감사 지적 10·11번. HQ-R1 바깥 ACL `OUTSIDE-IN`(10 공개 서버 HTTPS, 20 echo-reply, 30 10/8 위장 차단, 40 옛 TFTP 시험 항목, 50 `permit ip any any`)이 사실상 열려 있어, 인터넷(INET 198.51.100.200)에서 HQ-R1 VTY와 공개 서버(WEB-PUB 192.0.2.10, 회사 공인 대역 192.0.2.0/28)의 사내용 FTP에 닿는다. 영업 LAN은 PAT로 나간다.
- 하는 일: HQ-R1에서 백업과 적중 수 확인 → 순번 10과 20 사이에 공개 웹(HTTP) 허용 항목 끼워 넣기 → 순번으로 TFTP 항목과 `permit ip any any` 지우기 → `established`와 ICMP unreachable 허용 → 맨 앞에 remark.
- 확인: SALES-PC → INET 웹 성공(돌아오는 TCP), SALES-PC → INET ping 성공, INET → 공개 웹 성공, INET → 공개 서버 FTP 거부, INET → HQ-R1 텔넷 거부. 영업 PC는 PAT 뒤에 있어 바깥에서 먼저 연결할 주소가 없으므로, 「바깥에서 안쪽으로」 차단 시험은 공개 서버의 사내용 포트와 라우터 VTY로 한다.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-04a-acl-established; `src/engine/acl.js` established). running-config에는 순번이 없고 저장·불러오기 뒤 10 단위로 다시 매겨지며 적중 수도 0이 되므로, 끼워 넣은 위치는 항목 순서로 채점하고 적중 수는 [확인]에서만 본다.

### 실습 4-2 라우팅과 시간의 위조 막기 (약 40분) — 랩 `nh-04b-control-plane-auth` 검증+(nh-04b-control-plane-auth)
- 상황: 감사 지적 12·13번. 본사 OSPF(HQ-R1 Gi0/0, HQ-D1·HQ-D2 Vlan99가 관리 VLAN 99에서 인접)에 인증이 없어, 관리 VLAN에 꽂힌 ROGUE-R가 10.40.100.0/24(데이터센터 서버 대역이라 주장)를 광고한다. 장비 시계는 인증 없는 NTP 서버 SRV(10.20.100.10)를 따른다.
- 하는 일: HQ-R1에서 ROGUE-R 이웃과 주입 경로 확인 → HQ-R1·HQ-D1·HQ-D2에 MD5 인증(키 1, 인터페이스 단위 또는 영역 단위) → 한쪽만 걸었을 때 정상 이웃까지 끊기는 것 확인 → ROGUE-R 탈락 확인 → SRV 설정 창에서 NTP 키 → 세 장비에 `ntp authenticate`·키·신뢰 키·`ntp server … key 1`.
- 확인: 정상 이웃 FULL, ROGUE-R 없음, 주입 경로 사라짐, 정상 경로·PC 간 통신 유지, `show ntp status` 동기화.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-04b-control-plane-auth; `src/engine/l3.js` OSPF 인증 비교, `src/engine/services.js` NTP 키 검사). 인증 설정은 running-config로 채점한다. `show ip ospf interface`의 "Message digest authentication enabled"·"Youngest key id is 1" 줄로도 확인할 수 있다.

## 채점
- nh-04a-acl-established: `tcp`(SALES-PC → INET 80 성공, INET → 공개 서버 80 성공, INET → 공개 서버 21 expect false), `ping`(안쪽 → 바깥 성공), `remote`(INET → HQ-R1 telnet expect false), `config`(443 항목과 echo-reply 사이의 공개 웹 항목, established, unreachable, remark, `permit ip any any`·TFTP absent, Gi0/1 in 적용).
- nh-04b-control-plane-auth: `show`(HQ-R1 이웃 10.0.20.2·10.0.20.3 FULL, ROGUE-R 라우터 ID absent, `show ntp status` synchronized), `ospfNeighbors`(HQ-D2), `route`(주입 경로 expect false, 정상 경로 O), `config`(MD5 키·인증, 장비별 NTP 인증 세 줄), `ping`, `failover`(HQ-D2 키를 바꾸면 unsynchronized, 인증이 실제로 강제되는지).

## 영상
- 강의편(약 10분): "permit ip any any 한 줄이 모든 걸 무력화한다" 훅 → 적중 수로 쓰이지 않는 항목 찾기 → SYN·ACK와 established를 시뮬레이션 모드로 재생 → established의 한계와 방화벽 → 꽂기만 하면 경로를 주입하는 라우터 장면 → OSPF·NTP 인증 → 정리, 다음 편(AAA) 예고.
- 실습편(약 10분): nh-04b 초기화 → ROGUE-R가 경로를 주입한 라우팅 표 → HQ-R1에만 인증을 걸어 정상 이웃까지 끊기는 장면(한쪽만 설정한 실수) → 나머지 장비에 키 → 정상 이웃 복구와 ROGUE-R 탈락 → NTP 동기화 → 채점 100%. nh-04a는 결과만 보인다.

## 실제 장비와의 차이
- ACL `log`·`log-input`은 구문만 받아들이고 `%SEC-6-IPACCESSLOGP` 메시지를 만들지 않는다(`src/engine/acl.js` 56·76줄, 이 메시지를 내는 곳 없음).
- `established`는 세그먼트의 ACK 표시만 본다(`src/engine/acl.js` 132줄). 시뮬레이터의 TCP는 연결 설정과 요청·응답 한 쌍만 만든다(`docs/sim-mode.md` 42줄).
- time-range, object-group이 없다(`src/ios`·`src/engine`에 없음).
- OSPF MD5는 키 값을 비교해 일치 여부만 판정하며 실제 해시를 계산하지 않는다(`src/engine/l3.js` 279~282줄). `show ip ospf interface`에 「Message digest authentication enabled」 줄이 없다(`src/ios/show.js` 311~334줄). 인증 설정은 running-config로 확인한다.
- 이름 ACL의 순번은 running-config에 저장되지 않아 다시 불러오면 10 단위로 다시 매겨지고, 적중 수도 0으로 돌아간다.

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
- 랩 nh-04a, nh-04b는 2026-12-06에 썼다. ROGUE-R는 일반 라우터 장비다.
