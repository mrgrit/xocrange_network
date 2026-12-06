# E-02. 본사·지사 라우팅과 인터넷 연결

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 2 / 전체 12
- 전제 팩: NA 1·4·5, NB 1·3·4·5·6·8
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 24쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — PPP CHAP·GRE 검증(nb-08a-ppp-chap-gre), OSPF 검증(nb-03a-ospf-single-area), NAT 검증(nb-05a-nat), ACL 검증(nb-06b-acl), 정적 NAT·OSPF·ACL 묶음 검증+(nb-10b-routing-security-assessment). 과제 랩 검증+(ne-e02-hq-branch)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
성격이 다른 WAN 링크(전용 직렬선, 인터넷 위 터널)로 지사를 본사에 묶고, 경계 라우터에서 주소 변환과 접근 제어를 라우팅과 어긋나지 않게 맞추는 능력.

## 학습 목표
1. 직렬 PPP CHAP 링크와 GRE 터널을 세우고 각 링크 위에서 OSPF 이웃을 맺는다.
2. 지사 라우터를 DHCP 서버로 두고 본사 서버를 DNS로 쓰게 한다.
3. 본사 경계에서 PAT와 정적 NAT를 함께 쓰고, 터널 트래픽이 NAT에 걸리지 않는 조건을 설명한다.
4. 표준·확장·이름 ACL을 요구에 맞는 위치와 방향에 건다.
5. 4시간 안에 링크 → 라우팅 → 서비스 → 필터 순으로 작업하고 자가 채점한다.

## 새로 설명하는 개념
- 없음. 터널 출발지·목적지와 OSPF 경로가 엉켜 터널이 오르내리는 현상(재귀 라우팅)은 NB 8 범위로 보고 해설 요점에서만 짚는다.

## 준비와 완료 기준
- 준비: 랩 `ne-e02-hq-branch`. 장비 호스트 이름, 서버·ADMIN 고정 주소, ISP·INET이 구성되어 있다(ISP·INET 수정 금지, 지사 스위치는 설정하지 않음).
- 완료 기준: 두 지사 PC가 DHCP 주소를 받고 본사 서버·INET에 닿으며, INET에서 본사 웹의 공인 주소로 HTTP가 열리고, 지사에서 본사 관리 VLAN과 장비 VTY에는 닿지 않는다. 채점 100%.

## 과제 구성
- 토폴로지(17대): 본사 HQ-R(경계), HQ-MLS, HQ-SW, 서버 2(DNS·WEB), HQ-PC, ADMIN, 지사 BR1-R·BR2-R과 각 스위치·PC 2, ISP, INET 서버. HQ-R–BR1-R은 직렬(PPP CHAP, HQ-R이 DCE), BR2-R은 ISP를 거쳐 HQ-R과 GRE 터널.
- 주소(랩 확정): 본사 172.16.0.0/16(VLAN 10 USER 172.16.10.0/24, 99 MGMT 172.16.99.0/24, 100 SERVER 172.16.100.0/24, HQ-R–HQ-MLS 172.16.255.0/30), 직렬 10.0.12.0/30, 터널 10.0.13.0/30, 지사 LAN 192.168.1.0/24·192.168.2.0/24, HQ-R–ISP 203.0.113.0/29(WEB 공인 203.0.113.5), BR2-R–ISP 198.51.100.0/30, INET 192.0.2.100, 도메인 ws.example.
- 요구사항 요지: 링크 주소·PPP CHAP 사용자·암호, GRE 터널 주소·출발지·목적지, OSPF 영역 0(터널·직렬·본사 내부, 사용자 LAN passive), HQ-R 정적 기본 경로와 전파, 지사 DHCP 풀(DNS는 본사 서버), PAT(내부 전체), WEB 정적 NAT, ACL 세 개(지사 → 본사 관리 VLAN 차단 확장 이름 ACL BLOCK-MGMT, VTY 표준 ACL, 인터넷 → 내부는 WEB 80만인 INET-IN — GRE·돌아오는 TCP·ping 응답은 허용), HQ-R DHCP 풀과 HQ-MLS 릴레이, DNS A 레코드 2개, 장비 기본 보안(enable secret, 로컬 사용자, SSH v2)과 저장.

## 과제 읽기
요구를 링크·라우팅·서비스·필터 네 묶음으로 나누고, 터널은 ISP 경로가 먼저 있어야 올라온다는 의존을 표시한다. ACL마다 "누가 → 무엇으로 → 허용/거부"를 표로 바꾸고 거는 장비·인터페이스·방향을 정한다. 정적 NAT와 인터넷 쪽 ACL이 같은 인터페이스에 걸리므로 처리 순서를 함께 적는다.

## 설계(주소·VLAN·경로 표)
- 주소 표: 본사 사용자·서버·관리 VLAN, 지사 LAN 둘, 직렬 /30, 터널 /30, HQ-R–ISP, BR2-R–ISP. 주소는 랩을 쓸 때 정한다(RFC 1918과 문서용 대역).
- 경로 표: OSPF 이웃(HQ-R–BR1-R 직렬, HQ-R–BR2-R 터널, HQ-R–HQ-MLS), 기본 경로 원점 HQ-R, BR2-R의 ISP 쪽 경로는 정적(터널 목적지용).
- ACL 표: 이름·종류·장비·인터페이스·방향·항목.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | 네 묶음, 의존 화살표, ACL 표 |
| 2 | 본사 L2·L3 | 35분 | VLAN·트렁크, HQ-MLS SVI, HQ-R 내부 링크 |
| 3 | WAN 링크 | 40분 | 직렬 PPP CHAP, BR2-R ISP 경로, GRE 터널 |
| 4 | 라우팅 | 35분 | OSPF 세 구간과 passive, 기본 경로 전파 |
| 5 | 서비스 | 35분 | 지사 DHCP, PAT, 정적 NAT, DNS 레코드 |
| 6 | 필터 | 35분 | ACL 세 개, VTY 제한 |
| 7 | 자가 채점·저장 | 25분 | 대조표, 허용·거부 짝, 저장 |
| 8 | 예비 | 15분 | |

## 자가 채점
`show interfaces serial0/1/0`의 LCP Open·line protocol, `show interfaces tunnel0`, `show ip ospf neighbor`(HQ-R 3개), 지사 라우터 `show ip route`의 O·O*E2, 지사 PC `ipconfig`와 본사 서버 이름 `ping`, `show ip nat translations`의 PAT·정적 항목, INET에서 `curl`로 공인 주소, 지사 PC → 관리 VLAN `ping` 실패와 VTY 접속 거부, `show access-lists` 일치 횟수.

## 해설 요점
- PPP CHAP은 상대 장비 이름을 사용자로 쓴다. 이름과 암호 중 하나가 어긋나면 line protocol이 down이다(엔진 `src/engine/l2.js:53` PPP 인증 실패 시 down).
- 터널 목적지로 가는 경로를 OSPF가 터널 자신으로 배우면 터널이 내려간다. 터널 목적지는 정적 경로로 고정하고 ISP 쪽 망은 OSPF에 넣지 않는다.
- 인터넷 쪽 inbound ACL은 NAT 변환 전 주소(공인 주소)로 쓴다.
- 지사 → 본사 관리 VLAN 차단은 출발지에 가까운 지사 라우터 LAN 인터페이스 in이 기본안이다. 본사 쪽에 걸면 터널·직렬 두 곳에 걸어야 한다.

## 실습
### 과제 E-02 (240분) — 검증+(ne-e02-hq-branch)
- 상황: 지사 두 곳을 개설한다. 한 곳은 전용 직렬선, 다른 곳은 인터넷 회선뿐이다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(ne-e02-hq-branch). 다른 정답 1개·오답 5개 시험 `test/labs-ne.test.js`.

## 채점
- 검사 60개, 100점, 여섯 영역: 1. 본사 스위칭·주소 13점(`show vlan brief`, `vlan`, `trunk`, `show ip interface brief`, `ping` VLAN 간), 2. WAN 링크 16점(`iface` 직렬 up, `show` PPP, `config` CHAP·clock rate, `show` Tunnel0 up/up, `ping` 터널, `route` BR2-R /32 정적, ISP 사설 경로 없음), 3. 라우팅 18점(`ospfNeighbors` HQ-R 3, 터널 위 FULL, router-id, `route` O*E2 3건·지사 LAN, 재귀 방지, passive 2건), 4. DHCP·DNS·NAT 28점(`hostIp` dhcp 5건, `ipconfig /all` DNS, 이름 ping 2건, `ping` → INET 2건, `show` NAT PAT·정적, `tcp` INET → 203.0.113.5:80), 5. 접근 제어·장비 보안 21점(`ping` 지사 → ADMIN 차단 2건, `tcp` 허용 짝, `config` ACL 적용 위치 3건, `tcp` 443·`ping` 차단, `tcp` 사내 → INET 80(established), `remote` ssh 허용 2·거부 2·텔넷 거부, `config` enable secret), 6. 마감 4점(`saved` 4대).
- 엔진 메모: 라우터 DHCP 풀은 `network` 줄이 들어가는 순간 임대를 내준다. 옵션 줄을 나중에 넣었다면 PC에서 `ipconfig /renew`가 필요하다고 과제에 적었다.

## 영상
- 과제 풀이편(약 15분): 훅 — 터널이 올라왔다 내려갔다 반복하는 콘솔 로그 → 과제를 네 묶음으로 나누는 장면 → PPP CHAP 이름 불일치 실패와 해결 → 터널 목적지를 OSPF로 배워 내려가는 실수, 되감기, 정적 경로로 해결 → NAT 두 종류와 인터넷 ACL → 허용·거부 짝 시험 → 채점 결과 → 다음 과제(무선) 예고.

## 실제 장비와의 차이
- 직렬 DCE 쪽 `clock rate`가 없어도 기본으로 링크가 오른다(`src/engine/l2.js:56-59`). 대회 환경에 맞춰 DCE 쪽 `clock rate`를 넣고 `show controllers`로 확인하게 쓴다.
- 수렴이 즉시 일어난다(`src/network.js:136-148`).

## 확인 문제 후보
- 직렬 링크가 up/down이다. CHAP과 캡슐화 중 무엇부터 확인하는지와 그 명령을 쓴다.
- 터널 인터페이스가 반복해서 내려간다. 원인 후보와 확인 명령을 쓴다.
- INET → WEB HTTP가 막힌다. ACL과 NAT 중 어디를 먼저 보는가?
- 지사 → 관리 VLAN 차단 ACL을 어느 장비 어느 방향에 거는 것이 좋은지 두 안을 비교한다.

## 참고 자료
- [1] RFC 1661, The Point-to-Point Protocol (PPP). https://www.rfc-editor.org/rfc/rfc1661
- [2] RFC 1994, PPP Challenge Handshake Authentication Protocol (CHAP). https://www.rfc-editor.org/rfc/rfc1994
- [3] RFC 2784, Generic Routing Encapsulation (GRE). https://www.rfc-editor.org/rfc/rfc2784
- [4] RFC 3022, Traditional IP Network Address Translator (Traditional NAT). https://www.rfc-editor.org/rfc/rfc3022

## 열린 문제
1. 주소·장비 이름·ACL 항목은 랩에서 확정했다(위 과제 구성). 공개과제를 입수하면 경향에 맞춘다.
2. 대회 환경과 같게 `strictClockRate`를 켠 상태로 이 랩을 만들지 정한다(`src/engine/l2.js:56`).
