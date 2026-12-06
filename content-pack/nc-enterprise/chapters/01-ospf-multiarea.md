# 1장. OSPF 다중 영역과 stub 영역

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 1 / 전체 12
- 선수: NB 3장(단일 영역 OSPF), NA 3장(경로 요약의 기초)
- 시나리오: 누리마켓 n2(단일 영역 OSPF로 묶인 `HQ-R1`·`HQ-D1`·`HQ-D2`·`BS-R1`) → 데이터센터(`DC-R1`, `10.40.0.0/16`)와 두 번째 지사(`DJ-R1`, 가칭 대전 지사)가 붙으면서 영역을 나누고 ABR에서 요약한다
- 분량 목표: 교재 약 28쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-01a-ospf-multiarea). 영역·stub·totally stubby·`area range`·`area default-cost`는 엔진 있음(protocols.test.js 'multi-area OSPF, stub area', config.js 624행). LSA 데이터베이스 출력은 계산 결과를 흉내 낸 것이다(아래 차이 참고)

## 장의 질문
라우터가 늘어난 OSPF 망에서 각 라우터가 알아야 하는 경로를 어떻게 줄이는가?

## 학습 목표
1. 영역 0과 일반 영역을 나누고 ABR의 역할을 `show ip ospf`와 라우팅 표의 `O`·`O IA` 코드로 구분한다.
2. LSA 종류(1·2·3·5)가 어느 범위로 퍼지는지 설명하고 `show ip ospf database`의 절 이름과 연결한다.
3. stub과 totally stubby 영역을 설정하고, 영역 안 라우터의 라우팅 표가 어떻게 줄어드는지 전후를 비교한다.
4. ABR에서 `area range`로 요약하고, 요약 전후 백본 라우터의 경로 수와 Null0 폐기 경로를 확인한다.
5. 인터페이스 비용을 바꿔 영역 사이 트래픽 경로를 정하고 `tracert`로 검증한다.

## 새로 설명하는 개념
- **OSPF 영역**: 구체적 대상(n2의 OSPF 라우터 4대가 데이터센터·지사 추가로 7대가 되는 그림) → 정의(같은 링크 상태 데이터베이스를 공유하는 라우터 묶음, 영역 0은 백본) → 동작 원리(SPF 계산은 영역 안에서만, 영역 사이는 거리 벡터처럼 요약 정보만 전달) → 확인(`show ip ospf`의 영역 목록, `show ip route ospf`의 `O IA`).
- **ABR**: 두 영역 이상에 인터페이스를 둔 라우터. 영역 사이 정보를 전달하는 유일한 지점이고 모든 영역은 영역 0에 붙어야 한다는 규칙까지 설명한다. 확인은 `show ip ospf`의 "area border router" 줄.
- **LSA 종류**: Type 1(라우터), 2(네트워크, DR이 생성), 3(요약, ABR이 생성), 5(외부, ASBR이 생성)만 다룬다. 퍼지는 범위를 표로 정리하고 `show ip ospf database`의 절 제목과 맞춘다. Type 4와 7은 2장으로 넘긴다.
- **외부 경로(O E2)의 최소 설명**: 보유 랩 과제 3에서 정적 경로를 재분배하므로, "OSPF 밖에서 들어온 경로이고 Type 5로 퍼진다"까지만 설명한다. ASBR 용어와 재분배 원리는 2장·4장에서 자세히 다룬다.
- **stub·totally stubby 영역**: 구체적 대상(출구가 ABR 하나뿐인 지사) → 정의(Type 5를 막고 기본 경로로 대신하는 영역, totally는 Type 3까지 막음) → 동작 원리(ABR이 `O*IA 0.0.0.0/0`을 만들어 넣음, 모든 라우터의 stub 플래그가 같아야 이웃이 됨) → 확인(R4·R5 라우팅 표 전후 비교).
- **ABR 경로 요약**: `area range`가 영역 안 상세 경로를 하나의 Type 3으로 바꾸고 ABR에 Null0 폐기 경로를 만드는 것까지 설명한다.

## 준비와 완료 기준
- 준비: NB 10장 누리마켓 n2 종합의 정답 상태(단일 영역 OSPF). 보유 랩 `nc-01a-ospf-multiarea`.
- 완료 기준: `nc-01a`에서 R5의 OSPF 경로가 기본 경로 한 줄이고, PC-N → SRV `tracert`가 R2(10.255.0.2)를 지나며 채점이 100%. 누리마켓 랩에서 `HQ-R1`의 라우팅 표에 데이터센터 대역이 `O IA 10.40.0.0/16` 한 줄로 보인다.

## 절 구성
### 1.1 단일 영역이 커지면 생기는 일
n2 망에 데이터센터와 지사를 붙인 구성도를 놓고 라우터마다 데이터베이스와 라우팅 표가 같이 커지는 것을 보인다. 링크 하나가 바뀌면 모든 라우터가 SPF를 다시 돈다는 점을 NB 3장의 링크 상태 설명에 이어 짚는다. 시뮬레이터는 제어 평면을 즉시 수렴시키므로 계산 부담은 도식으로만 보인다.
- 핵심 개념: 링크 상태 데이터베이스 크기, SPF 재계산 범위
- 확인 명령: `show ip ospf`(NB 3장 복습), `show ip route ospf`
- 그림 후보: 도식 1-1 누리마켓 n2 → n3 OSPF 구성도, 표 1-1 단일 영역의 라우터별 경로 수

### 1.2 영역과 ABR
영역 0을 중심으로 일반 영역을 붙이는 규칙과 ABR의 위치를 정한다. `network ... area` 명령에서 영역 번호를 바꾸는 것만으로 영역이 나뉘는 것을 보이고, `O`와 `O IA`가 무엇을 뜻하는지 라우팅 표에서 읽는다.
- 핵심 개념: 백본 영역, ABR, 영역 간 경로(O IA)
- 확인 명령: `show ip ospf`(ABR 표시 줄), `show ip ospf interface brief`
- 그림 후보: 도식 1-2 영역 0과 영역 40·60, 화면 1-1 ABR의 `show ip ospf`

### 1.3 LSA 종류와 퍼지는 범위
Type 1·2는 영역 안에만, Type 3은 ABR이 영역마다 새로 만들어 넣고, Type 5는 OSPF 전체로 퍼진다는 것을 도식으로 설명한다. `show ip ospf database`의 절(Router Link States, Net Link States, Summary Net Link States, Type-5 AS External Link States)을 찾아 읽는다. 시뮬레이터 출력의 나이·순서 번호는 고정값이라 읽지 않게 한다.
- 핵심 개념: LSA Type 1·2·3·5, 링크 ID, 광고 라우터
- 확인 명령: `show ip ospf database`, `show ip ospf database summary`, `show ip ospf database external`
- 그림 후보: 도식 1-3 LSA 종류별 범위, 표 1-2 LSA 종류와 생성 라우터

### 1.4 stub과 totally stubby
출구가 하나인 지사에 외부 경로와 영역 간 경로를 모두 실을 필요가 없다는 데서 출발한다. `area 40 stub`, `area 60 stub no-summary`를 넣기 전후 R4·R5의 `show ip route ospf`를 비교하고, ABR이 기본 경로를 만들어 준다는 것을 확인한다. 한쪽만 stub으로 바꾸면 이웃이 끊기는 것도 보인다.
- 핵심 개념: stub 플래그, `O*IA` 기본 경로, `area default-cost`
- 확인 명령: `show ip ospf neighbor`(stub 불일치 시 사라짐), `debug ip ospf hello`(불일치 이유)
- 그림 후보: 화면 1-2 R5 라우팅 표 전후, 도식 1-4 stub이 막는 LSA

### 1.5 ABR 요약과 비용 조정
`area 40 range 10.40.0.0 255.255.0.0`으로 영역 40의 데이터센터 대역 세 개가 백본에 한 줄로 보이게 하고, ABR에 생기는 Null0 경로의 이유를 설명한다. 이어서 `ip ospf cost`로 R1–R3 직결 회선을 백업으로 돌리고 양방향 경로를 `show ip route <주소>`와 `tracert`로 확인한다.
- 핵심 개념: 요약 경로, Null0 폐기 경로, 비대칭 경로
- 확인 명령: `show ip route 10.40.0.0`, `tracert`(PC)
- 그림 후보: 화면 1-3 R3의 `O IA 10.40.0.0/16`, 도식 1-5 비용 100 전후의 경로

## 실습
### 실습 1-1 영역 나누기와 stub·요약 (약 50분) — 랩 `nc-01a-ospf-multiarea`
- 상황: 누리마켓 본사 백본(영역 0)에 데이터센터(R4, stub 영역 40)와 대전 지사(R5, totally stubby 영역 60)를 붙인다. 주소는 SERIES.md 5절 계획을 따른다(링크 `10.255.0.0/30`대, 본사 서버 `10.20.100.0/24`, 데이터센터 `10.40.100.0/24`~`10.40.102.0/24`, 대전 `10.60.10.0/24`, 재분배하는 인수 회사 대역 `10.50.0.0/16`).
- 하는 일: (R1~R5 전역 설정) OSPF 1과 라우터 ID, 영역별 `network` → (R3·R4·R5) LAN passive → (R3) Null0 정적 경로와 `redistribute static subnets` → (R1·R4) `area 40 stub`, (R2·R5) `area 60 stub`·`no-summary` → (R1) `area 40 range` → (R1 Gi0/1, R3 Gi0/0) `ip ospf cost 100`.
- 확인: R4 `show ip route ospf`에 `O*IA`와 `O IA 10.20.100.0/24`만 있고 E2 없음, R5는 기본 경로 한 줄, R3에 `O IA 10.40.0.0/16`, PC-N `tracert 10.20.100.10`의 3번째 홉이 10.255.0.2.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-01a-ospf-multiarea)

### 실습 1-2 누리마켓 데이터센터와 지사 영역 설계 (약 50분) — 새로 씀 `nc-01b-areas`(가칭)
- 상황: 데이터센터와 대전 지사가 개통된다. 단일 영역을 유지하면 지사 라우터까지 데이터센터 서버 대역이 다 실린다는 운영팀 지적을 받고 영역을 나눈다.
- 토폴로지: `HQ-R1`·`HQ-D1`(영역 0) + `DC-R1`(영역 40, 서버 LAN `10.40.100.0/24`·`10.40.101.0/24`, 루프백 몇 개) + `DJ-R1`(영역 60, 지사 LAN). 링크는 `10.255.x.y/30`, 루프백 `10.0.s.n/32`.
- 시작 상태: 모든 인터페이스가 영역 0인 단일 영역 OSPF(NB 정답 상태). 지사 PC와 데이터센터 서버 사이 ping은 된다.
- 하는 일: (DC-R1·HQ-D1) 데이터센터 쪽 인터페이스를 영역 40으로 → (HQ-D1) `area 40 range 10.40.0.0 255.255.0.0` → (HQ-R1·DJ-R1) 영역 60을 totally stubby로, `area 60 default-cost 50` → 바꾸기 전후 `DJ-R1` 라우팅 표의 줄 수를 기록.
- 확인: `HQ-R1`에 `O IA 10.40.0.0/16` 한 줄, `DJ-R1`의 OSPF 경로는 `O*IA` 한 줄, 지사 PC → 데이터센터 서버 ping 성공.
- 원상복구: 랩 다시 불러오기. 정답 상태는 2장 누리마켓 랩의 시작 설정이 된다.
- 엔진: 엔진 있음(protocols.test.js 'multi-area OSPF, stub area', nc-01a의 `area range` 검사). `area default-cost`는 엔진 코드만 있음(l3.js 184행, 시험 없음 → 랩과 함께 시험 추가)

## 채점
- nc-01a-ospf-multiarea: `ospfNeighbors`(R1·R2 각 3), `route`(R1 `O E2 10.50.0.0/16`, R4·R5 `O*IA 0.0.0.0/0`, R4 `O IA 10.20.100.0/24`, R3 `O IA 10.40.0.0/16`), `show`(R4 E2 없음, R5 기본 경로 하나뿐, R3 상세 경로 없음, R1·R3 경로가 R2 경유, PC-N `tracert`), `ping`(PC-S → SRV).
- nc-01b-areas: `ospfNeighbors`(HQ-D1), `route`(HQ-R1 `O IA 10.40.0.0/16`, DJ-R1 `O*IA 0.0.0.0/0`), `show`(HQ-R1 `show ip route ospf`에 `10.40.100.0/24` 없음, DJ-R1 기본 경로 메트릭이 default-cost를 반영), `config`(HQ-R1 `area 60 stub no-summary`), `ping`(지사 PC → 데이터센터 서버).

## 영상
- 강의편(약 10분): 훅(지사 라우터 라우팅 표가 화면을 넘칠 만큼 긴 장면과 한 줄로 줄어든 장면을 나란히, 줄 수는 녹화 때 센 값) → 단일 영역이 커질 때의 문제 도식 → 영역과 ABR 슬라이드 → LSA 종류별 범위 도식 → `show ip ospf database` 실제 화면에서 절 이름 짚기 → stub이 막는 것 → 요약과 Null0 → 정리 한 줄과 2장 예고(stub인데 외부 경로를 들여야 하는 지사).
- 실습편(약 10분): 랩 `nc-01a` 초기화 → R4 라우팅 표에 E2가 있는 것부터 확인 → R4만 stub으로 바꿔 이웃이 끊기는 실패 장면 → 되감기, R1에도 넣고 `O*IA` 확인 → R5 totally stubby → R1 요약 후 R3 표 비교 → 비용 조정과 `tracert` → 채점 100% → 누리마켓 랩 예고.

## 실제 장비와의 차이
- LSA를 실제로 범람시키지 않고 경로를 직접 계산한다. `show ip ospf database`의 Age(42)·Seq#(0x80000003)·Checksum은 고정값이다(`src/ios/show-routing.js` 249행).
- Summary Net Link States 절은 ABR의 라우팅 표에서 만든 목록이라 영역마다 같은 줄이 반복되고 영역 안 경로(`O`)도 섞여 나온다(show-routing.js 259~272행). 원고에서는 절 이름과 광고 라우터만 읽게 한다.
- `show ip ospf border-routers`는 빈 출력이다(`src/ios/cli.js` 213행).
- 이웃 상태는 `FULL`·`2WAY`만 나오고 Dead Time 칸은 고정값이다(`src/ios/show.js` 296~304행). INIT·EXSTART 같은 중간 상태는 없다.
- `maximum-paths`는 설정에 남지만 계산에 쓰이지 않는다(`src/ios/config-routing.js` 321행, `src/engine/l3.js`에 참조 없음).

## 확인 문제 후보
- 주어진 `show ip route ospf` 출력에서 이 라우터가 stub 영역 안에 있는지, totally stubby 영역 안에 있는지 판정하고 근거 줄을 짚는다.
- 영역 3개짜리 구성도에서 Type 3 LSA를 만드는 라우터와 Type 5를 만드는 라우터를 고른다.
- `area 40 range`를 넣은 ABR에 `10.40.0.0/16 is a summary ... Null0`이 생기는 이유를 설명한다.
- 한쪽만 `area 60 stub`을 넣었을 때 `debug ip ospf hello`에 나오는 이유 줄을 읽고 조치를 쓴다.
- R1–R3 비용을 100으로 한쪽만 올렸을 때 왕복 경로가 어떻게 달라지는지 예측한다.

## 참고 자료
- [1] RFC 2328, OSPF Version 2. https://www.rfc-editor.org/rfc/rfc2328
- [2] Cisco, "IP Routing: OSPF Configuration Guide" 중 OSPF stub area·area range 절 (원고 쓸 때 URL 확인)

## 열린 문제
- 개념 색인(PLAN.md 4절)은 ASBR을 NC 2에 두지만 보유 랩 `nc-01a` 과제 3이 이미 정적 경로 재분배(O E2)를 요구한다. 1장에서는 외부 경로를 최소 설명만 하고, 색인에 "외부 경로(O E2) 맛보기: NC 1"을 넣을지 소유자가 정한다.
- LSA 단위 상세 출력(`show ip ospf database router 10.0.20.1` 등)과 Type 4 절, `show ip ospf border-routers`가 없다. 1.3절을 출력 읽기로 쓰려면 엔진 보강이 필요하다(빈 곳: OSPF LSDB 상세 출력).
- 대전 지사(`DJ-R1`)와 대역 `10.60.0.0/16`은 이 팩에서 제안했고 SERIES.md 5절 주소 계획(2026-12-06 확정)에 들어갔다. 보유 랩 `nc-01a`도 이 계획으로 주소를 바꾸면서 데이터센터 영역 40(요약 `10.40.0.0/16`)과 대전 영역 60을 쓰게 되었다. 실습 1-2(`nc-01b`)와 겹치는 부분(영역 40 요약)을 어떻게 나눌지 정해야 한다.
- 시뮬레이션 모드는 OSPF hello·LSA를 기록하지 않는다(`docs/sim-mode.md` 동작 방식). 강의편의 LSA 흐름은 코드로 그린 도식으로 만든다.
