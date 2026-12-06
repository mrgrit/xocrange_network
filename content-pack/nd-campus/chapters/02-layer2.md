# 2장. 2계층 구축

- 팩: ND 캠퍼스망 설계·구축 · 장 2 / 전체 5
- 선수: 1장, NA 4(VLAN·트렁크·VTP), NA 6(STP), NA 7(EtherChannel)
- 시나리오: 물류센터 장비 설치 완료(케이블만 연결) → 다섯 스위치에 VLAN·트렁크·Po1·STP가 들어가 같은 VLAN 안의 통신과 관리 접속이 된다
- 분량 목표: 교재 약 30쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nd-02a-layer2) — `test/labs-b.test.js` 다른 정답(`test/labs-b-alt.mjs` nd-02a)과 오답 5종(CORE2 루트 누락, ACC2 VTP server, 기본 게이트웨이 누락, PortFast 누락, native VLAN 1)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 장의 질문
코어 두 대와 접근 스위치 세 대를 이중 업링크로 묶을 때, 루프 없이 두 코어가 업링크를 나눠 쓰게 하려면 무엇을 정해야 하는가?

## 학습 목표
1. 1장의 VLAN 표·포트 배정표에서 장비별 설정 목록과 입력 순서를 뽑는다.
2. VTP transparent 모드를 고르는 이유를 설명하고 다섯 스위치에 같은 VLAN 표를 만든다.
3. 업링크를 native VLAN 999·허용 목록이 정해진 802.1Q 트렁크로 고정하고 `show interfaces trunk`로 확인한다.
4. 코어 간 링크를 LACP Port-channel로 묶고 묶음이 트렁크 조건을 물려받는지 확인한다.
5. VLAN별 루트·보조 루트를 두 코어에 나누어 접근 스위치마다 VLAN에 따라 다른 업링크가 차단되게 하고, 출력으로 증명한다.

## 새로 설명하는 개념
- VLAN별 루트 배치로 업링크 나눠 쓰기: Rapid PVST+가 VLAN마다 트리를 따로 만든다는 것을 이용해 VLAN 10·99와 20·100의 루트를 다른 코어에 두는 설계. STP 동작 자체는 NA 6.
- VTP transparent를 고르는 이유: 리비전 번호로 VLAN 표가 덮어써지는 사고를 설계 단계에서 막는 선택. VTP 동작은 NA 4.
- 미사용 native VLAN과 허용 목록: 태그 없는 프레임이 의도하지 않은 VLAN으로 들어가는 것을 막고, 트렁크에 필요한 VLAN만 싣는 이유.
- L3 스위치 트렁크의 캡슐화 지정(`switchport trunk encapsulation dot1q`)이 먼저 필요한 이유.

## 준비와 완료 기준
- 준비: 랩 `nd-02a-layer2`. 케이블과 단말 주소만 있고 스위치에는 호스트 이름만 있다. EDGE는 3장까지 건드리지 않는다.
- 완료 기준: PC-ST1 ↔ PC-ST2, PC-SU1 ↔ PC-SU2 `ping`과 ADMIN → ACC1~3 관리 주소 `ping`이 되고, ACC1에서 VLAN 10은 Gi0/2, VLAN 20은 Gi0/1이 대체(Altn BLK) 포트다. 채점 100%.

## 절 구성
### 2.1 설계표에서 설정 목록으로
1장의 VLAN 표·포트 배정표를 장비별 설정 목록으로 옮기고, 입력 순서를 VLAN → 트렁크 → EtherChannel → STP → 관리 SVI로 정한다. 순서를 바꾸면 생기는 일(트렁크 전에 Po1을 만들면 묶음 조건이 어긋남)을 짚는다. 시작 상태를 `show vlan brief`·`show interfaces trunk`로 읽어 아무것도 없음을 확인한다.
- 핵심 개념: 설정 순서표, 시작 상태 확인
- 확인 명령: `show vlan brief`, `show interfaces trunk`
- 그림 후보: 표 2-1 장비별 설정 목록, 도식 2-1 연작 토폴로지(포트 이름 포함)

### 2.2 VLAN과 VTP transparent
다섯 스위치를 VTP transparent로 두고 VLAN 10·20·99·100·999를 이름과 함께 만든다. access 포트 범위(ACC1·ACC2 Fa0/1-10은 10, Fa0/11-20은 20, ACC3 Fa0/1-10은 100, Fa0/24는 99)를 `interface range`로 넣는다. `show vtp status`의 Operating Mode 칸과 `show vlan brief`의 포트 칸을 읽는다.
- 핵심 개념: VTP transparent, interface range
- 확인 명령: `show vtp status`
- 그림 후보: 화면 2-1 `show vlan brief` 칸 읽기

### 2.3 트렁크 고정
접근–코어 링크(코어 Fa0/1-3, 접근 Gi0/1-2)를 트렁크로 고정하고 native VLAN 999, 허용 VLAN 10,20,99,100,999를 지정한다. 코어는 L3 스위치라 캡슐화를 먼저 지정해야 `switchport mode trunk`가 받아들여지는 것을 오류 메시지로 보인다. `show interfaces trunk`의 세 구역(Mode·Native vlan, Vlans allowed, allowed and active)을 읽는다.
- 핵심 개념: 802.1Q 트렁크, native VLAN, 허용 목록, 캡슐화 지정
- 확인 명령: `show interfaces trunk`
- 그림 후보: 화면 2-2 `show interfaces trunk` 세 구역

### 2.4 코어 간 LACP Port-channel
CORE1–CORE2 Fa0/23-24를 양쪽 active로 묶어 Port-channel 1을 만들고, 2.3과 같은 트렁크 조건을 Po1에 준다. `show etherchannel summary`의 플래그(SU, P)를 읽고, 한쪽만 묶었을 때의 상태를 비교한다.
- 핵심 개념: LACP active, Port-channel, 묶음 플래그
- 확인 명령: `show etherchannel summary`
- 그림 후보: 화면 2-3 `Po1(SU) LACP Fa0/23(P) Fa0/24(P)` 줄

### 2.5 Rapid PVST+ 루트 배치와 PortFast
다섯 스위치를 Rapid PVST+로 바꾸고 CORE1은 VLAN 10·99 root primary·20·100 root secondary, CORE2는 그 반대로 둔다. `show spanning-tree vlan 10`에서 Bridge ID 우선순위(보조 루트 28672 + VLAN 번호 = 28682)를 읽고, ACC1의 루트 포트와 대체 포트가 VLAN에 따라 뒤바뀌는 것을 확인한다. 접근 포트에 PortFast를 켠다.
- 핵심 개념: root primary·secondary, 확장 시스템 ID, 루트 포트, 대체 포트, PortFast
- 확인 명령: `show spanning-tree vlan 10`, `show spanning-tree vlan 20`
- 그림 후보: 도식 2-2 VLAN 10과 VLAN 20의 트리 비교, 화면 2-4 ACC1 포트 역할 표

### 2.6 관리 SVI와 2계층 확인
ACC1~3에 VLAN 99 관리 주소와 기본 게이트웨이 10.80.99.1(3장에서 생김)을 넣는다. ADMIN에서 관리 주소로 `ping`하고, 같은 VLAN PC 사이 `ping`을 확인한다. 아직 게이트웨이가 없어 VLAN 사이 통신은 안 되는 것이 정상임을 적는다.
- 핵심 개념: 관리 SVI, ip default-gateway
- 확인 명령: `show ip interface brief`
- 그림 후보: 표 2-2 2계층 확인 항목과 결과

## 실습
### 실습 2-1 캠퍼스 L2 구축 (약 70분) — 랩 `nd-02a-layer2`
- 상황: 물류센터 스위치 다섯 대가 랙에 올라가고 케이블이 연결됐다. 1장의 계획표대로 L2를 구성한다.
- 하는 일: 다섯 스위치 콘솔 전역 설정 모드에서 VTP·VLAN → 코어·접근 업링크 트렁크 → CORE1·CORE2 Po1 → Rapid PVST+와 루트 배치 → 접근 포트 PortFast → ACC1~3 관리 SVI와 게이트웨이.
- 확인: `show interfaces trunk`, `show etherchannel summary`, ACC1 `show spanning-tree vlan 10`·`vlan 20`, ADMIN·PC `ping`.
- 원상복구: 랩 다시 불러오기. 3장 랩은 이 단계의 정답 상태에서 시작한다(`buildStage(L, 2)`).
- 엔진: 검증+(nd-02a-layer2).

## 채점
- `nd-02a-layer2`(100점, 다섯 영역): VLAN·VTP(`show` vlan brief 이름 정규식 5대, `show` vtp status 2대, `vlan` access 포트 5건), 트렁크(`trunk` 5건, `show` native 999·허용 목록 3건), EtherChannel(`show` etherchannel summary 2건, Po1 트렁크 조건 1건), STP(`show` rstp 2건, `stpRoot` 4건, 보조 루트 우선순위 2건, ACC1 대체 포트 2건, `config` PortFast 3건), 관리(`show` SVI 3건, `config` 기본 게이트웨이, `ping` 4건).

## 영상
- 강의편(약 10분): 훅 — 루트를 정하지 않으면 접근 스위치 업링크 하나가 모든 VLAN에서 놀고 있는 `show spanning-tree` 화면 → 설정 순서표 슬라이드 → native VLAN·허용 목록 도식 → VLAN별 트리 두 개를 겹친 도식 → 시뮬레이션 모드로 VLAN 10 프레임이 Gi0/1로만 가는 장면 → 교훈 "트리를 VLAN마다 나누면 업링크 둘을 다 쓴다" → 다음 편 떡밥(게이트웨이도 둘로).
- 실습편(약 10분): 랩 불러오기(초기화) → VLAN·트렁크 입력, 코어에서 캡슐화 오류를 먼저 겪고 고침 → Po1 묶기와 플래그 읽기 → 루트 배치 전후 ACC1 포트 역할 비교 → 관리 `ping` → 채점 100%.

## 실제 장비와의 차이
- STP 수렴이 즉시 일어난다(`src/network.js:136-148`). Rapid PVST+의 제안·합의 교환이나 포트 상태 전이 시간을 볼 수 없으므로 원고는 최종 포트 역할만 보인다.
- 접근 스위치 Gi 포트가 코어 Fa 포트에 붙으면 100 Mbps로 동작하고 STP 비용 19를 쓴다(`test/labs-b.test.js` "a Gi port linked to a Fa port runs at 100 Mbps"). 실제 장비와 같은 결과이며 원고에서 경로 비용 계산에 쓴다.

## 확인 문제 후보
- `show interfaces trunk` 출력에서 native VLAN이 어긋난 포트를 찾고 그 결과를 설명한다.
- CORE2의 VLAN 10 Bridge ID 우선순위가 28682인 이유를 계산으로 보인다.
- ACC2에서 VLAN 20의 대체 포트가 어느 업링크인지 예측하고 근거를 쓴다.
- VTP server 모드 스위치를 하나 섞었을 때 생길 수 있는 사고를 설명한다.
- PortFast를 업링크에 켜면 안 되는 이유를 쓴다.

## 참고 자료
- [1] IEEE 802.1Q, Bridges and Bridged Networks (원고 쓸 때 URL 확인)
- [2] IEEE 802.1AX, Link Aggregation (원고 쓸 때 URL 확인)
- [3] Cisco, Catalyst 스위치 Rapid PVST+ 설정 안내 (원고 쓸 때 URL 확인)

## 열린 문제
1. 2장 실습이 한 개다. 목표 8개 안에서는 늘리지 않고, NG D-02·D-03·D-04·D-05 드릴을 이 토폴로지로 만들면 연습 문제로 연결할 수 있다.
2. VLAN 이름은 OFFICE·WAREHOUSE로 정했다(OUTLINE 7절 2, 2026-12-06).
