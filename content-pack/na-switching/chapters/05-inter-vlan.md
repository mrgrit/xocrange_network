# 5장. VLAN 간 라우팅

- 팩: NA 네트워크 기초와 스위칭 · 장 5 / 전체 10
- 선수: NA 1~4장
- 시나리오: xShop n1 진행. 분배 L3 스위치 `HQ-D1`이 들어와 층 스위치 `HQ-A1`·`HQ-A2`와 트렁크로 이어지고, 부서 VLAN의 게이트웨이(`10.20.v.1`)가 `HQ-D1`의 SVI에 생긴다
- 분량 목표: 교재 약 30쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(ccna-03-router-on-a-stick), 검증(ccna-04-l3-switch-intervlan), 엔진 있음(test/protocols.test.js "L3 switch SVIs route between VLANs; HSRP active/standby") — 새 랩 1개

## 장의 질문
VLAN으로 나눈 부서끼리 통신해야 할 때, 라우터 한 대와 트렁크로 할지 L3 스위치로 할지 어떻게 정하고 각각 어떻게 설정하는가?

## 학습 목표
1. 서로 다른 VLAN의 PC가 통신하려면 3계층 장비가 필요한 이유를 2장의 기본 게이트웨이 동작으로 설명한다.
2. 라우터 하위 인터페이스에 `encapsulation dot1Q`와 주소를 설정해 router-on-a-stick을 구성하고, native VLAN 하위 인터페이스를 구별한다.
3. L3 스위치에서 `ip routing`을 켜고 SVI에 게이트웨이 주소를 주어 VLAN 간 라우팅을 구성한다.
4. 스위치 포트를 `no switchport`로 라우티드 포트로 바꾸고, SVI·라우티드 포트·하위 인터페이스의 쓰임을 비교한다.
5. 시뮬레이션 모드에서 두 방식의 패킷 경로를 비교하고 xShop 본사에 L3 스위치를 고른 근거를 적는다.

## 새로 설명하는 개념
- 라우터 하위 인터페이스: 물리 인터페이스 하나를 VLAN마다 논리 인터페이스로 나누는 방법, `GigabitEthernet0/1.11` 이름, `encapsulation dot1Q <vlan>`과 `native` 키워드.
- SVI: VLAN 하나에 붙는 L3 인터페이스(`interface vlan 10`). 1장의 관리 SVI를 게이트웨이로 넓히고, VLAN에 활성 포트가 있어야 SVI가 up 되는 동작(autostate)까지.
- L3 스위치: 스위칭과 라우팅을 한 장비에서 하는 스위치, `ip routing`, 트렁크 캡슐화(`switchport trunk encapsulation dot1q`)를 먼저 지정해야 하는 이유.
- 라우티드 포트: L3 스위치 포트를 `no switchport`로 라우터 인터페이스처럼 쓰는 것과 쓰임새(상위 장비 연결).

## 준비와 완료 기준
- 준비: 랩 `ccna-03-router-on-a-stick`, 랩 `ccna-04-l3-switch-intervlan`, 새 랩 `na-05-hq-svi`(가칭).
- 완료 기준: 서로 다른 VLAN의 PC 사이 ping이 성공하고, 세 랩 채점 100%. `na-05`가 끝난 상태가 6장 토폴로지의 출발점이다.

## 절 구성
### 5.1 VLAN 사이에는 3계층 장비가 필요하다
4장 끝 상태에서 VLAN 10 PC가 VLAN 20 PC에 ping하면, PC는 목적지가 다른 네트워크이므로 기본 게이트웨이를 ARP로 찾는다는 것을 시뮬레이션 모드로 다시 본다. 게이트웨이가 없어 ARP가 실패하는 결정 문장을 읽고, VLAN 사이를 잇는 것은 스위치가 아니라 라우팅하는 인터페이스라는 결론을 낸다. 해결 방식 세 가지(VLAN마다 라우터 포트, router-on-a-stick, L3 스위치)를 표로 비교한다.
- 핵심 개념: VLAN 간 라우팅, 기본 게이트웨이
- 확인 명령: `ipconfig`(PC), 시뮬레이션 모드 ARP 이벤트
- 그림 후보: 도식 5-1 VLAN 간 라우팅 세 방식, 표 5-1 방식별 포트 수·비용·병목

### 5.2 router-on-a-stick: 하위 인터페이스
라우터 포트 하나와 트렁크 하나로 여러 VLAN을 라우팅하는 구성을 정의한다. 물리 인터페이스는 `no shutdown`만 하고, `interface GigabitEthernet0/1.11` / `encapsulation dot1Q 11` / `ip address`를 VLAN마다 반복한다. native VLAN에 해당하는 하위 인터페이스에는 `native`를 붙여 태그 없는 프레임을 받게 한다는 것을 4장의 native VLAN 정의와 잇는다. 시뮬레이션 모드에서 VLAN 11 프레임이 태그 11로 트렁크를 올라가 태그 22로 내려오는 것을 확인한다.
- 핵심 개념: 하위 인터페이스, dot1Q 캡슐화, native 하위 인터페이스
- 확인 명령: `show ip interface brief`(하위 인터페이스 줄), `show interfaces GigabitEthernet0/1.11`
- 그림 후보: 도식 5-2 트렁크를 오르내리는 프레임과 태그, 화면 5-1 하위 인터페이스가 보이는 `show ip interface brief`

### 5.3 L3 스위치와 SVI
L3 스위치에서 `ip routing`을 켜지 않으면 SVI에 주소가 있어도 VLAN 사이를 넘기지 않는 것을 먼저 보인다. `interface vlan 110`에 게이트웨이 주소를 주고 `show ip interface brief`의 Vlan110 줄이 up/up이 되는 조건(VLAN이 있고 그 VLAN을 나르는 활성 포트가 있음)을 확인한다. L3 스위치에서 트렁크를 만들 때 `switchport trunk encapsulation dot1q` 없이 `switchport mode trunk`를 넣으면 거부되는 메시지를 읽는다.
- 핵심 개념: L3 스위치, `ip routing`, SVI, autostate, 트렁크 캡슐화
- 확인 명령: `show ip interface brief`, `show interfaces trunk`
- 그림 후보: 도식 5-3 L3 스위치 안의 VLAN과 SVI, 화면 5-2 캡슐화 거부 메시지

### 5.4 라우티드 포트
상위 장비(외부망 라우터)와 잇는 포트는 VLAN이 필요 없으므로 `no switchport`로 라우티드 포트를 만들고 주소를 준다. 라우티드 포트에서는 `show interfaces switchport`가 Switchport: Disabled로 나오는 것을 확인한다. `ccna-04`의 기본 경로 한 줄(`ip route 0.0.0.0 0.0.0.0 …`)은 "모르는 목적지를 상위 장비로 보내라는 설정"으로만 따라 입력하고, 라우팅 표 읽기는 NB 1장으로 넘긴다(열린 문제 1).
- 핵심 개념: 라우티드 포트, `no switchport`
- 확인 명령: `show interfaces <포트> switchport`
- 그림 후보: 표 5-2 SVI·라우티드 포트·하위 인터페이스 비교

### 5.5 두 방식의 경로 비교
같은 VLAN 10 → 20 ping을 router-on-a-stick 랩과 L3 스위치 랩에서 시뮬레이션 모드로 재생해 지나는 링크 수와 장비를 비교한다. router-on-a-stick은 모든 VLAN 간 트래픽이 트렁크 하나를 왕복한다는 것이 병목의 근거라는 것을 경로로 보인다. 시뮬레이터에는 대역폭·지연 모델이 없어 속도 차이는 설명으로만 다룬다.
- 핵심 개념: 병목, 경로 길이
- 확인 명령: 시뮬레이션 모드 이벤트 비교
- 그림 후보: 화면 5-3 두 방식의 이벤트 목록 나란히

### 5.6 xShop 본사 게이트웨이를 `HQ-D1`에
`HQ-D1`에 VLAN 10·20·30·40·99의 SVI를 `10.20.v.1`로 만들고, 층 스위치는 관리 VLAN 99의 SVI와 `ip default-gateway 10.20.99.1`을 갖는 구성을 정리한다. 6장에서 `HQ-D2`가 추가되고 NB 7장에서 게이트웨이가 HSRP 가상 주소로 바뀐다는 것을 예고한다.
- 핵심 개념: 분배 계층, 게이트웨이 배치
- 확인 명령: `show ip interface brief`(`HQ-D1`)
- 그림 후보: 도식 5-4 xShop n1 중간 단계 구성도(코드 생성)

## 실습
### 실습 5-1 Router-on-a-stick VLAN 간 라우팅 (약 40분) — 랩 `ccna-03-router-on-a-stick`
- 상황: 예산이 없어 라우터 GW1 한 대와 트렁크 하나로 교직원·실습실·방문자 VLAN을 라우팅한다.
- 하는 일: SW-A·SW-B에 VLAN 11·22·33·88과 액세스 포트 → GW1–SW-A, SW-A–SW-B 트렁크와 native 88 → GW1 Gi0/1 `no shutdown`과 하위 인터페이스 .11·.22·.33 → `.88`에 `encapsulation dot1Q 88 native` → 스위치 Vlan88 관리 주소와 기본 게이트웨이.
- 확인: GW1 `show ip interface brief`, 스위치 `show interfaces trunk`, PC-STAFF1 → PC-LAB1·PC-GUEST1, PC-LAB1 → SW-B 관리 주소 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(ccna-03-router-on-a-stick)

### 실습 5-2 L3 스위치 VLAN 간 라우팅과 라우티드 업링크 (약 45분) — 랩 `ccna-04-l3-switch-intervlan`
- 상황: router-on-a-stick이 느려 L3 스위치 CORE1로 VLAN 간 라우팅을 옮긴다. 외부망 라우터 EDGE는 설정되어 있다.
- 하는 일: CORE1·FLOOR1 VLAN 110·120·130과 액세스 포트 → CORE1 Gi0/2 트렁크 캡슐화 지정 후 트렁크 → `ip routing`과 SVI 세 개 → Gi0/1 `no switchport`와 `10.70.255.2/30` → 기본 경로(열린 문제 1).
- 확인: CORE1 `show ip interface brief`, `show interfaces trunk`, PC-ENG → PC-SALES·PRN1, PC-SALES → 198.18.0.1 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(ccna-04-l3-switch-intervlan)

### 실습 5-3 xShop 본사 게이트웨이를 SVI로 (약 35분) — 새 랩 `na-05-hq-svi`(가칭)
- 상황: 분배 스위치 `HQ-D1`이 도착했다. 4장의 임시 직결을 걷고 층 스위치를 `HQ-D1`에 트렁크로 잇고, 부서 사이 통신과 관리 접속을 연다.
- 토폴로지: `HQ-D1`(L3 스위치) Gi0/1 ↔ `HQ-A1` Gi0/1, Gi0/2 ↔ `HQ-A2` Gi0/1. 층마다 영업(VLAN 10)·개발(20)·경영지원(30) PC 한 대씩. 손님 무선 VLAN 40은 8장에서 AP를 붙인다.
- 시작 상태: `HQ-A1`·`HQ-A2`에 VLAN과 PC 포트 배정은 되어 있다. `HQ-D1`은 호스트 이름만 있다. 트렁크와 SVI는 없다. PC는 주소만 있고 게이트웨이가 없다.
- 하는 일: `HQ-D1`에 VLAN 10·20·30·40·99·999 → 두 다운링크에 캡슐화 지정과 트렁크(native 999, 허용 10,20,30,40,99) → 층 스위치 업링크 트렁크 → `ip routing`과 SVI 다섯 개(`10.20.v.1/24`) → 층 스위치 Vlan99 주소(`10.20.99.11`·`.12`)와 `ip default-gateway` → PC 게이트웨이.
- 확인: `HQ-D1` `show ip interface brief`, `show interfaces trunk`, 층과 VLAN을 가로지르는 ping, PC에서 `HQ-A2` 관리 주소 ping.
- 원상복구: 랩 다시 불러오기. 6장 새 랩은 이 끝 상태에 `HQ-D2`를 더해 시작한다.
- 엔진: 엔진 있음(test/protocols.test.js L3 스위치 SVI 라우팅, `ccna-04` 검증). 랩은 새로 씀.

## 채점
- ccna-03-router-on-a-stick: `vlan`(SW-A VLAN 22 Fa0/7, SW-B VLAN 33 Fa0/9), `trunk`(SW-A Gi0/1, SW-B Gi0/2), `show`(SW-A `show interfaces trunk` native 88), `config`(GW1 Gi0/1.11 dot1Q 11과 주소, Gi0/1.88 `dot1Q 88 native`), `route`(GW1 `10.50.33.0/24` code C), `ping`(5쌍).
- ccna-04-l3-switch-intervlan: `config`(`ip routing`, Gi0/1 `no switchport`와 주소), `vlan`(FLOOR1 120 Fa0/6, CORE1 130 Fa0/10), `trunk`(CORE1 Gi0/2), `show`(Vlan110 up/up), `route`(C `10.70.255.0/30`·`10.70.130.0/24`, S `0.0.0.0/0`), `ping`(4쌍).
- na-05-hq-svi(새로 씀): `config`(`HQ-D1` `ip routing`, 층 스위치 `ip default-gateway 10.20.99.1`), `trunk`(`HQ-D1` Gi0/1·Gi0/2), `show`(`HQ-D1` `show ip interface brief`의 Vlan10·Vlan99 up/up, `show interfaces trunk` native 999), `hostIp`(gwIface `{device:'HQ-D1', port:'Vlan10'}` 등으로 PC 게이트웨이), `ping`(1층 영업 → 2층 개발, 2층 경영지원 → 1층 영업, PC → `HQ-A2` 관리 주소).

## 영상
- 강의편(약 10분): 훅 — VLAN을 잘 나눴더니 이번엔 영업팀이 개발팀 파일 서버에 아예 못 붙는다는 항의(15초) → 게이트웨이 ARP 실패 장면 → 세 방식 비교 도식 → 트렁크를 오르내리는 태그 애니메이션(시뮬레이션 모드) → L3 스위치 안의 SVI 도식 → 두 방식의 이벤트 목록 비교 → 정리와 다음 편(스위치를 두 대로 늘리면 생기는 루프) 예고
- 실습편(약 10분): 랩 `na-05-hq-svi` 초기화 → `HQ-D1`에서 `switchport mode trunk`가 거부되는 실패 → 메시지 읽고 캡슐화 먼저 → SVI를 만들었는데 `ip routing` 없이 ping 실패 → 되감기 후 `ip routing` → `show ip interface brief` 읽기 → 채점 100% → `ccna-03`의 하위 인터페이스 출력만 짧게 보임

## 실제 장비와의 차이
- L2 스위치(`switch` 형식)는 `ip routing`을 거부한다(src/ios/config.js 169~172행). 일부 실제 L2 스위치는 SDM 템플릿을 바꾸면 제한된 정적 라우팅을 한다.
- L3 스위치의 포트 구성이 L2 스위치와 같다(Fa0/1~24, Gi0/1~2, src/model.js 39~41행). 실제 L3 스위치 모델은 포트 구성이 다르다.
- L3 스위치에서 캡슐화를 지정하지 않은 `switchport mode trunk` 거부 메시지는 IOS와 같은 문구를 쓴다(src/ios/config.js 358행).
- 대역폭·지연·처리 성능 모델이 없어 router-on-a-stick 병목을 수치로 보일 수 없다. 경로 비교로만 설명한다.

## 확인 문제 후보
- router-on-a-stick에서 PC의 기본 게이트웨이는 어느 인터페이스 주소여야 하는가? native VLAN PC는?
- `show ip interface brief`에서 Vlan30이 `down down`이다. VLAN 30이 있는데도 그럴 수 있는 이유 두 가지는?
- L3 스위치에 SVI 두 개를 만들고 주소를 줬는데 VLAN 사이 ping이 안 된다. 먼저 확인할 전역 설정은?
- `no switchport`를 넣은 포트를 `show interfaces switchport`로 보면 무엇이 나오는가?
- 부서 VLAN 8개, 층 3개인 사무실에 router-on-a-stick과 L3 스위치 중 무엇을 고르겠는가? 근거를 경로 관점에서 쓰라.

## 참고 자료
- [1] IEEE 802.1Q Bridges and Bridged Networks 표준 (원고 쓸 때 URL 확인)
- [2] Cisco, "Configure InterVLAN Routing on Layer 3 Switches" 기술 문서 (원고 쓸 때 URL 확인)
- [3] Cisco, "Inter-VLAN Routing and ISL/802.1Q Trunking on a Catalyst Switch and an External Router" 계열 기술 문서 (원고 쓸 때 URL 확인)

## 열린 문제
1. 개념 순서 충돌: `ccna-04` 과제 6번과 채점 `route`(S `0.0.0.0/0`, C 경로), `ccna-03` 채점 `route`(C)는 라우팅 표·기본 경로(NB 1장)를 쓴다. 제안: 이 장은 "따라 입력, NB 1장에서 설명"으로 두거나, `ccna-04` 시작 상태에 기본 경로를 미리 넣고 채점 `default`를 빼는 랩 수정. 소유자 결정.
2. 새 랩 `na-05-hq-svi`는 6장(`HQ-D2` 추가)·10장 종합 평가의 바탕 토폴로지다. 랩 사이에 끝 상태를 이어받는 기능은 없으므로 다음 랩의 시작 상태에 앞 랩 정답을 넣어 만든다.
3. SVI autostate(src/engine/l2.js 431~444행)는 트렁크가 VLAN을 허용만 해도 SVI를 올린다. 실제 장비도 STP 전달 상태의 포트가 있으면 up이므로 같다고 보지만, 원고 쓸 때 VLAN 40(포트 없음, 트렁크로만 허용) SVI 상태를 실제로 확인한다.
