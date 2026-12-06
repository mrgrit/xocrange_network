# 6장. ACL로 트래픽 거르기

- 팩: NB 라우팅과 IP 서비스 · 장 6 / 전체 10
- 선수: NB 3장(와일드카드 마스크), NB 5장(표준 ACL을 주소 목록으로 쓰기), NA 1장(VTY 암호, SSH)
- 시나리오: 누리마켓 인터넷 연결 → 손님 무선 VLAN 40이 사내 대역에 들어오지 못하고, 장비 원격 접속은 관리 VLAN 99에서만 된다
- 분량 목표: 교재 약 32쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nb-06b-acl). 순서 번호 편집과 적중 수는 엔진 있음(`src/ios/config.js` 701~763행, test/scenario.test.js 152행). ACL 버림은 시뮬레이션 모드에 줄 번호까지 기록됨. 검증+(nb-06a-acl-wildcard-seq, test/labs-nb.test.js 다른 정답 1종·오답 4종), 검증+(nb-06c-guest-acl, test/labs-nb.test.js 다른 정답 1종·오답 4종)

## 장의 질문
라우터가 지나가는 패킷을 주소·프로토콜·포트로 골라 통과시키거나 버리려면 목록을 어떻게 쓰고 어디에 걸어야 하는가?

## 학습 목표
1. ACL이 항목을 위에서부터 비교해 첫 일치에서 멈추고, 끝에 보이지 않는 deny가 있다는 것을 적중 수로 확인한다.
2. 와일드카드 마스크로 호스트 하나, 대역 하나, 대역의 일부(예: `/26` 범위)를 고르는 항목을 쓴다.
3. 표준 ACL은 목적지 가까이, 확장 ACL은 출발지 가까이 거는 이유를 설명하고 방향(in·out)을 정해 적용한다.
4. 이름 ACL의 순서 번호로 항목을 끼워 넣고 지우며 `show access-lists`로 결과를 확인한다.
5. `access-class`로 VTY 접속을 관리용 주소에서만 받게 하고 통과·차단 시험으로 확인한다.

## 새로 설명하는 개념
- ACL: permit·deny 항목의 순서 있는 목록. 첫 일치 규칙과 암묵적 deny.
- 표준 ACL: 출발지 주소만 보는 목록(번호 1~99, 1300~1999, 또는 이름).
- 확장 ACL: 프로토콜·출발지·목적지·포트를 보는 목록(번호 100~199, 2000~2699, 또는 이름). `eq`, `host`, `any`.
- 이름 ACL과 순서 번호: 항목 끼워 넣기·지우기, `remark`.
- 와일드카드 마스크의 ACL 쓰임: `host`, `any`, 범위 고르기(3장에서 정의한 것을 넓힌다).
- 적용 방향과 위치: `ip access-group … in|out`, 표준은 목적지 가까이·확장은 출발지 가까이. 라우터가 만든 패킷은 출력 ACL을 거치지 않는다는 것까지.
- VTY 접근 제한: `access-class`(색인은 NF 6장, 열린 문제 참조).

## 준비와 완료 기준
- 준비: 5장 실습 5-2의 결과(누리마켓 NAT). 랩 `nb-06b-acl`.
- 완료 기준: `nb-06b`에서 PC-GUEST → PC-HR 차단, PC-STAFF·PC-GUEST의 `nslookup portal.nurimarket.example` 응답, PC-ADMIN만 텔넷 접속, 채점 100%. 누리마켓 손님 PC가 `INET`에는 닿고 `10.20.10.0/24`에는 닿지 않는다.

## 절 구성
### 6.1 ACL은 위에서부터 비교한다
`nb-06b`에서 게스트 PC가 경영지원팀 PC에 닿는 현재 상태를 보고, "게스트만 막는다"를 어떻게 장비에 알릴지에서 출발한다. 항목 두 줄(`deny 10.20.40.0 0.0.0.255`, `permit any`)을 넣고 시험한 뒤, 두 번째 줄을 지우면 모두가 막히는 것을 보여 암묵적 deny를 정의한다. `show access-lists`의 줄 번호와 `(n match(es))` 칸으로 어느 줄이 일치했는지 읽는다.
- 핵심 개념: ACL, 첫 일치, 암묵적 deny, 적중 수
- 확인 명령: `show access-lists`, 시뮬레이션 모드 "입력 ACL … 줄에 걸려 버림"
- 그림 후보: 도식 6-1 ACL 비교 흐름, 화면 6-1 적중 수가 붙은 `show access-lists`

### 6.2 와일드카드 마스크로 고르기
3장의 와일드카드 마스크를 다시 쓰고, `host 10.6.1.70` = `10.6.1.70 0.0.0.0`, `any` = `0.0.0.0 255.255.255.255`를 대조한다. `10.6.1.0 0.0.0.63`이 `.0`~`.63`을 고른다는 것을 비트로 계산하고, 실습 6-1에서 네 PC(`.10`, `.70`, `.130`, `.200`)의 통과 여부를 예측한 뒤 시험한다.
- 핵심 개념: `host`, `any`, 범위 와일드카드
- 확인 명령: PC `ping`, `show access-lists`
- 그림 후보: 표 6-1 와일드카드 계산 예 네 가지

### 6.3 표준 ACL과 거는 위치
표준 ACL을 게스트 LAN 가까이(CORE의 Gi0/1 in)에 걸면 게스트가 서버까지 못 가게 되는 부작용을 먼저 보이고, 목적지 가까이(SRVGW Gi0/1 out)에 거는 이유를 출발지만 본다는 성질로 설명한다. in·out 방향을 패킷이 인터페이스로 들어오는지 나가는지로 정의하고, 시뮬레이션 모드에서 "출력 ACL"로 버려지는 위치를 확인한다.
- 핵심 개념: 표준 ACL, 목적지 가까이, in·out
- 확인 명령: `show ip interface <인터페이스>`(Inbound/Outgoing access list 줄)
- 그림 후보: 도식 6-2 같은 ACL을 두 위치에 걸었을 때의 영향 범위

### 6.4 확장 ACL과 이름 ACL
서버 대역은 웹(80, 443)과 DNS(UDP 53)만 열어야 한다는 정책을 항목으로 옮긴다. 프로토콜·포트·`eq`·목적지 `host`를 차례로 설명하고, 확장 ACL은 출발지 가까이(CORE Gi0/0·Gi0/1 in)에 걸어 불필요한 트래픽이 망을 지나지 않게 한다. PC에서 `ping`은 막히고 `nslookup`은 답이 오는 것으로 포트 단위 차이를 확인한다.
- 핵심 개념: 확장 ACL, `eq`, 프로토콜 키워드, 이름 ACL, 출발지 가까이
- 확인 명령: PC `nslookup`, `telnet <서버> 80`, `show access-lists SRV-POLICY`
- 그림 후보: 표 6-2 정책 문장 → ACL 항목 대응

### 6.5 순서 번호로 고치기
이름 ACL은 항목마다 10 단위 번호가 붙는다는 것을 `show access-lists`로 보인다. 실습 6-1에서 이미 걸린 ACL 맨 앞에 `5 deny …`를 끼워 넣고 `no 20`으로 한 줄을 지운 뒤 순서를 확인한다. 번호 ACL을 `no access-list 15`로 지우면 통째로 사라진다는 위험과, 바꾸기 전에 `show running-config`로 백업한다는 절차를 함께 쓴다.
- 핵심 개념: 순서 번호, 끼워 넣기, 한 줄 지우기, `remark`
- 확인 명령: `show access-lists`, `show running-config | section access-list`
- 그림 후보: 화면 6-2 끼워 넣기 전후 비교

### 6.6 VTY 접속 제한
NA 1장에서 VTY에 암호와 SSH를 걸었지만 누구나 접속을 시도할 수 있다는 점에서 출발한다. 이름 표준 ACL로 관리자 주소만 고르고 `line vty 0 4`에 `access-class … in`으로 거는 것을 설명하며, 인터페이스 ACL과 달리 장비로 들어오는 원격 접속만 거른다는 차이를 정리한다. PC-ADMIN에서는 로그인 화면이 열리고 다른 PC에서는 거부되는 것을 확인한다.
- 핵심 개념: `access-class`, VTY, 관리 평면(NH 4장에서 넓힘)
- 확인 명령: PC `telnet`, `ssh -l`
- 그림 후보: 화면 6-3 허용·거부된 텔넷 출력

### 6.7 누리마켓: 손님 VLAN 격리
손님 무선 VLAN 40은 인터넷만 쓰고 사내 대역에는 들어오지 못하게 한다는 요구를 확장 ACL로 쓴다. DHCP(UDP 67)와 DNS를 먼저 허용하고 `10.0.0.0/8`을 막은 뒤 나머지를 허용하는 순서를 정하고, `HQ-D1`·`HQ-D2` 양쪽 SVI 40에 걸어 7장에서 Active가 바뀌어도 정책이 유지되게 한다. 장비 VTY는 관리 VLAN 99에서만 받는다.
- 핵심 개념: SVI에 거는 ACL, 정책의 위치와 이중화
- 확인 명령: 손님 PC `ping`·`tracert`, `show access-lists GUEST-IN`
- 그림 후보: 도식 6-3 누리마켓 손님 VLAN 트래픽 허용·차단 지도

## 실습
### 실습 6-1 와일드카드와 순서 번호 (약 30분) — 랩 `nb-06a-acl-wildcard-seq`
- 상황: 사무실 LAN의 PC 일부만 프린터와 웹 서버를 쓰게 하는 정책을 손본다. 앞 담당자가 만든 ACL이 이미 걸려 있다.
- 토폴로지: R1 하나에 영업 LAN(`10.20.10.0/24`, 스위치 `SW-OFF`, PC-A `.10`·PC-B `.70`·PC-C `.130`·PC-D `.200`), 프린터 LAN(`10.20.200.0/24`, 프린터 `.10`, Gi0/1), 서버 LAN(`10.20.100.0/24`, 웹 서버 `.80`, Gi0/2).
- 시작 상태: R1의 서버 쪽 인터페이스(Gi0/2 out)에 이름 확장 ACL `SRV-IN`(10 웹 허용, 20 서버 나머지 거부, 30 전부 허용, 40 `.200` 거부)이 걸려 있다. 40번은 30번 뒤라 맞을 수 없다. 프린터 쪽에는 ACL이 없다.
- 하는 일: (R1) `.70` PC의 웹 접속을 막는 항목을 순서 번호 5로 끼워 넣기 → 쓸모없어진 항목 하나를 번호로 지우기 → 이름 표준 ACL `PRN-ALLOW`로 `.0`~`.63`과 `.200`만 허용해 프린터 쪽에 걸기(목적지 가까이, out) → 첫 줄에 `remark` 달기.
- 확인: `show access-lists SRV-IN`의 `5 deny tcp host 10.20.10.70 …`, PC별 웹·프린터 시험, 적중 수. 저장 후 다시 불러오면 순서 번호가 10부터 다시 매겨지므로 채점은 번호가 아니라 항목 순서를 본다.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nb-06a-acl-wildcard-seq, test/labs-nb.test.js 다른 정답 1종·오답 4종). 근거: 순서 번호 `src/ios/config.js` 701~763행, 적중 수 `src/engine/acl.js` 135행.

### 실습 6-2 표준·확장·이름 ACL과 VTY 접근 제한 (약 45분) — 랩 `nb-06b-acl`
- 상황: 누리마켓 본사망에서 서버 대역은 웹·DNS만 열고, 경영지원팀 LAN은 게스트를 막고, 라우터 원격 접속은 관리자 PC 한 대로 제한한다.
- 하는 일: (SRVGW) 번호 표준 ACL 15를 경영지원팀 쪽 out에 → (CORE) 이름 확장 ACL SRV-POLICY를 직원·게스트 LAN in에 → (CORE vty 0 4) 암호·로그인·텔넷, 이름 표준 ACL MGMT-HOSTS와 `access-class`.
- 확인: PC-STAFF → PC-HR 허용, PC-GUEST → PC-HR 차단, 서버 ping 차단·`nslookup` 허용, PC-ADMIN 텔넷 열림, 나머지 거부, `show access-lists` 적중 수.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nb-06b-acl).

### 실습 6-3 누리마켓 손님 VLAN 격리와 관리 접속 제한 (약 35분) — 랩 `nb-06c-guest-acl`
- 상황: 손님 무선 사용자가 사내 서버에 접속을 시도한 기록이 있다. 손님 VLAN은 인터넷만 쓰게 하고 장비 접속은 관리 VLAN에서만 받는다.
- 토폴로지: 5장 실습 5-2의 결과 + VLAN 40 손님 PC, VLAN 99 관리 PC.
- 시작 상태: 5-2 정답. `HQ-R1`·`HQ-D1`·`HQ-D2`에 SSH가 설정되어 있다(NA 1장 방식, 사용자 `netadmin`, VTY `login local`·`transport input ssh`).
- 하는 일: (HQ-D1·HQ-D2) 이름 확장 ACL `GUEST-IN`(DHCP 허용 → DNS 허용 → `10.0.0.0/8` 거부 → 나머지 허용)을 SVI 40 in에 → (세 장비) 이름 표준 ACL `MGMT-ONLY`(`10.20.99.0/24`)를 VTY `access-class`로 → 손님 PC·직원 PC·관리 PC에서 통과·차단 시험.
- 확인: 손님 PC(PC-40) → `INET` 성공, PC-40 → PC-10·`WEB-HQ`·`HQ-R1` 루프백 실패, 관리 PC(PC-99) → `HQ-R1` SSH 성공, 직원 PC → `HQ-R1` SSH 거부.
- 원상복구: 7장 실습 7-2의 시작 상태로 넘긴다.
- 엔진: 검증+(nb-06c-guest-acl, test/labs-nb.test.js 다른 정답 1종·오답 4종). 근거: SVI ACL·VTY ACL `nd-05a-security`.

## 채점
- nb-06a-acl-wildcard-seq: `show`(`show access-lists SRV-IN`의 첫 항목이 `deny tcp host 10.20.10.70 host 10.20.100.80 eq www`, 원래 10·20·30 순서 유지, 40번 항목 없음), `tcp`(PC-A·PC-C → 웹 80 허용, PC-B 거부), `ping`(PC-A·PC-D → 프린터 허용, PC-B·PC-C 거부), `config`(PRN-ALLOW를 Gi0/1 out, 첫 줄 remark), `show`(`0.0.0.63` 와일드카드). 13항목 19점.
- nb-06b-acl: `config`(ACL 15 out 적용, SRV-POLICY 항목·적용, `access-class`), `ping`(허용·차단 각각), `show`(PC-GUEST `nslookup`, PC-ADMIN `telnet`의 `User Access Verification`), `remote` expect false(PC-STAFF·PC-GUEST 텔넷). 14항목 20점.
- nb-06c-guest-acl: `ping`(PC-40 → INET, PC-10 → WEB-HQ, PC-20 → INET), `ping` expect false(PC-40 → PC-10·WEB-HQ·`10.0.20.1`), `hostIp`(PC-40 dhcp), `config`(HQ-D1·HQ-D2 `interface Vlan40`의 `ip access-group GUEST-IN in`, 세 장비 VTY `access-class MGMT-ONLY in`), `show`(두 장비 `show access-lists GUEST-IN`의 항목 순서), `remote`(PC-99 → HQ-R1·HQ-D1 ssh 허용), `remote` expect false(PC-10 → HQ-R1, PC-20 → HQ-D2 ssh). 18항목 28점.

## 영상
- 강의편(약 10분): 훅 "permit 한 줄을 지웠더니 모두가 막혔다"(암묵적 deny 재현, 15초) → ACL 비교 흐름 도식 → 와일드카드 계산 표 → 표준 ACL을 잘못 건 위치의 부작용 재생 → 확장 ACL 정책 문장 → 항목 대응 → 시뮬레이션 모드의 "입력 ACL … 줄에 걸려 버림" → 정리: "위에서부터, 첫 일치에서 멈추고, 끝에는 deny" → 다음 편 예고(게이트웨이가 죽으면 어떻게 되는가).
- 실습편(약 10분): `nb-06b` 초기화 → ACL 15를 게스트 쪽에 잘못 건 실패 장면(게스트가 서버도 못 감) → 되감기 → 목적지 가까이 → SRV-POLICY와 `nslookup` 확인 → VTY 제한과 텔넷 시험 → `show access-lists` 적중 수 읽기 → 채점 100% → 실습 6-3 결과 → 7장 예고.

## 실제 장비와의 차이
- `log` 키워드를 받아들이지만 Syslog 메시지(`%SEC-6-IPACCESSLOGP`)를 만들지 않는다(`src/engine/acl.js` 76행, `src/`에 해당 문자열 없음).
- 인터페이스 입력 ACL은 실제 장비처럼 DHCP 요청(0.0.0.0:68 → 255.255.255.255:67)도 거른다(`src/engine/forward.js` dhcpAclDenied). 실습 6-3의 `GUEST-IN`은 끝이 `permit ip any any`이고 DISCOVER의 목적지가 255.255.255.255라 bootps 줄이 없어도 통과한다(실제와 같음). bootps 줄을 맨 앞에 두는 것은 끝 줄을 좁혔을 때(NH 7장 `nh-07b`처럼 웹만 허용) 주소를 잃지 않게 하는 습관이며, 채점은 항목 순서 검사로 한다.
- 적중 수 표시가 `(n match(es))`이다(`src/ios/show.js` 511행). 실제 IOS는 `(n matches)`·`(1 match)`로 나온다.
- 라우터가 만든 패킷이 출력 ACL을 거치지 않는 것은 실제와 같다(`src/engine/forward.js` 226행 `!isOrigin`).

## 확인 문제 후보
- `show access-lists` 출력과 시험 패킷 세 개를 주고 각각 어느 줄에 걸리는지 쓰게 한다(목표 1).
- `10.6.1.64`~`10.6.1.127`만 고르는 항목을 쓰게 한다(목표 2).
- 같은 정책을 표준 ACL로 출발지 가까이 걸면 생기는 부작용을 쓰게 한다(목표 3).
- 이름 ACL의 10번과 20번 사이에 항목을 넣는 명령을 쓰게 한다(목표 4).
- `access-class`와 인터페이스 `ip access-group`이 거르는 대상의 차이를 쓰게 한다(목표 5).

## 참고 자료
- [1] Cisco, Security Configuration Guide: Access Control Lists (원고 쓸 때 URL 확인)
- [2] Cisco, Configure Commonly Used IP ACLs (원고 쓸 때 URL 확인)
- [3] RFC 6335 Internet Assigned Numbers Authority (IANA) Procedures for the Management of the Service Name and Transport Protocol Port Number Registry. https://www.rfc-editor.org/rfc/rfc6335

## 열린 문제
- 개념 색인: VTY 접근 제한(`access-class`)은 색인상 NF 6장이지만 `nb-06b`(이 장)·`nb-10a`·`nb-10b`(10장)이 요구한다. NB 6장으로 옮기자고 제안한다. NF 6장은 SSH 키·로컬 AAA를 맡는다.
- 개념 색인: SSH와 로컬 사용자는 색인상 NF 6장인데 NA 1장 랩 `na-01a-device-basics`가 이미 설정한다. 색인을 NA 1장으로 맞출지 소유자 결정.
- 엔진 빈 곳: ACL `log`의 Syslog 메시지.
- ~~새 랩 2개를 써야 한다.~~ 완료(2026-12-06, `nb-06a-acl-wildcard-seq`, `nb-06c-guest-acl`).
