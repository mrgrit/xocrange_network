# 6장. 스패닝 트리

- 팩: NA 네트워크 기초와 스위칭 · 장 6 / 전체 10
- 선수: NA 1~5장
- 시나리오: 누리마켓 n1 진행. 분배 스위치 `HQ-D2`를 추가해 층 스위치마다 업링크가 두 개가 되면서 2계층 루프가 생긴다. Rapid-PVST로 VLAN 10·20·99는 `HQ-D1`, VLAN 30·40은 `HQ-D2`를 루트로 두고, 층 스위치 PC 포트를 보호한다
- 분량 목표: 교재 약 32쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(na-06a-stp-tuning), 엔진 있음(test/protocols.test.js "STP blocks one port in a switch triangle and picks the configured root", test/l2sec.test.js "errdisable recovery re-enables a BPDU-guard port"), 빈 곳: 브로드캐스트 폭주 재현; 검증+(na-06b-root-cost) (test/labs-na.test.js)

## 장의 질문
스위치를 이중으로 이으면 생기는 루프를 STP는 어떻게 끊고, 어느 링크를 막을지를 관리자가 어떻게 정하는가?

## 학습 목표
1. 이중 연결된 2계층 망에서 루프가 브로드캐스트 폭주와 MAC 표 혼란을 일으키는 과정을 설명한다.
2. 브리지 ID(우선순위 + VLAN 번호 + MAC)로 루트 브리지를 예측하고 `show spanning-tree vlan`의 Root ID·Bridge ID로 확인한다.
3. 경로 비용과 브리지 ID로 루트 포트·지정 포트·대체 포트를 정하고, 포트 비용을 바꿔 막히는 링크를 옮긴다.
4. Rapid-PVST에서 VLAN마다 루트를 다르게 두어 링크를 나눠 쓰게 설정한다.
5. PortFast와 BPDU Guard를 PC 포트에 설정하고, 스위치가 꽂혔을 때 포트가 err-disabled 되는 것을 확인한다.

## 새로 설명하는 개념
- 2계층 루프와 브로드캐스트 폭주: 이더넷 프레임에 TTL이 없어 루프에서 브로드캐스트가 끝없이 복제되고 MAC 표가 출렁이는 현상. 시뮬레이터가 재현하지 않으므로 도식으로 설명한다(열린 문제 1).
- STP와 Rapid-PVST: 루프를 막기 위해 포트 일부를 차단하는 프로토콜, BPDU, 802.1D STP와 RSTP의 차이(수렴 속도), Cisco의 VLAN별 인스턴스(PVST+·Rapid-PVST+)까지. MST는 NC 10장.
- 루트 브리지: 브리지 ID 구성(우선순위 4096 단위 + sys-id-ext), 가장 낮은 브리지 ID가 루트, `root primary`·`root secondary` 매크로가 넣는 값.
- 포트 역할과 상태: 루트 포트, 지정 포트, 대체 포트(Altn), 전달(FWD)·차단(BLK). 선택 순서(루트까지 비용 → 상대 브리지 ID → 상대 포트 ID → 자기 포트 ID)와 포트 비용 표(Fa 19, Gi 4).
- PortFast와 BPDU Guard: PC 포트를 바로 전달 상태로 두는 설정과, 그 포트에 BPDU가 들어오면 err-disabled로 끊는 보호, err-disabled 해제 방법(`shutdown`/`no shutdown`).

## 준비와 완료 기준
- 준비: 랩 `na-06a-stp-tuning`, 랩 `na-06b-root-cost`(5장 `na-05c-hq-svi` 끝 상태 + `HQ-D2`).
- 완료 기준: VLAN마다 의도한 스위치가 루트이고 의도한 포트가 Altn BLK이며, PC 포트는 Edge로 표시되고 꽂힌 스위치 포트는 err-disabled. 두 랩 채점 100%.

## 절 구성
### 6.1 이중 연결과 2계층 루프
`HQ-D2`를 추가해 층 스위치에서 분배 스위치로 가는 길이 둘이 된 구성도를 먼저 그린다. 브로드캐스트 프레임 하나가 루프를 돌며 복제되고, 스위치가 같은 출발지 MAC을 이 포트 저 포트에서 배워 MAC 표가 흔들리는 과정을 단계별 도식으로 설명한다. 시뮬레이터는 STP를 끈 상태에서도 폭주를 재현하지 않는다는 것을 밝히고(엔진 빈 곳), STP가 필요한 이유로 넘어간다.
- 핵심 개념: 이중화, 2계층 루프, 브로드캐스트 폭주, MAC 표 흔들림
- 확인 명령: 없음(설명 절)
- 그림 후보: 도식 6-1 루프를 도는 브로드캐스트 복제 단계, 도식 6-2 누리마켓 n1 이중 업링크 구성도

### 6.2 루트 브리지 뽑기
`show spanning-tree vlan 10`의 Root ID와 Bridge ID 묶음에서 Priority·Address 칸을 읽고, 우선순위 32768에 VLAN 번호가 더해진 값(32778)이 보이는 이유를 sys-id-ext로 설명한다. 기본값에서는 MAC이 가장 낮은 스위치가 루트가 되고, 그것이 층 스위치일 수 있다는 것을 실습 랩에서 확인한다(어느 장비인지는 랩에서 실제로 본다). `spanning-tree vlan 10 root primary`와 `priority 24576`이 같은 결과를 내는지 비교한다.
- 핵심 개념: BPDU, 브리지 ID, 우선순위, sys-id-ext, 루트 브리지
- 확인 명령: `show spanning-tree vlan <번호>`
- 그림 후보: 도식 6-3 브리지 ID 비트 구성, 화면 6-1 `show spanning-tree vlan 10` 머리 부분

### 6.3 포트 역할: 어느 포트를 막는가
루트가 아닌 스위치마다 루트까지 비용이 가장 낮은 포트가 루트 포트, 링크마다 루트에 더 가까운 쪽이 지정 포트, 나머지가 대체 포트라는 규칙을 정의한다. Fa 19·Gi 4 비용으로 실습 토폴로지의 경로 비용을 손으로 계산해 어느 포트가 Altn BLK가 될지 예측하고 `show spanning-tree`의 Role·Sts·Cost 칸으로 맞춰 본다. 분배 스위치 사이 Fa 링크가 막히는 것을 보고, 인터페이스 `spanning-tree cost`로 비용을 바꿔 막히는 위치를 층 스위치 업링크로 옮긴다.
- 핵심 개념: 루트 포트, 지정 포트, 대체 포트, 경로 비용, 포트 ID
- 확인 명령: `show spanning-tree vlan <번호>`(Interface 표)
- 그림 후보: 도식 6-4 비용 계산이 적힌 구성도, 표 6-1 포트 역할 선택 순서

### 6.4 Rapid-PVST와 VLAN별 부하 분산
`spanning-tree mode rapid-pvst`로 바꾸면 Spanning tree enabled protocol 줄이 `ieee`에서 `rstp`로 바뀌는 것을 확인하고, RSTP가 802.1D보다 빨리 수렴하는 이유(제안·동의 교환, 대체 포트의 즉시 전환)를 설명한다. VLAN 10·20·99는 `HQ-D1`, VLAN 30·40은 `HQ-D2`를 루트로 두면 VLAN마다 막히는 업링크가 달라져 두 업링크가 모두 쓰인다는 것을 두 VLAN의 `show spanning-tree` 출력으로 비교한다. 시뮬레이터는 수렴을 즉시 계산하므로 수렴 시간 차이는 설명으로 다룬다.
- 핵심 개념: RSTP, Rapid-PVST+, VLAN별 루트, 부하 분산
- 확인 명령: `show spanning-tree vlan 10`, `show spanning-tree vlan 30`
- 그림 후보: 도식 6-5 VLAN 10과 VLAN 30의 논리 트리 비교

### 6.5 PortFast와 BPDU Guard
PC 포트는 루프를 만들 일이 없으므로 PortFast로 바로 전달 상태에 두고, 출력의 Type 칸에 `Edge`가 붙는 것을 확인한다. 회의실에 누군가 가져온 작은 스위치를 PC 포트에 꽂으면 BPDU가 들어오고, BPDU Guard가 켜진 포트는 `%SPANTREE-2-BLOCK_BPDUGUARD`·`%PM-4-ERR_DISABLE` 로그와 함께 err-disabled가 된다는 것을 `show logging`과 `show interfaces status`로 본다. 원인 장비를 치운 뒤 `shutdown` / `no shutdown`으로 포트를 되살리는 절차를 쓴다.
- 핵심 개념: PortFast, Edge 포트, BPDU Guard, err-disabled
- 확인 명령: `show interfaces status`, `show logging`
- 그림 후보: 화면 6-2 err-disabled가 보이는 `show interfaces status`, 화면 6-3 BPDU Guard 로그

## 실습
### 실습 6-1 Rapid-PVST 루트 조정과 엣지 포트 보호 (약 45분) — 랩 `na-06a-stp-tuning`
- 상황: 누리마켓 부산 물류센터 작업동 설비망(`10.30.200.0/23`) 스위치 세 대가 삼각형으로 연결되어 있고, MAC이 가장 낮은 라인 스위치 LINE-1이 모든 VLAN의 루트가 되어 분배 스위치 사이 링크가 막혀 있다.
- 하는 일: 세 스위치 Rapid-PVST → VLAN 200은 DIST-N primary·DIST-S secondary, VLAN 201은 반대 → LINE-1 Fa0/1·Fa0/2에 PortFast와 BPDU Guard.
- 확인: `show spanning-tree vlan 200`·`vlan 201`에서 루트와 LINE-1 Gi0/2(VLAN 200)·Gi0/1(VLAN 201) Altn BLK, Fa0/1 Edge, HMI-1 → MES-SRV·QC-PC → QC-SRV ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(na-06a-stp-tuning)

### 실습 6-2 누리마켓 본사 루트 배치와 링크 비용 (약 40분) — 랩 `na-06b-root-cost`
- 상황: `HQ-D2`가 들어와 층 스위치마다 업링크가 둘이 됐다. 기본값 그대로 두었더니 층 스위치가 루트가 되거나 분배 스위치 사이 링크가 막혀 트래픽이 층 스위치를 거쳐 돈다는 지적이 나왔다. 1층 회의실 포트(`HQ-A1` Fa0/6)에는 누군가 작은 스위치를 꽂아 두었다.
- 토폴로지: `na-05c-hq-svi` 끝 상태 + `HQ-D2`(L3 스위치, Vlan99 `10.20.99.3`). `HQ-D1`·`HQ-D2`를 Fa0/23으로 직결, `HQ-A1`·`HQ-A2`는 Gi0/1 → `HQ-D1`, Gi0/2 → `HQ-D2`. `HQ-A1` Fa0/6(VLAN 10)에 회의실 스위치 MEET-SW(설정 없음)와 그 아래 MEET-PC(`10.20.10.31`).
- 시작 상태: STP 기본값(PVST)이라 MAC이 가장 낮은 층 스위치 `HQ-A1`이 모든 VLAN의 루트다. 새 링크는 트렁크(4장 기준)로 설정되어 있고 PortFast는 없다.
- 하는 일: `show spanning-tree vlan 10`으로 현재 루트와 막힌 포트 기록 → 네 스위치 Rapid-PVST → VLAN 10·20·99 루트 `HQ-D1`(백업 `HQ-D2`), VLAN 30·40 루트 `HQ-D2`(백업 `HQ-D1`) → 루트가 아닌 분배 스위치의 루트 포트가 층 스위치 쪽(Gi 4 + 4 = 8)으로 잡힌 것을 Fa0/23 비용 19와 비교해 설명하고 양 끝 `spanning-tree cost`로 조정 → 층 스위치 PC 포트 Fa0/1~18에 PortFast·BPDU Guard → Fa0/6 err-disabled 확인.
- 확인: 네 스위치 `show spanning-tree vlan 10`·`vlan 30`, `HQ-A1` `show interfaces status`, `show logging`, PC 사이 ping.
- 원상복구: 랩 다시 불러오기. 7장 `na-07b`는 이 끝 상태에서 Fa0/24를 더해 시작한다.
- 엔진: 검증+(na-06b-root-cost; test/labs-na.test.js에서 다른 정답(priority 값, VLAN별 비용 2, 전역 PortFast·BPDU Guard 기본값) 100%, 비용 미조정·한쪽만 조정·`HQ-A2` PVST 유지·BPDU Guard 누락이 각각 실패). 기대 포트 역할(VLAN 10에서 `HQ-D2` Fa0/23 Root, 층 스위치 Gi0/2 Altn BLK)은 엔진 출력으로 확인했다. 비용은 4 이하여야 층 스위치 쪽 업링크가 막힌다. 5~7이면 층 스위치(루트 경로 비용 4)가 지정 포트를 가져 분배 스위치 쪽 포트가 막힌다(10장 오답 시험 "Port-channel cost 6").

## 채점
- na-06a-stp-tuning: `show`(LINE-1 `show spanning-tree vlan 200`의 `rstp`, DIST-S·DIST-N 백업 우선순위 28872·28873, LINE-1 Gi0/2·Gi0/1 Altn BLK, DIST-S Gi0/1 Root FWD, Fa0/1 `P2p Edge`), `config`(DIST-S `spanning-tree mode rapid-pvst`, LINE-1 Fa0/1·Fa0/2 bpduguard), `stpRoot`(VLAN 200 DIST-N, VLAN 201 DIST-S), `ping`(2쌍).
- na-06b-root-cost: `show`(`show spanning-tree`의 protocol rstp, 백업 루트 우선순위 28672, `HQ-D2` VLAN 10·`HQ-D1` VLAN 30의 Fa0/23 Root FWD, `HQ-A1` VLAN 10 Gi0/2·`HQ-A2` VLAN 30 Gi0/1 Altn BLK, Fa0/1·Fa0/13 Edge, `HQ-A1` `show interfaces status`의 Fa0/6 err-disabled), `stpRoot`(VLAN 10·20·99 `HQ-D1`, VLAN 30·40 `HQ-D2`), `config`(`HQ-A2` BPDU Guard, 포트별 또는 전역 기본값), `ping`(층 사이, `HQ-D2` 관리 주소).

## 영상
- 강의편(약 10분): 훅 — 케이블 하나 더 꽂았을 뿐인데 사무실 전체가 멈춘 브로드캐스트 폭주 이야기(도식, 15초) → 루프 복제 단계 도식 → 브리지 ID로 루트 뽑기 → 비용 계산이 적힌 구성도로 포트 역할 맞히기 → VLAN별 루트 두 장 비교 → BPDU Guard가 회의실 스위치를 끊는 장면(시뮬레이터 화면) → 정리와 다음 편(막힌 링크를 묶어서 쓰기) 예고
- 실습편(약 10분): 랩 `na-06b-root-cost` 초기화 → 기본값의 루트가 층 스위치인 것을 `show spanning-tree`로 발견 → 루트만 옮겼더니 분배 스위치 사이 링크가 여전히 막힘 → 비용 계산으로 원인 찾기 → `spanning-tree cost` 조정 후 Root·Altn 재확인 → BPDU Guard로 Fa0/20 err-disabled → 채점 100% → `na-06a`의 VLAN 60·70 출력만 나란히 보임

## 실제 장비와의 차이
- STP는 설정을 바꾸는 즉시 수렴한다. Listening·Learning 상태와 Hello·Forward Delay 타이머가 없고 상태는 FWD·BLK 둘뿐이다(src/engine/l2.js 373행 `state: role === 'Altn' ? 'BLK' : 'FWD'`).
- `spanning-tree mode pvst`와 `rapid-pvst`의 차이는 출력의 protocol 표시(`ieee`·`rstp`)뿐이다(src/ios/show.js 179행). 수렴 속도 차이는 볼 수 없다.
- STP를 꺼도 브로드캐스트 폭주가 일어나지 않는다. 플러딩이 장비·VLAN마다 한 번만 방문한다(src/engine/l2.js 508~523행 `ctx.seen`).
- `show spanning-tree`의 Type 칸은 항상 `P2p`, Aging Time은 20으로 고정이다(src/ios/show.js 189·194행). `show spanning-tree summary`·`root`·`interface`는 없다(src/ios/cli.js 154행).
- 인터페이스 `spanning-tree vlan <목록> port-priority`는 VLAN 목록을 무시하고 모든 VLAN의 포트 우선순위를 바꾼다(src/ios/config.js 437행). 실제 장비는 지정한 VLAN에만 적용한다.
- 스위치에 Gi 포트가 둘뿐이라(src/model.js 41행) 분배 스위치 사이를 Fa로 잇는다. 실제 설계라면 분배 스위치 사이를 가장 빠른 링크로 잇는다.

## 확인 문제 후보
- `show spanning-tree vlan 30`에서 Bridge ID Priority가 28702다. 설정한 우선순위 값과 쓴 명령을 추정하라.
- 세 스위치의 브리지 ID와 링크 비용이 주어진 그림에서 루트 브리지, 각 스위치의 루트 포트, 차단 포트를 고르라.
- 층 스위치 PC 포트에 PortFast만 켜고 BPDU Guard를 켜지 않으면 어떤 위험이 남는가?
- `show interfaces status`에서 Fa0/20이 err-disabled다. 원인을 확인할 명령과 되살리는 순서는?
- VLAN 10과 VLAN 30의 루트를 서로 다른 분배 스위치에 두는 이유를 링크 사용 관점에서 쓰라.

## 참고 자료
- [1] IEEE 802.1D MAC Bridges 표준(STP·RSTP) (원고 쓸 때 URL 확인)
- [2] IEEE 802.1 Working Group. https://1.ieee802.org/
- [3] Cisco, "Understand Rapid Spanning Tree Protocol (802.1w)" 기술 문서 (원고 쓸 때 URL 확인)
- [4] Cisco, "Spanning Tree PortFast BPDU Guard Enhancement" 기술 문서 (원고 쓸 때 URL 확인)

## 열린 문제
1. 엔진 빈 곳: 2계층 루프와 브로드캐스트 폭주를 재현하지 못한다(플러딩 방문 집합). 개념 색인상 이 장의 첫 개념인데 설명만 가능하다. 시뮬레이션 모드에서 "STP 끔 + 루프" 상황을 일정 단계까지 복제해 보여 주는 표시 기능이 있으면 강의편 훅을 실제 화면으로 바꿀 수 있다.
2. 엔진 빈 곳: STP 타이머·수렴 과정이 없어 RSTP와 802.1D의 차이, PortFast의 효과(전달까지 걸리는 시간)를 화면으로 보일 수 없다.
3. 7장과의 연결: `na-06`에서 Fa0/23에 준 비용은 7장에서 Port-channel 1로 바뀌면 다시 지정해야 한다(EtherChannel 비용 12가 층 스위치 경유 비용 8보다 큼, src/engine/l2.js 274~280행). 7장 랩의 학습 포인트로 쓴다.
4. 엔진 확인: 장비 JSON은 기본과 다른 포트 목록을 저장할 수 있다(src/network.js 274행 `o.ports`). lab-kit에서 L3 스위치에 Gi 포트를 더 줄 수 있는지 확인하면 6·7장 토폴로지를 실제 설계에 가깝게 만들 수 있다.
