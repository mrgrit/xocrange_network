# 7장. 기본 게이트웨이 이중화: HSRP

- 팩: NB 라우팅과 IP 서비스 · 장 7 / 전체 10
- 선수: NA 2장(ARP), NA 5장(SVI), NA 6장(루트 브리지 배치), NB 4장(DHCP 기본 게이트웨이 옵션), NB 6장(xShop ACL)
- 시나리오: xShop 손님 VLAN 격리 → `HQ-D1`·`HQ-D2`가 부서 VLAN마다 HSRP 가상 게이트웨이 `.1`을 나눠 맡는다(VLAN 10·30·99는 `HQ-D1`, 20·40은 `HQ-D2`가 Active)
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(ccna-16-hsrp). SVI 위 HSRP와 VLAN별 Active 배치는 엔진 있음(campus-2-l3, test/protocols.test.js 45행). 새 랩 1개

## 장의 질문
PC는 기본 게이트웨이 주소를 하나만 아는데, 그 게이트웨이 장비가 멈춰도 PC 설정을 바꾸지 않고 통신이 이어지게 하려면 어떻게 하는가?

## 학습 목표
1. 기본 게이트웨이가 하나일 때의 단일 장애 지점을 시험으로 보이고, 가상 IP·가상 MAC으로 이를 없애는 원리를 설명한다.
2. HSRP 그룹·가상 IP·버전을 설정하고 `show standby brief`에서 Active·Standby·가상 IP를 읽는다.
3. 우선순위와 preempt가 Active 선출과 복구 후 되찾기에 주는 영향을 시험으로 확인한다.
4. 인터페이스 추적으로 상향 회선이 끊겼을 때 Active가 넘어가게 하고 우선순위 변화를 계산한다.
5. VLAN마다 Active를 나눠 맡겨 두 분배 스위치에 트래픽을 나눈다.

## 새로 설명하는 개념
- FHRP: 여러 게이트웨이가 가상 IP 하나를 함께 맡는 프로토콜 묶음(HSRP, VRRP, GLBP. VRRP·GLBP는 NC 10장).
- 가상 IP·가상 MAC: PC의 ARP에 Active가 가상 MAC으로 답한다는 것. HSRP v1 `0000.0c07.acXX`, v2 `0000.0c9f.fXXX`.
- HSRP 상태: Active, Standby, Listen(Init·Learn·Speak는 이름만).
- 우선순위와 preempt: 높은 쪽이 Active, preempt가 있어야 복구 후 되찾는다.
- 인터페이스 추적: 추적 대상이 내려가면 우선순위를 깎는 것(객체 추적은 NC 8장).
- HSRP 버전 1·2의 차이: 그룹 번호 범위, 가상 MAC, 멀티캐스트 주소.

## 준비와 완료 기준
- 준비: 6장 실습 6-3의 결과(xShop ACL). 랩 `ccna-16-hsrp`.
- 완료 기준: `ccna-16`에서 GW-A Active·GW-B Standby, PC1·PC2 → SRV ping 성공, 채점 100%. xShop에서 `show standby brief`가 VLAN별 Active 배치와 일치하고 `HQ-D1` 상향 링크를 내려도 VLAN 10 PC → `INET` ping이 이어진다.

## 절 구성
### 7.1 게이트웨이 하나가 멈추면
`ccna-16`에서 PC1의 게이트웨이가 GW-A 실주소(`172.16.60.2`)인 상태로 GW-A의 LAN 인터페이스를 내려 PC1이 서버에 못 가는 것을 보인다. GW-B가 같은 LAN에 살아 있어도 PC가 다른 게이트웨이를 쓰지 않는다는 점에서 단일 장애 지점을 정의한다. PC에 게이트웨이를 두 개 넣는 방법이 없는 이유를 `ipconfig` 칸으로 확인한다.
- 핵심 개념: 기본 게이트웨이, 단일 장애 지점
- 확인 명령: PC `ipconfig`, `ping`
- 그림 후보: 도식 7-1 게이트웨이 하나 / 가상 게이트웨이 비교

### 7.2 가상 IP와 가상 MAC
HSRP를 건 뒤 PC2에서 가상 IP(`172.16.60.254`)로 ping을 보내고, 시뮬레이션 모드의 ARP 응답에 실린 MAC이 GW-A 인터페이스 MAC이 아닌 `0000.0c9f.f03c`인 것을 확인한다. Active가 바뀌어도 이 MAC이 그대로라서 PC의 ARP 표를 고칠 필요가 없다는 것으로 FHRP를 정의한다. 그룹 번호 60(16진수 `03c`)이 MAC 끝에 들어가는 규칙과 v1·v2 MAC 차이를 표로 정리한다.
- 핵심 개념: FHRP, 가상 IP, 가상 MAC, 그룹 번호
- 확인 명령: PC `arp -a`, `show standby`(Active virtual MAC address 줄), 시뮬레이션 모드 ARP 필터
- 그림 후보: 화면 7-1 ARP 응답의 가상 MAC, 표 7-1 HSRP v1·v2 비교

### 7.3 HSRP 설정과 상태 읽기
GW-A·GW-B의 LAN 인터페이스에 `standby version 2`, `standby 60 ip 172.16.60.254`를 넣고 `show standby brief`의 칸(Interface, Grp, Pri, P, State, Active, Standby, Virtual IP)을 하나씩 읽는다. `show standby` 상세 출력에서 상태·우선순위·상대 장비 주소를 찾는다. 두 장비가 같은 그룹 번호와 가상 IP를 써야 한 그룹이 된다는 조건을 정리한다.
- 핵심 개념: HSRP 그룹, Active, Standby, 상태 출력
- 확인 명령: `show standby brief`, `show standby`
- 그림 후보: 표 7-2 `show standby brief` 칸 읽는 법

### 7.4 우선순위와 preempt
우선순위 150·120을 주고, preempt 없이 GW-A를 내렸다 올리면 GW-B가 계속 Active로 남는 것을 보인다. preempt를 켜면 GW-A가 되찾는 것을 확인하고, 평소 트래픽을 맡을 장비를 정하는 데 두 설정이 함께 필요하다는 것을 정리한다. 우선순위가 같으면 인터페이스 주소가 큰 쪽이 Active가 된다는 동점 규칙도 확인한다.
- 핵심 개념: 우선순위, preempt, 동점 규칙
- 확인 명령: `show standby brief`(P 칸)
- 그림 후보: 도식 7-2 preempt 유무에 따른 복구 후 상태

### 7.5 상향 회선을 추적하기
GW-A의 상향 회선(Gi0/1)이 끊기면 GW-A는 LAN 쪽이 살아 있어 Active로 남고, PC 트래픽이 막다른 곳으로 가는 상황을 먼저 재현한다. `standby 60 track GigabitEthernet0/1 60`을 넣고 다시 끊어 우선순위가 90이 되어 GW-B(120)가 Active가 되는 것을 계산과 출력으로 맞춘다. 되돌린 뒤 preempt로 GW-A가 다시 Active가 되는 것까지 본다.
- 핵심 개념: 인터페이스 추적, 감소값, 우선순위 계산
- 확인 명령: `show standby`(Track interface 줄, Priority … (configured …) 줄)
- 그림 후보: 도식 7-3 상향 회선 장애 시 트래픽 경로 전후

### 7.6 xShop: VLAN마다 Active 나누기
`HQ-D1`의 SVI 주소를 `.1`에서 `.2`로 옮기고 `HQ-D2`는 `.3`으로 둔 채 가상 IP `.1`을 만든다. 주소를 옮기는 동안 PC 통신이 끊기는 순서를 피하는 작업 순서(가상 IP 먼저 준비 → 실주소 변경)를 판단 문제로 다룬다. VLAN 10·30·99는 `HQ-D1`, 20·40은 `HQ-D2`가 Active가 되게 우선순위를 나누고, NA 6장의 VLAN별 루트 브리지 배치와 맞춰야 경로가 꼬이지 않는다는 점을 연결한다. DHCP 풀의 `default-router`가 `.1` 그대로라서 바꿀 필요가 없다는 것도 확인한다.
- 핵심 개념: VLAN별 Active, STP 루트와 HSRP Active 일치, 무중단 주소 이전
- 확인 명령: `show standby brief`(두 장비), `show spanning-tree vlan 10`
- 그림 후보: 도식 7-4 xShop VLAN별 Active·루트 배치, 표 7-3 VLAN별 우선순위 계획

## 실습
### 실습 7-1 HSRP로 기본 게이트웨이 이중화 (약 35분) — 랩 `ccna-16-hsrp`
- 상황: 연구동 LAN의 게이트웨이가 라우터 한 대뿐이다. GW-A와 GW-B를 HSRP로 묶고, GW-A의 상위 회선이 끊기면 GW-B가 넘겨받게 한다.
- 하는 일: (GW-A·GW-B Gi0/0) 버전 2, 그룹 60, 가상 IP → 우선순위 150/120, 둘 다 preempt → (GW-A) Gi0/1 추적, 감소 60 → (PC1·PC2) 게이트웨이를 가상 IP로.
- 확인: `show standby brief`의 Active·Standby, `show standby`의 가상 MAC `0000.0c9f.f03c`, PC → SRV ping. (선택) GW-A Gi0/1 `shutdown` 후 GW-B Active, 되돌림.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(ccna-16-hsrp).

### 실습 7-2 xShop 분배 스위치 HSRP (약 40분) — 새로 씀 `nb-07-xshop-hsrp-svi`(가칭)
- 상황: `HQ-D1` 한 대가 모든 부서의 게이트웨이라서, 점검으로 껐을 때 본사 전체가 멈췄다.
- 토폴로지: 6장 실습 6-3의 결과. VLAN별 STP 루트는 NA 결과대로 VLAN 10·30·99 `HQ-D1`, 20·40 `HQ-D2`.
- 시작 상태: 6-3 정답. `HQ-D1` SVI가 `.1`, `HQ-D2` SVI가 `.3`.
- 하는 일: (HQ-D1·HQ-D2 SVI 10·20·30·40·99) 버전 2, 그룹 번호 = VLAN 번호, 가상 IP `.1` → (HQ-D1) SVI 주소를 `.2`로 → VLAN별 우선순위 110/100과 preempt → (각 Active 쪽) `HQ-R1` 상향 링크 추적, 감소 20 → VLAN 10 PC에서 `INET`으로 ping을 보내며 `HQ-D1` 상향 링크를 내렸다 올림.
- 확인: 두 장비의 `show standby brief`가 계획 표와 일치, 상향 링크를 내렸을 때 VLAN 10 Active가 `HQ-D2`로 넘어감, PC → `INET` ping.
- 원상복구: 8장 실습 8-2의 시작 상태로 넘긴다(상향 링크는 올린 상태).
- 엔진: 엔진 있음(SVI HSRP·VLAN별 Active `campus-2-l3`, 넘김 test/protocols.test.js 65행). 새로 씀.

## 채점
- ccna-16-hsrp: `show`(GW-A `150 P Active`, GW-B `120 P Standby`, 가상 MAC), `config`(버전 2 양쪽, 추적 감소 60), `show`(PC `ipconfig`의 Default Gateway), `ping`(PC2 → 가상 IP, PC → SRV). 11항목 18점.
- nb-07-xshop-hsrp-svi: `show`(HQ-D1 `show standby brief`의 `Vl10 10 110 P Active`·`Vl20 20 100 P Standby`, HQ-D2의 반대 배치), `config`(HQ-D1 `interface Vlan10`의 `standby 10 track`), `config`(HQ-D1 Vlan10 주소 `10.20.10.2`), `show`(VLAN 20 PC `ipconfig`의 Default Gateway `10.20.20.1`), `ping`(VLAN 10·20 PC → INET, PC → 가상 IP).

## 영상
- 강의편(약 10분): 훅 "게이트웨이 라우터 한 대를 껐더니 연구동 PC 전부가 서버에 못 간다. 옆 라우터는 멀쩡한데"(15초) → PC의 게이트웨이 칸 → 가상 IP·가상 MAC 도식 → 시뮬레이션 모드 ARP 응답의 가상 MAC → preempt 유무 비교 도식 → 상향 회선 장애와 추적 계산(150 − 60 = 90 < 120) → VLAN별 Active 배치 그림 → 정리: "PC는 그대로, 바뀌는 건 누가 가상 MAC에 답하느냐" → 다음 편 예고(바다 건너 부산 지사).
- 실습편(약 10분): `ccna-16` 초기화 → GW-A LAN 인터페이스 장애로 PC1 고립 재현 → HSRP 설정 → `show standby brief` 읽기 → 추적 없이 상향 회선을 끊어 막히는 장면 → 되감기 → 추적 추가 후 넘김 확인 → 되돌림 → 채점 100% → 실습 7-2 결과(두 장비의 `show standby brief`) → 8장 예고.

## 실제 장비와의 차이
- Active 넘김이 즉시 일어난다(`src/engine/l3.js` `computeFhrp`). 실제 장비는 hold time(기본 10초) 동안 hello를 못 받아야 넘기므로 그동안 ping이 몇 번 실패한다. 영상·교재에 "ping이 하나도 안 끊긴다"를 실제 동작처럼 쓰지 않는다.
- `standby timers`, `standby authentication`, `standby name`은 받아들이기만 한다(`src/ios/config.js` 520행). `show standby`의 "Hello time 3 sec, hold time 10 sec"는 고정 문자열이다(`src/ios/show.js` 545행).
- 상태는 Active·Standby·Listen·Init만 나온다(`src/engine/l3.js` `computeFhrp`). Learn·Speak 단계가 없다.
- `debug standby`는 "debugging is on"만 나온다(`src/ios/cli.js` 93행).

## 확인 문제 후보
- 그룹 번호 25, 버전 1과 버전 2일 때의 가상 MAC을 쓰게 한다(목표 1).
- `show standby brief` 출력에서 이 장비가 Active인지, 상대 장비 주소가 무엇인지 읽게 한다(목표 2).
- preempt 없이 우선순위만 높인 장비가 Active가 되지 않는 상황을 설명하게 한다(목표 3).
- 우선순위 110, 추적 감소 20, 상대 100일 때 상향 회선 장애 후의 Active를 쓰게 한다(목표 4).
- VLAN별 Active 배치와 STP 루트 배치가 어긋났을 때 트래픽 경로를 그리게 한다(목표 5).

## 참고 자료
- [1] RFC 2281 Cisco Hot Standby Router Protocol (HSRP). https://www.rfc-editor.org/rfc/rfc2281
- [2] RFC 5798 Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6. https://www.rfc-editor.org/rfc/rfc5798
- [3] Cisco, First Hop Redundancy Protocols Configuration Guide: HSRP (원고 쓸 때 URL 확인)

## 열린 문제
- 채점 빈 곳: 넘김을 채점하는 검사가 없다. `ccna-16`·`nb-07-xshop-hsrp-svi` 모두 최종 상태만 채점하므로, "상향 링크를 내렸을 때 Active가 넘어가는가"는 학습자가 눈으로만 확인한다. 고장 주입 검사(OUTLINE.md 7절 1순위)가 생기면 이 장이 가장 먼저 쓴다.
- 엔진 빈 곳: hold time 동안의 넘김 지연. 강의편의 "실제로는 몇 초 끊긴다"는 실제 장비 기준 설명으로만 넣는다.
- 개념 색인: HSRP 버전 차이와 인터페이스 추적이 색인에 없다. 이 장에 넣는다.
- n1의 게이트웨이 배치가 NA 시놉시스와 다르면(예: NA 끝에 이미 VLAN별로 나눠 맡고 있으면) 7.6절의 주소 이전 단계를 바꿔야 한다.
- 새 랩 1개(`nb-07-xshop-hsrp-svi`)를 써야 한다.
