# 7장. BGP 확장: route reflector와 경로 집약

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 7 / 전체 12
- 선수: NC 5장(iBGP 규칙, next-hop-self), NC 6장(경로 속성, prefix-list out)
- 시나리오: 데이터센터에 BGP 라우터 `DC-R2`가 늘어 누리마켓 안의 BGP 라우터가 네 대가 된다. iBGP 풀 메시 대신 `DC-R2`를 route reflector로 세우고, ISP2 쪽으로는 공인 대역을 한 줄로 집약해 알린다
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-07a-bgp-route-reflector). route reflector와 `aggregate-address summary-only`는 엔진 있음(routing-adv.test.js 'BGP: ..., route reflector, aggregate'). 클라이언트·비클라이언트 반사 규칙은 엔진 코드(`src/engine/l3.js` 998~1001행)로 확인했고 비클라이언트끼리의 차단을 따로 시험한 파일은 없다

## 장의 질문
iBGP 라우터가 늘어날 때 모든 쌍을 잇지 않고도 경로를 고루 나누려면, 그리고 바깥에 알리는 경로 수를 줄이려면 어떻게 하는가?

## 학습 목표
1. iBGP 스플릿 호라이즌 규칙에서 풀 메시가 필요한 이유를 설명하고, 라우터 n대일 때 세션 수를 계산한다.
2. route reflector와 클라이언트를 설정하고 반사된 경로를 `show ip bgp`와 `show ip bgp neighbors`로 확인한다.
3. 클라이언트·비클라이언트 사이의 반사 규칙을 표로 정리하고, 클라이언트 지정 누락 장애를 진단한다.
4. `aggregate-address`로 집약 경로를 만들고 `summary-only`가 상세 경로를 억제(`s`)하는 것을 확인한다.
5. 집약 경로에 생기는 Null0 경로와 `as-set` 선택의 의미를 설명한다.

## 새로 설명하는 개념
- **iBGP 풀 메시 문제**: 구체적 대상(누리마켓 BGP 라우터 4대, 각자 3개씩 iBGP를 맺는 그림) → 정의(iBGP로 받은 경로를 다른 iBGP 이웃에 넘기지 않는 규칙 때문에 모든 쌍이 직접 이웃이어야 함) → 동작 원리(세션 수 n(n-1)/2, 라우터 하나 추가 때마다 모든 라우터 설정 변경) → 확인(5장 랩에서 R2–R3 세션을 지웠을 때 사라지는 경로).
- **route reflector**: 클라이언트에게 받은 iBGP 경로를 다른 iBGP 이웃에게 다시 보내 주도록 허용된 라우터. 클라이언트끼리는 이웃을 맺지 않고 RR과만 맺는다. 반사 규칙(클라이언트 → 모두, 비클라이언트 → 클라이언트만, 비클라이언트 → 비클라이언트 안 됨)을 표로 설명한다.
- **ORIGINATOR_ID·CLUSTER_LIST(설명만)**: RR이 여러 대일 때 루프를 막는 속성. 시뮬레이터에 없으므로 도식으로만 다룬다.
- **경로 집약(aggregate-address)**: 구체적 대상(ISP에 /24 세 개 대신 /16 하나) → 정의(BGP 표에 상세 경로가 하나라도 있을 때 상위 접두사를 만드는 명령) → 동작 원리(`summary-only`는 상세 경로에 `s` 표시를 붙여 광고에서 빼고, 자기 라우팅 표에는 Null0 경로를 둠. `as-set`은 상세 경로의 AS 목록을 모아 붙임) → 확인(R2의 `s*>i`, ISP의 `/16` 한 줄).

## 준비와 완료 기준
- 준비: 6장 누리마켓 랩 정답 상태. 보유 랩 `nc-07a-bgp-route-reflector`.
- 완료 기준: `nc-07a`에서 R3·R4가 RR을 통해 서로의 대역을 받고, ISP에는 `10.40.0.0/16` 한 줄만 보이며 채점 100%. 누리마켓 진단 랩에서 BGP 라우터 네 대 모두가 두 ISP의 경로를 받고 ISP2에는 `192.0.2.0/27` 한 줄이 보인다.

## 절 구성
### 7.1 풀 메시가 버거워지는 순간
5장 랩의 iBGP 풀 메시에서 세션 하나를 지우면 경로가 사라지는 것을 다시 보이고, 라우터 수에 따른 세션 수를 표로 계산한다. 누리마켓에 `DC-R2`가 더해질 때 바꿔야 할 설정 줄 수를 세어 본다.
- 핵심 개념: iBGP 스플릿 호라이즌, 세션 수
- 확인 명령: `show ip bgp summary`
- 그림 후보: 표 7-1 라우터 수별 세션 수, 도식 7-1 풀 메시와 RR 구조 비교

### 7.2 route reflector 세우기
`nc-07a`에서 R1을 RR로, R2·R3·R4를 클라이언트로 지정한다. R3의 BGP 표에 R4 대역이 RR을 거쳐 들어오지만 다음 홉은 R4로 남는 것을 확인한다. 클라이언트끼리 이웃이 없음을 `show ip bgp summary`로 확인한다.
- 핵심 개념: RR, 클라이언트, 반사된 경로의 NEXT_HOP
- 확인 명령: `show ip bgp neighbors <주소>`(Route-Reflector Client 줄), `show ip bgp`
- 그림 후보: 화면 7-1 R1의 Route-Reflector Client 표시, 화면 7-2 R3의 반사된 경로

### 7.3 반사 규칙과 클라이언트 지정 누락
클라이언트·비클라이언트 조합 네 가지의 반사 여부를 표로 정리한다. 비클라이언트 두 대가 서로의 경로를 못 받는 상황을 실습 7-2에서 진단할 수 있게 증상(특정 라우터에만 경로 없음)과 확인 순서를 정리한다.
- 핵심 개념: 반사 규칙, 비클라이언트
- 확인 명령: `show ip bgp`(라우터별 비교), `show running-config | section bgp`(RR)
- 그림 후보: 표 7-2 반사 규칙, 도식 7-2 경로가 멈추는 지점

### 7.4 경로 집약
R2에서 `aggregate-address 10.40.0.0 255.255.0.0 summary-only`를 넣고 R2 BGP 표의 `s` 표시, ISP 표의 `/16` 한 줄, R2 라우팅 표의 Null0 경로를 차례로 확인한다. `summary-only`를 뺐을 때 ISP에 상세 경로와 집약 경로가 함께 가는 것도 비교한다.
- 핵심 개념: aggregate-address, summary-only, suppressed, Null0
- 확인 명령: `show ip bgp`(R2·ISP), `show ip route 10.40.0.0`
- 그림 후보: 화면 7-3 R2의 `s*>i`, 화면 7-4 ISP의 `/16`

### 7.5 집약할 때의 판단
집약 경로가 AS_PATH 정보를 잃는다는 점과 `as-set`이 이를 보완하는 방식을 설명한다. `aggregate-address`는 이웃별 명령이 아니라 라우터 전체에 적용되고 집약 경로가 iBGP로도 퍼진다는 점을 짚는다. 6장의 MED 정책(대역별 입구)과 집약이 충돌하는 경우를 들어, 어느 경계 라우터에서 집약하고 prefix-list로 어느 방향에 내보낼지 판단 기준을 정리한다.
- 핵심 개념: as-set, 집약과 경로 제어의 충돌
- 확인 명령: `show ip bgp <집약 접두사>`
- 그림 후보: 표 7-3 집약 적용 위치별 장단점

## 실습
### 실습 7-1 route reflector와 경로 집약 (약 50분) — 랩 `nc-07a-bgp-route-reflector`
- 상황: 누리마켓(AS 64500) 데이터센터 코어 스위치에 라우터 네 대(코어 `10.255.0.0/29`)가 붙어 있다. R1이 route reflector, R2가 ISP1(AS 64501, `203.0.113.0/30`) 경계 라우터다. 데이터센터 대역은 관리 `10.40.99.0/24`(R1), 웹 서버 `10.40.100.0/24`(R3), 주문 서버 `10.40.101.0/24`(R4)이고 R2가 사이트 대역 `10.40.0.0/16`으로 집약한다.
- 하는 일: (R1) R2·R3·R4와 iBGP, 세 이웃을 `route-reflector-client`로 → (R1·R3·R4) 각자 대역 `network` → (R2) ISP와 eBGP, R1에 `next-hop-self` → (R2) `aggregate-address 10.40.0.0 255.255.0.0 summary-only` → PC3 → WEB, PC3 → PC4 ping.
- 확인: R1 `show ip bgp neighbors 10.255.0.3`에 "Route-Reflector Client", R3 `show ip bgp summary`에 이웃 R1 하나, R2 `show ip bgp`의 `s*>i 10.40.100.0/24`, ISP `show ip bgp`에 `10.40.0.0` 한 줄.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-07a-bgp-route-reflector)

### 실습 7-2 RR 클라이언트 지정 누락 진단과 ISP2 집약 (약 45분) — 검증+(`nc-07b-rr-ts`)
- 상황: 티켓 "데이터센터 BGP를 RR 구조로 바꾼 뒤 본사 라우터 `HQ-R1`에 ISP2 경로가 없고, `HQ-R2`에 ISP1 경로가 없음."
- 토폴로지: 6장 누리마켓 정답 + `DC-R2`(RR). BGP 라우터는 `HQ-R1`·`HQ-R2`·`DC-R1`·`DC-R2`, iBGP는 모두 `DC-R2`와만 루프백으로 맺는다. OSPF 영역 0이 루프백을 나른다.
- 시작 상태(주입한 고장): `DC-R2`에서 `DC-R1`만 클라이언트로 지정되어 있고 `HQ-R1`·`HQ-R2`는 비클라이언트. 풀 메시 세션은 이미 지워져 있다.
- 하는 일: (HQ-R1·HQ-R2) `show ip bgp`에서 빠진 경로 확인 → (DC-R2) `show ip bgp neighbors`로 클라이언트 표시 비교 → 규칙 표로 원인 판정 → (DC-R2) 클라이언트 지정 추가 → (HQ-R2) `aggregate-address 192.0.2.0 255.255.255.224 summary-only` → (HQ-R2) 6장에서 건 ISP2 방향 prefix-list에 `192.0.2.0/27` 허용 줄 추가 → (ISP2·ISP1) 결과 확인. 집약 경로는 iBGP로도 퍼져 ISP1에도 /27이 가지만 ISP1은 더 긴 /28을 계속 쓴다는 것을 같이 확인한다.
- 확인: 네 라우터 모두 ISP1·ISP2 경로를 가짐, `DC-R2` `show ip bgp neighbors <HQ-R1 루프백>`에 "Route-Reflector Client", ISP2 `show ip bgp`에 `192.0.2.0/27` 한 줄이고 /28 없음.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(routing-adv.test.js RR·aggregate). 비클라이언트끼리 반사하지 않는 동작은 엔진 코드(l3.js 998~1001행)로만 확인했다. 검증+(nc-07b-rr-ts). 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-07a-bgp-route-reflector: `show`(R1 Route-Reflector Client, R1 iBGP 이웃 3, R3 풀 메시 아님 `absent`, R3 ISP 대역 다음 홉 R2, R2 suppressed, ISP 상세 경로 없음), `route`(R3·R4 반사 경로 `B`, ISP `B 10.40.0.0/16`), `ping`(PC3 → WEB, PC4).
- nc-07b-rr-ts: `show`(DC-R2 `show ip bgp neighbors`의 클라이언트 표시 두 줄, ISP2 `show ip bgp`에 `192.0.2.0/28` 없음 → `absent`), `route`(HQ-R1 ISP2 쪽 대역 `B`, HQ-R2 ISP1 쪽 대역 `B`, ISP2 `B 192.0.2.0/27`), `ping`(본사 PC·데이터센터 서버 → INET).

## 영상
- 강의편(약 10분): 훅(라우터 하나 늘 때마다 고쳐야 하는 iBGP 설정 줄 수가 늘어나는 표) → 스플릿 호라이즌 규칙 → 풀 메시 vs RR 도식 → 반사 규칙 표 → R3의 반사된 경로 실제 화면(다음 홉이 바뀌지 않는 점) → 집약과 `s` 표시 → 정리 한 줄과 8장 예고(목적지가 아니라 출발지로 길을 고르는 법).
- 실습편(약 10분): 진단 랩 초기화 → `HQ-R1`에 ISP2 경로가 없는 증상 → 진행자가 먼저 ISP2 세션을 의심했다가 `HQ-R2`에는 경로가 있음을 확인 → `DC-R2`의 클라이언트 표시 비교 → 규칙 표로 원인 판정 → 수정과 재확인 → ISP2 집약 → 채점 100% → 8장 예고.

## 실제 장비와의 차이
- ORIGINATOR_ID와 CLUSTER_LIST가 없다. RR을 두 대 이상 두는 구성의 루프 방지는 시뮬레이터로 보일 수 없다. `bgp cluster-id`는 설정 줄로 저장만 한다(`src/ios/config-routing.js` 395행).
- BGP는 최적 경로 하나만 라우팅 표에 올린다. `maximum-paths`는 저장만 하고 쓰지 않는다(config-routing.js 321행, l3.js 1053행에서 다음 홉 하나만 설치).
- `show ip bgp neighbors`는 상태·route-map·주고받은 경로 수 정도만 보여 준다(`src/ios/show-routing.js` 165행). 실제 장비의 타이머·메시지 통계 칸은 없다.

## 확인 문제 후보
- iBGP 라우터 6대를 풀 메시로 잇는 세션 수와 RR 하나를 둘 때의 세션 수를 계산한다.
- 클라이언트·비클라이언트 조합 표를 채우고, 실습 7-2의 증상이 어느 칸에서 나왔는지 짚는다.
- 반사된 경로의 NEXT_HOP이 RR 주소가 아닌 이유와, 그 때문에 필요한 IGP 조건을 쓴다.
- `summary-only`가 있을 때와 없을 때 ISP의 BGP 표를 예측한다.
- 집약 경로가 Null0 경로를 만드는 이유를 설명한다.

## 참고 자료
- [1] RFC 4456, BGP Route Reflection: An Alternative to Full Mesh Internal BGP (IBGP). https://www.rfc-editor.org/rfc/rfc4456
- [2] RFC 4271, A Border Gateway Protocol 4 (BGP-4) 9.2.2.2절 Aggregating Routing Information. https://www.rfc-editor.org/rfc/rfc4271
- [3] RFC 4632, Classless Inter-domain Routing (CIDR). https://www.rfc-editor.org/rfc/rfc4632

## 열린 문제
- 빈 곳: ORIGINATOR_ID·CLUSTER_LIST와 RR 이중화, BGP 다중 경로(`maximum-paths`). 데이터센터 RR을 두 대로 두는 설계 실습을 쓰려면 필요하다.
- `DC-R2`와 데이터센터 BGP 구성은 이 팩의 제안이다. 집약 `192.0.2.0/27`은 6장에서 제안한 두 /28을 합친 값이다.
