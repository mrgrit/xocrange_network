# 10장. 분배 계층 이중화: VRRP·GLBP·MST

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 10 / 전체 12
- 선수: NA 6장(STP, PVST+), NB 7장(HSRP, n2에서 `HQ-D1`·`HQ-D2`에 설정), NA 5장(VLAN 간 라우팅), NC 8장(track)
- 시나리오: 누리마켓 본사 층이 늘어 접근 스위치 `HQ-A2`가 추가되고 VLAN이 많아졌다. PVST+ 인스턴스를 줄이려 MST로 바꾸고, 게이트웨이 이중화를 VLAN 묶음별로 나눠 분배 스위치 두 대를 고르게 쓴다
- 분량 목표: 교재 약 28쪽 · 강의 영상 약 11분 · 실습 영상 약 11분
- 엔진: 검증(nc-10a-fhrp, nc-10b-mst). VRRP·GLBP·추적 감소는 엔진 있음(routing-adv.test.js 'VRRP, GLBP, HSRP object tracking with IP SLA, tracked floating static'), MST 리전 경계는 엔진 있음(l2sec.test.js 212행 'MST region mismatch'). MST와 PVST+ 경계는 빈 곳(`src/engine/mst.js` 13~14행)

## 장의 질문
분배 스위치를 두 대 두면 끊겨도 버틴다. 그런데 평소에는 한 대만 일하고 한 대는 놀고 있다. 두 대를 같이 쓰면서도 한 대가 죽으면 나머지가 다 받게 하려면 무엇을 맞춰야 하는가?

## 학습 목표
1. HSRP·VRRP·GLBP의 역할 이름, 가상 MAC, 표준 여부, 부하 분산 방식을 비교한다.
2. VRRP 우선순위와 track 감소로 업링크 장애 시 Master를 넘긴다.
3. GLBP의 AVG·AVF 구조와 round-robin 부하 분산을 PC의 `arp -a`로 확인한다.
4. MST 리전(이름·리비전·VLAN 매핑)을 설정하고 인스턴스별 루트를 두 분배 스위치에 나눈다.
5. MST 리전 불일치를 `show spanning-tree mst`의 Bound 표시와 차단 포트 위치로 찾아 고친다.
6. STP 루트와 게이트웨이 활성 장비를 같은 쪽에 맞춰야 하는 이유를 트래픽 경로로 설명한다.

## 새로 설명하는 개념
- **VRRP와 GLBP**: 구체적 대상(n2의 HSRP에서 Standby 장비가 평소 놀고 있는 상황) → 정의(VRRP는 표준 게이트웨이 이중화, GLBP는 가상 MAC 여러 개로 한 그룹 안에서 부하를 나누는 시스코 방식) → 동작 원리(VRRP Master·Backup과 실제 주소를 가상 IP로 쓰는 경우, GLBP AVG가 ARP 응답마다 다른 AVF의 가상 MAC을 주는 과정) → 확인(`show vrrp brief`, `show glbp brief`, PC `arp -a`).
- **추적과 우선순위 감소**: 8장의 track 객체를 FHRP에 붙여 업링크가 끊긴 장비가 스스로 우선순위를 낮추는 원리. preempt가 없으면 감소가 소용없는 이유를 함께 설명한다.
- **MST(802.1s)**: 구체적 대상(VLAN 40개면 PVST+ 트리 40개가 돈다) → 정의(VLAN 여러 개를 인스턴스 하나에 묶어 트리 수를 줄이는 STP) → 동작 원리(리전은 이름·리비전·VLAN 매핑이 모두 같은 스위치 묶음, IST와 MSTI, 리전 밖에서는 리전 전체가 한 다리처럼 보임) → 확인(`show spanning-tree mst configuration`, `show spanning-tree mst <번호>`).
- **리전 경계(Boundary)**: 설정 한 글자라도 다르면 다른 리전이 되고, 경계 포트에서는 인스턴스별 설정이 무시되고 CIST를 따른다는 점. 이것이 부하 분산을 조용히 무너뜨리는 과정을 설명한다.
- **STP 루트와 게이트웨이 정렬**: VLAN 묶음마다 STP 루트와 FHRP 활성 장비를 같은 분배 스위치에 두지 않으면 프레임이 분배 스위치 사이 링크를 한 번 더 건너는 이유.

## 준비와 완료 기준
- 준비: 9장까지의 누리마켓 상태, n2의 HSRP 설정. 보유 랩 `nc-10a-fhrp`, `nc-10b-mst`.
- 완료 기준: 두 보유 랩 채점 100%. 누리마켓 랩에서 모든 스위치가 같은 리전에 들고(Bound 표시 없음), VLAN 10·20은 `HQ-D1`, VLAN 30·40은 `HQ-D2`를 지나며, 각 VLAN 묶음의 HSRP 활성 장비가 그 묶음의 STP 루트와 같다.

## 절 구성
### 10.1 놀고 있는 분배 스위치
n2의 HSRP 상태에서 모든 VLAN 트래픽이 `HQ-D1`만 지나는 것을 `tracert`와 `show standby brief`로 보인다. 이중화와 부하 분산이 다른 목표라는 점을 정리한다.
- 핵심 개념: 이중화와 부하 분산의 차이
- 확인 명령: `show standby brief`, `tracert`
- 그림 후보: 도식 10-1 한쪽만 쓰는 분배 계층

### 10.2 VRRP와 추적
VRRP 그룹을 만들고 우선순위·preempt·track 감소를 설정한다. 업링크를 끊어 Master가 넘어가는 것과 복구 후 돌아오는 것을 확인하고, HSRP와 명령·용어를 표로 비교한다.
- 핵심 개념: VRRP Master·Backup, `vrrp <그룹> track <번호> decrement <값>`
- 확인 명령: `show vrrp brief`, `show vrrp`, `show track`
- 그림 후보: 표 10-1 HSRP·VRRP·GLBP 비교, 화면 10-1 업링크 장애 전후 `show vrrp brief`

### 10.3 GLBP로 한 그룹 안에서 나누기
GLBP AVG와 AVF가 정해지는 순서와 가상 MAC 할당을 설명하고, 두 PC가 서로 다른 가상 MAC을 게이트웨이로 받는 것을 `arp -a`로 확인한다. AVF 하나가 죽었을 때 다른 AVF가 그 가상 MAC을 넘겨받는 원리를 설명한다.
- 핵심 개념: AVG, AVF, 가상 MAC 0007.b400.xxyy, round-robin
- 확인 명령: `show glbp brief`, `show glbp`, `arp -a`(PC)
- 그림 후보: 도식 10-2 GLBP ARP 응답 분배

### 10.4 PVST+에서 MST로
VLAN 수만큼 트리가 도는 PVST+의 부담을 보이고 MST 리전과 인스턴스를 설정한다. 인스턴스 1과 2의 루트를 나눠 각 접근 스위치의 차단 포트가 인스턴스마다 다른 쪽에 생기는 것을 확인한다.
- 핵심 개념: 리전, IST·MSTI, `spanning-tree mst <번호> root primary`
- 확인 명령: `show spanning-tree mst configuration`, `show spanning-tree mst 1`·`2`, `show spanning-tree vlan <번호>`
- 그림 후보: 도식 10-3 인스턴스별 논리 토폴로지, 화면 10-2 Altn BLK 위치 비교

### 10.5 리전이 어긋났을 때
리비전 하나가 다른 스위치를 넣어 Bound 포트가 생기고, 그 스위치가 인스턴스 루트를 자기 자신으로 보는 화면을 읽는다. 원인 찾는 순서(차단 포트 위치 → Bound 표시 → 세 값 비교)를 정리한다.
- 핵심 개념: 리전 경계, CIST를 따르는 경계 포트
- 확인 명령: `show spanning-tree mst <번호>`(Type 열 Bound), `show spanning-tree mst configuration`
- 그림 후보: 화면 10-3 리비전 불일치 스위치의 `show spanning-tree mst 2`

### 10.6 루트와 게이트웨이를 같은 쪽에
VLAN 30의 STP 루트는 `HQ-D2`인데 HSRP 활성은 `HQ-D1`인 경우 프레임이 분배 스위치 사이 링크를 거치는 경로를 그린다. 묶음별로 루트와 활성 장비를 맞추는 설계 표를 만든다.
- 핵심 개념: 루트·게이트웨이 정렬
- 확인 명령: `show standby brief`, `show spanning-tree vlan <번호>`
- 그림 후보: 도식 10-4 정렬 전후 프레임 경로

## 실습
### 실습 10-1 VRRP와 GLBP, 업링크 추적 (약 45분) — 랩 `nc-10a-fhrp`
- 상황: 누리마켓 본사 분배 라우터 DR1·DR2가 영업망(VLAN 10, `10.20.10.0/24`)을 VRRP로, 개발망(VLAN 20, `10.20.20.0/24`)을 GLBP로 이중화한다. 가상 게이트웨이 `.1`, DR1 `.2`, DR2 `.3`, 코어 업링크 `10.255.0.0/30`·`10.255.0.4/30`, 서버 `10.20.100.10`.
- 하는 일: (DR1) VRRP 10 가상 IP 10.20.10.1, 우선순위 120 → track 1(Gi0/1 line-protocol)과 `vrrp 10 track 1 decrement 30` → GLBP 20 가상 IP 10.20.20.1, 우선순위 150, preempt → (DR2) VRRP 10, GLBP 20 기본값 → 연습으로 DR1 Gi0/1 shutdown·복구.
- 확인: `show vrrp brief`(DR1 Master, DR2 Backup), `show glbp brief`(DR1 AVG Active, DR2 Standby와 AVF), PC-LINE1·PC-LINE2 `arp -a`의 0007.b400.140x, 세 PC → SRV ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-10a-fhrp)

### 실습 10-2 MST 리전과 인스턴스별 루트 분산 (약 40분) — 랩 `nc-10b-mst`
- 상황: 누리마켓 본사 분배·접근 스위치 네 대를 PVST+에서 MST로 바꾼다. VLAN 10 영업·20 개발(인스턴스 1), 30 경영지원·40 손님 무선(인스턴스 2), PC는 `10.20.10.0/24`·`10.20.30.0/24`.
- 하는 일: 네 스위치 `spanning-tree mode mst` → 리전 NURI, 리비전 2, 인스턴스 1 = VLAN 10,20, 인스턴스 2 = VLAN 30,40 → DSW1은 인스턴스 0·1 root primary와 2 root secondary, DSW2는 그 반대.
- 확인: `show spanning-tree mst configuration`, ASW1·ASW2 `show spanning-tree mst 1`(Fa0/24 Altn BLK)·`2`(Fa0/23 Altn BLK), 같은 VLAN PC 사이 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-10b-mst)

### 실습 10-3 새 접근 스위치 뒤 부하 분산 장애 (약 40분) — 검증+(`nc-10c-mst-region-ts`)
- 상황: 티켓 "새로 단 `HQ-A2` 아래 VLAN 30 사용자가 모두 `HQ-D1` 쪽으로만 나감. 링크 사용률이 한쪽으로 쏠림. 통신은 됨."
- 토폴로지: `HQ-D1`·`HQ-D2`(L3 스위치, HSRP), `HQ-A1`·`HQ-A2`(접근), VLAN 10·20·30·40 PC 각 하나(`HQ-A2` 아래 VLAN 10·30, `HQ-A1` 아래 VLAN 20·40), VLAN 100 서버 하나(`HQ-A1` 아래).
- 시작 상태: 네 스위치 MST, `HQ-A1`·`HQ-D1`·`HQ-D2`는 리전 NURI 리비전 3, `HQ-A2`만 리비전 2(설치 기사가 예전 설정 파일을 씀). 추가 고장으로 VLAN 30·40의 HSRP 활성이 `HQ-D1`(인스턴스 2 루트는 `HQ-D2`).
- 하는 일: VLAN 30 PC `tracert`로 쏠림 확인 → `HQ-A2` `show spanning-tree mst 2`에서 Bound와 "Root this switch for MST2" 확인 → 세 값 비교로 리비전 수정 → VLAN 30·40 HSRP 우선순위를 `HQ-D2`가 높게 고쳐 루트와 정렬.
- 확인: `HQ-A2` `show spanning-tree mst 2`에서 `HQ-D2` 쪽 포트가 Root FWD이고 Bound 없음, `show standby brief`에서 VLAN 30·40 Active가 `HQ-D2`, VLAN 30 PC `tracert`의 첫 홉이 `HQ-D2` 실주소, VLAN 10은 그대로 `HQ-D1`이 Active, VLAN 10·30·40 PC → 서버 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 리비전 불일치 시 경계 포트가 Bound로 표시되고 불일치 스위치가 MSTI 루트를 자신으로 보는 동작은 저자가 `nc-10b` 정답에 `revision 1`만 바꿔 실행해 확인했다. 리전 경계 동작은 엔진 있음(l2sec.test.js 212행). 검증+(nc-10c-mst-region-ts). 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-10a-fhrp: `show`(`show vrrp brief`의 Master·Backup, `show track 1`, `show glbp brief`의 AVG·Standby·AVF, PC `arp -a`의 GLBP 가상 MAC), `config`(track 1 line-protocol, `vrrp 10 track 1 decrement 30`), `ping`(세 PC → SRV).
- nc-10b-mst: `show`(`show spanning-tree mst configuration`의 이름·리비전·매핑, `show spanning-tree mst 0`·`1`·`2`의 포트 역할, `show spanning-tree vlan 30`의 mstp), `stpRoot`(VLAN 10·20은 DSW1, 30·40은 DSW2), `ping`.
- nc-10c-mst-region-ts: `show`(`HQ-A2` `show spanning-tree mst configuration`의 리비전 3, `HQ-A2` `show spanning-tree mst 2`에서 Bound가 없음을 `absent`로, `HQ-D2` 쪽 포트 Root FWD, `HQ-D2` `show standby brief`에서 VLAN 30·40 Active), `stpRoot`(VLAN 30은 `HQ-D2`), `ping`(VLAN 30 PC → 서버). `stpRoot`는 장비 기준이라 리전이 갈라져도 `HQ-D2`가 자기 리전의 루트로 남아 통과할 수 있으므로 `HQ-A2`의 `show` 검사를 함께 쓴다.

## 영상
- 강의편(약 11분): 훅(분배 스위치 두 대 중 한 대의 링크 사용률만 꽉 찬 화면) → 이중화와 부하 분산 → HSRP·VRRP·GLBP 비교 표 → track 감소로 Master가 넘어가는 장면 → GLBP ARP 응답 분배 도식 → MST 리전과 인스턴스 → 리비전 하나로 리전이 갈라지는 화면 → 루트와 게이트웨이 정렬 → 정리와 11장 예고(IPv6 라우팅).
- 실습편(약 11분): 랩 `nc-10a` VRRP·track·GLBP 설정과 업링크 장애 연습 → 채점 → 랩 `nc-10b` MST 리전과 루트 분산 → 차단 포트 위치 확인 → 채점 → 실습 10-3 Bound 화면과 수정 후 화면 → 11장 예고.

## 실제 장비와의 차이
- VRRP는 v2 방식만 있다. `fhrp version vrrp v3`와 주소 계열 문법을 받지 않고, `show vrrp`의 시간 값은 고정이다(저자 실행으로 확인).
- GLBP 부하 분산 방식(`load-balancing host-dependent`·`weighted`)은 저장만 하고 동작은 round-robin뿐이다(`src/engine/l3.js` 1150~1160행 부근).
- HSRP IPv6 그룹이 없다. `standby version 2`는 동작한다(l3.js 1137행).
- MST와 PVST+ 스위치가 섞인 경계는 모델링하지 않는다. MST 쪽 포트는 지정 포트로 전달 상태가 되어 섞인 고리가 끊기지 않는다(`src/engine/mst.js` 13~14행). 실습에서 PVST+ 스위치를 남겨 두지 않는다.
- MST 타이머 명령(`spanning-tree mst hello-time` 등)은 받기만 하고 아무 일도 하지 않는다(`src/ios/config-l2sec.js` 235행). 수렴 시간도 없다.
- `show spanning-tree mst configuration digest`를 받지 않는다(저자 실행으로 확인). 리전 비교는 세 값을 직접 비교한다.

## 확인 문제 후보
- HSRP·VRRP·GLBP의 가상 MAC 형식과 표준 여부를 표로 쓴다.
- preempt 없이 track 감소만 넣었을 때 업링크 장애 후 무슨 일이 생기는지 쓴다.
- GLBP에서 PC 두 대가 같은 가상 MAC을 받는 경우가 언제인지 설명한다.
- 리전 이름은 같고 리비전만 다를 때 경계 포트의 인스턴스 2 역할이 어떻게 정해지는지 쓴다.
- VLAN 30의 STP 루트와 HSRP 활성 장비가 다를 때 PC에서 서버까지 프레임 경로를 그린다.

## 참고 자료
- [1] RFC 5798, "Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6", https://www.rfc-editor.org/rfc/rfc5798
- [2] Cisco, "First Hop Redundancy Protocols Configuration Guide" 중 GLBP 절 (원고 쓸 때 URL 확인)
- [3] IEEE 802.1Q-2018 중 MSTP 조항(802.1s가 통합됨), https://standards.ieee.org/ieee/802.1Q/6844/ (원고 쓸 때 URL 확인)
- [4] Cisco, "Understanding Multiple Spanning Tree Protocol (802.1s)" 문서 (원고 쓸 때 URL 확인)

## 열린 문제
- 빈 곳: MST–PVST+ 경계(PVST Simulation). 실제 이전 작업에서 가장 흔한 문제인데 실습할 수 없다.
- 빈 곳: GLBP host-dependent·weighted, VRRPv3, HSRP IPv6.
- PLAN 4절 색인에는 NC 10에 "VRRP, GLBP, MST 리전·인스턴스"만 있고, 리전 경계(Boundary)와 STP 루트·게이트웨이 정렬, 우선순위 감소(track)는 없다. 이 장 개념으로 색인에 더하는 것을 제안한다.
- `HQ-A2`와 VLAN 30·40은 SERIES 주소 계획에 없는 제안 값이다. n2의 VLAN 구성(NB)과 맞춰 소유자가 확정한다.
