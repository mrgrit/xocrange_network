# 5장. BGP 기초

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 5 / 전체 12
- 선수: NC 1장(OSPF 영역), NC 4장(재분배, route-map), NB 5장(공인·사설 주소)
- 시나리오: 누리마켓이 두 번째 인터넷 회선(ISP2)을 계약하고 두 번째 경계 라우터 `HQ-R2`를 들인다. 공인 대역을 두 ISP에 직접 알리기 위해 AS 번호를 받고 BGP를 연다(AS 번호는 이 팩의 제안값: 누리마켓 64500, ISP1 64501, ISP2 64502)
- 분량 목표: 교재 약 30쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-05a-bgp-basics). 이웃 상태 판정(remote-as, update-source, ebgp-multihop, password, shutdown)은 엔진 있음(`src/engine/l3.js` computeBgp, 시험 test/engine-routing.test.js). 이웃 상태는 Idle·Active·Established만 나온다

## 장의 질문
회사망과 인터넷 사업자는 서로의 내부를 모른 채 어떻게 경로를 주고받는가?

## 학습 목표
1. 자율 시스템과 AS 번호를 설명하고 IGP와 BGP의 역할을 구분한다.
2. eBGP와 iBGP 이웃을 맺고 `show ip bgp summary`의 State/PfxRcd 칸으로 상태를 판정한다.
3. 루프백 주소로 iBGP를 맺을 때 `update-source`가 왜 필요한지 설명한다.
4. NEXT_HOP 속성이 iBGP에서 바뀌지 않아 생기는 문제를 `show ip bgp`로 찾고 `next-hop-self`로 고친다.
5. `network ... mask`가 라우팅 표의 정확한 경로를 요구한다는 점을 확인하고 Null0 고정 경로로 광고를 안정시킨다.

## 새로 설명하는 개념
- **자율 시스템(AS)**: 구체적 대상(누리마켓, ISP1, ISP2 세 조직이 각자 라우팅 정책을 가진 그림) → 정의(하나의 라우팅 정책으로 운영되는 네트워크 묶음, AS 번호로 식별, 사설 AS 범위) → 동작 원리(AS 안은 IGP, AS 사이는 BGP) → 확인(`show ip bgp`의 Path 칸에 찍힌 AS 번호).
- **BGP와 경로 벡터**: 경로마다 지나온 AS 목록(AS_PATH)을 붙여 보내고 자기 AS가 들어 있으면 버려 루프를 막는다. TCP 179로 세션을 맺는다는 점까지 설명한다.
- **eBGP와 iBGP**: 다른 AS 이웃과 같은 AS 이웃. AD(20/200), 직결 요구(eBGP), iBGP로 받은 경로를 다른 iBGP 이웃에게 넘기지 않는 규칙(그래서 풀 메시, 해법은 7장)을 설명한다.
- **BGP 이웃 상태**: Idle → Connect → Active → OpenSent → OpenConfirm → Established의 의미를 도식으로 설명한다. 시뮬레이터에서는 Idle·Active·Established만 보인다는 것을 같이 적는다.
- **NEXT_HOP 속성**: eBGP에서는 보낸 라우터 주소로 바뀌고 iBGP에서는 그대로 전달된다. 내부 라우터가 ISP 링크 주소를 모르면 경로가 쓰이지 않는다는 것을 `show ip bgp`와 `show ip route`로 확인한다.
- **루프백 피어링과 update-source**: 물리 링크 하나가 끊겨도 세션이 유지되도록 루프백으로 맺고, 출발 주소를 루프백으로 지정하는 이유를 설명한다.

## 준비와 완료 기준
- 준비: 4장 실습. 보유 랩 `nc-05a-bgp-basics`.
- 완료 기준: `nc-05a`에서 R2·R3의 `203.0.113.64/26` 다음 홉이 10.0.20.1이고, ISP에 사내 세 대역이 AS 경로 64500으로 보이며, PC-HQ → WEB ping 성공, 채점 100%. 누리마켓 랩에서 두 ISP 모두에 `192.0.2.0/28`이 보이고 본사 서버에서 `INET`까지 ping이 된다.

## 절 구성
### 5.1 왜 BGP인가
ISP 하나에 기본 경로만 쓰던 n2와, ISP 두 곳에 공인 대역을 직접 알려야 하는 n3를 비교한다. OSPF를 ISP와 공유할 수 없는 이유(정책, 규모)에서 AS와 BGP의 필요를 끌어낸다.
- 핵심 개념: 자율 시스템, AS 번호, 사설 AS
- 확인 명령: 없음(구성도와 개념)
- 그림 후보: 도식 5-1 누리마켓과 ISP1·ISP2의 AS 경계, 표 5-1 IGP와 BGP 비교

### 5.2 eBGP 이웃 맺기
`router bgp`, `neighbor ... remote-as`로 ISP와 이웃을 맺고 `show ip bgp summary`의 각 칸(Neighbor, AS, Up/Down, State/PfxRcd)을 읽는다. remote-as를 틀리게 넣어 Idle로 남는 것을 먼저 보인다.
- 핵심 개념: eBGP, 이웃 상태, PfxRcd
- 확인 명령: `show ip bgp summary`, `show ip bgp neighbors <주소>`
- 그림 후보: 화면 5-1 `show ip bgp summary`, 도식 5-2 이웃 상태 흐름

### 5.3 BGP 표와 network 명령
`network 10.20.10.0 mask 255.255.255.0`으로 광고하고 `show ip bgp`의 상태 코드(`*`, `>`, `i`), Next Hop, Path, Origin을 읽는다. 라우팅 표에 정확히 같은 경로가 없으면 광고되지 않는다는 것을 마스크를 틀리게 넣어 확인한다.
- 핵심 개념: BGP 표, 상태 코드, Origin
- 확인 명령: `show ip bgp`, `show ip bgp <접두사>`
- 그림 후보: 화면 5-2 `show ip bgp` 읽는 법

### 5.4 iBGP와 루프백, update-source
R1·R2·R3이 루프백으로 iBGP 풀 메시를 맺는다. `update-source` 없이 맺으면 상대가 받는 출발 주소가 달라 세션이 안 생기는 것을 보이고 넣어서 고친다. 한쪽에만 넣어도 그쪽이 루프백에서 TCP 연결을 열고 상대가 받아 주므로 세션은 생긴다는 점(실제 IOS와 같음)을 덧붙이고, 연결을 누가 여는지에 기대지 않도록 양쪽에 넣는 것을 기준으로 삼는다. iBGP로 받은 경로를 다른 iBGP 이웃에 넘기지 않는 규칙을 설명하고 7장으로 넘긴다.
- 핵심 개념: iBGP, 풀 메시, update-source
- 확인 명령: `show ip bgp summary`(R3)
- 그림 후보: 도식 5-3 iBGP 풀 메시, 화면 5-3 R3의 이웃 두 개

### 5.5 NEXT_HOP과 next-hop-self
R2·R3의 `show ip bgp`에 ISP 경로가 있지만 다음 홉이 ISP 링크 주소라 라우팅 표에 오르지 않는 것을 보인다. R1에 `next-hop-self`를 넣고 다음 홉이 R1 루프백으로 바뀌는 것을 확인한다. ISP 링크를 OSPF에 넣는 다른 해법과 비교한다.
- 핵심 개념: NEXT_HOP, next-hop-self, 재귀 조회
- 확인 명령: `show ip route bgp`, `show ip route <다음 홉>`
- 그림 후보: 화면 5-4 next-hop-self 전후

## 실습
### 실습 5-1 eBGP와 루프백 iBGP (약 45분) — 랩 `nc-05a-bgp-basics`
- 상황: 누리마켓(AS 64500)의 첫 BGP 연결. R1이 ISP1(AS 64501, 링크 `203.0.113.0/30`)과 eBGP를 맺고, R1·R2·R3이 루프백(`10.0.20.1`·`10.0.40.1`·`10.0.30.1`)으로 iBGP를 맺는다. 광고 대역은 본사 영업 LAN `10.20.10.0/24`, 데이터센터 `10.40.100.0/24`, 부산 `10.30.10.0/24`이고 ISP는 `203.0.113.64/26`(WEB)과 `198.51.100.0/24`를 광고한다.
- 하는 일: (R1) ISP와 eBGP → (R1·R2·R3) 루프백 iBGP 풀 메시와 `update-source Loopback0` → (R1) iBGP 이웃에 `next-hop-self` → (R1·R2·R3) 각자 대역을 `network ... mask`로 광고 → (PC-HQ) WEB과 198.51.100.1 ping.
- 확인: R1 `show ip bgp summary`의 ISP 줄 PfxRcd 2, R2 `show ip bgp`의 `203.0.113.64` 다음 홉 10.0.20.1, ISP `show ip bgp`의 Path `64500 i`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-05a-bgp-basics)

### 실습 5-2 누리마켓 두 ISP 연결 (약 50분) — 검증+(`nc-05b-dual-isp`)
- 상황: ISP2 회선이 개통되었다. 두 ISP에 회사 공인 대역을 알리고, 두 경계 라우터가 서로 알게 한다.
- 토폴로지: `HQ-R1`(ISP1 쪽, `203.0.113.0/30`) – `ISP1`(AS 64501), `HQ-R2`(ISP2 쪽, `198.51.100.8/30`) – `ISP2`(AS 64502), `INET`(`203.0.113.200`, ISP1 뒤). ISP1과 ISP2 사이 연결은 없다. `HQ-R1`·`HQ-R2`는 `HQ-D1`을 거쳐 OSPF 영역 0으로 루프백(`10.0.20.1`, `10.0.20.4`)과 공개 대역 `192.0.2.0/28`을 서로 안다. 공개 서버 `PUB`(`192.0.2.10`)가 `HQ-D1` 뒤에 있다.
- 시작 상태: ISP1·ISP2·INET은 고정 설정(수정 금지). `HQ-R1`·`HQ-R2`에는 BGP가 없다. 기존 NAT·기본 경로는 그대로 둔다.
- 하는 일: (HQ-R1·HQ-R2) AS 64500과 각 ISP와의 eBGP → 두 라우터 사이 루프백 iBGP(`update-source`, `next-hop-self`) → (HQ-R1·HQ-R2) `network 192.0.2.0 mask 255.255.255.240`(OSPF로 받은 경로가 network 문을 만족시키므로 Null0 고정 경로는 쓰지 않는다) → 두 ISP에서 `show ip bgp` 확인.
- 확인: `ISP1`·`ISP2`의 `show ip bgp`에 `192.0.2.0/28`(Path `64500 i`), `HQ-R2`의 `show ip bgp`에 ISP1 경로의 다음 홉이 `HQ-R1` 루프백(반대쪽도 같음), ISP 링크 대역은 OSPF에 없음, 공개 서버 → `INET` ping.
- 원상복구: 랩 다시 불러오기. 정답 상태가 6장 누리마켓 랩의 시작 설정이 된다.
- 엔진: 검증+(nc-05b-dual-isp). 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

### 실습 5-3 BGP 이웃이 안 붙을 때 (약 35분) — 검증+(`nc-05c-bgp-neighbor-ts`)
- 상황: 티켓 "ISP2 회선 공사 뒤 BGP 세션 두 개가 안 올라옴. ISP 쪽은 변경 없음 확인."
- 토폴로지: 실습 5-2의 정답 구성을 바탕으로 한다.
- 시작 상태(주입한 고장): `HQ-R2`의 ISP2 이웃 `remote-as`가 64520으로 틀림, `HQ-R2`의 ISP2 이웃이 `neighbor ... shutdown` 상태(공사 때 내려 두고 잊음), 새 계약의 MD5 비밀번호가 ISP2 쪽에만 있음, `HQ-R1`–`HQ-R2` iBGP에서 두 쪽 모두 `update-source` 누락(한쪽만 빠지면 세션이 생기므로).
- 하는 일: (HQ-R1·HQ-R2) `show ip bgp summary`로 Idle·Active 줄 찾기 → `show ip bgp neighbors <주소>`·`show running-config | section bgp` 비교 → 한 가지씩 고치고 상태 재확인 → 장애 기록 작성.
- 확인: 두 라우터의 모든 이웃 줄이 숫자(PfxRcd)로 끝남, 두 ISP에 `192.0.2.0/28`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nc-05c-bgp-neighbor-ts). ISP2 이웃 줄은 고치는 순서에 따라 `Idle (Admin)` → `Active`(비밀번호 불일치) → `Idle`(remote-as 불일치) → 숫자로 바뀐다. update-source는 한쪽만 고쳐도 세션이 생기므로 두 라우터의 `Update source is Loopback0`을 따로 채점한다. 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-05a-bgp-basics: `show`(R1 eBGP 수립과 받은 경로 2, R3 iBGP 이웃 2, R2 다음 홉 10.0.20.1, ISP Path 64500), `config`(R3 update-source), `route`(R3 `B` 2개, R1 `B 10.40.100.0/24`, ISP `B` 3개), `ping`(PC-HQ → WEB, 198.51.100.1).
- nc-05b-dual-isp: `show`(HQ-R1·HQ-R2 `show ip bgp summary`의 이웃 줄이 숫자로 끝남, ISP1·ISP2 `show ip bgp`의 `192.0.2.0/28 ... 64500 i`, HQ-R2 다음 홉 `10.0.20.1`), `route`(ISP1 `B 192.0.2.0/28`, HQ-R2 `B` ISP1 경로), `ping`(공개 서버 → INET).
- nc-05c-bgp-neighbor-ts: `show`(이웃 줄 세 개가 Established), `route`(ISP2 `B 192.0.2.0/28`), `ping`. 이웃 상태 전용 검사 종류가 없어 `show` 정규식으로 쓴다(열린 문제).

## 영상
- 강의편(약 10분): 훅(설정을 다 넣었는데 `show ip bgp`에는 경로가 있고 라우팅 표에는 없는 장면) → n2와 n3의 인터넷 연결 비교 → AS와 경로 벡터 슬라이드 → 이웃 상태 도식(시뮬레이터에 나오는 세 상태 표시) → `show ip bgp` 읽는 법 실제 화면 → NEXT_HOP 도식과 next-hop-self 전후 화면 → 정리 한 줄과 6장 예고(두 ISP 중 어느 쪽으로 나갈지 정하기).
- 실습편(약 10분): 이웃 진단 랩 초기화 → Idle·Active 줄 확인 → 진행자가 OSPF부터 의심했다가 루프백 ping이 되는 것으로 지움 → remote-as, update-source, password를 차례로 찾아 고침 → 두 ISP의 BGP 표 확인 → 채점 100% → 실습 5-2 결과 화면 짧게 → 6장 예고.

## 실제 장비와의 차이
- 이웃 상태는 `Idle`, `Idle (Admin)`, `Active`, `Established`만 나온다(`src/engine/l3.js` 905~925행). Connect·OpenSent·OpenConfirm이 없고 keepalive·hold 타이머도 없다. `neighbor ... timers`는 받기만 하고 저장하지 않는다(`src/ios/config-routing.js` 371행 처리에 timers 분기 없음).
- `show ip bgp summary`의 MsgRcvd·MsgSent(12), TblVer(5), Up/Down(`00:05:12`)은 고정값이다(`src/ios/show.js` 463행). 원고에서 이 칸을 판정 근거로 쓰지 않는다.
- password가 다르거나 한쪽에만 있으면 양쪽 모두 `Active`로 남는다(`src/engine/l3.js` computeBgp). 실제 장비는 여기에 더해 `%TCP-6-BADAUTH` 로그를 남기지만 시뮬레이터는 로그를 내지 않는다. 비밀번호는 `service password-encryption`이 있으면 `password 7 …`로 보인다(형식만 같고 암호화 방식은 시뮬레이터 고유).
- `show ip bgp neighbors <주소> advertised-routes`·`received-routes`가 없다(`src/ios/cli.js` 174행 문법에 없음, 저자 실행으로 확인). `peer-group`, `maximum-prefix`, `local-as`도 받지 않는다(저자 실행).
- 정책을 바꾸면 즉시 다시 계산하므로 `clear ip bgp`가 없어도 결과가 바뀐다. 실제 장비에서는 소프트 리셋이 필요할 수 있다는 점을 원고에 적는다.

## 확인 문제 후보
- `show ip bgp summary`에서 Idle, Active, 숫자로 끝나는 줄이 각각 무엇을 뜻하고 다음에 무엇을 볼지 쓴다.
- iBGP 이웃에게 받은 경로가 `show ip bgp`에는 있는데 라우팅 표에 없는 이유를 NEXT_HOP으로 설명한다.
- 루프백으로 iBGP를 맺을 때 `update-source`를 한쪽에만 넣으면 어떻게 되는지 예측한다.
- `network 192.0.2.0 mask 255.255.255.240`이 광고되지 않을 때 확인할 라우팅 표 항목을 쓴다.
- AS_PATH가 루프를 막는 방식을 예를 들어 설명한다.

## 참고 자료
- [1] RFC 4271, A Border Gateway Protocol 4 (BGP-4). https://www.rfc-editor.org/rfc/rfc4271
- [2] RFC 6996, Autonomous System (AS) Reservation for Private Use. https://www.rfc-editor.org/rfc/rfc6996
- [3] RFC 5398, Autonomous System (AS) Number Reservation for Documentation Use. https://www.rfc-editor.org/rfc/rfc5398
- [4] Cisco, "IP Routing: BGP Configuration Guide" 중 Cisco BGP Overview, Configuring a Basic BGP Network 절 (원고 쓸 때 URL 확인)

## 열린 문제
- AS 번호(누리마켓 64500, ISP1 64501, ISP2 64502, 문서용 범위 RFC 5398)는 이 팩에서 제안했고 SERIES.md 5절에 들어갔다(2026-12-06). 보유 랩 `nc-05a`~`nc-07a`도 이 AS 번호로 바꾸었다. `HQ-R2`의 루프백 `10.0.20.4`와 ISP2 링크 `198.51.100.8/30`은 제안값이다. NB 팩의 주소(`HQ-R1`–`ISP1` `203.0.113.0/30`, `BS-R1`–`ISP1` `198.51.100.0/30`, `INET` `198.51.100.200`)를 이어받았는데, 뒤의 둘은 주소 계획에서 ISP2 대역(`198.51.100.0/24`)에 속하므로 NB 팩과 함께 다시 정해야 한다.
- 개념 색인 NC 5의 "BGP 이웃 상태"는 시뮬레이터가 세 상태만 보여 주므로 도식 설명이 중심이 된다(빈 곳: BGP 상태 기계와 타이머).
- 빈 곳: `show ip bgp neighbors ... advertised-routes`·`received-routes`. 광고 여부 확인을 상대 장비의 BGP 표로 대신해야 한다.
- 채점 검사 종류에 BGP 이웃 상태 전용 항목이 없다. `show` 정규식으로 충분하지만, 칸 위치가 바뀌면 깨지므로 `bgpNeighbor`(장비, 이웃, 상태) 검사를 넣을지 정한다.
- n2에서 쓰던 NAT(NB 5장)와 공인 대역 BGP 광고를 함께 둘 때 누리마켓 공인 블록 `192.0.2.0/28`이 PAT 주소와 겹치지 않게 NB 팩과 맞춰야 한다.
