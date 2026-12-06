# 3장. 링크 상태 라우팅과 단일 영역 OSPF

- 팩: NB 라우팅과 IP 서비스 · 장 3 / 전체 10
- 선수: NB 1장(관리 거리, 기본 경로), NB 2장(동적 라우팅, passive-interface, 기본 경로 전파)
- 시나리오: 누리마켓 n1 + `HQ-R1` → 본사 세 장비(`HQ-R1`, `HQ-D1`, `HQ-D2`)가 OSPF 영역 0으로 묶이고 정적 경로를 걷어 낸다
- 분량 목표: 교재 약 34쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nb-03a-ospf-single-area). SVI 위 OSPF는 엔진 있음(nd-03a-layer3). 이웃 실패 사유 `debug ip ospf`는 엔진 있음(test/labs-a.test.js). 검증+(nb-03b-ospf-cost-p2p, test/labs-nb.test.js 다른 정답 1종·오답 4종), 검증+(nb-03c-ospf-migration, test/labs-nb.test.js 다른 정답 1종·오답 4종)

## 장의 질문
라우터들이 링크의 상태와 비용을 서로 알려 각자 같은 지도를 갖게 되면, 경로를 어떻게 고르고 이웃 관계는 무엇으로 정해지는가?

## 학습 목표
1. 링크 상태 방식이 이웃 맺기 → 링크 상태 교환 → 데이터베이스 → SPF 계산 → 라우팅 표 순서로 경로를 만드는 과정을 설명한다.
2. 라우터 ID, 와일드카드 마스크를 쓴 `network` 명령, passive-interface로 단일 영역 OSPF를 설정한다.
3. `show ip ospf neighbor`에서 이웃 상태와 DR/BDR 역할을 읽고, 우선순위로 DR/BDR을 정한다.
4. 참조 대역폭과 `ip ospf cost`로 경로 비용을 계산·조정하고 `show ip route ospf`의 `[110/비용]`으로 확인한다.
5. 이웃이 맺어지지 않을 때 `debug ip ospf hello`·`show ip ospf interface`로 불일치 항목을 찾는다.

## 새로 설명하는 개념
- 링크 상태: 각 라우터가 자기 링크의 상태·비용을 알리고(LSA), 모두 같은 링크 상태 데이터베이스(LSDB)를 만든 뒤 각자 SPF(다익스트라) 계산을 하는 방식. LSA 종류는 NC 1장으로 넘긴다.
- OSPF 이웃과 인접: hello로 이웃을 찾고, 조건(영역 번호, 서브넷·마스크, hello·dead 간격, 인증, MTU)이 맞아야 맺는 것. 상태 Down → Init → 2-Way → ExStart → Exchange → Loading → Full.
- DR/BDR: 브로드캐스트 구간에서 인접 수를 줄이려 뽑는 대표 라우터. 우선순위·라우터 ID로 뽑고, 실제 장비에서는 선점하지 않는다.
- 비용: 참조 대역폭 ÷ 인터페이스 대역폭. `auto-cost reference-bandwidth`, `ip ospf cost`.
- 라우터 ID: 직접 지정 → 루프백 최고 주소 → 물리 인터페이스 최고 주소 순서. 바꾼 뒤 `clear ip ospf process`가 필요한 이유까지.
- 와일드카드 마스크: `network` 명령에서 비교할 비트를 고르는 값(색인은 6장, 열린 문제 참조). ACL에서의 쓰임은 6장에서 넓힌다.
- OSPF 네트워크 유형: broadcast와 point-to-point의 차이(DR 선출 유무).
- passive-interface: 2장의 설명을 OSPF에 적용한다(hello를 보내지 않음).

## 준비와 완료 기준
- 준비: 1장 실습 1-3의 결과(누리마켓 + `HQ-R1`, 정적 경로). 랩 `nb-03a-ospf-single-area`.
- 완료 기준: `nb-03a`에서 NORTH가 FULL 이웃 2개, EDGE에서 본 NORTH가 DR, PC-S → 203.0.113.99 ping 성공, 채점 100%. 누리마켓에서 `HQ-R1`의 정적 경로가 없어도 부서 PC가 `HQ-R1` 바깥 주소에 닿는다.

## 절 구성
### 3.1 RIP이 고르지 못한 길
2장 실습 2-2의 구성에서 RIP 대신 OSPF를 켜면 기가비트 경로가 선택되는 것을 먼저 보인다(비용 값은 원고 쓸 때 시뮬레이터에서 낸 값을 쓴다). 링크 상태 방식의 다섯 단계(이웃 → LSA 교환 → LSDB → SPF → 표)를 정의하고, 거리 벡터와 달리 모든 라우터가 같은 데이터베이스를 가진다는 점을 `show ip ospf database`의 라우터 항목 수로 확인한다. 시뮬레이터는 LSA 교환을 기록하지 않으므로 교환 과정은 도식으로 보인다.
- 핵심 개념: 링크 상태, LSA, LSDB, SPF, 영역 0
- 확인 명령: `show ip ospf database`, `show ip route ospf`
- 그림 후보: 도식 3-1 링크 상태 다섯 단계, 화면 3-1 세 라우터의 같은 LSDB

### 3.2 OSPF 켜기: 프로세스, 라우터 ID, network와 와일드카드 마스크
`router ospf 20`의 프로세스 번호가 장비 안에서만 의미 있다는 것부터 설명한다. 와일드카드 마스크를 서브넷 마스크와 비트 단위로 비교해 정의하고, `/28`·`/26` 인터페이스에 정확히 맞는 `network` 문을 쓴다. 라우터 ID를 직접 지정하고 `show ip protocols`의 Router ID 줄로 확인하며, 인터페이스에서 `ip ospf 20 area 0`으로 켜는 방법도 다른 정답으로 보인다.
- 핵심 개념: 프로세스 번호, 라우터 ID, 와일드카드 마스크, `network … area 0`
- 확인 명령: `show ip protocols`, `show ip ospf interface brief`
- 그림 후보: 표 3-1 서브넷 마스크·와일드카드 마스크 대조, 도식 3-2 라우터 ID 선택 순서

### 3.3 이웃과 인접
hello가 무엇을 싣는지(라우터 ID, 영역, 마스크, hello·dead 간격, 우선순위, DR/BDR) 표로 정리하고 이웃 상태 7단계를 도식으로 보인다. 한쪽의 hello 간격을 바꿔 이웃이 사라지게 한 뒤 `debug ip ospf hello`의 "Mismatched hello parameters" 줄과 `show ip ospf interface`의 Timer 줄로 원인을 찾는다. 이 절이 NG 팩의 OSPF 드릴(D-08·D-09)의 기초가 된다.
- 핵심 개념: hello, dead 간격, 이웃 조건, 이웃 상태, FULL
- 확인 명령: `show ip ospf neighbor`, `show ip ospf interface`, `debug ip ospf hello`, `debug ip ospf adj`, `undebug all`
- 그림 후보: 표 3-2 hello 필드와 일치해야 하는 항목, 도식 3-3 이웃 상태 7단계

### 3.4 DR과 BDR
라우터 세 대가 스위치 하나에 물린 `nb-03a` 백본에서 모두가 모두와 인접하면 몇 개가 되는지 세고, DR/BDR을 정의한다. `ip ospf priority`로 NORTH 200, SOUTH 100, EDGE 0을 주고 `show ip ospf neighbor`의 `FULL/DR`, `FULL/BDR`, `FULL/DROTHER`, DROTHER끼리의 `2WAY/DROTHER`를 칸별로 읽는다. 실제 장비는 이미 뽑힌 DR을 바꾸지 않아 `clear ip ospf process`가 필요하지만 시뮬레이터는 바로 바뀐다는 차이를 밝힌다.
- 핵심 개념: DR, BDR, DROTHER, 우선순위, 선점하지 않는 선출
- 확인 명령: `show ip ospf neighbor`, `clear ip ospf process`
- 그림 후보: 도식 3-4 인접 수 비교(전부 연결 / DR 중심), 화면 3-2 EDGE의 `show ip ospf neighbor`

### 3.5 비용과 참조 대역폭
기본 참조 대역폭 100 Mbps에서는 기가비트와 고속 이더넷의 비용이 모두 1이 되는 문제를 계산으로 보인다. `auto-cost reference-bandwidth 10000`을 세 라우터에 맞추고 NORTH 표의 남관 LAN이 `[110/20]`이 되는 것을 확인한다. 실습 3-2에서 `ip ospf cost`로 링크 하나의 비용을 올려 경로를 돌리고, 같은 비용 경로가 함께 오르는 것도 본다.
- 핵심 개념: 비용 공식, 참조 대역폭, `ip ospf cost`, 같은 비용 경로
- 확인 명령: `show ip ospf`(Reference bandwidth 줄), `show ip ospf interface brief`(Cost 칸)
- 그림 후보: 표 3-3 대역폭별 비용(참조 100 / 10000), 화면 3-3 Cost 칸

### 3.6 점대점 링크
라우터 두 대만 있는 이더넷 링크에서도 DR 선출이 일어나는 것을 보이고, `ip ospf network point-to-point`로 바꾸면 `FULL/  -`가 되는 것을 확인한다. 직렬과 터널 인터페이스는 처음부터 점대점이라는 것을 `show ip ospf interface`의 Network Type 줄로 대조한다(8장 GRE에서 다시 쓴다).
- 핵심 개념: 네트워크 유형, broadcast, point-to-point
- 확인 명령: `show ip ospf interface <인터페이스>`(Network Type 줄)
- 그림 후보: 화면 3-4 broadcast와 POINT_TO_POINT 비교

### 3.7 누리마켓: 정적 경로를 OSPF로 바꾸기
`HQ-R1`·`HQ-D1`·`HQ-D2`에 OSPF를 켜되 SVI는 passive로 두고, 루프백 주소를 라우터 ID로 쓴다. 1장의 정적 경로를 지우지 않으면 관리 거리 1이 110을 이겨 OSPF 경로가 표에 오르지 않는 것을 먼저 보이고, 정적 경로를 지운 뒤 `O` 경로가 오르는 것을 확인한다. `HQ-R1`의 `default-information originate`로 분배 스위치에 `O*E2` 기본 경로를 내린다(E2의 뜻은 NC 2장).
- 핵심 개념: passive-interface default, 관리 거리 비교, `default-information originate`, `O*E2`
- 확인 명령: `show ip route ospf`, `show ip ospf neighbor`
- 그림 후보: 도식 3-5 누리마켓 본사 OSPF 영역 0(루프백·링크 주소), 화면 3-5 정적 경로를 지우기 전후의 `HQ-R1` 표

## 실습
### 실습 3-1 단일 영역 OSPF와 DR/BDR 제어 (약 50분) — 랩 `nb-03a-ospf-single-area`
- 상황: 누리마켓 본사 백본 스위치에 함께 물린 라우터 세 대를 OSPF 영역 0으로 묶고 DR/BDR을 계획대로 정한다.
- 하는 일: (NORTH·SOUTH·EDGE) 프로세스 20, 라우터 ID 지정 → 와일드카드 마스크 `network` 문 → LAN passive → 우선순위 200/100/0 → 참조 대역폭 10000 → (EDGE) 정적 기본 경로와 `default-information originate`.
- 확인: NORTH 이웃 2개 FULL, EDGE에서 본 NORTH `FULL/DR`·SOUTH `FULL/BDR`, NORTH 표의 `10.20.20.0/24 [110/20]`, SOUTH의 `O*E2`, PC 간·외부 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nb-03a-ospf-single-area).

### 실습 3-2 점대점 링크와 비용으로 경로 고르기 (약 30분) — 랩 `nb-03b-ospf-cost-p2p`
- 상황: 라우터 세 대가 삼각형으로 이어진 사옥 간 망. 한 링크는 임대 회선이라 평소에는 쓰지 않고 싶다.
- 토폴로지: R1·R2·R3을 기가비트 이더넷으로 삼각형 연결, 각자 루프백 `10.0.20.n/32`(본사 루프백 계획 `10.0.s.n`, n = 1·2·3)와 LAN 하나.
- 시작 상태: 인터페이스 주소만 있다.
- 하는 일: (R1·R2·R3) 인터페이스 모드에서 `ip ospf 1 area 0`으로 OSPF 켜기 → 라우터 ID가 루프백에서 정해지는 것 확인 → 세 링크를 point-to-point로 → (R1·R3) 임대 회선 양쪽에 `ip ospf cost 100` → R1에서 R3 LAN이 R2 경유로 바뀌는 것 확인.
- 확인: `show ip ospf neighbor`가 `FULL/  -`, `show ip protocols`의 Router ID가 루프백 주소, R1 `show ip route ospf`에서 R3 LAN이 R2 주소 경유.
- 원상복구: 랩 다시 불러오기.
- 채점 추가: LAN(Gi0/0) passive, `failover` 검사로 R1–R2 링크를 끊었을 때 R1 → R3 LAN이 임대 회선으로 넘어가는지 본다.
- 엔진: 검증+(nb-03b-ospf-cost-p2p, test/labs-nb.test.js 다른 정답 1종·오답 4종). 근거: `ip ospf <pid> area` `src/ios/config.js` 496행, 네트워크 유형 492행, 비용 482행, 라우터 ID 선택 `src/engine/l3.js` `chooseRid`.

### 실습 3-3 누리마켓 본사 OSPF (약 35분) — 랩 `nb-03c-ospf-migration`
- 상황: 정적 경로로 묶은 본사망에 지사가 붙을 예정이라 동적 라우팅으로 바꾼다.
- 토폴로지: 1장 실습 1-3의 결과.
- 시작 상태: 1-3 정답(정적 경로 포함). 루프백이 설정되어 있다.
- 하는 일: (HQ-R1·HQ-D1·HQ-D2) OSPF 프로세스 1, 라우터 ID = 루프백 → `passive-interface default` 후 상향 링크만 `no passive-interface` → OSPF 경로가 표에 없는 것을 보고 원인(관리 거리) 판단 → 정적 경로 삭제 → (HQ-R1) `default-information originate`.
- 확인: `HQ-R1` 이웃 2개, `HQ-D1`의 `O*E2 0.0.0.0/0`, `HQ-R1`의 `10.20.10.0/24`가 `O` 코드로 다음 홉 두 개, PC → `203.0.113.2` ping.
- 원상복구: 4장 실습 4-2의 시작 상태로 넘긴다.
- 엔진: 검증+(nb-03c-ospf-migration, test/labs-nb.test.js 다른 정답 1종·오답 4종). 근거: SVI·passive·OSPF `nd-03a-layer3` 랩.

## 채점
- nb-03a-ospf-single-area: `show`(Router ID, DR·BDR·DROTHER 줄, passive "No Hellos", `[110/20]`, Reference bandwidth), `ospfNeighbors`(NORTH·EDGE 2개), `route`(SOUTH `O*E2`), `ping`. 12항목 19점.
- nb-03b-ospf-cost-p2p: `config`(인터페이스 모드 `ip ospf 1 area 0`), `show` absent(R1·R3 `network` 줄 없음, `router-id` 줄 없음), `show`(R1·R3 `show ip protocols`의 Router ID = Loopback0, R1 passive Gi0/0), `show`(R1·R2 `show ip ospf neighbor`의 이웃 2개 `FULL/  -`), `show`(`show ip ospf interface GigabitEthernet0/2`의 `POINT_TO_POINT, Cost: 100` 양쪽), `show`(R1 `show ip route ospf`의 `10.20.30.0/24 [110/3] via 10.255.0.2`, R3 반대 방향), `failover`(R1 Gi0/1 `shutdown` → 임대 회선 경유, PC-1 → PC-3), `ping`. 16항목 25점.
- nb-03c-ospf-migration: `ospfNeighbors`(HQ-R1 2개), `show`(세 장비 Router ID = 루프백), `config`(세 장비 `passive-interface default`), `show`(HQ-D1 `show ip ospf neighbor`에 SVI 이웃 없음), `show`(HQ-R1 `show ip route 10.20.10.0`이 OSPF, 다음 홉 두 개), `route`(HQ-R1 `10.20.99.0/24` O, HQ-D1 → HQ-R1 Loopback0 O, HQ-D1·HQ-D2 `0.0.0.0/0` `O*E2`), `config` absent(HQ-R1 `10.20.0.0/16`, HQ-D1·HQ-D2 정적 기본 경로), `route`(HQ-R1 ISP1 쪽 정적 기본 경로 유지), `ping`(PC-10·PC-20 → 203.0.113.2). 19항목 32점.

## 영상
- 강의편(약 10분): 훅 "hello 간격 하나가 달라서 이웃이 안 맺어진다. `debug ip ospf hello`가 이유를 찍는다"(15초) → RIP이 직렬을 고른 장면 회상 → 링크 상태 다섯 단계 도식 → 와일드카드 마스크 비트 대조 → 이웃 상태 도식과 hello 필드 표 → DR/BDR 인접 수 비교 → 비용 공식 계산 → 정리: "OSPF는 비용을 더하고, 이웃은 hello가 맞아야 맺는다" → 다음 편 예고(주소를 자동으로 나눠 주는 DHCP).
- 실습편(약 10분): `nb-03a` 초기화 → `network` 문을 `/24` 마스크로 잘못 써서 LAN이 빠지는 실패 장면 → 되감기 → 라우터 ID·passive·우선순위 → `show ip ospf neighbor` 읽기 → 참조 대역폭으로 비용 20 확인 → 채점 100% → 실습 3-3 결과(정적 경로를 지우자 `O` 경로가 오르는 화면) → 4장 예고.

## 실제 장비와의 차이
- DR/BDR 선출이 선점식으로 동작한다. 시뮬레이터는 변경 때마다 우선순위·라우터 ID로 다시 뽑는다(`src/engine/l3.js` 340~348행). `nb-03a` 지문의 `clear ip ospf process` 안내는 실제 장비 기준이며, 시뮬레이터에서는 하지 않아도 결과가 같다. 원고에는 실제 동작을 쓰고 차이를 밝힌다.
- 이웃 상태는 `FULL`과 `2WAY`만 나온다. Init·ExStart·Exchange·Loading 같은 중간 상태가 없다(`src/ios/show.js` 291~309행). Dead Time 칸은 고정값이다(304행).
- hello·LSA 교환과 수렴 시간이 없다. 시뮬레이션 모드에도 기록되지 않는다(`docs/sim-mode.md`).
- 라우터 ID는 실제 장비처럼 프로세스가 처음 뜰 때 정해지고 `clear ip ospf process`로 다시 정해진다(`src/engine/l3.js` 315행). 이 동작은 실제와 같다.
- 채점 검사 `ospfNeighbors`는 `2WAY` 이웃도 센다(`src/grader/index.js` ospfNeighbors). 주석은 "fully adjacent"라고 적혀 있다.

## 확인 문제 후보
- 링크 상태 다섯 단계를 순서대로 놓고 각 단계에서 쓰는 확인 명령을 짝짓게 한다(목표 1).
- `10.20.20.0/24`에 맞는 `network` 문을 쓰게 한다(목표 2).
- `show ip ospf neighbor` 출력에서 이 라우터 자신의 역할을 추론하게 한다(DROTHER끼리의 2WAY, 목표 3).
- 참조 대역폭 10000에서 기가비트 두 구간과 고속 이더넷 한 구간을 지나는 경로의 비용을 계산하게 한다(목표 4).
- `debug ip ospf hello` 출력 한 줄을 주고 고칠 설정을 쓰게 한다(목표 5).

## 참고 자료
- [1] RFC 2328 OSPF Version 2. https://www.rfc-editor.org/rfc/rfc2328
- [2] Cisco, IP Routing: OSPF Configuration Guide (원고 쓸 때 URL 확인)
- [3] Cisco, OSPF Neighbor States (원고 쓸 때 URL 확인)

## 열린 문제
- 엔진 빈 곳: DR/BDR 비선점 선출. 3.4절의 핵심 동작을 화면으로 보일 수 없다. 넣으면 `nb-03a`에 "우선순위를 바꿨는데 DR이 그대로인 것을 보고 `clear ip ospf process`" 단계를 채점할 수 있다.
- 엔진 빈 곳: 이웃 중간 상태와 hello·LSA의 시뮬레이션 모드 기록.
- 개념 색인: 와일드카드 마스크는 색인상 6장이지만 이 장의 `network` 명령이 먼저 요구한다. 3장으로 옮기고 6장은 ACL에서의 쓰임(host·any, 범위 매칭)만 맡기자고 제안한다.
- 개념 색인: OSPF 네트워크 유형(point-to-point)이 색인에 없다. `nb-10b`이 요구하므로 이 장에 넣는다.
- ~~새 랩 2개를 써야 한다.~~ 완료(2026-12-06, `nb-03b-ospf-cost-p2p`, `nb-03c-ospf-migration`).
