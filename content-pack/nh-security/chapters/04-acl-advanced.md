# 4장. ACL 심화

- 팩: NH 네트워크 보안 · 장 4 / 전체 8
- 선수: NB 6장(표준·확장·이름 ACL, 와일드카드, 암묵적 deny), NB 3장(OSPF), NB 5장(NAT), NF 4장 권장(NTP)
- 시나리오: 누리마켓 n2 → 경계 라우터 HQ-R1의 바깥 ACL 정비와 영역 기반 방화벽 전환, 전용 방화벽 ASA(HQ-FW1) 도입, 라우팅·시간 동기화의 위조 방지
- 분량 목표: 교재 약 28쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nh-04a-acl-established, nh-04b-control-plane-auth, nh-04c-zone-firewall, nh-04d-asa-edge). 빈 곳: time-range, IOS object-group, IOS ACL log 메시지, `show ip ospf interface`의 인증 표시

## 장의 질문
"안에서 시작한 연결은 돌려받고, 바깥에서 시작한 연결은 막는다"를 ACL만으로 어디까지 할 수 있고, 라우터끼리 주고받는 정보는 어떻게 믿는가?

## 학습 목표
1. 이름 ACL의 순번으로 항목을 끼워 넣고 지우며, 적중 수로 각 항목이 실제로 쓰이는지 판단할 수 있다.
2. `established`로 안쪽에서 시작한 TCP의 돌아오는 트래픽만 허용하는 바깥 ACL을 만들고, 그 한계를 설명할 수 있다.
3. OSPF MD5 인증을 걸어 키가 없는 라우터와 인접을 맺지 않게 하고 이웃 상태로 확인할 수 있다.
4. NTP 인증을 걸고 동기화 상태로 확인할 수 있다.
5. 영역 기반 방화벽(ZPF)으로 영역·영역 쌍·검사 정책을 구성하고, `inspect`와 `pass`의 차이를 돌아오는 트래픽으로 확인하며, NAT와 함께 쓸 때 정책에 어느 주소를 써야 하는지 설명할 수 있다.
6. ASA에서 nameif와 security-level로 기본 정책을 정하고, object NAT, 실제 주소로 쓴 바깥 access-group, `inspect icmp`, SSH 관리 접속 제한을 구성하며, packet-tracer로 판정 과정을 확인할 수 있다.
7. 시뮬레이터에 없는 ACL·방화벽 기능을 구분할 수 있다.

## 새로 설명하는 개념
- ACL 항목 순번 편집과 remark: 기존 ACL을 지우지 않고 고치는 절차까지
- TCP 플래그와 `established`: ACK·RST가 켜진 세그먼트만 맞는다는 것과, 상태를 기억하지 않는다는 한계까지
- 상태 기반 검사(stateful inspection)와 영역 기반 방화벽(ZPF): 영역, 영역 쌍, self 영역, `inspect`·`pass`·`drop`, 기본 차단, NAT·인터페이스 ACL과의 처리 순서까지
- ASA의 보안 수준 정책: nameif, security-level, 높은 곳 → 낮은 곳 기본 허용과 연결 표, access-group이 보안 수준 규칙을 대신한다는 것, object NAT(PAT·고정), 8.3 이후 ACL의 실제 주소, 기본 검사 정책(`inspect icmp`), packet-tracer까지
- 제어 평면 보호: 라우팅 프로토콜 인증(OSPF 평문·MD5), 키 번호까지
- 관리 평면 보호: NTP 인증(인증 키, 신뢰 키)까지
- 시간 기반 ACL(time-range)과 IOS 객체 그룹(object-group): 역할만(설명만)

## 준비와 완료 기준
- 준비: 랩 nh-04a-acl-established, nh-04b-control-plane-auth, nh-04c-zone-firewall, nh-04d-asa-edge.
- 완료 기준: 안쪽 PC의 바깥 웹 접속은 되고 바깥에서 안쪽으로의 TCP 연결은 거부되며(ACL판, ZPF판, ASA판 모두), 본사 라우터끼리 OSPF 인접은 인증과 함께 FULL이고 키 없는 라우터와는 인접이 없으며 채점이 100%.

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

### 4.3 영역 기반 방화벽
`established`의 한계에서 출발해 상태 기반 방화벽이 연결 표(세션)를 두고 돌아오는 트래픽을 판정한다는 차이를 설명한다. IOS 영역 기반 방화벽(ZPF)은 인터페이스를 영역에 넣고(`zone security`, `zone-member security`), 영역 쌍(`zone-pair security … source … destination …`)마다 검사 정책(`class-map type inspect`, `policy-map type inspect`)을 건다. 규칙 다섯 가지를 표로 정리한다: 같은 영역끼리는 통과, 영역 구성원과 비구성원 사이는 차단, 영역 쌍이나 정책이 없으면 차단, `inspect`는 세션을 만들어 반대 방향의 응답을 받고 `pass`는 한 방향만 통과, 라우터 자신(self 영역)은 self 영역 쌍을 만들기 전까지 모두 받는다. 마지막으로 처리 순서(들어오는 ACL → NAT outside→inside → 방화벽 → NAT inside→outside → 나가는 ACL)를 보이고, 고정 NAT 뒤 서버를 허용하는 클래스의 ACL에는 공인 주소가 아니라 실제(inside local) 주소를 써야 한다는 결론을 끌어낸다. 인터페이스 ACL은 방화벽 세션과 상관없이 먼저 적용되므로 응답 트래픽을 막는 바깥 ACL이 남아 있으면 검사 세션이 있어도 막힌다. ASA는 시뮬레이터에 없으므로 비교 표에서만 다룬다.
이어서 세션의 수명을 다룬다. 세션은 마지막 패킷 뒤 유휴 시간(기본 ICMP 10초, UDP 30초, DNS 5초, TCP 3600초, 응답을 아직 못 받은 반열림 TCP는 30초)이 지나면 표에서 사라지고, 그 뒤에 오는 응답은 새 흐름으로 판정되어 버려진다. `parameter-map type inspect 이름`으로 유휴 시간, `sessions maximum`, `max-incomplete`, `audit-trail on`(세션 시작·끝 로그)을 바꾸고 클래스에서 `inspect 이름`으로 건다. 이름 없는 `inspect`는 `parameter-map type inspect global` 값을 쓴다. 응용 계층 검사는 HTTP 하나만 짧게 보인다: `parameter-map type regex`, `class-map type inspect http`(`match request uri regex`, `match request method`), `policy-map type inspect http`(`reset`, `log`)를 만들고 L4 클래스에서 `service-policy http`로 건다. IPv6 트래픽도 같은 영역 쌍 정책을 거치며, 클래스에서 이름 IPv6 ACL을 `match access-group name`으로 쓸 수 있다.
- 핵심 개념: 상태 기반 검사, 세션, 영역, 영역 쌍, self 영역, inspect·pass·drop, 처리 순서, 세션 유휴 시간, parameter-map, HTTP 검사
- 확인 명령: `show zone security`, `show zone-pair security`, `show class-map type inspect`, `show policy-map type inspect zone-pair sessions`, `show parameter-map type inspect`
- 그림 후보: 표 4-2 표준 ACL·확장 ACL·established·영역 기반 방화벽 비교, 도식 4-2 INSIDE·DMZ·OUTSIDE·self 영역과 영역 쌍 화살표, 표 4-3 영역 조합별 기본 동작

### 4.4 전용 방화벽 ASA
ZPF가 영역 쌍마다 정책을 적는 방식이라면 ASA는 인터페이스마다 이름(`nameif`)과 보안 수준(`security-level`, 0~100)을 두고 수준의 높낮이로 기본 동작을 정한다. 이름이 `inside`이면 100, 그 밖의 이름은 0이 기본값이고, 이름이 없는 인터페이스는 트래픽을 다루지 않는다. 기본 규칙 세 가지를 표로 정리한다: 높은 곳에서 낮은 곳으로 가는 연결은 허용되고 응답은 연결 표(`show conn`)로 돌아온다, 낮은 곳에서 높은 곳으로 가는 연결은 ACL이 없으면 막힌다, 같은 수준끼리는 `same-security-traffic permit inter-interface`가 없으면 막힌다. 인터페이스에 `access-group … in interface …`를 걸면 그 방향은 보안 수준 대신 ACL과 암묵적 deny로 판정한다. NAT는 객체 안에 적는 object NAT(`nat (dmz,outside) static 192.0.2.10`, `nat (inside,outside) dynamic interface`)로 다루고, 수동 NAT(twice NAT)는 순서 규칙(1절 수동 → 2절 자동 → 3절 after-auto)만 보인다. 8.3 이후 ASA는 들어오는 패킷의 목적지를 먼저 되돌리고(un-NAT) 나서 ACL을 보므로 바깥 ACL에는 공인 주소가 아니라 실제 주소를 쓴다는 점을 4.3절의 ZPF 결론과 나란히 놓는다. 기본 검사 정책(`policy-map global_policy`의 `class inspection_default`)에 ICMP가 빠져 있어 안쪽 PC의 ping 응답이 막히는 것을 보이고 `inspect icmp`로 해결한다. 관리 접속은 `ssh <주소> <마스크> <nameif>`로 받을 곳을 정하고 `aaa authentication ssh console LOCAL`과 RSA 키가 있어야 열린다. 마지막으로 `packet-tracer`로 가상 패킷이 UN-NAT, ACCESS-LIST, NAT 단계를 거쳐 allow 또는 drop으로 끝나는 과정을 읽는다.
- 핵심 개념: nameif, security-level, 연결 표, access-group, object NAT, 실제 주소 ACL, inspection_default, packet-tracer
- 확인 명령: `show nameif`, `show interface ip brief`, `show route`, `show nat`, `show xlate`, `show conn`, `show access-list`, `packet-tracer input outside tcp …`
- 그림 후보: 도식 4-3 HQ-FW1의 인터페이스와 보안 수준(outside 0, dmz 50, inside 100, management 100), 표 4-4 보안 수준 조합별 기본 동작과 access-group을 걸었을 때, 화면 4-2 allow와 drop으로 끝나는 packet-tracer 출력

### 4.5 라우팅 정보를 믿는 근거
본사 분배 스위치 VLAN에 누군가 라우터를 꽂고 OSPF를 켜면 경로를 주입할 수 있다는 위험을 키 없는 라우터(ROGUE-R) 장비로 재현한다. 인터페이스 단위 `ip ospf authentication message-digest`와 `ip ospf message-digest-key`를 걸고, 인증이 다르면 인접이 맺히지 않는 것을 `show ip ospf neighbor`와 `show ip ospf interface`로 확인한다. 영역 단위 설정과 비교한다.
- 핵심 개념: 경로 주입, OSPF 인증, 키 번호
- 확인 명령: `show ip ospf neighbor`, `show ip ospf interface Gi0/1`, `show ip route ospf`
- 그림 후보: 도식 4-4 ROGUE-R의 위치와 주입하려던 경로, 화면 4-3 인증 전후 이웃 목록

### 4.6 시간을 믿는 근거
NF 4장의 NTP를 한 줄로 상기하고, 로그 시각이 증거가 되려면 시간 출처를 믿을 수 있어야 한다는 점을 설명한다. `ntp authenticate`, `ntp authentication-key`, `ntp trusted-key`, `ntp server … key`를 걸고 키가 다를 때와 같을 때의 `show ntp status`를 비교한다.
- 핵심 개념: NTP 인증, 신뢰 키
- 확인 명령: `show ntp status`, `show ntp associations`
- 그림 후보: 표 4-5 NTP 인증 명령 네 개의 역할

### 4.7 시뮬레이터에 없는 ACL·방화벽 기능
시간 기반 ACL(`time-range`)과 IOS 객체 그룹(`object-group`)은 실무에서 자주 쓰지만 엔진에 없다(ASA의 `object`·`object-group`은 4.4절에서 쓴다). ZPF의 HTTP 밖 응용 계층 검사와 ASA의 ICMP 밖 응용 계층 검사(FTP 데이터 채널, DNS 등)도 없다(ZPF의 parameter-map·HTTP 검사는 4.3절에서 다룬다). 역할과 쓰는 상황만 설명하고, 같은 정책을 일반 ACL 여러 줄로 쓰면 어떻게 되는지 비교한다. ACL의 `log` 키워드는 받아들이지만 로그 메시지를 만들지 않는다.
- 핵심 개념: time-range, object-group, ACL 로그
- 확인 명령: 없음(설명만)
- 그림 후보: 표 4-6 기능, 쓰는 상황, 시뮬레이터 상태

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

### 실습 4-3 영역 기반 방화벽 (약 50분) — 랩 `nh-04c-zone-firewall` 검증+(nh-04c-zone-firewall)
- 상황: 감사 권고. 4-1의 ACL은 상태를 기억하지 못하므로 경계 라우터 HQ-R1을 영역 기반 방화벽으로 바꾼다. 영역은 INSIDE(영업 LAN 10.20.10.0/24, Gi0/0), DMZ(본사 서버 대역 10.20.100.0/24를 DMZ로 씀, Gi0/2), OUTSIDE(ISP1 쪽 203.0.113.0/30, Gi0/1)다. 공개 웹 서버 WEB-DMZ(10.20.100.10)는 회사 공인 주소 192.0.2.10으로 고정 NAT 되어 있고 FTP는 직원 전용이다. 영업 LAN은 PAT로 나가지만 SALES-2(10.20.10.12)는 옛 원격 지원용 고정 NAT(192.0.2.12)가 남아 있어 인터넷(INET 203.0.113.200)에서 바로 닿는다. NAT는 지우지 않고 방화벽으로 막는다.
- 하는 일: 영역 세 개와 인터페이스 배정 → INSIDE→OUTSIDE 웹(HTTP·HTTPS)·DNS·ICMP 검사, 나머지 `drop log` → INSIDE→DMZ 웹·FTP 검사 → OUTSIDE→DMZ 공개 웹만 검사(서버는 ACL로 지정, 실제 주소 10.20.100.10) → OUTSIDE→INSIDE와 DMZ에서 시작하는 연결은 허용하지 않음 → OUTSIDE→self 영역 쌍으로 라우터에는 ICMP만.
- 확인: SALES-1 → INET 웹·DNS(nslookup)·ping 통과, SALES-1 → ISP1 텔넷 차단, SALES-1 → DMZ FTP·웹 통과, INET → 192.0.2.10 웹 통과·FTP·ping 차단, INET → 192.0.2.12 차단, WEB-DMZ → INET 웹 차단, INET → HQ-R1 ping 통과·텔넷 차단, SALES-1 → HQ-R1 텔넷 유지, `show policy-map type inspect zone-pair sessions`에 SALES-1의 실제 주소로 된 웹 세션.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-04c-zone-firewall; `src/engine/zpf.js`, 검사 위치 `src/engine/forward.js` sendPacket). 오답 시험(`test/labs-zpf.test.js`): `inspect` 대신 `pass`를 쓰면 응답이 돌아오지 않아 웹·DNS·ping이 실패하고, DMZ 클래스 ACL에 공인 주소 192.0.2.10을 쓰면 공개 웹이 막히고, Gi0/2를 영역에 넣지 않으면 DMZ로 가는 모든 통신이 막히고, self 영역 쌍을 빼면 바깥에서 라우터 텔넷이 열린다.

### 실습 4-4 ASA 경계 방화벽 (약 60분) — 랩 `nh-04d-asa-edge` 검증+(nh-04d-asa-edge)
- 상황: 본사가 경계 장비를 전용 방화벽 Cisco ASA 5506-X(HQ-FW1)로 바꾼다. 회선과 케이블은 연결되어 있고 HQ-FW1은 이름만 정한 공장 초기 상태다. Gi1/1 outside(0, 203.0.113.2/30, ISP1 쪽), Gi1/2 inside(100, 영업 LAN 10.20.10.0/24), Gi1/3 dmz(50, 10.20.100.0/24, 공개 웹 서버 WEB-DMZ 10.20.100.10), Management1/1 management(100, 10.20.99.0/24, 관리자 PC ADMIN)를 쓴다. ISP1은 회사 공인 대역 192.0.2.0/28을 HQ-FW1로 보낸다. 인터넷 시험 호스트는 INET(203.0.113.200)이다.
- 하는 일: 인터페이스 네 개에 nameif·security-level·주소 → 기본 경로 → 영업 LAN을 outside 주소로 PAT(object NAT) → WEB-DMZ를 192.0.2.10으로 고정 NAT → outside에 들어오는 방향 ACL로 WEB-DMZ의 HTTP만 허용(실제 주소 10.20.100.10) → `global_policy`에 `inspect icmp` → 로컬 사용자 admin, `aaa authentication ssh console LOCAL`, RSA 키, ADMIN 한 대에서 management로만 SSH → 저장.
- 확인: SALES-1 → INET 웹·DNS(nslookup)·ping 통과, `show xlate`의 PAT 항목과 고정 NAT 항목, SALES-1 → WEB-DMZ 웹·FTP 통과, INET → 192.0.2.10 웹 통과·FTP·ping 차단, WEB-DMZ → SALES-1 차단, `show access-list`의 실제 주소 항목 적중 수, `show conn`의 INET → WEB-DMZ 연결, packet-tracer(80은 allow, 21은 acl-drop), ADMIN → HQ-FW1 SSH 로그인, SALES-1·INET에서 SSH 차단, 재시작 뒤에도 동작.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-04d-asa-edge; `src/asa/` 장비 모델·CLI·데이터 경로, 검사 위치 `src/engine/forward.js` sendPacket). HQ-FW1이 처음에 아무것도 통과시키지 않아 차단 검사가 저절로 맞으므로, 차단 검사는 짝이 되는 허용 검사와 묶어(fault 없는 `failover` 검사) 둘 다 맞아야 점수를 준다. 오답 시험(`test/labs-asa.test.js`): 바깥 ACL에 공인 주소 192.0.2.10을 쓰면 공개 웹과 그에 묶인 검사, packet-tracer allow, 재시작 검사가 실패하고, `inspect icmp`를 빼면 SALES-1의 ping이 실패하며, inside 대역에도 SSH를 열면 SSH 제한 검사가 실패한다.

## 채점
- nh-04a-acl-established: `tcp`(SALES-PC → INET 80 성공, INET → 공개 서버 80 성공, INET → 공개 서버 21 expect false), `ping`(안쪽 → 바깥 성공), `remote`(INET → HQ-R1 telnet expect false), `config`(443 항목과 echo-reply 사이의 공개 웹 항목, established, unreachable, remark, `permit ip any any`·TFTP absent, Gi0/1 in 적용).
- nh-04b-control-plane-auth: `show`(HQ-R1 이웃 10.0.20.2·10.0.20.3 FULL, ROGUE-R 라우터 ID absent, `show ntp status` synchronized), `ospfNeighbors`(HQ-D2), `route`(주입 경로 expect false, 정상 경로 O), `config`(MD5 키·인증, 장비별 NTP 인증 세 줄), `ping`, `failover`(HQ-D2 키를 바꾸면 unsynchronized, 인증이 실제로 강제되는지).
- nh-04c-zone-firewall: `config`(인터페이스 세 개의 `zone-member security`, INSIDE→OUTSIDE·OUTSIDE→DMZ·OUTSIDE→self 영역 쌍과 `service-policy type inspect`, `match protocol https`, `drop log`, 고정 NAT 두 줄 유지), `tcp`(안쪽 웹·DMZ FTP·웹, 바깥 → 공개 웹 성공, 바깥 → 공개 서버 FTP·SALES-1 → ISP1 텔넷·WEB-DMZ → 바깥 웹 expect false), `cli`(SALES-1 nslookup), `ping`(안쪽 → 바깥, 바깥 → HQ-R1 성공, 바깥 → 공개 서버·192.0.2.12 expect false), `remote`(INET → HQ-R1 텔넷 expect false, SALES-1 → HQ-R1 텔넷 성공), `show`(검사 세션 표에 10.20.10.11 → 203.0.113.200:80).
- nh-04d-asa-edge: `config`(인터페이스 네 개의 nameif·security-level·주소, outside in 방향 access-group, `inspect icmp`, `aaa authentication ssh console LOCAL`), `show`(`show route` 기본 경로, `show xlate` PAT·고정 NAT, `show access-list` 실제 주소 항목 적중, `show conn`, packet-tracer allow·acl-drop), `tcp`(안쪽 → 바깥 웹, 바깥 → 공개 웹), `cli`(SALES-1 nslookup, ADMIN SSH 로그인), `ping`(안쪽 → 바깥), `failover`(허용·차단 묶음: 안쪽 → DMZ 웹·FTP, 바깥 → 공개 서버 FTP·ping 차단, WEB-DMZ → SALES-1 차단, SALES-1·INET SSH 차단; `reload noconfirm` 뒤 공개 웹·안쪽 웹·관리 SSH), `saved`.

## 영상
- 강의편(약 10분): "permit ip any any 한 줄이 모든 걸 무력화한다" 훅 → 적중 수로 쓰이지 않는 항목 찾기 → SYN·ACK와 established를 시뮬레이션 모드로 재생 → established의 한계와 영역 기반 방화벽(inspect 세션 표, pass와의 차이) → 같은 정책을 ASA로(보안 수준, 실제 주소 ACL, packet-tracer) → 꽂기만 하면 경로를 주입하는 라우터 장면 → OSPF·NTP 인증 → 정리, 다음 편(AAA) 예고.
- 실습편(약 10분): nh-04b 초기화 → ROGUE-R가 경로를 주입한 라우팅 표 → HQ-R1에만 인증을 걸어 정상 이웃까지 끊기는 장면(한쪽만 설정한 실수) → 나머지 장비에 키 → 정상 이웃 복구와 ROGUE-R 탈락 → NTP 동기화 → 채점 100%. nh-04a는 결과만 보인다. nh-04c는 DMZ 클래스 ACL에 공인 주소를 써서 공개 웹이 막히는 장면과 세션 표로 원인을 찾는 장면을 넣을 수 있다(편 길이에 따라 별도 실습편으로 나눌지 정한다). nh-04d는 바깥 ACL에 공인 주소를 써서 packet-tracer가 acl-drop을 내는 장면과, `inspect icmp`를 넣기 전후의 ping을 비교하는 장면이 좋다.

## 실제 장비와의 차이
- ACL `log`·`log-input`은 구문만 받아들이고 `%SEC-6-IPACCESSLOGP` 메시지를 만들지 않는다(`src/engine/acl.js` 56·76줄, 이 메시지를 내는 곳 없음).
- `established`는 세그먼트의 ACK 표시만 본다(`src/engine/acl.js` 132줄). 시뮬레이터의 TCP는 연결 설정과 요청·응답 한 쌍만 만든다(`docs/sim-mode.md` 42줄).
- IOS의 time-range, object-group이 없다(`src/ios`·`src/engine`에 없음). ASA의 object·object-group은 있다(`src/asa/model.js`).
- OSPF MD5는 키 값을 비교해 일치 여부만 판정하며 실제 해시를 계산하지 않는다(`src/engine/l3.js` 279~282줄). `show ip ospf interface`에 「Message digest authentication enabled」 줄이 없다(`src/ios/show.js` 311~334줄). 인증 설정은 running-config로 확인한다.
- 이름 ACL의 순번은 running-config에 저장되지 않아 다시 불러오면 10 단위로 다시 매겨지고, 적중 수도 0으로 돌아간다.
- 영역 기반 방화벽(`src/engine/zpf.js`): 세션은 네트워크 시계(실제 시간에 `net.advanceTime(초)`로 민 값을 더한 것)로 유휴 시간을 재어 사라진다. 시뮬레이터의 TCP는 FIN·RST로 연결을 닫지 않으므로 TCP 세션은 연결이 끝난 뒤에도 `tcp idle-time`까지 남는다. `match protocol`은 잘 알려진 포트(http 80, dns 53 등)로만 판정한다. 응용 계층 검사는 HTTP 요청 줄(메서드, URI)만 보고 PC의 `curl`(`-X 메서드` 포함)이 보내는 요청에만 걸린다. FTP 데이터 채널 등 다른 응용 검사와 HTTP 머리글·응답 검사는 없다. `%APPFW-4-…` 로그 문구는 실제 장비와 다를 수 있다. `parameter-map type inspect`에서 `one-minute`·`tcp finwait-time`은 저장·표시만 하고, `sessions maximum`을 넘는 연결은 로그 없이 버린다. 이름 붙인 parameter-map은 기본값에서 출발하며 global 값을 물려받지 않는다. 감사 기록은 실제 장비처럼 시작이 `%FW-6-SESS_AUDIT_TRAIL_START`, 끝이 `%FW-6-SESS_AUDIT_TRAIL`이다. 클래스 계수기의 바이트 수는 패킷당 64바이트로 어림한다. IPv6 트래픽도 방화벽을 거친다(`src/engine/forward6.js`, `match protocol`과 이름 IPv6 ACL). `show policy-map type inspect zone-pair` 출력은 실제 장비보다 줄 수가 적고, ICMP 세션의 포트는 0으로 보인다.
- ASA(`src/asa/`): 9.x의 라우팅 모드 단일 컨텍스트만 있다. 정적 경로만 있고 OSPF·EIGRP·BGP가 없으며, failover 쌍(`show failover`는 「Failover Off」), VPN, 투명 모드, 다중 컨텍스트, IPv6가 없다. 연결 표와 xlate는 시간으로 만료되지 않고 `clear conn`·`clear xlate`·재시작으로 사라진다. 기본 검사 목록의 `inspect` 줄은 저장만 하며 실제로 판정에 쓰는 것은 `inspect icmp`(와 `icmp error`)뿐이다. syslog는 연결 생성·해제(302013~302021), xlate 생성(305009·305011), 거부(106001·106006·106014·106015·106023), 로그인(605004·605005) 등 일부 메시지만 만든다. packet-tracer는 실제 장비보다 단계가 적다. 암호는 시뮬레이터 자체 해시로 저장하고 `pbkdf2` 표시만 붙인다.

## 확인 문제 후보
- 적중 수가 있는 `show access-lists`를 주고 끼워 넣을 순번과 지울 항목을 고르게 한다(목표 1).
- `established` 항목이 막지 못하는 경우를 TCP 플래그로 설명하게 한다(목표 2, 5).
- `show ip ospf interface`와 이웃 목록을 주고 인접이 안 맺히는 원인을 찾게 한다(목표 3).
- NTP 인증 명령 네 개 중 하나가 빠졌을 때의 동기화 상태를 예측하게 한다(목표 4).
- 영역 배정과 영역 쌍 목록을 주고 주어진 통신(같은 영역, 구성원↔비구성원, 응답 트래픽, 라우터 자신)이 통과하는지 예측하게 한다. 고정 NAT 뒤 서버를 허용하는 클래스 ACL의 주소를 고르게 한다(목표 5).
- ASA 인터페이스의 보안 수준과 access-group 목록을 주고 주어진 연결이 통과하는지 예측하게 한다. packet-tracer 출력을 주고 drop의 원인 단계를 고르게 한다(목표 6).

## 참고 자료
- [1] Cisco, Security Configuration Guide: Access Control Lists — IP Access List Entry Sequence Numbering (원고 쓸 때 URL 확인)
- [2] RFC 9293 Transmission Control Protocol (TCP) (원고 쓸 때 URL 확인)
- [3] RFC 2328 OSPF Version 2, 부록 D Authentication (원고 쓸 때 URL 확인)
- [4] RFC 5905 Network Time Protocol Version 4 (원고 쓸 때 URL 확인)
- [5] Cisco, Security Configuration Guide: Zone-Based Policy Firewall (원고 쓸 때 URL 확인)
- [6] Cisco, CLI Book 2: Cisco ASA Series Firewall CLI Configuration Guide, 9.x — Access Rules, Network Address Translation (원고 쓸 때 URL 확인)
- [7] Cisco, CLI Book 1: Cisco ASA Series General Operations CLI Configuration Guide, 9.x — Interfaces, Management Access, packet-tracer (원고 쓸 때 URL 확인)

## 열린 문제
- 공격 단말이 들어오면: 바깥에서 포트 검색을 하고 ACL 적중 수와 로그로 탐지하는 실습, ACK를 켠 위조 세그먼트로 `established`의 한계를 직접 보이는 실습을 더한다. ACL `log` 메시지가 엔진에 있어야 공격 일지 ↔ 장비 로그 대조가 된다.
- 빈 곳: time-range, IOS object-group, IOS ACL log 메시지. ZPF는 2026-12-06에 엔진에 들어와 실습 4-3이 되었다. 같은 날 parameter-map·세션 유휴 만료·HTTP 검사·IPv6가 더해졌으나(`test/engine-zpf2.test.js`) 실습 4-3에는 넣지 않았다(감사 기록이나 IPv6 정책을 추가 과제로 둘지는 소유자가 정한다). ASA도 같은 날 들어와 실습 4-4가 되었다(정적 경로만, failover 쌍·VPN 없음). 4.3·4.4절을 별도 장(방화벽)으로 키울지, 8장 종합 평가의 경계 영역을 ZPF나 ASA로 바꿀지는 소유자가 정한다.
- PLAN.md 4절 개념 색인은 이 장을 「시간·객체 그룹 ACL, 관리 평면 보호」로 적었으나 앞의 둘은 엔진에 없어 설명만 한다. 색인을 「ACL 편집·established, 제어·관리 평면 인증」으로 바꿀지 소유자가 정한다.
- 랩 nh-04a, nh-04b, nh-04c, nh-04d는 2026-12-06에 썼다. ROGUE-R는 일반 라우터 장비다.
