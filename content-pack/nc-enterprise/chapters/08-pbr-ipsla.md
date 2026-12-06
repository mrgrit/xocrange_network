# 8장. 정책 기반 라우팅과 IP SLA

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 8 / 전체 12
- 선수: NB 1장(플로팅 정적 경로), NB 6장(확장 ACL), NA 5장(VLAN 간 라우팅, 하위 인터페이스), NC 4장(route-map)
- 시나리오: ISP1 회선은 링크가 살아 있는데 ISP1 내부 장애로 인터넷이 안 되는 사고가 났다. 누리마켓은 IP SLA로 실제 도달 여부를 감시해 기본 경로를 ISP2로 넘기고, 손님 무선망(VLAN 40)은 평소에도 ISP2로 내보낸다
- 분량 목표: 교재 약 26쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-08a-pbr-ipsla). PBR은 엔진 있음(routing-adv.test.js 'policy-based routing overrides the routing table'), IP SLA·track·추적 정적 경로는 엔진 있음(routing-adv.test.js 'VRRP, GLBP, HSRP object tracking with IP SLA, tracked floating static'). IP SLA는 주기 없이 계산 순간의 도달 여부로 상태를 정한다

## 장의 질문
라우팅 표는 목적지만 보고 길을 고른다. 출발지에 따라 길을 바꾸거나, 링크는 살아 있지만 실제로는 갈 수 없는 길을 피하려면 어떻게 하는가?

## 학습 목표
1. PBR이 라우팅 표보다 먼저 적용되는 위치(입력 인터페이스)와 순서를 설명한다.
2. 확장 ACL과 route-map으로 PBR 정책을 만들고 `show route-map`의 Policy routing matches로 적중을 확인한다.
3. IP SLA icmp-echo를 설정·스케줄하고 `show ip sla statistics`로 결과를 읽는다.
4. track 객체를 IP SLA에 묶고, 추적 정적 경로와 플로팅 경로로 회선 전환을 만든다.
5. 회선 장애를 일부러 만들어 전환과 복귀를 `show track`, `show ip route static`, `show logging`, `tracert`로 검증한다.

## 새로 설명하는 개념
- **정책 기반 라우팅(PBR)**: 구체적 대상(같은 라우터 뒤의 영업 PC와 손님 단말이 같은 인터넷 출구를 쓰는 상황) → 정의(입력 인터페이스에서 route-map 조건에 맞는 패킷의 다음 홉을 라우팅 표와 다르게 정하는 기능) → 동작 원리(`ip policy route-map`이 붙은 인터페이스로 들어온 패킷만 대상, 조건에 안 맞으면 일반 라우팅, `set ip next-hop`과 `set ip default next-hop`의 차이) → 확인(시뮬레이션 모드의 "정책 라우팅(PBR) →" 결정 줄, `show route-map`).
- **IP SLA**: 구체적 대상(ISP1 회선 링크는 up인데 인터넷이 안 되는 사고) → 정의(라우터가 스스로 시험 트래픽을 보내 결과를 기록하는 기능, 이 장에서는 icmp-echo만) → 동작 원리(대상·출발 인터페이스·주기·스케줄) → 확인(`show ip sla statistics`, `show ip sla configuration`).
- **객체 추적(track)**: IP SLA 결과·인터페이스 상태·경로 존재를 Up/Down 객체로 만들어 정적 경로와 FHRP(10장)가 참조하게 하는 장치. 인터페이스 추적만으로는 이번 사고를 못 잡는 이유를 비교한다.
- **추적 정적 경로와 조건부 기본 경로 전파**: `ip route ... track 1`이 객체가 Down이면 라우팅 표에서 빠지고, 플로팅 경로가 대신 오르는 과정, 그리고 OSPF `default-information originate`(always 없음)가 라우팅 표의 기본 경로가 사라지면 광고를 멈추는 연쇄를 설명한다.

## 준비와 완료 기준
- 준비: 7장까지의 누리마켓 상태. 보유 랩 `nc-08a-pbr-ipsla`.
- 완료 기준: `nc-08a`에서 track 1이 Up, 추적 기본 경로가 ISP1으로 설치, PC-STAFF는 ISP1, PC-GUEST는 ISP2를 거쳐 WEB에 닿고 채점 100%. 누리마켓 랩에서 ISP1 상단 장애를 만들면 `HQ-D1`의 기본 경로가 `HQ-R2` 쪽으로 바뀌고, 장애를 풀면 돌아온다.

## 절 구성
### 8.1 목적지 말고 출발지로
영업망과 손님 무선망이 같은 기본 경로를 쓰는 상황을 `tracert`로 보이고, 라우팅 표로는 출발지를 구분할 수 없다는 점에서 PBR의 필요를 끌어낸다. PBR이 적용되는 위치를 패킷 흐름 도식으로 그린다.
- 핵심 개념: PBR, 입력 인터페이스 적용
- 확인 명령: `tracert`(PC)
- 그림 후보: 도식 8-1 PBR 판정 위치, 화면 8-1 시뮬레이션 모드의 PBR 결정 줄

### 8.2 PBR 설정과 확인
ACL 120으로 손님 무선망을 고르고 route-map `GUEST-ISP2`에서 `set ip next-hop`을 지정해 하위 인터페이스에 붙인다. `show route-map`의 적중 수와 `tracert` 두 번째 홉으로 결과를 확인하고, `set ip default next-hop`이었다면 어떻게 달랐을지 비교한다.
- 핵심 개념: `match ip address`, `set ip next-hop`, `set ip default next-hop`
- 확인 명령: `show route-map <이름>`, `show ip policy`
- 그림 후보: 화면 8-2 Policy routing matches, 표 8-1 next-hop과 default next-hop 비교

### 8.3 링크는 살아 있는데 갈 수 없을 때
ISP1 상단 장애에서 `show ip interface brief`는 up/up인데 인터넷이 안 되는 상황을 보이고, 인터페이스 추적의 한계를 설명한다. IP SLA icmp-echo를 설정·스케줄하고 결과를 읽는다.
- 핵심 개념: IP SLA, icmp-echo, 스케줄
- 확인 명령: `show ip sla statistics`, `show ip sla configuration`
- 그림 후보: 도식 8-2 링크 상태와 실제 도달의 차이, 화면 8-3 `show ip sla statistics`

### 8.4 track과 추적 정적 경로
track 1을 IP SLA 1에 묶고 기본 경로 두 개(추적 경로, AD 10 플로팅 경로)를 넣는다. ISP1 쪽을 끊었을 때 `show track 1`의 상태 변화, `show ip route static`의 교체, `show logging`의 `%TRACK-6-STATE` 줄을 차례로 확인하고 복귀까지 본다.
- 핵심 개념: track 객체, 추적 정적 경로, 플로팅 경로
- 확인 명령: `show track 1`, `show ip route static`, `show logging`
- 그림 후보: 화면 8-4 track Down 전후의 라우팅 표, 도식 8-3 SLA → track → 경로의 연쇄

### 8.5 회사 전체로 퍼지는 전환
경계 라우터 하나의 기본 경로 전환이 OSPF `default-information originate`를 통해 사내 전체의 기본 경로 전환으로 이어지는 과정을 설명한다. 두 경계 라우터의 기본 경로 메트릭 차이로 평소 출구를 정하는 설계를 정리한다.
- 핵심 개념: 조건부 기본 경로 전파, `default-information originate metric`
- 확인 명령: `show ip route 0.0.0.0`(사내 라우터), `show ip ospf database external`
- 그림 후보: 도식 8-4 ISP1 장애 시 사내 기본 경로가 바뀌는 순서

## 실습
### 실습 8-1 IP SLA 추적 기본 경로와 PBR (약 45분) — 랩 `nc-08a-pbr-ipsla`
- 상황: 누리마켓 본사 경계 라우터 R1이 ISP1(`203.0.113.0/30`, 주 회선)과 ISP2(`198.51.100.0/30`, 예비 회선)를 쓴다. 영업망(VLAN 10, `10.20.10.0/24`)은 주 회선, 손님 무선망(VLAN 40, `10.20.40.0/24`)은 PBR로 항상 ISP2로 보낸다. 외부 웹 서버는 `203.0.113.200`.
- 하는 일: (R1) `ip sla 1` icmp-echo 203.0.113.1, source Gi0/0, frequency 5, 스케줄 → `track 1 ip sla 1 reachability` → 추적 기본 경로(ISP1)와 AD 10 플로팅 경로(ISP2) → ACL 120과 route-map `GUEST-ISP2`, Gi0/2.40에 `ip policy` → 연습으로 Gi0/0 shutdown·복구.
- 확인: `show track 1`의 "Reachability is Up", `show ip route static`의 `S* 0.0.0.0/0 [1/0] via 203.0.113.1`, PC-STAFF·PC-GUEST `tracert` 2번째 홉 203.0.113.1·198.51.100.1, `show route-map GUEST-ISP2`의 적중 수.
- 원상복구: 랩 다시 불러오기. 마지막 상태는 주 회선이 살아 있어야 채점된다.
- 엔진: 검증(nc-08a-pbr-ipsla)

### 실습 8-2 ISP1 상단 장애와 사내 기본 경로 전환 (약 45분) — 검증+(`nc-08b-sla-default`)
- 상황: 티켓 "어제 14시 ISP1 내부 장애로 30분간 인터넷 불통. 회선 링크는 계속 up이라 전환이 일어나지 않음. 재발 방지 조치 요청."
- 토폴로지: BGP를 뺀 축소판. `HQ-R1`(ISP1), `HQ-R2`(ISP2), `HQ-D1`(사내, OSPF 영역 0), `ISP1`·`ISP2`와 두 ISP가 만나는 `IX` 라우터 뒤의 `INET`(`203.0.113.200`). `ISP1`의 `IX` 쪽 링크를 끊으면 `HQ-R1`–`ISP1` 링크는 up인 채로 인터넷만 끊긴다.
- 시작 상태: `HQ-R1`·`HQ-R2` 모두 정적 기본 경로와 `default-information originate`가 있고 메트릭이 같다(`HQ-D1`은 두 경로를 같이 씀). IP SLA·track 없음.
- 하는 일: (HQ-R1) `ip sla 1`의 대상을 ISP1 너머 주소(`INET`)로, 출발 인터페이스를 ISP1 쪽으로 정하고 스케줄 → 감시 대상 /32를 ISP1 쪽 다음 홉에 고정(전환 뒤 SLA가 ISP2로 돌아 나가 Up으로 되돌아가지 않게) → track 1 → 기본 경로에 `track 1` → (HQ-R1·HQ-R2) `default-information originate metric 10`·`metric 50`으로 평소 출구를 `HQ-R1`로 → (ISP1, 연습) `IX` 쪽 링크 shutdown → `HQ-D1`에서 기본 경로 변화 확인 → 복구.
- 확인: 평소 `HQ-D1` `show ip route 0.0.0.0`의 다음 홉이 `HQ-R1`, 장애 중 `HQ-R2`, `HQ-R1` `show logging`에 `%TRACK-6-STATE: 1 ip sla 1 reachability Up -> Down`, 사내 PC → `INET` ping이 장애 중에도 성공.
- 원상복구: 랩 다시 불러오기. 채점은 장애를 푼 상태에서 하고, 장애 전환은 failover 검사(망 복사본에서 `ISP1` Gi0/1 shutdown 뒤 track Down·로그·`HQ-D1` 기본 경로 [110/50]·ping)로 본다.
- 엔진: 검증+(nc-08b-sla-default). 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-08a-pbr-ipsla: `config`(IP SLA 1 icmp-echo와 출발 인터페이스, 스케줄, 기본 경로의 track 1, AD 10 플로팅 경로, Gi0/2.40 `ip policy`), `show`(track 1 Up, 추적 기본 경로 설치, PC-STAFF·PC-GUEST `tracert`, route-map 적중), `ping`(두 PC → WEB).
- nc-08b-sla-default: `config`(HQ-R1 `ip sla` 스케줄, `ip route 0.0.0.0 0.0.0.0 ... track 1`), `show`(HQ-R1 `show track 1` Up, HQ-D1 `show ip route 0.0.0.0`의 다음 홉이 HQ-R1 쪽 한 줄, HQ-D1 `show ip ospf database external`에 기본 경로 두 줄), `ping`(사내 PC → INET). 장애 중 전환은 채점 순간에 만들 수 없으므로 학습자가 기록한 `show` 출력을 자가 점검표로 확인한다.

## 영상
- 강의편(약 10분): 훅(회선 램프는 초록인데 인터넷이 안 되는 사고, `show ip interface brief` up/up 화면) → 목적지 라우팅의 한계 → PBR 판정 위치 도식과 시뮬레이션 모드의 PBR 결정 줄 → IP SLA와 track의 연쇄 도식 → track Down 순간의 라우팅 표 실제 화면 → 사내 전체로 퍼지는 기본 경로 전환 → 정리 한 줄과 9장 예고(주소가 겹치는 협력사).
- 실습편(약 10분): 랩 `nc-08a` 초기화 → 두 PC의 `tracert`가 같은 출구인 것 확인 → PBR 적용과 적중 수 → IP SLA·track → Gi0/0 shutdown으로 전환, `show logging` 확인 → 복구 → 채점 100% → 실습 8-2의 장애 전후 `HQ-D1` 기본 경로 화면 짧게 → 9장 예고.

## 실제 장비와의 차이
- IP SLA 탐침은 주기마다 보내지 않고 계산 순간의 도달 여부로 결과를 정한다. `frequency`·`timeout`·`threshold`는 설정에만 남고 `src/engine/track.js`에서 쓰지 않는다. 그래서 장애 후 전환까지 걸리는 시간이 없다. 영상과 교재에 전환 시간을 쓰지 않는다.
- `track ... delay`도 저장만 하고 쓰지 않는다(track.js에 참조 없음).
- IP SLA 종류는 icmp-echo뿐이다(`src/ios/config-routing.js` 220행 부근). udp-jitter·http 등과 `track ... list boolean`은 받지 않는다(저자 실행으로 확인).
- 시뮬레이션 모드는 IP SLA 탐침을 기록하지 않는다(`docs/sim-mode.md` 동작 방식). PBR로 바뀐 데이터 패킷의 결정 줄은 기록된다(`src/engine/trace.js` 184행).

## 확인 문제 후보
- PBR을 출구 인터페이스에 붙였을 때 왜 효과가 없는지 적용 위치로 설명한다.
- `set ip next-hop`과 `set ip default next-hop`이 라우팅 표에 해당 목적지 경로가 있을 때 각각 어떻게 동작하는지 쓴다.
- 인터페이스 추적과 IP SLA 추적 중 실습 8-2의 사고를 잡을 수 있는 것과 이유를 쓴다.
- 추적 경로와 플로팅 경로의 AD가 주어졌을 때 track Up·Down 각각의 라우팅 표를 예측한다.
- `default-information originate`에 always를 붙였을 때 실습 8-2의 전환이 왜 실패하는지 설명한다.

## 참고 자료
- [1] Cisco, "IP SLAs Configuration Guide" 중 Configuring IP SLAs ICMP Echo Operations 절 (원고 쓸 때 URL 확인)
- [2] Cisco, "IP Routing: Protocol-Independent Configuration Guide" 중 Policy-Based Routing 절 (원고 쓸 때 URL 확인)
- [3] Cisco, "Reliable Static Routing Backup Using Object Tracking" 문서 (원고 쓸 때 URL 확인)

## 열린 문제
- 빈 곳: IP SLA 주기·임계값과 track delay에 따른 시간 동작. 전환 시간과 흔들림(flap) 억제를 실습할 수 없다.
- 빈 곳: udp-jitter 등 다른 SLA 종류, `track list boolean`.
- 채점 시점의 상태만 볼 수 있어서 "장애 중에 전환되었는가"는 자동 채점이 어렵다. 채점은 학습자의 망 그대로 검사한다(`src/grader/index.js` 252행 `grade`). `cli` 검사(`src/grader/ops-checks.js` 29~43행)로 `shutdown`을 넣으면 학습자의 망이 실제로 바뀌므로 쓸 수 없다. 망을 복제해 고장을 넣고 검사하는 채점 종류(예: `failover` {고장, 이어서 검사})가 있어야 한다.
- n2의 손님 VLAN 40을 ISP2로 내보내는 PBR을 누리마켓 랩에 넣을지는 소유자가 정한다(실습 8-1이 같은 기능을 다룬다).
