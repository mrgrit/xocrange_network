# 2장. OSPF NSSA와 virtual-link

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 2 / 전체 12
- 선수: NC 1장(영역, ABR, LSA 종류, stub)
- 시나리오: 누리마켓 부산 물류센터에 OSPF를 쓰지 않는 설비망 컨트롤러가 들어온다. 영역 30을 NSSA로 바꾸고 설비 대역을 들인다. 영역 0에 직접 붙지 못한 임시 구간은 virtual-link로 잇는다
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-02a-ospf-nssa-vlink). NSSA N2 → E2 변환, virtual-link, ASBR 요약은 엔진 있음(routing-adv.test.js 'OSPF NSSA (N2 inside, E2 outside), virtual link, ASBR summary')

## 장의 질문
외부 경로를 막아 둔 영역 안에서 외부 경로를 새로 들여야 할 때, 그리고 영역 0에 붙을 수 없는 영역이 생겼을 때 OSPF는 어떻게 하는가?

## 학습 목표
1. ASBR이 무엇이고 어떤 LSA를 만드는지 설명하고 `show ip ospf`의 ASBR 표시로 확인한다.
2. NSSA를 설정하고 Type 7 LSA가 ABR에서 Type 5로 바뀌는 과정을 `O N2`와 `O E2` 코드, `show ip ospf database nssa-external`로 추적한다.
3. NSSA의 기본 경로 선택지(`default-information-originate`, `no-summary`)를 비교해 고른다.
4. ASBR에서 `summary-address`로 외부 경로를 요약한다.
5. 영역 0에 닿지 않는 영역을 virtual-link로 잇고 `show ip ospf virtual-links`로 상태를 판정한다.

## 새로 설명하는 개념
- **ASBR**: 구체적 대상(부산 설비망 대역을 정적 경로로 아는 `BS-R2`) → 정의(OSPF 밖의 경로를 OSPF로 들이는 라우터) → 동작 원리(Type 5 생성, 다른 영역에서는 ABR이 만든 Type 4로 ASBR 위치를 안다) → 확인(`show ip ospf`의 "autonomous system boundary router" 줄). 재분배 일반 원리는 4장에서 설명한다고 예고만 한다.
- **Type 4 LSA**: ASBR 요약 LSA. 시뮬레이터에 해당 절이 없으므로 도식으로만 설명한다(설명만).
- **NSSA와 Type 7 LSA**: stub의 장점(Type 5 차단)을 유지하면서 영역 안 ASBR의 외부 경로만 Type 7로 들이는 영역. ABR이 Type 7을 Type 5로 바꿔 백본에 넣는다는 것까지 설명하고, `O N1/N2`와 `O E1/E2`의 대응을 표로 정리한다.
- **E1과 E2(N1과 N2)**: 외부 메트릭만 쓰는 E2와 내부 비용을 더하는 E1의 차이를 라우팅 표 메트릭 값으로 비교한다(`set metric-type type-1`은 4장에서 다시 쓴다).
- **virtual-link**: 구체적 대상(데이터센터 영역 40 뒤에 붙은 대전 영역 60) → 정의(통과 영역을 지나는 영역 0의 논리 링크) → 동작 원리(양 끝 ABR이 서로의 라우터 ID를 지정, 통과 영역은 stub일 수 없음) → 확인(`show ip ospf virtual-links`의 "is up").

## 준비와 완료 기준
- 준비: 1장 누리마켓 랩 정답 상태. 보유 랩 `nc-02a-ospf-nssa-vlink`.
- 완료 기준: `nc-02a`에서 R2에 `O N2 10.30.200.0/24`, R1에 `O E2 10.30.200.0/24`, virtual-link 양쪽 up, PC5 → 10.30.200.1 ping 성공, 채점 100%. 누리마켓 랩에서 `HQ-R1`에 설비 대역이 요약된 `O E2` 한 줄로 보인다.

## 절 구성
### 2.1 ASBR과 외부 경로
1장 실습에서 R3이 만든 `O E2`를 다시 꺼내 "누가 만들었고 어디까지 퍼졌나"를 묻는다. ASBR의 정의, Type 5와 Type 4의 관계, E1·E2의 메트릭 차이를 설명한다. `show ip ospf database external`의 광고 라우터 칸과 태그 칸을 읽는다.
- 핵심 개념: ASBR, Type 4·5, E1·E2
- 확인 명령: `show ip ospf`(ASBR 줄), `show ip ospf database external`
- 그림 후보: 도식 2-1 ASBR·ABR·Type 4/5의 관계, 표 2-1 E1·E2 메트릭 계산

### 2.2 stub으로는 안 되는 지사
부산 영역을 stub으로 둔 채 설비 대역을 재분배하면 실제 장비에서는 Type 5가 만들어지지 않아 본사에 보이지 않는다는 것을 stub 정의에서 끌어낸다. NSSA가 이 모순을 푸는 방식(Type 7)을 도식으로 보인다. 시뮬레이터도 stub 영역 안 라우터의 재분배 경로를 Type 5로 내보내지 않으므로(`src/engine/l3.js` ospf 외부 경로 처리, test/engine-routing.test.js) 실습 2-2 시작 상태에서 `BS-R2`에 재분배만 넣어 `HQ-R1`에 경로가 없는 것을 화면으로 보이고 NSSA로 넘어간다.
- 핵심 개념: NSSA, Type 7
- 확인 명령: `show ip ospf database nssa-external`
- 그림 후보: 도식 2-2 Type 7 → Type 5 변환 지점

### 2.3 NSSA 설정과 N2 → E2 변환 추적
`area 30 nssa`를 ABR과 영역 안 라우터에 넣고 R3에서 정적 경로를 재분배한다. 같은 대역이 영역 30 안의 R2에서는 `O N2`, 백본의 R1과 다른 영역의 R5에서는 `O E2`로 보이는 것을 차례로 확인한다. Type 5 절의 광고 라우터가 ABR로 바뀌어 보이는 점을 짚는다.
- 핵심 개념: NSSA 변환 ABR, N2·E2
- 확인 명령: `show ip route ospf`(R2·R1·R5 비교)
- 그림 후보: 화면 2-1 R2의 Type-7 절, 화면 2-2 R1의 `O E2`

### 2.4 NSSA의 기본 경로와 ASBR 요약
NSSA는 기본 경로를 자동으로 받지 않는다는 점에서 출발해 `default-information-originate`(O*N2)와 `no-summary`(O*IA)의 차이를 비교한다. 설비 대역이 여러 개일 때 ASBR에서 `summary-address`로 한 줄로 묶고 ASBR에 생기는 폐기 경로를 확인한다.
- 핵심 개념: totally NSSA, `O*N2`, ASBR 요약
- 확인 명령: `show ip route 0.0.0.0`, `show ip route <요약 대역>`
- 그림 후보: 표 2-2 NSSA 선택지별 기본 경로 코드

### 2.5 virtual-link
영역 60이 영역 40 뒤에 붙어 본사와 통신이 안 되는 상태를 먼저 보이고(`O IA`가 없음), 원인을 "모든 영역은 영역 0에 붙는다" 규칙에서 찾는다. 양쪽 ABR에 `area 40 virtual-link`를 넣고 상태와 경로를 확인한 뒤, 영구 해법은 재설계라는 판단 근거를 정리한다.
- 핵심 개념: 통과 영역, virtual-link의 끝점(라우터 ID)
- 확인 명령: `show ip ospf virtual-links`
- 그림 후보: 도식 2-3 영역 60 → 40 → 0 경로, 화면 2-3 virtual-link up

## 실습
### 실습 2-1 NSSA와 virtual-link (약 50분) — 랩 `nc-02a-ospf-nssa-vlink`
- 상황: 부산 물류센터 영역 30(R2–R3)에 OSPF를 쓰지 않는 설비 라우터 R6(설비망 `10.30.200.0/24`·`10.30.201.0/24`)이 있고, 새로 연 대전 지사(R5, 영역 60)가 데이터센터 영역 40(R1–R4) 뒤에 붙어 있다. 링크는 `10.255.0.0/30`대, 본사 서버 `10.20.100.20`, 대전 PC `10.60.10.10`, 라우터 ID는 `10.0.s.n` 형식이다.
- 하는 일: (R2·R3) `area 30 nssa` → (R3) 설비 대역 정적 경로 2개와 `redistribute static subnets` → (R2·R1·R5) 코드 비교 → (R1·R4) `area 40 virtual-link` → (PC5) 본사 서버와 설비 대역 ping.
- 확인: R2 `show ip ospf database nssa-external`에 광고 라우터 10.0.30.1, R1 `show ip ospf virtual-links`에 "to router 10.0.40.1 is up", R5에 `O IA 10.20.100.0/24`와 `O E2 10.30.201.0/24`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-02a-ospf-nssa-vlink)

### 실습 2-2 부산 설비망 NSSA와 ASBR 요약 (약 45분) — 검증+(`nc-02b-busan-nssa`)
- 상황: 부산 물류센터에 분류기 설비 컨트롤러(OSPF 미지원)가 들어와 설비 대역 두 개(`10.30.200.0/24`, `10.30.201.0/24`)를 본사 관제 서버가 봐야 한다. 지사 라우터의 경로는 계속 작게 유지해야 한다.
- 토폴로지: `HQ-R1`(영역 0) – `BS-R1`(ABR, 영역 0/30) – `BS-R2`(영역 30, 설비 컨트롤러 `FAC`와 직결) + 본사 관제 서버, 부산 PC.
- 시작 상태: 영역 30은 1장에서 정한 totally stubby. `FAC`는 기본 경로만 가진 라우터로 이미 설정되어 있다.
- 하는 일: (BS-R1·BS-R2) 영역 30을 `nssa no-summary`로 바꾼다 → (BS-R2) 설비 대역 정적 경로와 재분배 → (BS-R2) `summary-address 10.30.200.0 255.255.254.0` → (HQ-R1·BS-R1·BS-R2) 코드와 줄 수 비교.
- 확인: `BS-R1`에 `O N2 10.30.200.0/23`, `HQ-R1`에 `O E2 10.30.200.0/23`이고 /24 두 줄은 없음, `BS-R2`의 OSPF 경로는 기본 경로 한 줄뿐(자신이 만든 N2는 자기 표에 없다), 부산 PC → `10.30.201.1` ping 성공, 관제 서버 → `10.30.200.1` ping 성공.
- 원상복구: 랩 다시 불러오기. 정답 상태를 4장 누리마켓 랩이 이어받는다.
- 엔진: 검증+(nc-02b-busan-nssa). stub 영역 그대로 재분배하면 실제 장비처럼 Type 5가 생기지 않아 `HQ-R1`에 경로가 없고 관제 서버 ping이 실패한다(틀린 답 시험이 `n2`·`e2`·ping 실패를 확인). 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-02a-ospf-nssa-vlink: `config`(R3 `area 30 nssa`), `route`(R2 `O N2` 2개, R1 `O E2`, R5 `O IA`·`O E2`, R1 `O IA 10.60.10.0/24`), `show`(R2 Type-7 절의 광고 라우터, R1·R4 virtual-link up), `ping`(PC5 → SRV, PC5 → 10.30.200.1, SRV → 10.30.201.1).
- nc-02b-busan-nssa: `route`(BS-R1 `O N2 10.30.200.0/23`, HQ-R1 `O E2 10.30.200.0/23`, BS-R2 `O*IA 0.0.0.0/0`), `show`(HQ-R1 `show ip route ospf`에 `10.30.20[01].0/24` 없음, BS-R1 `show ip ospf database nssa-external`), `config`(BS-R2 `summary-address`), `ping`(관제 서버 → 10.30.200.1).

## 영상
- 강의편(약 10분): 훅(stub으로 둔 지사에 설비 대역을 재분배했는데 본사에서 안 보이는 상황. 시뮬레이터에서도 같은 증상이 나오므로 실제 화면으로 보인다) → ASBR·Type 5·Type 4 도식 → stub의 모순 → NSSA와 Type 7 → R2의 `O N2`와 R1의 `O E2`를 나란히 보는 실제 화면 → virtual-link 도식 → 정리 한 줄("virtual-link는 응급 처치")과 3장 예고(인수한 회사가 쓰는 EIGRP).
- 실습편(약 10분): 랩 `nc-02a` 초기화 → PC5 → SRV ping 실패부터 확인 → R3만 NSSA로 바꿔 이웃이 끊기는 실패 → 되감기, R2에도 넣기 → 재분배 후 R2·R1·R5 코드 비교 → virtual-link 양쪽 설정과 `show ip ospf virtual-links` → ping → 채점 100% → 부산 설비망 실습 예고.

## 실제 장비와의 차이
- Type-5 절의 광고 라우터는 NSSA에서 온 경로일 때 변환 ABR의 ID로 바꿔 보여 준다(`src/ios/show-routing.js` 286행). 실제 장비도 변환 ABR이 Type 5를 만들지만, 시뮬레이터는 LSA를 만들지 않고 표시만 바꾼다.
- Type 4(ASBR Summary) 절이 없다(show-routing.js 238~291행에 해당 출력 없음).
- stub 영역 안 라우터가 재분배를 설정하면 시뮬레이터는 외부 경로를 어디에도 내보내지 않지만 `show ip ospf`의 ASBR 표시는 그대로 남는다. 실제 장비의 표시는 원고 쓸 때 장비로 확인한다.
- `area ... nssa translate type7 ...` 같은 변환 옵션은 받지 않는다(config.js 624행의 `area` 문법에 없음, 저자 실행으로 확인). 전달 주소(forwarding address) 동작도 없다.
- virtual-link는 hello·타이머 없이 양쪽 설정이 맞으면 바로 up이다(l3.js 358행 부근 virtual links 계산).

## 확인 문제 후보
- 같은 대역이 R2에서 `O N2`, R1에서 `O E2`로 보이는 이유를 LSA 종류로 설명한다.
- NSSA 영역의 내부 라우터가 기본 경로를 받으려면 어떤 설정 두 가지 중 무엇을 고를지, 각각의 라우팅 표 코드로 답한다.
- `show ip ospf virtual-links`가 down일 때 확인할 것(라우터 ID, 통과 영역 번호, 통과 영역 종류)을 순서대로 쓴다.
- E1과 E2 경로가 같이 있을 때 라우터가 어느 것을 고르는지와 메트릭 계산을 쓴다.
- ASBR 요약을 넣은 뒤 ASBR 자신의 라우팅 표에 생기는 경로를 예측한다.

## 참고 자료
- [1] RFC 2328, OSPF Version 2 (virtual link, AS external). https://www.rfc-editor.org/rfc/rfc2328
- [2] RFC 3101, The OSPF Not-So-Stubby Area (NSSA) Option. https://www.rfc-editor.org/rfc/rfc3101
- [3] Cisco, "IP Routing: OSPF Configuration Guide" 중 NSSA 절 (원고 쓸 때 URL 확인)

## 열린 문제
- (해결, 2026-12-06) stub 영역 안 ASBR의 외부 경로 차단. 엔진이 고쳐져 2.2절을 "stub에서 재분배 → 본사에 안 보임 → NSSA로 바꿈"의 시연으로 바꾸었다.
- 개념 색인은 E1·E2 구분을 따로 적지 않았다. 2장에 두는 것으로 색인 보강을 제안한다.
- Type 4 LSA와 LSA 상세 출력이 없어 2.1절은 도식 위주가 된다(빈 곳: OSPF LSDB 상세 출력, 1장과 같은 항목).
- 설비망 `10.30.200.0/23`은 SERIES.md 5절 주소 계획에 들어갔다. 장비 이름 `BS-R2`·`FAC`는 이 팩에서 정한 가칭이다. 보유 랩 `nc-02a`도 같은 설비망 대역(`10.30.200.0/24`·`10.30.201.0/24`, 요약은 하지 않음)을 쓰므로 실습 2-2와 대역이 겹친다. 2-2는 ASBR 요약과 `no-summary`가 새로 하는 일이다.
