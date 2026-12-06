# 4장. VLAN, 트렁크, VTP

- 팩: NA 네트워크 기초와 스위칭 · 장 4 / 전체 10
- 선수: NA 1~3장
- 시나리오: 누리마켓 n0 → n1 시작. 본사가 2개 층으로 늘면서 부서 VLAN(10 영업, 20 개발, 30 경영지원, 40 손님 무선, 99 관리)을 만들고 층 스위치 `HQ-A1`·`HQ-A2` 사이를 트렁크로 잇는다
- 분량 목표: 교재 약 34쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(na-04a-vlan-trunk), 검증+(na-04c-vtp), 엔진 있음(src/engine/l2.js computeDtp·computeVtp, src/network.js 252~263행 native VLAN 불일치 기록); 검증+(na-04b-dtp-native) (test/labs-na.test.js)

## 장의 질문
스위치 몇 대에 걸쳐 있는 부서별 PC를 서로 다른 브로드캐스트 도메인으로 나누면서, 같은 부서끼리는 층이 달라도 통신하게 하려면 어떻게 설정하는가?

## 학습 목표
1. VLAN을 만들고 이름을 붙이고 액세스 포트를 배정한 뒤 `show vlan brief`로 확인한다.
2. 802.1Q 태그가 트렁크에서 붙고 액세스 포트에서 떨어지는 것을 시뮬레이션 모드에서 보이고, native VLAN 프레임이 태그 없이 가는 것을 설명한다.
3. DTP 모드 조합(access, trunk, dynamic auto, dynamic desirable, nonegotiate)마다 링크가 트렁크가 되는지 예측하고 `show interfaces switchport`로 확인한다.
4. 트렁크의 native VLAN과 허용 VLAN을 설정하고, 양 끝 불일치의 증상을 찾아 고친다.
5. VTP server·client·transparent 모드의 동작과 설정 리비전 번호의 위험을 설명하고, 새 스위치를 안전하게 도메인에 넣는다.

## 새로 설명하는 개념
- VLAN: 스위치 하나 안에서 브로드캐스트 도메인을 나누는 방법. 2장의 브로드캐스트 도메인 정의를 이어받아 VLAN 번호 범위, 기본 VLAN 1, VLAN 데이터베이스(vlan.dat)까지.
- 액세스 포트와 트렁크 포트: VLAN 하나만 나르는 포트와 여러 VLAN을 나르는 포트.
- 802.1Q 태그: 이더넷 프레임에 들어가는 4바이트 태그와 VLAN ID 12비트, 트렁크를 나갈 때 붙고 액세스 포트로 나갈 때 떨어지는 동작.
- native VLAN: 트렁크에서 태그 없이 오가는 VLAN, 양 끝이 다르면 VLAN이 섞이는 위험, 쓰지 않는 VLAN을 native로 두는 관행.
- DTP: 트렁크 협상 프로토콜. 모드 조합 표와 `switchport nonegotiate`, 협상을 끄고 고정하는 이유까지.
- VTP: VLAN 정보를 트렁크로 퍼뜨리는 프로토콜. 도메인·암호, server·client·transparent, 설정 리비전 번호, 높은 리비전의 스위치가 도메인 VLAN을 덮어쓰는 사고와 예방 절차까지. VTP 버전 3과 pruning은 언급만 한다.

## 준비와 완료 기준
- 준비: 랩 `na-04a-vlan-trunk`, 랩 `na-04b-dtp-native`, 랩 `na-04c-vtp`.
- 완료 기준: 같은 VLAN끼리는 층이 달라도 ping이 되고 다른 VLAN끼리는 안 되며, 세 랩 채점 100%.

## 절 구성
### 4.1 한 스위치를 여러 브로드캐스트 도메인으로
2장의 평면망에서 손님 노트북의 ARP 브로드캐스트가 경영지원 PC까지 가는 장면으로 시작한다. VLAN을 정의하고 `vlan 10` / `name SALES`로 만든 뒤, 포트를 `switchport mode access`와 `switchport access vlan 10`으로 배정한다. `show vlan brief`의 VLAN·Name·Status·Ports 칸을 읽고, 없는 VLAN에 포트를 넣었을 때 포트가 비활성이 되는 것도 확인한다. 같은 스위치의 VLAN 10과 20 사이 ping이 실패하는 것을 시뮬레이션 모드로 보인다.
- 핵심 개념: VLAN, VLAN ID, 액세스 포트, VLAN 데이터베이스
- 확인 명령: `show vlan brief`, `show vlan`
- 그림 후보: 도식 4-1 VLAN으로 나뉜 브로드캐스트 도메인, 화면 4-1 `show vlan brief`

### 4.2 트렁크와 802.1Q 태그
층 스위치 두 대에 같은 VLAN이 있을 때 링크 하나로 여러 VLAN을 나르려면 프레임에 VLAN 표시가 필요하다는 것에서 802.1Q 태그를 정의한다. 시뮬레이션 모드에서 트렁크를 지나는 프레임의 상세("802.1Q 태그 VLAN 10")와 액세스 포트로 나간 프레임의 상세(태그 없음)를 비교한다. `switchport mode trunk`와 `show interfaces trunk`의 네 묶음(모드·캡슐화·상태·native, 허용 VLAN, 활성 VLAN, STP 전달 VLAN)을 읽는다.
- 핵심 개념: 트렁크, 802.1Q, 태그, VLAN ID 12비트
- 확인 명령: `show interfaces trunk`
- 그림 후보: 도식 4-2 802.1Q 태그가 들어간 프레임 구조, 화면 4-2 트렁크 프레임의 L2 상세, 화면 4-3 `show interfaces trunk`

### 4.3 DTP: 트렁크를 협상하는 포트
스위치 포트의 기본 모드가 `dynamic auto`이고 양쪽이 auto면 트렁크가 되지 않는다는 것을 `show interfaces switchport`의 Administrative Mode·Operational Mode·Negotiation of Trunking 칸으로 보인다. 모드 조합 표(access, trunk, desirable, auto)를 만들고 한쪽만 trunk로 고정했을 때 상대 auto가 트렁크가 되는 것, 한쪽에 `switchport nonegotiate`를 걸면 상대 auto는 access로 남는 것을 실습으로 확인한다. 실무에서는 양 끝을 trunk로 고정하고 협상을 끈다는 결론으로 정리한다.
- 핵심 개념: DTP, dynamic auto, dynamic desirable, nonegotiate
- 확인 명령: `show interfaces switchport`, `show interfaces <포트> switchport`
- 그림 후보: 표 4-1 DTP 모드 조합 결과, 화면 4-4 `show interfaces switchport`

### 4.4 native VLAN과 허용 VLAN
트렁크에서 태그 없는 프레임이 native VLAN으로 처리된다는 것을 정의하고, 양 끝 native가 다르면 한쪽 VLAN 1 프레임이 상대편 VLAN 999로 들어가는 위험을 그림으로 보인다. `show logging`에서 `%CDP-4-NATIVE_VLAN_MISMATCH` 메시지를 읽고(CDP 자체는 NF 5장), `switchport trunk native vlan`을 양 끝에 맞춘다. `switchport trunk allowed vlan`으로 필요한 VLAN만 허용하고 `add`·`remove`의 차이를 짚는다. 어떤 포트에도 배정하지 않는 VLAN을 native로 두는 이유를 적는다(누리마켓은 VLAN 999 NATIVE를 쓰자고 제안, 열린 문제 4).
- 핵심 개념: native VLAN, native 불일치, 허용 VLAN 목록
- 확인 명령: `show logging`, `show interfaces trunk`
- 그림 후보: 도식 4-3 native 불일치로 VLAN이 섞이는 경로, 화면 4-5 native 불일치 로그

### 4.5 VTP: VLAN 목록을 한 곳에서 관리하기
스위치마다 VLAN을 손으로 만드는 수고에서 VTP를 소개하고 도메인·암호·모드를 정의한다. server에서 만든 VLAN이 client에 퍼지고, transparent는 전달만 하고 자기 VLAN은 따로 둔다는 것을 `show vtp status`의 Domain Name·Operating Mode·Configuration Revision 칸으로 확인한다. 리비전이 높은 중고 스위치를 연결하면 도메인 전체 VLAN이 바뀌는 사고를 설명하고, 연결 전에 transparent로 바꿔 리비전을 0으로 만드는 절차를 단계별로 쓴다.
- 핵심 개념: VTP 도메인, server, client, transparent, 설정 리비전 번호
- 확인 명령: `show vtp status`, `show vtp password`
- 그림 후보: 도식 4-4 VTP 광고 전파와 transparent 통과, 표 4-2 VTP 모드별 VLAN 생성·전파·저장

### 4.6 누리마켓 본사 VLAN 정리
부서 VLAN 다섯 개의 번호·이름·서브넷(`10.20.v.0/24`)과 포트 배정 규칙(층마다 Fa0/1~8 영업, Fa0/9~16 개발 등, 원고 쓸 때 확정)을 표로 만든다. 5장에서 분배 스위치 `HQ-D1`이 들어오면 이 표가 그대로 쓰인다는 것을 예고한다. 음성 VLAN은 NB 9장에서 추가한다.
- 핵심 개념: VLAN 계획표, 포트 배정
- 확인 명령: 없음
- 그림 후보: 표 4-3 누리마켓 본사 VLAN 계획

## 실습
### 실습 4-1 VLAN과 802.1Q 트렁크 (약 40분) — 랩 `na-04a-vlan-trunk`
- 상황: 2개 층으로 넓어진 누리마켓 본사가 분배 스위치 DS1 아래 층 스위치 AS1·AS2를 두고 개발팀과 경영지원팀을 VLAN으로 나눈다.
- 하는 일: DS1·AS1·AS2 전역 설정 모드에서 VLAN 20·30·50·99·999 생성 → AS1·AS2 PC 포트를 액세스로 배정 → AS1 Fa0/18 데이터·음성 VLAN(열린 문제 2) → 스위치 사이 네 끝을 트렁크로 고정, native 999, 허용 20,30,50,99 → 세 스위치 Vlan99 관리 주소.
- 확인: `show vlan brief`, `show interfaces trunk`, PC-W1 ↔ PC-E1 ping 성공, PC-W1 → PC-E2 실패, AS1 → AS2 관리 주소 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(na-04a-vlan-trunk)

### 실습 4-2 DTP 협상과 native VLAN 불일치 고치기 (약 30분) — 랩 `na-04b-dtp-native`
- 상황: 누리마켓 본사 2층 공사가 끝났지만 분배 스위치가 아직 오지 않아 `HQ-A1`(1층)과 `HQ-A2`(2층)를 임시로 직접 이었다. 같은 영업팀인데 층이 다르면 통신이 안 된다는 티켓이 들어왔다.
- 토폴로지: `HQ-A1` Gi0/1 ↔ `HQ-A2` Gi0/1. 층마다 영업 PC(VLAN 10, Fa0/1)와 개발 PC(VLAN 20, Fa0/7) 한 대씩: PC10-1 `10.20.10.21`, PC20-1 `10.20.20.21`, PC10-2 `10.20.10.22`, PC20-2 `10.20.20.22`. 관리 Vlan99 `10.20.99.11`·`.12`.
- 시작 상태: 두 스위치에 VLAN 10·20·30·40·99·999(이름 SALES·DEV·ADMIN·GUEST·MGMT·NATIVE)와 PC 포트 배정(Fa0/1-6 VLAN 10, Fa0/7-12 VLAN 20, Fa0/13-18 VLAN 30 — 4~10장 새 랩 공통)은 되어 있다. 링크 양 끝은 기본값(dynamic auto)이고 `HQ-A2` Gi0/1에만 `switchport trunk native vlan 999`가 들어 있다.
- 하는 일: 증상 확인(층 사이 영업 PC ping 실패) → `show interfaces switchport`로 Operational Mode가 static access인 것을 찾고 원인 추론 → `HQ-A1`만 trunk로 바꿔 `HQ-A2`(auto)가 트렁크가 되는 것 관찰 → `show logging`에서 native 불일치 메시지 확인 → 양 끝을 trunk 고정·nonegotiate·native 999·허용 10,20,30,40,99로 정리 → 두 스위치 Vlan99 관리 주소 → 재발 확인.
- 확인: `show interfaces gi0/1 switchport`, `show interfaces trunk`, `show logging`, 층 사이 ping, `HQ-A1` → `10.20.99.12` ping.
- 원상복구: 랩 다시 불러오기. 5장은 분배 스위치를 넣은 새 토폴로지로 시작한다.
- 엔진: 검증+(na-04b-dtp-native; test/labs-na.test.js에서 다른 정답(`allowed vlan add`) 100%, `HQ-A2` dynamic auto 유지·`HQ-A1` native 1·VLAN 99 허용 누락·`HQ-A2` 협상 유지가 각각 실패)

### 실습 4-3 VTP 도메인 구성과 새 스위치 안전하게 추가하기 (약 45분) — 랩 `na-04c-vtp`
- 상황: 누리마켓 본사 사무동 스위치 다섯 대의 VLAN을 SW-CORE 한 곳에서 관리한다. 다른 지점에서 쓰던 SW-NEW는 같은 도메인·암호에 리비전 22를 가지고 있다.
- 하는 일: SW-CORE를 server로 두고 도메인·암호 뒤에 VLAN 10·20·99 생성 → SW-ACC1·SW-ACC2에 도메인·암호(client 유지) → SW-TEST를 transparent로 두고 지나갈 VLAN과 로컬 VLAN 900 생성 → SW-NEW를 transparent로 바꿔 리비전 0, 포트를 VLAN 10에 넣고 client로 → SW-ACC2 Gi0/2 `no shutdown`.
- 확인: 다섯 대 `show vtp status`, `show vlan brief`, PC-11 ↔ PC-21, PC-12 ↔ PC-22, PC-31 → PC-11 ping. SW-CORE에 VLAN 610·620·900이 없는지.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(na-04c-vtp; test/labs-a.test.js 다른 정답과 핵심 단계 누락 시험)

## 채점
- na-04a-vlan-trunk: `vlan`(DS1 VLAN 20·999 이름, AS1 Fa0/5 → 20, AS2 Fa0/12 → 30), `config`(AS1 Fa0/18 access 30 + voice 50), `trunk`(DS1 Gi0/1, AS2 Gi0/1), `show`(DS1 `show interfaces trunk` native 999 두 포트, AS1 허용 VLAN 20,30,50,99), `ping`(같은 VLAN 2쌍, 다른 VLAN expect:false, AS1 → AS2 관리 SVI).
- na-04b-dtp-native: `trunk`(두 스위치 Gi0/1), `show`(`show interfaces gi0/1 switchport`의 Administrative Mode trunk·Negotiation of Trunking Off, `show interfaces trunk`의 `Gi0/1 … trunking 999`와 허용 VLAN `10,20,30,40,99`, `HQ-A1` Vlan99 up/up), `ping`(층 사이 VLAN 10·20, `HQ-A1` → `HQ-A2` 관리 주소, VLAN 10 → 20 실패 expect:false).
- na-04c-vtp: `show`(다섯 대 `show vtp status` 도메인·모드, SW-ACC2 `show vtp password`, SW-CORE `show vlan brief`에 900·610·620 absent), `vlan`(VTP로 받은 VLAN과 포트 배정, SW-TEST 로컬 VLAN 900), `trunk`(SW-ACC2 Gi0/2), `ping`(3쌍).

## 영상
- 강의편(약 10분): 훅 — 중고 스위치 한 대를 꽂았더니 회사 전체 VLAN이 사라진 사고(VTP 리비전, 15초) → 평면망 브로드캐스트가 손님 노트북까지 가는 장면 → VLAN 도식 → 시뮬레이션 모드로 트렁크에서 붙고 액세스에서 떨어지는 802.1Q 태그 → DTP 조합 표 → native 불일치로 VLAN이 섞이는 그림 → 훅 사고의 원인과 예방 절차 → 정리와 다음 편(VLAN 사이 통신) 예고
- 실습편(약 10분): 랩 `na-04b-dtp-native` 초기화 → 층 사이 ping 실패 → `show vlan brief`부터 보고 VLAN은 멀쩡함을 확인(엉뚱한 곳 먼저) → `show interfaces switchport`로 static access 발견 → 한쪽만 trunk로 바꿔 협상 성공, native 불일치 로그 발견 → 양 끝 고정과 nonegotiate → 채점 100% → `na-04c`의 SW-NEW 추가 장면 결과만 보임

## 실제 장비와의 차이
- DTP·VTP 광고는 설정을 바꾸는 즉시 계산되고 시뮬레이션 모드에 프레임으로 나오지 않는다(docs/sim-mode.md "제어 평면 … 기록하지 않는다").
- native VLAN 불일치 메시지는 불일치가 생길 때 한 번만 기록된다(src/network.js 252~263행). 실제 장비는 CDP 주기마다 반복해 기록한다.
- `show vtp status`의 Pruning Mode는 항상 Disabled이고, "Configuration last modified by 0.0.0.0"은 고정 문구다(src/ios/show.js 608행). VTP pruning은 없다.
- `vtp version 3`은 받아들이지만 버전 3 동작(주 서버 등)은 없고 표시는 "VTP Version capable : 1 to 2"다(src/ios/config.js 259행, show.js 608행).
- 같은 리비전이면 갱신하지 않는다(src/engine/l2.js 246행). 실제 장비는 이때 MD5 digest 오류를 보고한다는 것을 주석이 밝힌다.

## 확인 문제 후보
- 한쪽 dynamic desirable, 다른 쪽 dynamic auto면 트렁크가 되는가? 한쪽 trunk + nonegotiate, 다른 쪽 dynamic auto면?
- `show interfaces trunk`에서 Vlans allowed on trunk는 `1-4094`인데 Vlans allowed and active에 20이 없다. 가능한 원인은?
- native VLAN이 양 끝 1과 99로 다를 때 어느 VLAN의 PC끼리 통신이 섞이는가?
- `show vtp status`에서 새 스위치의 리비전이 30이고 도메인 server는 12다. 그대로 연결하면 무슨 일이 생기며, 연결 전에 할 두 단계는?
- 액세스 포트에 `switchport access vlan 50`을 넣었는데 `show vlan brief`에 그 포트가 보이지 않는다. 원인은?

## 참고 자료
- [1] IEEE 802.1Q Bridges and Bridged Networks 표준 (원고 쓸 때 URL 확인)
- [2] IEEE 802.1 Working Group. https://1.ieee802.org/
- [3] Cisco, "Understand VLAN Trunk Protocol (VTP)" 기술 문서 (원고 쓸 때 URL 확인)
- [4] Cisco, Catalyst 2960-X "VLAN Configuration Guide"의 VLAN·트렁크·VTP 장 (원고 쓸 때 URL 확인)

## 열린 문제
1. 랩 `na-04b-dtp-native`의 "한쪽만 trunk로 바꾸면 상대 auto가 트렁크가 됨"은 중간 관찰이라 채점하지 않는다. 최종 상태(양 끝 고정)만 채점한다.
2. 개념 순서 충돌: `na-04a` 과제 3번과 채점 `voice`는 음성 VLAN(NB 9장)을 요구한다. 이 장에서는 "전화기용 두 번째 VLAN이 있다"는 한 줄로만 다루거나, 랩에서 이 과제를 NB 9장으로 옮길지 소유자가 정한다.
3. 4.4절의 native 불일치 메시지는 CDP가 낸다. CDP는 NF 5장 개념이므로 메시지 이름만 읽고 넘어간다.
4. 4.6절 누리마켓 포트 배정 규칙(층별 포트 범위)과 native 전용 VLAN(제안: 999 NATIVE, 어떤 포트에도 배정하지 않음)은 SERIES.md 5절에 없다. 원고 쓰기 전에 정한다.
