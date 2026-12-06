# 11장. IPv6 라우팅: OSPFv3

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 11 / 전체 12
- 선수: NA 9장(IPv6 주소, 링크 로컬, SLAAC, 이중 스택), NB 1장(정적 경로), NC 1장(OSPF 다중 영역), NC 8장(조건부 기본 경로 전파)
- 시나리오: 두 ISP가 모두 IPv6 블록을 내주었다. 누리마켓은 IPv4는 그대로 두고 본사 사내망에 IPv6를 더한다(이중 스택). IPv6도 IPv4와 같은 원칙으로, 평소에는 ISP1, ISP1이 끊기면 ISP2로 나가야 한다
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-11a-ipv6-ospfv3). OSPFv3 `default-information originate`와 metric은 엔진 있음(ipv6.test.js 256행 'default-information originate gives OE2 default; EIGRP for IPv6'), IPv6 정적 기본 경로·플로팅 경로는 엔진 있음(ipv6.test.js 162행). OSPFv3 영역 종류·요약·인증은 빈 곳

## 장의 질문
IPv6를 켜면 라우팅 프로토콜도 새로 배워야 하는가? OSPFv2에서 익힌 영역·ABR·기본 경로 전파가 OSPFv3에서는 무엇이 같고 무엇이 다른가?

## 학습 목표
1. OSPFv2와 OSPFv3의 차이(인터페이스 단위 설정, 링크 로컬 주소 이웃, 32비트 라우터 ID)를 설명한다.
2. OSPFv3로 두 영역을 구성하고 `show ipv6 ospf neighbor`, `show ipv6 route ospf`로 O·OI 경로를 확인한다.
3. IPv6 라우팅 표에서 다음 홉이 링크 로컬 주소로 표시되는 이유를 설명한다.
4. 두 경계 라우터에서 `default-information originate metric`으로 IPv6 기본 경로의 평소 출구와 예비 출구를 정한다.
5. IPv6 정적 기본 경로를 출구 인터페이스와 다음 홉을 함께 쓰는 형태로 넣고, 출구 장애 때 사내 기본 경로가 바뀌는 것을 확인한다.

## 새로 설명하는 개념
- **OSPFv3**: 구체적 대상(n3 본사 라우터에 IPv6 주소를 넣었는데 다른 층으로 IPv6 ping이 안 되는 상황) → 정의(IPv6 경로를 나르는 OSPF, 동작 틀은 OSPFv2와 같음) → 동작 원리(`network` 대신 인터페이스에서 `ipv6 ospf <번호> area <번호>`, 이웃은 링크 로컬 주소로 맺음, IPv4 주소가 없으면 라우터 ID를 직접 넣어야 함) → 확인(`show ipv6 ospf neighbor`, `show ipv6 protocols`, `show ipv6 ospf interface brief`).
- **IPv6 라우팅 표 읽기**: 코드(C, L, S, O, OI, OE2, ND)와 다음 홉의 FE80:: 주소, `::/0` 기본 경로가 RA로 들어온 ND 경로와 어떻게 다른지 설명한다.
- **OSPFv3 기본 경로 전파**: 8장의 IPv4 동작과 같다. `default-information originate`(always 없음)는 자기 표에 OSPF가 아닌 `::/0`이 있을 때만 광고하고, `metric`으로 출구 우선순위를 정한다.
- **IPv6 정적 경로의 다음 홉 형태**: 다음 홉만 쓴 재귀 정적 경로는 다른 경로로 다음 홉이 해석되면 출구가 끊겨도 표에 남을 수 있다. 출구 인터페이스와 다음 홉을 함께 쓰는 형태가 안전한 이유를 설명한다.

## 준비와 완료 기준
- 준비: 10장까지의 누리마켓 상태. 보유 랩 `nc-11a-ipv6-ospfv3`.
- 완료 기준: `nc-11a`에서 OSPFv3 이웃 FULL, OI 경로, SLAAC 주소와 IPv6 ping, IPv4 유지로 채점 100%. 누리마켓 랩에서 `HQ-D1`의 `::/0`이 평소 `HQ-R1` 쪽 OE2 [110/10], `HQ-R1`의 ISP1 링크가 끊기면 `HQ-R2` 쪽 OE2 [110/50]으로 바뀐다.

## 절 구성
### 11.1 이중 스택으로 시작하기
IPv4 OSPF가 도는 망에 IPv6 주소만 넣으면 직접 연결된 대역까지만 통신되는 것을 보인다. `ipv6 unicast-routing`의 역할과 이중 스택에서 두 라우팅 표가 따로 돈다는 점을 정리한다.
- 핵심 개념: 이중 스택, `ipv6 unicast-routing`
- 확인 명령: `show ipv6 interface brief`, `show ipv6 route`
- 그림 후보: 도식 11-1 IPv4·IPv6 두 표가 나란히 도는 라우터

### 11.2 OSPFv3 켜기
`ipv6 router ospf 1`에 라우터 ID를 넣고 인터페이스마다 영역을 지정한다. OSPFv2와의 설정 차이를 표로 비교하고, 이웃이 링크 로컬 주소로 맺어지는 것을 확인한다.
- 핵심 개념: 인터페이스 단위 설정, 링크 로컬 이웃, 라우터 ID
- 확인 명령: `show ipv6 ospf neighbor`, `show ipv6 ospf interface brief`, `show ipv6 protocols`
- 그림 후보: 표 11-1 OSPFv2와 OSPFv3 설정 비교, 화면 11-1 `show ipv6 ospf neighbor`

### 11.3 다중 영역과 경로 코드
영역 0과 1로 나누고 ABR이 만든 OI 경로를 읽는다. 다음 홉이 FE80::로 보이는 이유와 그 주소가 어느 장비의 것인지 찾는 방법을 설명한다.
- 핵심 개념: O·OI 경로, ABR, 링크 로컬 다음 홉
- 확인 명령: `show ipv6 route ospf`, `show ipv6 interface <인터페이스>`
- 그림 후보: 화면 11-2 OI 경로와 FE80:: 다음 홉

### 11.4 IPv6 기본 경로와 두 출구
경계 라우터에 IPv6 정적 기본 경로를 넣고 OSPFv3로 전파한다. 두 출구의 metric 차이로 평소 출구를 정하고, 출구 링크 장애 때 사내 라우터의 `::/0`이 바뀌는 것을 확인한다. 재귀 정적 경로가 다른 출구의 기본 경로로 해석되어 남는 함정을 보인다.
- 핵심 개념: `default-information originate metric`, OE2 `::/0`, 정적 경로 다음 홉 형태
- 확인 명령: `show ipv6 route ::/0`, `show ipv6 route static`
- 그림 후보: 도식 11-2 IPv6 이중 출구, 화면 11-3 장애 전후 `HQ-D1` 라우팅 표

### 11.5 EIGRPv6와 재분배는 어디까지
EIGRP for IPv6의 설정 모양(인터페이스 단위, 라우터 ID 필수)을 짧게 보이고, IPv6에서 프로토콜 사이 재분배의 원칙은 4장과 같다는 점만 정리한다.
- 핵심 개념: EIGRP for IPv6(설명만), IPv6 재분배(설명만)
- 확인 명령: `show ipv6 eigrp neighbors`(선택)
- 그림 후보: 없음

## 실습
### 실습 11-1 이중 스택과 OSPFv3 다중 영역, SLAAC (약 45분) — 랩 `nc-11a-ipv6-ospfv3`
- 상황: 누리마켓이 IPv4(OSPFv2)로 운영 중인 본사–부산 망에 IPv6를 더한다. 부산 R1(영업 LAN `2001:db8:30:10::/64`, R1–R2 회선 `2001:db8:ff:1::/64`)은 영역 30, R2–R3 회선 `2001:db8:ff:2::/64`, R2 루프백 `2001:db8::20:2/128`, 본사 서버 LAN `2001:db8:20:100::/64`는 영역 0이다.
- 하는 일: 세 라우터 `ipv6 unicast-routing` → 표대로 IPv6 주소와 링크 로컬 fe80::1·fe80::3 → `ipv6 router ospf 1`과 라우터 ID → 인터페이스별 영역 0·30, LAN은 passive.
- 확인: R2 `show ipv6 ospf neighbor`의 10.0.30.1·10.0.20.3 FULL, R2 `show ipv6 protocols`의 Area border router, R1·R3의 OI 경로, PC `ipv6config`의 SLAAC 주소와 게이트웨이 FE80::1, PC → SRV IPv6 ping과 IPv4 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-11a-ipv6-ospfv3)

### 실습 11-2 누리마켓 IPv6 이중 출구 (약 40분) — 검증+(`nc-11b-ipv6-exit`)
- 상황: 티켓 "IPv6 개통. 평소 ISP1, ISP1 장애 시 ISP2로 나가야 함. 시험 중 ISP1 회선을 뽑았더니 IPv6만 안 나감."
- 토폴로지: `HQ-R1`(ISP1), `HQ-R2`(ISP2), `HQ-D1`(사내), `ISP1`·`ISP2`, 사내 PC 하나와 ISP 너머 IPv6 서버 하나. 사내 대역은 SERIES 5절 계획(부서 `2001:db8:20:v::/64`, 장비 간 링크 `2001:db8:ff::/48`)을 쓰고, SERIES에 ISP IPv6 대역이 없으므로 ISP 링크 2001:db8:e1::/64·2001:db8:e2::/64는 문서용 대역으로 만든 제안 값이다.
- 시작 상태: OSPFv3 영역 0 구성 완료. `HQ-R1`의 기본 경로는 다음 홉만 쓴 `ipv6 route ::/0 2001:db8:e1::1`, `HQ-R1`·`HQ-R2` 모두 metric 없이 `default-information originate`.
- 하는 일: `HQ-D1`에서 `::/0` 경로 두 개 확인 → (HQ-R1·HQ-R2) metric 10·50으로 평소 출구 정하기 → (연습) `HQ-R1` ISP1 쪽 인터페이스 shutdown → `HQ-R1` `show ipv6 route static`에서 기본 경로가 남아 있는 것과 `HQ-D1`이 여전히 `HQ-R1`을 쓰는 것 확인 → 기본 경로를 `ipv6 route ::/0 GigabitEthernet0/0 2001:db8:e1::1` 형태로 고치기 → 다시 장애를 만들어 `HQ-D1`이 `HQ-R2`로 바뀌는 것 확인 → 복구.
- 확인: 평소 `HQ-D1` `show ipv6 route ospf`의 `OE2 ::/0 [110/10]`, 장애 중 `[110/50]`과 `HQ-R2` 쪽 인터페이스, 사내 PC → IPv6 서버 ping.
- 원상복구: 랩 다시 불러오기. 채점은 장애를 푼 상태에서 하고, 전환은 failover 검사(망 복사본에서 `HQ-R1` Gi0/0 shutdown 뒤 `HQ-D1`의 `::/0 [110/50]`과 ping)로 본다.
- 엔진: 검증+(nc-11b-ipv6-exit). 엔진 있음(ipv6.test.js 256행의 OE2 기본 경로). 정적 경로가 없으면 광고를 멈추는 조건(`src/engine/l3v6.js` 411~413행)과 두 출구 전환, 다음 홉만 쓴 정적 경로가 다른 출구의 OE2 기본 경로로 해석되어 남는 동작(l3v6.js 172~176행, 579행)은 저자가 실행해 확인했다. 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-11a-ipv6-ospfv3: `show`(`show ipv6 interface brief`의 주소와 링크 로컬, `show ipv6 ospf neighbor` FULL, `show ipv6 protocols`의 ABR, `show ipv6 route`의 OI·O 경로, passive 인터페이스, PC `ipv6config`), `ping`(PC → SRV IPv6, SRV → R2 루프백, PC → SRV IPv4).
- nc-11b-ipv6-exit: `config`(`HQ-R1` `ipv6 route ::/0 GigabitEthernet0/1 2001:db8:e1::1`, 두 경계 라우터의 `default-information originate metric`), `show`(`HQ-D1` `show ipv6 route ospf`에 `OE2 ::/0 [110/10]`), `ping`(사내 PC → ISP 너머 IPv6 서버). 장애 중 전환은 8장과 같이 자가 점검표로 확인한다.

## 영상
- 강의편(약 10분): 훅(IPv4 ping은 되는데 같은 장비로 IPv6 ping만 안 되는 화면) → 이중 스택에서 표가 둘이라는 점 → OSPFv2와 OSPFv3 설정 비교 표 → 링크 로컬 다음 홉 읽기 → 두 출구의 IPv6 기본 경로 도식 → 재귀 정적 경로 함정 화면 → 정리와 12장 예고(지사 간 음성).
- 실습편(약 10분): 랩 `nc-11a` 주소·OSPFv3 설정 → 이웃과 OI 경로 → PC SLAAC 확인과 ping → 채점 100% → 실습 11-2 ISP1 장애 때 IPv6만 안 나가는 화면, 정적 경로 수정 후 전환 화면 → 12장 예고.

## 실제 장비와의 차이
- OSPFv3에 영역 종류(stub, NSSA), 영역 요약(`area range`), 인증, `summary-prefix`가 없다. `router ospfv3` 주소 계열 문법도 받지 않고 `ipv6 router ospf` 방식만 쓴다(저자 실행으로 확인).
- OSPFv3 재분배는 static과 connected만 받는다(`src/ios/config6.js` 109행). EIGRPv6를 OSPFv3로 재분배하는 실습은 할 수 없다.
- `show ipv6 ospf database`가 없다(저자 실행으로 확인). OSPFv3 LSA 종류(Link LSA, Intra-Area-Prefix LSA)는 설명만 한다.
- 다음 홉만 쓴 정적 경로의 재귀 해석 규칙은 실제 장비에서도 플랫폼과 버전에 따라 다르다. 영상에서는 "출구 인터페이스와 다음 홉을 함께 쓴다"는 권장만 말하고 실제 장비 동작은 원고 쓸 때 문서로 확인한다.
- IPv6 정적 경로에 `track`을 붙일 수 없다(`src/ios/config6.js`에 track 문법 없음). IP SLA로 IPv6 출구를 감시하는 실습은 하지 않는다.

## 확인 문제 후보
- OSPFv3에서 라우터 ID를 직접 넣어야 하는 경우를 쓴다.
- IPv6 라우팅 표의 다음 홉이 FE80::로 보이는 이유와 그 주소가 바뀌는 경우를 쓴다.
- OSPFv2의 `network 10.0.0.0 0.255.255.255 area 0`에 해당하는 OSPFv3 설정 방식을 설명한다.
- 실습 11-2에서 다음 홉만 쓴 기본 경로가 ISP1 장애 뒤에도 남은 이유를 경로 해석 순서로 설명한다.
- `default-information originate always`를 두 경계 라우터에 모두 넣으면 무엇이 문제인지 쓴다.

## 참고 자료
- [1] RFC 5340, "OSPF for IPv6", https://www.rfc-editor.org/rfc/rfc5340
- [2] RFC 7868, "Cisco's Enhanced Interior Gateway Routing Protocol (EIGRP)", https://www.rfc-editor.org/rfc/rfc7868 (EIGRP for IPv6 참고)
- [3] Cisco, "IPv6 Routing: OSPFv3 Configuration Guide" (원고 쓸 때 URL 확인)
- [4] Cisco, "IPv6 Routing: Static Routing" 구성 문서 (원고 쓸 때 URL 확인)

## 열린 문제
- 빈 곳: OSPFv3 영역 종류·요약·인증, `show ipv6 ospf database`. 1·2장에서 익힌 내용을 IPv6로 옮겨 보는 실습을 만들 수 없다.
- 빈 곳: IPv6 정적 경로 track, OSPFv3로의 EIGRPv6·OSPF 재분배.
- 다음 홉만 쓴 정적 경로가 남는 동작이 실제 장비와 같은지 확인이 필요하다. 다르면 실습 11-2의 함정 부분을 빼고 metric 설정만 남긴다.
- SERIES 주소 계획에 ISP의 IPv6 대역과 사내 링크 IPv6 주소가 없다. 2001:db8:e1::/64 등은 제안 값이다.
- NB는 IPv6 라우팅을 다루지 않는다(nb-routing/OUTLINE.md 8절 5). n2에서 IPv6가 본사 안에서만 쓰였다면 이 장이 사내 IPv6 라우팅과 외부 연결을 한꺼번에 처음 다루므로, 11.1절에서 NA 9장 내용을 한 쪽 분량으로 되짚는다.
