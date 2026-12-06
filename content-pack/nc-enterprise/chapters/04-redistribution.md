# 4장. 재분배와 되먹임 차단

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 4 / 전체 12
- 선수: NC 1~3장(OSPF 영역·외부 경로, EIGRP), NB 1장(관리 거리), NB 6장(ACL과 와일드카드)
- 시나리오: 인수한 회사망(EIGRP AS 50)과 누리마켓 본사망(OSPF)을 두 경계 라우터에서 잇는다. 한 경계 라우터가 고장 나도 통신이 유지되게 두 지점에서 상호 재분배하고, 되돌아오는 경로를 막는다
- 분량 목표: 교재 약 30쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-04a-redistribution). route-map·prefix-list·태그·`distribute-list`는 엔진 있음(routing-adv.test.js 'route-map + prefix-list on redistribution, distribute-list in'). 두 지점 재분배의 되먹임은 라우터를 하나씩 차례로 계산해 실제 장비처럼 한 상태로 수렴한다(엔진-수렴 시험 test/engine-convergence.test.js)

## 장의 질문
서로 다른 라우팅 프로토콜을 두 곳에서 이을 때, 경로가 원래 도메인으로 되돌아와 생기는 문제를 어떻게 찾고 막는가?

## 학습 목표
1. 재분배가 무엇을 옮기는지(라우팅 표의 경로) 설명하고 OSPF·EIGRP 각각의 시드 메트릭을 정한다.
2. prefix-list와 route-map을 작성하고 `show route-map`·`show ip prefix-list`의 적중 수로 동작을 확인한다.
3. 경로 태그로 경로의 출신 도메인을 표시하고, 태그를 기준으로 반대 방향 재분배를 막는다.
4. 두 지점 상호 재분배에서 관리 거리 때문에 생기는 되먹임 증상(우회·루프)을 `show ip route`와 `traceroute`로 찾는다.
5. `distance` 조정으로 되먹임을 고치고 고친 근거를 라우팅 표의 AD 값으로 설명한다.

## 새로 설명하는 개념
- **재분배**: 구체적 대상(경계 라우터 R2가 OSPF와 EIGRP 둘 다에 참여하지만 서로의 경로를 넘기지 않는 상태) → 정의(한 라우팅 출처의 경로를 다른 프로토콜의 광고로 옮기는 것, 라우팅 표에 오른 경로만 대상) → 동작 원리(받는 쪽은 외부 경로 `O E2`·`D EX`로 표시, AD 110/170) → 확인(R1·R4 라우팅 표).
- **시드 메트릭**: 다른 프로토콜의 메트릭을 옮길 수 없으므로 재분배할 때 정하는 첫 메트릭. EIGRP는 다섯 값(대역폭·지연·신뢰도·부하·MTU)이 없으면 경로가 광고되지 않고, OSPF는 기본 20(E2)이라는 것까지 설명한다. `subnets` 키워드의 의미도 여기서 다룬다.
- **prefix-list**: 구체적 대상(실습용 임시 블록 10.20.200.0/24만 빼기) → 정의(접두사와 길이 범위로 경로를 고르는 목록) → 동작 원리(순서 번호대로 비교, ge·le 범위, 끝의 암묵적 deny) → 확인(`show ip prefix-list`). 개념 색인은 NC 6에 두었지만 보유 랩이 4장에서 요구하므로 여기서 먼저 설명한다.
- **route-map**: 순서 번호가 있는 match·set 묶음. permit·deny 절, match가 없을 때 전부 일치, 끝의 암묵적 deny를 설명한다. 재분배와 BGP(6장), PBR(8장)에 다시 쓰인다고 예고한다.
- **경로 태그**: 재분배할 때 경로에 붙이는 숫자. OSPF Type 5와 EIGRP 외부 경로에 실려 다른 경계 라우터까지 전달된다는 것을 `show ip ospf database external`의 Tag 칸으로 확인한다.
- **되먹임(라우팅 피드백)**: 두 경계 라우터 중 하나가 넣은 경로를 다른 하나가 반대 방향으로 다시 넣는 현상. AD가 낮은 외부 경로(O E2 110)가 원래 경로(D EX 170)를 밀어내 우회·루프가 생기는 경우와, 태그·`distance`로 막는 방법을 설명한다.

## 준비와 완료 기준
- 준비: 3장 실습. 보유 랩 `nc-04a-redistribution`.
- 완료 기준: `nc-04a`에서 R1에 인수 회사 대역이 태그 90의 `O E2`로, R4에 본사 LAN이 두 경계 라우터를 거치는 `D EX`로 보이고 임시 블록은 보이지 않으며 채점 100%. 되먹임 랩에서 두 경계 라우터의 `traceroute`가 본사를 돌지 않고 `AQ-R1`으로 바로 간다.

## 절 구성
### 4.1 두 도메인을 잇는 방법
인수한 회사망과 본사망을 잇는 세 가지 선택(정적 경로, 한 프로토콜로 통일, 재분배)을 비교하고 재분배를 고른 근거를 쓴다. 경계 라우터 R2의 라우팅 표에 두 프로토콜의 경로가 같이 있지만 반대쪽으로 광고되지 않는 상태를 보인다.
- 핵심 개념: 라우팅 도메인, 경계 라우터
- 확인 명령: `show ip protocols`(두 프로세스)
- 그림 후보: 도식 4-1 OSPF 도메인과 EIGRP 도메인, 경계 라우터 두 대

### 4.2 재분배와 시드 메트릭
EIGRP에 OSPF를 메트릭 없이 재분배하면 아무것도 넘어가지 않는 것을 먼저 보이고, 시드 메트릭을 넣어 `D EX`가 생기는 것을 확인한다. 반대 방향은 `subnets`가 없을 때와 있을 때를 비교한다.
- 핵심 개념: 시드 메트릭, `subnets`, 외부 경로 AD
- 확인 명령: `show ip route eigrp`, `show ip route ospf`
- 그림 후보: 화면 4-1 R4의 `D EX`, 표 4-1 프로토콜별 시드 메트릭 기본값

### 4.3 prefix-list와 route-map으로 고르기
실습용 임시 블록만 빼라는 요구를 prefix-list로 표현하고, route-map에서 match·set을 쓴다. `show route-map`의 시퀀스별 적중 정보로 어느 절이 일했는지 읽는다.
- 핵심 개념: prefix-list ge·le, route-map 절, 암묵적 deny
- 확인 명령: `show ip prefix-list`, `show route-map`
- 그림 후보: 도식 4-2 route-map 판정 흐름, 화면 4-2 `show route-map`

### 4.4 태그로 출신 표시하기
EIGRP → OSPF에 태그 90, OSPF → EIGRP에 태그 110을 붙이고, 반대 방향 route-map 첫 절에서 상대 태그를 deny한다. R1의 `show ip ospf database external` Tag 칸에서 90을 찾는다.
- 핵심 개념: 경로 태그, `match tag`, `set tag`
- 확인 명령: `show ip ospf database external`
- 그림 후보: 도식 4-3 태그가 붙고 걸러지는 지점

### 4.5 되먹임 증상 찾기
EIGRP 쪽 외부 경로(D EX)가 하나 있는 상태에서, 먼저 배운 경계 라우터가 그 경로를 OSPF E2로 넣고 다른 경계 라우터가 그 E2(AD 110)를 자기 원래 경로(D EX, AD 170)보다 골라 본사 쪽으로 돌아가는 과정을 도식으로 설명한다. 태그는 반대 방향 재분배만 막을 뿐 경계 라우터가 OSPF E2를 라우팅 표에 고르는 것은 막지 못한다는 점이 요점이다. 어느 경계 라우터가 먼저 배우는지는 업데이트가 도착하는 순서로 정해지므로, 같은 설정을 넣은 두 라우터 중 한 대만 우회한다. 태그까지 없고 EIGRP 쪽에 되돌아갈 다른 길이 있으면 우회가 루프로 커진다는 것도 덧붙인다. 증상 → 가설 → 확인(`show ip route <대역>`의 "Known via"와 distance) → 원인 → 조치 순서로 쓴다.
- 핵심 개념: 관리 거리 역전, 우회 경로, 루프, 수렴 순서
- 확인 명령: `show ip route <대역>`, `traceroute`(라우터), `tracert`(PC)
- 그림 후보: 도식 4-4 AD 110이 170을 이기는 순간, 화면 4-3 `AQ-B2`의 `traceroute` 우회

### 4.6 distance로 고치기와 설계 원칙
경계 라우터에서 `distance ospf external 171`로 OSPF 외부 경로의 AD를 EIGRP 외부보다 높여 원래 경로가 이기게 한다. 태그와 거리 조정을 함께 쓰는 이유, 한 지점 재분배와 두 지점 재분배의 판단 기준을 정리한다.
- 핵심 개념: `distance ospf external`, 재분배 설계 점검표
- 확인 명령: `show ip route <대역>`(distance 값 확인)
- 그림 후보: 표 4-2 되먹임 대책 비교(태그, distance, 한 지점 재분배)

## 실습
### 실습 4-1 상호 재분배와 태그 필터링 (약 60분) — 랩 `nc-04a-redistribution`
- 상황: 누리마켓 본사 OSPF(R1, 영업 LAN `10.20.10.0/24`, 실습용 임시 블록 `10.20.200.0/24`, 공인 서비스 대역 `192.0.2.0/28`을 E2로 재분배)와 인수 회사 EIGRP AS 50(R4, `10.50.10.0/24`·`10.50.100.0/24`)을 경계 라우터 R2·R3에서 잇는다. 링크는 `10.255.0.0/30`대.
- 하는 일: (R2·R3 전역 설정) prefix-list `NO-TESTNET` → route-map `OSPF-TO-EIGRP`(태그 90 deny, 나머지 태그 110) → route-map `EIGRP-TO-OSPF`(태그 110 deny, 나머지 태그 90) → EIGRP 50에 OSPF 재분배(시드 메트릭, route-map) → OSPF 1에 EIGRP 재분배(subnets, route-map).
- 확인: R1 `show ip ospf database external`의 `10.50.10.0` Tag 90, R4 `show ip route eigrp`에 `D EX 10.20.10.0/24` 다음 홉 두 개, 임시 블록 없음, `show route-map` 적중.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-04a-redistribution)

### 실습 4-2 되먹임 찾기와 거리 조정 (약 45분) — 검증+(`nc-04b-redist-feedback`)
- 상황: 티켓 "인수 회사 경계 라우터 두 대에 실습 4-1과 같은 태그 필터로 상호 재분배를 걸었다. 접속은 모두 되지만 정기 점검에서 `AQ-B2`가 협력사 대역(`10.50.200.0/24`)으로 가는 경로가 바로 옆 `AQ-R1`이 아니라 본사 `HQ-R1`과 `AQ-B1`을 돌아 나가는 것이 보였다."
- 토폴로지: `nc-04a`와 같은 사각형 구조를 누리마켓 이름으로 바꾼다. `HQ-R1`(OSPF) – `AQ-B1`·`AQ-B2`(경계) – `AQ-R1`(EIGRP, `10.50.200.0/24`를 정적 경로로 EIGRP에 재분배해 `D EX`로 광고) + 본사 PC.
- 시작 상태: 두 경계 라우터가 태그 필터(실습 4-1과 같은 route-map)로 상호 재분배하고 있다. 거리 조정은 없다. `AQ-B1`은 `10.50.200.0/24`를 `D EX`(AD 170)로 두고 `AQ-R1`으로 바로 가지만, `AQ-B2`는 `AQ-B1`이 넣은 `O E2`(AD 110)를 골라 `traceroute 10.50.200.1`이 `HQ-R1` → `AQ-B1` → `AQ-R1` 순으로 돈다. 본사 PC의 ping과 `tracert`는 `AQ-B1`을 거쳐 성공한다.
- 하는 일: (AQ-B1·AQ-B2) `traceroute 10.50.200.1`로 두 경로 비교 → (AQ-B1·AQ-B2) `show ip route 10.50.200.0`에서 AQ-B2만 "Known via ospf, distance 110"인 것 확인 → 원인 가설(AD 역전) 기록 → (AQ-B1·AQ-B2) `distance ospf external 171` → 다시 확인 → 장애 기록 작성.
- 확인: 두 경계 라우터의 `10.50.200.0/24`가 `D EX`(AD 170), `AQ-B2`의 `traceroute`가 첫 홉 `AQ-R1`(10.255.0.13)으로 바로 끝남. 한 대에만 거리를 넣으면 넣지 않은 쪽이 다른 쪽의 E2를 골라 다시 우회한다(AQ-B2에만 넣으면 AQ-B1이 우회).
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(코드 근거 `src/ios/config-routing.js` 292행 `distance ospf`). 시험으로 확인한 것: `nc-04a` 정답 + EIGRP 외부 경로 1개에서 먼저 계산되는 `AQ-B1`은 `D EX`, `AQ-B2`는 `O E2`로 우회(저장·불러오기 후에도 같음), 두 경계 라우터에 `distance ospf external 171`을 넣으면 둘 다 `D EX`(AD 170)로 돌아와 `AQ-B2`가 바로 감. 검증+(nc-04b-redist-feedback). 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-04a-redistribution: `config`(R2 prefix-list, R3 route-map 태그 deny), `route`(R1 `O E2` 2개, R4 `D EX` 2개), `show`(R1 Type-5 태그 90, R4 임시 블록 없음, R4 다음 홉 두 개), `ping`(PC-HQ ↔ PC-LAB, 인수 회사 서버 대역·공인 서비스 대역), `ping` expect false(PC-LAB → 임시 블록).
- nc-04b-redist-feedback: `route`(AQ-B1·AQ-B2 `D EX 10.50.200.0/24`), `show`(`AQ-B2` `traceroute 10.50.200.1`의 첫 홉이 10.255.0.13이고 둘째 홉이 목적지, `AQ-B2` `show ip route 10.50.200.0`의 "distance 170", 본사 PC `tracert 10.50.200.1`에 목적지 주소 줄이 있음), `ping`(본사 PC → 10.50.200.1). 거리 조정 대신 다른 정답(예: route-map으로 해당 외부 경로를 받지 않기)도 통과하도록 `config` 검사는 쓰지 않는다.

## 영상
- 강의편(약 10분): 훅(같은 설정의 두 경계 라우터 중 `AQ-B2`의 `traceroute`만 본사를 돌아 나가는 화면) → 두 도메인을 잇는 선택지 → 재분배와 시드 메트릭 → route-map·prefix-list 판정 흐름 도식 → 태그 도식 → AD 110이 170을 이기는 순간 도식 → `distance`로 고친 뒤 `traceroute` 화면 → 정리 한 줄("두 곳에서 넣으면 두 곳에서 막는다")과 5장 예고(회사 밖, ISP와의 경로 교환).
- 실습편(약 10분): 되먹임 랩 초기화 → `AQ-B1`·`AQ-B2`의 `traceroute` 비교로 우회 증상 → 진행자가 먼저 "링크 비용 문제"로 잘못 짚고 EIGRP 메트릭이 같음을 확인 → `AQ-B2` 라우팅 표에서 AD 110 발견 → `AQ-B2`에만 거리를 넣었더니 이번엔 `AQ-B1`이 우회하는 화면 → 두 대 모두 `distance ospf external 171` → `traceroute` 정상 → 채점 100% → `nc-04a` 태그 결과 화면 짧게 → 5장 예고.

## 실제 장비와의 차이
- 실제 장비에서 두 지점 되먹임의 결과는 업데이트가 도착하는 순서(타이밍)로 정해진다. 먼저 배운 경계 라우터가 원래 경로를 지키고 다른 쪽이 E2로 우회한다. 시뮬레이터는 모든 라우터를 한꺼번에 계산해서 수렴하지 않으면 라우터를 호스트 이름순으로 하나씩 다시 계산하므로(`src/engine/l3.js`의 `converge`), 늘 이름이 앞선 경계 라우터(`AQ-B1`)가 이긴다. 실제 장비에서는 재부팅·링크 순서에 따라 이기는 쪽이 바뀔 수 있다는 것을 원고에 밝힌다. 안정 상태가 아예 없는 망(터널 목적지를 터널로 배우는 경우처럼 실제 장비도 진동하는 경우)은 예전처럼 한꺼번에 6회 계산한 상태를 보이고 `net.rt.l3conv.flapping`에 바뀌는 라우터를 남긴다. 시간에 따라 경로가 바뀌는 화면(수십 초마다 바뀌는 진동)은 보이지 않는다.
- 두 ASBR이 같은 E2 경로를 같은 메트릭으로 넣어도 R1은 다음 홉을 하나만 둔다(l3.js 530행). 실제 장비라면 전달 비용이 같을 때 두 경로를 함께 쓴다.
- 보유 랩 `nc-04a`의 시작 토폴로지에서는 태그를 넣지 않아도 라우팅 표가 정답과 같다(저자 실행으로 확인). 태그의 효과를 화면으로 보이려면 실습 4-2처럼 EIGRP 외부 경로가 있어야 한다.
- `distribute-list route-map ... in`은 받지 않는다(`src/ios/config-routing.js` 282행 문법은 prefix·ACL만, 저자 실행으로 확인).

## 확인 문제 후보
- EIGRP에 시드 메트릭 없이 OSPF를 재분배했을 때 R4 라우팅 표가 어떻게 되는지와 이유를 쓴다.
- 주어진 prefix-list와 경로 목록에서 permit되는 경로를 고른다(ge·le 포함).
- route-map 세 절과 경로 세 개가 주어졌을 때 각 경로에 붙는 태그를 쓴다.
- 경계 라우터의 `show ip route` 출력(Known via ospf, distance 110)을 보고 되먹임인지 판정하고 조치를 쓴다.
- 한 지점 재분배와 두 지점 재분배 중 하나를 고르는 판단 기준을 장애 허용과 복잡도로 설명한다.

## 참고 자료
- [1] Cisco, "IP Routing: Protocol-Independent Configuration Guide" 중 Configuring Route Redistribution 절 (원고 쓸 때 URL 확인)
- [2] Cisco, "Redistributing Routing Protocols" 기술 문서 (원고 쓸 때 URL 확인)
- [3] RFC 2328, OSPF Version 2 (AS-external-LSA의 route tag). https://www.rfc-editor.org/rfc/rfc2328

## 열린 문제
- 개념 색인은 route-map·prefix-list를 NC 6에 두었지만 보유 랩 `nc-04a`가 4장에서 요구한다. 색인의 위치를 NC 4로 옮기고 NC 6은 BGP에서의 쓰임만 다루게 바꿀 것을 제안한다. 관리 거리 조정(`distance`)도 색인에 추가가 필요하다.
- 빈 곳: 두 지점 재분배의 시간에 따른 진동. 엔진은 순서를 정해 한 상태로 수렴시키므로 실제 장비에서 드물게 보이는 증상(경로가 수십 초마다 바뀜)은 보일 수 없다.
- 빈 곳: 같은 E2 경로의 ECMP, `distribute-list route-map`.
- 실습 4-2의 시작 상태(AQ-B2 우회)는 엔진의 계산 순서(호스트 이름순)에 기대는 결과다. 장비 이름을 바꾸면 우회하는 쪽이 바뀌므로 이름을 바꿀 때는 과제 문구와 채점(`b2-*`)을 함께 고친다. 저장·불러오기 후에도 같다는 것은 test/labs-nc.test.js와 test/engine-convergence.test.js로 고정했다.
- 정상 상태의 `tracert`에서 경계 라우터 다음 홉이 `*`(Request timed out)로 나온 원인을 확인해야 한다(엔진 쪽 ICMP 시간 초과 응답 문제일 가능성).
