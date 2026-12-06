# 9장. VRF-lite

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 9 / 전체 12
- 선수: NA 5장(VLAN 간 라우팅, 802.1Q 하위 인터페이스), NB 1장(정적 경로), NC 1장(OSPF), NC 3장(EIGRP 명명 모드), NC 8장(IP SLA·track)
- 시나리오: 누리마켓 본사가 물류 협력사 두 곳(PT-A, PT-B)과 전용 회선을 연결한다. 두 협력사 모두 사내망으로 172.16.10.0/24를 쓰고, 어느 쪽도 주소를 바꿀 생각이 없다. 협력사끼리, 협력사와 누리마켓 사내망은 서로 보이면 안 된다
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-09a-vrf-lite). VRF별 정적 경로·OSPF·`ping vrf`·`show vrf`는 엔진 있음(routing-adv.test.js 'VRF-lite keeps overlapping customers apart'). EIGRP 명명 모드의 VRF 주소 계열과 IP SLA `vrf`는 엔진 코드만 있음(`src/ios/config-routing.js` 332·227행, `src/engine/l3.js` 611행, 저자 실행으로 동작 확인, 시험 없음)

## 장의 질문
주소가 겹치는 두 네트워크를 라우터 한 대에 붙이면 라우팅 표에 같은 목적지가 두 번 들어간다. 라우터는 어떻게 둘을 섞지 않고 각자의 길로 보내는가?

## 학습 목표
1. 라우팅 표가 하나일 때 주소가 겹치는 두 망을 붙이면 무엇이 깨지는지 설명한다.
2. `vrf definition`으로 VRF를 만들고 인터페이스를 넣은 뒤 `show vrf`, `show ip route vrf`로 표가 나뉜 것을 확인한다.
3. VRF 안에서 정적 경로, OSPF, EIGRP 명명 모드를 각각 돌린다.
4. `ping vrf`와 일반 `ping`의 결과 차이로 표 분리를 검증하고, VRF 사이 통신이 막힌 것을 확인한다.
5. VRF 안의 정적 경로를 IP SLA(`vrf` 지정)와 track으로 감시한다.

## 새로 설명하는 개념
- **VRF(Virtual Routing and Forwarding)**: 구체적 대상(같은 172.16.10.0/24를 쓰는 협력사 둘을 본사 라우터 한 대에 연결하는 상황) → 정의(라우터 안에 라우팅 표와 인터페이스 묶음을 여러 벌 두는 기능) → 동작 원리(패킷이 들어온 인터페이스의 VRF가 조회할 표를 정하고, 다른 VRF의 경로는 보이지 않음, 인터페이스를 VRF에 넣으면 기존 주소가 지워지는 이유) → 확인(`show vrf`, `show ip route vrf <이름>`, 전역 `show ip route`).
- **VRF-lite와 RD**: MPLS 없이 한 장비 안에서만 VRF를 쓰는 방식이 VRF-lite임을 정의한다. RD는 MPLS VPN에서 경로를 구분하는 값이고 VRF-lite에서는 표시와 관리용이라는 점, `ip vrf`와 `vrf definition` 두 문법의 차이를 짧게 비교한다.
- **VRF 안의 라우팅 프로토콜**: `ip route vrf`, `router ospf <번호> vrf <이름>`, EIGRP 명명 모드의 `address-family ipv4 vrf <이름> autonomous-system <번호>`가 각자 해당 VRF의 표에만 경로를 넣는 원리를 설명한다.
- **VRF를 아는 운영 명령**: `ping vrf`, `show ip route vrf`, IP SLA의 `vrf` 지정처럼, 운영 명령도 어느 표를 쓸지 지정해야 한다는 점을 정리한다. VRF 사이 경로 누출(route leaking)은 개념만 소개한다.

## 준비와 완료 기준
- 준비: 8장까지의 누리마켓 상태(IP SLA·track 사용 가능). 보유 랩 `nc-09a-vrf-lite`.
- 완료 기준: `nc-09a`에서 두 VRF의 표가 분리되고 같은 고객 두 거점 PC 사이 ping 성공, 다른 고객 대역으로는 실패, 채점 100%. 누리마켓 랩에서 `HQ-R1`의 전역 표에 협력사 경로가 없고, `ping vrf PT-A`·`ping vrf PT-B`가 같은 주소에 각각 성공한다.

## 절 구성
### 9.1 표가 하나라서 생기는 문제
두 협력사 링크를 VRF 없이 붙이면 같은 172.16.10.0/24가 한 표에 두 번 들어가려 하고, 링크 주소부터 겹쳐 설정이 거부되는 장면을 보인다. 주소 변경, NAT, VRF 세 가지 해법을 비교하고 VRF를 고르는 이유를 설명한다.
- 핵심 개념: 주소 겹침, 라우팅 표 하나의 한계
- 확인 명령: `show ip route`, 설정 오류 메시지
- 그림 후보: 도식 9-1 표 하나와 표 여러 벌, 화면 9-1 주소 겹침 오류

### 9.2 VRF 만들기와 인터페이스 넣기
`vrf definition`, `rd`, `address-family ipv4`로 VRF를 만들고 `vrf forwarding`을 인터페이스에 넣는다. 주소가 지워지는 메시지를 보여 순서(VRF 먼저, 주소 나중)를 익히고, 하위 인터페이스로 VLAN별 VRF를 나누는 방법을 보인다.
- 핵심 개념: `vrf definition`, `vrf forwarding`, RD
- 확인 명령: `show vrf`, `show ip vrf interfaces`, `show ip route vrf <이름>`
- 그림 후보: 화면 9-2 `show vrf`, 표 9-1 `ip vrf`와 `vrf definition` 비교

### 9.3 VRF 안의 정적 경로와 OSPF
`ip route vrf`와 `router ospf 20 vrf PT-B`를 설정하고, 전역 표에는 아무것도 들어가지 않는 것을 확인한다. `ping`과 `ping vrf`의 결과가 다른 이유를 표 조회 위치로 설명한다.
- 핵심 개념: VRF별 정적 경로, VRF별 OSPF 프로세스
- 확인 명령: `ping vrf <이름> <주소>`, `show ip ospf neighbor`
- 그림 후보: 화면 9-3 같은 목적지가 두 VRF 표에 각각 있는 모습

### 9.4 VRF 안의 EIGRP와 감시
EIGRP 명명 모드에서 VRF 주소 계열을 여는 방법을 보인다. 정적 경로만 쓰는 협력사 링크는 IP SLA에 `vrf`를 지정해 감시하고 track으로 경로를 거둔다. IP SLA에 `vrf`를 빠뜨리면 전역 표로 탐침을 보내 항상 실패하는 실수를 함께 다룬다.
- 핵심 개념: `address-family ipv4 vrf`, IP SLA `vrf`, `ip route vrf ... track`
- 확인 명령: `show ip eigrp neighbors`, `show track`, `show ip route vrf <이름> static`
- 그림 후보: 도식 9-2 HQ-R1 안의 전역·PT-A·PT-B 세 표

### 9.5 VRF 사이를 잇고 싶을 때
협력사가 누리마켓 주문 서버 하나에만 접근해야 하는 요구를 예로 VRF 사이 경로 누출과 NAT의 역할을 개념으로 설명한다. 실습은 하지 않고 다음 단계(MPLS L3VPN, BGP VPNv4)로 이어지는 위치를 정리한다.
- 핵심 개념: route leaking, route-target(개념)
- 확인 명령: 없음(설명만)
- 그림 후보: 도식 9-3 VRF 사이 누출 개념도

## 실습
### 실습 9-1 VRF-lite로 겹치는 고객망 분리 (약 50분) — 랩 `nc-09a-vrf-lite`
- 상황: 누리마켓 데이터센터의 PE 라우터 한 대에 두 협력사(PT-A, PT-B)를 붙인다. 두 협력사 모두 `172.16.0.0/16`(1거점 `172.16.10.0/24`, 2거점 `172.16.20.0/24`, PE–CE 링크 `172.16.0.0/30`)을 쓰고, PT-B의 CE는 루프백 `172.16.99.0/24`를 OSPF로 알린다.
- 하는 일: (PE) VRF PT-A(rd 64500:1)·PT-B(rd 64500:2) → Gi0/0·Gi0/2.110은 PT-A, Gi0/1·Gi0/2.120은 PT-B → PT-A는 `ip route vrf`로 172.16.10.0/24 → PT-B는 `router ospf 20 vrf PT-B`(Gi0/2.120 passive).
- 확인: `show vrf`, `show ip route vrf PT-A`·`PT-B`, `ping vrf PT-A 172.16.10.10`, `ping vrf PT-B 172.16.99.1`, 같은 협력사의 두 거점 PC 사이 ping, PC-A2 → 172.16.99.1 실패, 전역 표에 협력사 경로 없음.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-09a-vrf-lite)

### 실습 9-2 누리마켓 협력사 두 곳 연결 (약 45분) — 새로 씀 `nc-09b-partner-vrf`(가칭)
- 상황: 티켓 "물류 협력사 PT-A(EIGRP 사용), PT-B(정적 경로만 가능) 연결 요청. 두 회사 모두 172.16.10.0/24. PT-B 회선은 협력사 쪽 장비가 자주 멈추므로 멈추면 경로를 거둘 것."
- 토폴로지: `HQ-R1`, `PT-A`(라우터, 172.16.10.0/24), `PT-B`(라우터, 172.16.10.0/24), 각 협력사 PC 하나, 사내 `HQ-D1`과 사내 PC. 링크 주소도 두 협력사 모두 10.255.10.0/30으로 같다(제안 값).
- 시작 상태: 협력사 라우터는 설정 완료(PT-A는 EIGRP AS 10, PT-B는 기본 경로만). `HQ-R1`의 협력사 쪽 인터페이스는 주소 없음.
- 하는 일: (HQ-R1) `vrf definition PT-A`·`PT-B`와 RD → 인터페이스를 VRF에 넣고 주소 → `router eigrp NURI` 아래 `address-family ipv4 unicast vrf PT-A autonomous-system 10` → `ip sla 5`(icmp-echo, `vrf PT-B`)와 track 5 → `ip route vrf PT-B 172.16.10.0 255.255.255.0 10.255.10.2 track 5` → (연습) PT-B 인터페이스 shutdown으로 경로가 빠지는지 확인.
- 확인: `show vrf`, `show ip route vrf PT-A`의 `D 172.16.10.0/24`, `show ip route vrf PT-B`의 `S 172.16.10.0/24`, `ping vrf PT-A 172.16.10.1`·`ping vrf PT-B 172.16.10.1` 성공, 전역 `show ip route`에 172.16.10.0 없음, 사내 PC → 172.16.10.10 실패, `show track 5` Up.
- 원상복구: 랩 다시 불러오기. 채점은 PT-B 회선을 살린 상태에서 한다.
- 엔진: EIGRP VRF 주소 계열·IP SLA `vrf`·VRF 추적 정적 경로는 저자가 실행해 확인했다(D·S 경로 설치, `ping vrf` 성공, PT-B shutdown 시 track Down과 경로 제거). 시험이 없으므로 랩과 함께 시험을 추가한다

## 채점
- nc-09a-vrf-lite: `show`(`show vrf`의 VRF·RD·인터페이스, `show ip route vrf`의 S·O 경로, `ping vrf` 성공률, 전역 표에 협력사 대역이 없음을 `absent`로), `route`(CE-B가 172.16.20.0/24를 O로 받음), `ping`(같은 협력사 두 거점, 다른 협력사 대역은 `expect: false`).
- nc-09b-partner-vrf: `show`(`show vrf`에 PT-A·PT-B, `show ip route vrf PT-A`의 D 경로, `show ip route vrf PT-B`의 S 경로, `ping vrf` 두 개, 전역 `show ip route`에 172.16.10을 `absent`, `show track 5` Up), `config`(IP SLA 5 아래 `vrf PT-B`, 정적 경로의 `track 5`), `ping`(협력사 PC → 사내 PC는 `expect: false`).

## 영상
- 강의편(약 10분): 훅(같은 주소 172.16.10.1에 ping을 두 번 보내 서로 다른 협력사가 응답하는 화면) → 표가 하나일 때의 충돌 → VRF 정의와 인터페이스 소속 도식 → 세 개의 표를 나란히 보여 주는 화면 → `ping`과 `ping vrf`의 차이 → VRF 안의 프로토콜과 감시 → 누출은 다음 단계라는 정리와 10장 예고(본사 분배 계층 이중화).
- 실습편(약 10분): 랩 `nc-09a` 초기화 → VRF 만들기와 주소 삭제 메시지 → 정적 경로와 OSPF → `show ip route vrf` 두 개 → PC 사이 ping 성공·실패 → 채점 100% → 실습 9-2에서 IP SLA `vrf`를 빠뜨렸을 때 track Down인 화면과 고친 뒤 화면 → 10장 예고.

## 실제 장비와의 차이
- VRF 사이 경로 누출이 없다. 정적 경로의 `global` 지정과 `route-target import/export`에 의한 누출은 동작하지 않는다(route-target은 저장만, `src/ios/config-routing.js` 179행).
- `vrf definition` 아래 `address-family ipv6`는 받기만 하고 아무 일도 하지 않는다(config-routing.js 190행). IPv6 VRF는 다루지 않는다.
- BGP VRF 주소 계열(`address-family ipv4 vrf`)이 없다. VRF 안에서는 정적 경로, OSPF, EIGRP 명명 모드만 쓴다.
- `show ip eigrp vrf <이름> neighbors`를 받지 않는다. `show ip eigrp neighbors`가 VRF 구분 없이 AS 번호만으로 이웃을 보여 준다(저자 실행으로 확인).
- `show track`의 변화 횟수가 Down이 되어도 늘지 않는 경우가 있다(저자 실행에서 Up→Down 후에도 "1 change"). 화면에서 변화 횟수를 근거로 설명하지 않는다.

## 확인 문제 후보
- 인터페이스에 주소를 먼저 넣고 `vrf forwarding`을 넣으면 어떤 일이 생기는지와 이유를 쓴다.
- `ping 172.16.10.1`이 실패하고 `ping vrf PT-A 172.16.10.1`이 성공하는 이유를 표 조회 위치로 설명한다.
- VRF-lite에서 RD를 두 VRF에 같은 값으로 주면 동작에 문제가 생기는지 MPLS VPN과 비교해 쓴다.
- IP SLA에 `vrf`를 빠뜨렸을 때 track 상태와 경로가 어떻게 되는지 예측한다.
- 협력사가 누리마켓 서버 하나에만 접근해야 할 때 쓸 수 있는 방법 두 가지를 쓴다.

## 참고 자료
- [1] Cisco, "IP Routing: Protocol-Independent Configuration Guide" 중 VRF-lite 관련 절 (원고 쓸 때 URL 확인)
- [2] Cisco, "Multi-VRF Support" 구성 문서 (원고 쓸 때 URL 확인)
- [3] RFC 4364, "BGP/MPLS IP Virtual Private Networks (VPNs)", https://www.rfc-editor.org/rfc/rfc4364 (RD·route-target의 원래 쓰임, 9.5절 참고용)

## 열린 문제
- 빈 곳: VRF 사이 경로 누출(정적 `global`, route-target import/export). 9.5절은 설명만으로 둔다.
- 빈 곳: VRF별 EIGRP 이웃 표시(`show ip eigrp vrf ...`).
- 빈 곳: EIGRP 명명 모드 VRF 주소 계열과 IP SLA `vrf`에 대한 시험. 실습 9-2와 함께 추가해야 SERIES 6절 "검증"으로 올릴 수 있다.
- 협력사 대역 172.16.10.0/24(VRF 안에서만)는 SERIES.md 5절 주소 계획에 들어갔다. 실습 9-2의 링크 주소 10.255.10.0/30은 제안 값이다. 보유 랩 `nc-09a`도 같은 이름(PT-A·PT-B)과 대역을 데이터센터 PE에서 쓰므로, 9-2와는 붙이는 위치(본사 `HQ-R1`)와 프로토콜(EIGRP, 추적 정적 경로)로 구분한다.
