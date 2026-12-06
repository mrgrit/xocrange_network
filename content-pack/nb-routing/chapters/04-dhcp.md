# 4장. DHCP와 DHCP 릴레이

- 팩: NB 라우팅과 IP 서비스 · 장 4 / 전체 10
- 선수: NA 2장(브로드캐스트 도메인, 시뮬레이션 모드), NA 5장(SVI), NB 1장, NB 3장(누리마켓 OSPF, 루프백)
- 시나리오: 누리마켓 본사 OSPF → 부서 VLAN 10·20·30·40의 주소를 `HQ-R1`의 중앙 풀에서 나눠 주고, `HQ-D1`·`HQ-D2`가 릴레이한다
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nb-04a-dhcp). 두 L3 스위치의 릴레이는 엔진 있음(nd-04a-services). DHCP 4단계는 시뮬레이션 모드에 릴레이 구간까지 기록됨(`docs/sim-mode.md`). 검증+(nb-04b-dhcp-relay, test/labs-nb.test.js 다른 정답 1종·오답 3종)

## 장의 질문
주소가 없는 PC가 어떻게 주소·게이트웨이·DNS를 받아 오며, 라우터를 넘지 못하는 그 요청을 다른 대역의 서버까지 어떻게 보내는가?

## 학습 목표
1. DHCP 4단계 교환(DISCOVER·OFFER·REQUEST·ACK)을 시뮬레이션 모드에서 단계별로 찾아 각 메시지의 출발지·목적지 주소를 설명한다.
2. 라우터에 제외 범위와 DHCP 풀(네트워크, 기본 게이트웨이, DNS)을 설정하고 `show ip dhcp binding`으로 임대를 확인한다.
3. `ip helper-address`로 릴레이를 설정하고, 릴레이가 요청을 서버에 전달할 때 쓰는 주소(giaddr)가 풀 선택에 어떻게 쓰이는지 설명한다.
4. 서버 장비의 DHCP·DNS 서비스를 화면에서 설정한다.
5. PC가 169.254 주소를 받았을 때 서버·릴레이·풀 중 어디를 먼저 볼지 순서를 정해 확인한다.

## 새로 설명하는 개념
- DHCP 4단계 교환(DORA): UDP 67/68, 브로드캐스트로 시작하는 이유, 각 단계의 주소.
- DHCP 풀: 나눠 줄 대역과 함께 주는 값(기본 게이트웨이, DNS 서버, 도메인 이름). 옵션 번호는 3·6·15까지만, 150·43은 9장·NA 8장에서 쓰임만.
- 제외 범위: 장비용으로 남겨 둘 주소.
- 릴레이: 브로드캐스트 요청을 받은 인터페이스가 서버로 유니캐스트로 넘기는 것. `ip helper-address`, giaddr.
- APIPA(169.254.0.0/16): 서버에서 답이 없을 때 PC가 스스로 붙이는 주소(TCP/IP 기초의 DHCP 역할을 넘어서는 부분).
- 임대와 갱신: `ipconfig /release`, `/renew`. 임대 시간의 뜻(시뮬레이터에서는 만료가 없음).

## 준비와 완료 기준
- 준비: 3장 실습 3-3의 결과(누리마켓 OSPF). 랩 `nb-04a-dhcp`.
- 완료 기준: `nb-04a`의 네 PC가 DHCP 주소를 받고 GW의 첫 임대가 `10.20.10.21`이며 PC-B1에서 `ping intra.nurimarket.example`이 되고 채점 100%. 누리마켓 부서 PC가 각 VLAN 대역 주소를 받는다.

## 절 구성
### 4.1 주소가 없는 PC의 첫 패킷
PC를 DHCP로 바꾸고 시뮬레이션 모드에서 `ipconfig /renew`를 실행해 이벤트 네 개를 차례로 연다. DISCOVER의 출발지 `0.0.0.0`·목적지 `255.255.255.255`, OFFER에 실린 주소, REQUEST가 다시 브로드캐스트인 이유를 들어온 계층 창으로 확인하고 4단계 교환을 정의한다. 서버가 여럿일 때 REQUEST로 하나를 고른다는 점까지 다룬다.
- 핵심 개념: DORA, UDP 67/68, 브로드캐스트, 임대
- 확인 명령: PC `ipconfig /renew`, `ipconfig /all`, 시뮬레이션 모드 DHCP 필터
- 그림 후보: 도식 4-1 DORA 시퀀스(주소 포함), 화면 4-1 시뮬레이션 모드 DHCP 이벤트 네 줄

### 4.2 라우터를 DHCP 서버로
`nb-04a`의 GW에 `ip dhcp excluded-address`와 `ip dhcp pool FLOOR1`을 한 줄씩 넣는다. 풀 설정 모드의 `network`, `default-router`, `dns-server`가 PC의 `ipconfig /all` 어느 칸으로 가는지 연결하고, `show ip dhcp binding`의 첫 임대가 제외 범위 다음 주소(`.21`)인지 본다. `show ip dhcp pool`로 임대 수를 확인한다.
- 핵심 개념: 제외 범위, 풀, 기본 게이트웨이 옵션, DNS 옵션
- 확인 명령: `show ip dhcp binding`, `show ip dhcp pool`, `show running-config | section dhcp`
- 그림 후보: 표 4-1 풀 설정 줄 ↔ `ipconfig /all` 칸 대응, 화면 4-2 `show ip dhcp binding`

### 4.3 일찍 받은 임대와 169.254 주소
풀에 `default-router`를 넣기 전에 PC가 주소를 받으면 게이트웨이가 빈 임대가 남는 것을 재현하고 `ipconfig /release`·`/renew`로 고친다. 서버가 없을 때 PC가 `169.254.x.x/16`을 붙이는 것을 보이고 APIPA를 정의한다. 이 주소를 보면 "DHCP 응답이 없었다"로 읽고 서버·릴레이·풀 순서로 확인한다는 판단 순서를 정리한다.
- 핵심 개념: 갱신, 해제, APIPA
- 확인 명령: PC `ipconfig /release`, `ipconfig /renew`
- 그림 후보: 도식 4-2 169.254 주소를 봤을 때 확인 순서

### 4.4 라우터를 넘지 못하는 요청과 릴레이
LAN-B의 PC가 주소를 못 받는 상태에서 시뮬레이션 모드로 DISCOVER가 GW의 Gi0/1에서 멈추는 것을 보인다. `ip helper-address 10.20.100.5`를 넣고 다시 재생해 GW가 요청을 서버로 유니캐스트로 넘기는 구간을 찾고, 릴레이와 giaddr를 정의한다. 서버가 giaddr(`10.30.2.1`)이 속한 풀을 고른다는 것을 PC-B1 주소 대역으로 확인한다.
- 핵심 개념: 릴레이, `ip helper-address`, giaddr, 브로드캐스트 도메인
- 확인 명령: `show ip interface <인터페이스>`(Helper address 줄)
- 그림 후보: 도식 4-3 릴레이 전후 경로, 화면 4-3 릴레이 구간 이벤트

### 4.5 서버 장비의 DHCP와 DNS
SRV 장비의 서비스 화면에서 DHCP 풀(게이트웨이, DNS, 시작 주소, 마스크, 최대 수)과 DNS 레코드를 입력한다. 화면 조작은 캡처와 함께 쓴다(SERIES.md 3절 GUI 예외). PC-B1의 `ipconfig /all`과 `ping intra.nurimarket.example`으로 두 서비스를 함께 확인한다.
- 핵심 개념: 서버 장비 DHCP, DNS 레코드
- 확인 명령: PC `nslookup`, `ping <이름>`
- 그림 후보: 화면 4-4 SRV 서비스 화면의 DHCP 풀, 화면 4-5 DNS 레코드

### 4.6 누리마켓: 부서 VLAN을 중앙 풀로
`HQ-R1`에 VLAN 10·20·30·40 풀을 만들고 각 대역의 `.1`~`.10`을 제외한다(7장 HSRP의 `.1`·`.2`·`.3`을 미리 남겨 두는 판단). `HQ-D1`과 `HQ-D2`의 SVI에 `HQ-R1` 루프백으로 가는 helper를 넣는다. 루프백(`10.0.20.1`)까지 경로가 OSPF로 있어야 릴레이가 된다는 점을 `show ip route 10.0.20.1`로 확인한다.
- 핵심 개념: 중앙 DHCP, 릴레이 두 곳, 루프백 주소로 서비스하기
- 확인 명령: `show ip dhcp binding`(HQ-R1), `show ip interface vlan 10`
- 그림 후보: 도식 4-4 누리마켓 DHCP 흐름(PC → SVI → HQ-R1 루프백)

## 실습
### 실습 4-1 라우터 DHCP와 DHCP 릴레이 (약 35분) — 랩 `nb-04a-dhcp`
- 상황: 누리마켓 본사. 1층 영업 LAN(VLAN 10)은 라우터가, 2층 개발 LAN(VLAN 20)은 서버 대역의 SRV가 주소를 나눠 준다. SRV는 사내 DNS도 맡는다.
- 하는 일: (GW 전역 설정) 제외 범위와 풀 FLOOR1 → (SRV 서비스 화면) 풀 FLOOR2와 DNS 레코드 → (GW Gi0/1) `ip helper-address` → (PC 네 대) DHCP로 전환.
- 확인: PC `ipconfig /all`의 주소·게이트웨이·DNS, GW `show ip dhcp binding` 첫 줄 `10.20.10.21`, PC-B1 `ping intra.nurimarket.example`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nb-04a-dhcp).

### 실습 4-2 누리마켓 중앙 풀과 두 분배 스위치의 릴레이 (약 35분) — 랩 `nb-04b-dhcp-relay`
- 상황: 부서 PC 주소를 손으로 관리하다 충돌이 났다. 본사 PC를 모두 DHCP로 바꾼다.
- 토폴로지: 3장 실습 3-3의 결과 + VLAN 30·40 PC.
- 시작 상태: 3-3 정답. PC는 고정 주소(`.21`).
- 하는 일: (HQ-R1) VLAN 10·20·30·40 제외 범위와 풀(게이트웨이 `10.20.v.1`, DNS `203.0.113.200`) → (HQ-D1·HQ-D2 SVI 10·20·30·40) `ip helper-address 10.0.20.1`(HQ-R1 루프백) → PC를 DHCP로 → 한 VLAN의 helper를 두 분배 스위치에서 모두 빼고 그 VLAN PC를 갱신해 169.254 주소를 본 뒤 원인을 설명하고 되돌림(한쪽만 빼면 다른 쪽 릴레이가 응답해 주소를 받는다).
- 확인: PC별 `ipconfig /all`, `HQ-R1` `show ip dhcp binding`의 대역별 첫 주소 `.11`, PC → `203.0.113.2` ping. 채점은 `HQ-D1` SVI 20을 멈춘 망 복사본에서 PC-20이 `HQ-D2` 릴레이로 주소를 받는지도 본다(`failover`).
- 원상복구: 5장 실습 5-2의 시작 상태로 넘긴다.
- 엔진: 검증+(nb-04b-dhcp-relay, test/labs-nb.test.js 다른 정답 1종·오답 3종). 근거: 라우터 풀을 릴레이로 쓰기 `src/engine/forward.js` 487~498행, SVI 릴레이 `nd-04a-services`.

## 채점
- nb-04a-dhcp: `config`(제외 범위, 풀 FLOOR1, GW Gi0/1 helper), `hostIp`(PC 네 대 dhcp·subnet), `show`(GW `show ip dhcp binding` `10.20.10.21`, PC `ipconfig /all`의 SRV 풀 주소·DNS), `show`(PC-B1 `ping intra.nurimarket.example`), `ping`. 12항목 18점.
- nb-04b-dhcp-relay: `hostIp`(VLAN 10·20·30·40 PC 각각 dhcp·subnet `10.20.v.0/24`), `show`(HQ-R1 `show ip dhcp binding`에 대역마다 `.11`), `show`(PC-30 `ipconfig /all`의 Default Gateway `10.20.30.1`·DNS `203.0.113.200`), `config`(HQ-D1·HQ-D2 SVI 10·20·30·40의 `ip helper-address 10.0.20.1`), `failover`(HQ-D1 Vlan20 `shutdown` → PC-20 `ipconfig /renew` 후 주소), `ping`(PC-30 → 203.0.113.2, PC-40 → PC-10). 11항목 22점.

## 영상
- 강의편(약 10분): 훅 "PC가 169.254로 시작하는 주소를 달고 있다. 서버는 멀쩡하다"(15초, helper 없는 상태 재현) → DORA 시뮬레이션 모드 재생 → 풀 설정 줄과 `ipconfig /all` 칸 대응 → 브로드캐스트가 라우터에서 멈추는 장면 → 릴레이와 giaddr 도식 → 169.254를 봤을 때 확인 순서 → 정리: "브로드캐스트는 라우터를 넘지 않는다, 그래서 릴레이가 있다" → 다음 편 예고(사설 주소로 인터넷에 나가는 NAT).
- 실습편(약 10분): `nb-04a` 초기화 → 풀만 만들고 PC-B1이 169.254를 받는 장면 → 시뮬레이션 모드로 멈춘 곳 찾기 → helper 추가와 `/renew` → SRV 화면 설정 → `show ip dhcp binding` 읽기 → 채점 100% → 실습 4-2 결과(대역별 임대 목록) → 5장 예고.

## 실제 장비와의 차이
- 임대 시간이 없다. `lease` 명령은 저장만 하고(`src/ios/config.js` 726행) `show ip dhcp binding`의 만료 칸은 `--`이다(`src/ios/show.js` 518행).
- 주소 충돌 검사(나눠 주기 전 ping)가 없다(`src/engine/forward.js` `allocRouter`). 다만 라우터 자신의 인터페이스 주소와 풀의 `default-router` 주소는 나눠 주지 않는다(같은 함수 425~430행). 고정 주소 PC와 같은 주소를 줄 수 있다.
- `show ip dhcp pool`의 "Excluded addresses"는 주소 개수가 아니라 제외 범위 줄 수다(`src/ios/show.js` 527행).
- PC의 임대는 연결된 브로드캐스트 도메인이 바뀔 때 다시 받는다(`src/network.js` 175~200행). 실제 PC는 링크가 다시 올라올 때와 갱신 시점에 받는다.
- 인터페이스 입력 ACL은 DHCP 요청도 거른다(실제와 같음, `src/engine/forward.js` dhcpAclDenied). 들어오는 ACL이 걸린 SVI·하위 인터페이스에서는 `permit udp any any eq bootps`가 있어야 한다(6장, NH 7장).
- helper가 여럿이면 처음 답한 서버의 임대 하나만 쓴다(같은 함수). 실제로는 모든 helper에 요청이 가고 PC가 OFFER 하나를 고른다.

## 확인 문제 후보
- DORA 네 메시지의 출발지·목적지 IP를 표로 채우게 한다(목표 1).
- `show ip dhcp binding` 첫 줄이 `.1`로 시작할 때 빠진 설정을 쓰게 한다(목표 2).
- 릴레이를 거칠 때 서버가 어느 풀에서 주소를 고르는지 giaddr로 설명하게 한다(목표 3).
- PC가 169.254 주소를 받은 세 가지 상황(서버 꺼짐, helper 없음, 풀 대역 오타)을 출력으로 구분하게 한다(목표 5).

## 참고 자료
- [1] RFC 2131 Dynamic Host Configuration Protocol. https://www.rfc-editor.org/rfc/rfc2131
- [2] RFC 2132 DHCP Options and BOOTP Vendor Extensions. https://www.rfc-editor.org/rfc/rfc2132
- [3] RFC 1542 Clarifications and Extensions for the Bootstrap Protocol. https://www.rfc-editor.org/rfc/rfc1542
- [4] RFC 3927 Dynamic Configuration of IPv4 Link-Local Addresses. https://www.rfc-editor.org/rfc/rfc3927
- [5] Cisco, IP Addressing: DHCP Configuration Guide (원고 쓸 때 URL 확인)

## 열린 문제
- 엔진 빈 곳: 주소 충돌 검사와 `show ip dhcp conflict`. NG 드릴 D-13(제외 범위 누락으로 주소 충돌)은 실제 장비와 증상이 다르게 나온다. 드릴을 쓰기 전에 엔진에서 같은 주소 두 대가 어떻게 보이는지 확인해야 한다.
- 엔진 빈 곳: 임대 시간·만료, `debug ip dhcp server events` 출력.
- NA 8장 랩 `na-08b-wlc-enterprise`가 DHCP 옵션 43을 이미 쓴다. NA 시놉시스에서 "명령만, DHCP는 NB 4장"으로 맞춰야 한다.
- ~~새 랩 1개를 써야 한다.~~ 완료(2026-12-06, `nb-04b-dhcp-relay`, DNS는 `INET` 203.0.113.200으로 썼다). 누리마켓의 DNS 서버를 `INET`(203.0.113.200)으로 둘지, 사내 서버(서버 대역 `10.20.100.0/24`)를 둘지 소유자 결정. 사내 서버를 두면 중앙 DHCP도 그 서버로 옮겨 helper를 서버 대역 주소로 바꾸는 안을 함께 검토한다.
